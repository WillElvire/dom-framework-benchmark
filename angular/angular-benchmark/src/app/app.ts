import { AfterViewInit, Component, signal } from '@angular/core'
import { FormsModule } from '@angular/forms'

type Priority = 'Low' | 'Medium' | 'High'
type Task = { id: number; name: string; priority: Priority }

type BenchOp = 'initial' | 'add' | 'update' | 'remove'
type BenchRow = {
  op: BenchOp
  tasks: number
  ms: number
  heapBeforeMB: number | null
  heapAfterMB: number | null
}

const PRIORITIES: Priority[] = ['Low', 'Medium', 'High']

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  templateUrl: 'app.benchmark.html',
  styleUrl: './app.css',
})
export class App implements AfterViewInit {
  protected readonly priorities = PRIORITIES

  protected readonly tasks = signal<Task[]>([])
  protected readonly editingId = signal<number | null>(null)

  protected editingName = ''
  protected editingPriority: Priority = 'Medium'

  protected newName = ''
  protected newPriority: Priority = 'Medium'

  protected readonly benchRows = signal<BenchRow[]>([])
  protected readonly benchStatus = signal<string>('Ready')

  protected benchCount = 1000
  protected heapSnapshotMB = this.readHeapUsedMB()

  private nextId = 1
  private initialRow: BenchRow | null = null

  private raf2(): Promise<void> {
    return new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    )
  }

  private readHeapUsedMB(): number | null {
    const mem = (performance as any)?.memory
    const used = mem?.usedJSHeapSize
    return typeof used === 'number' ? used / (1024 * 1024) : null
  }

  protected formatMB(value: number | null) {
    return typeof value === 'number' ? `${value.toFixed(2)} MB` : 'n/a'
  }

  protected addTask() {
    const name = this.newName.trim()
    if (!name) return
    const id = this.nextId++
    this.tasks.update((prev) => [...prev, { id, name, priority: this.newPriority }])
    this.newName = ''
    this.newPriority = 'Medium'
  }

  protected startEdit(task: Task) {
    this.editingId.set(task.id)
    this.editingName = task.name
    this.editingPriority = task.priority
  }

  protected cancelEdit() {
    this.editingId.set(null)
    this.editingName = ''
    this.editingPriority = 'Medium'
  }

  protected saveEdit() {
    const id = this.editingId()
    if (id == null) return
    const name = this.editingName.trim()
    if (!name) return
    this.tasks.update((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, name, priority: this.editingPriority } : t,
      ),
    )
    this.cancelEdit()
  }

  protected removeTask(id: number) {
    this.tasks.update((prev) => prev.filter((t) => t.id !== id))
  }

  private async measureStage(
    op: Exclude<BenchOp, 'initial'>,
    count: number,
    apply: () => void,
  ) {
    const heapBeforeMB = this.readHeapUsedMB()
    const start = performance.now()
    apply()
    await this.raf2()
    const end = performance.now()
    const heapAfterMB = this.readHeapUsedMB()

    this.benchRows.update((prev) => [
      ...prev,
      { op, tasks: count, ms: end - start, heapBeforeMB, heapAfterMB },
    ])
  }

  protected clearStageResults() {
    this.benchRows.set(this.initialRow ? [this.initialRow] : [])
    this.benchStatus.set('Ready')
  }

  protected async runBenchmark() {
    const n = Math.max(0, Math.floor(this.benchCount))
    if (!Number.isFinite(n) || n <= 0) return

    this.clearStageResults()
    this.benchStatus.set('Benchmark running...')
    this.tasks.set([])
    await this.raf2()

    // Add
    await this.measureStage('add', n, () => {
      const created: Task[] = Array.from({ length: n }, (_, i) => {
        const id = this.nextId++
        return {
          id,
          name: `Task ${i + 1}`,
          priority: PRIORITIES[i % PRIORITIES.length],
        }
      })
      this.tasks.set(created)
    })

    // Update
    await this.measureStage('update', n, () => {
      this.tasks.update((prev) =>
        prev.map((t, i) => ({
          ...t,
          name: `${t.name} (updated)`,
          priority: PRIORITIES[(i + 1) % PRIORITIES.length],
        })),
      )
    })

    // Remove all
    await this.measureStage('remove', n, () => {
      this.tasks.set([])
    })

    this.benchStatus.set('Done')
  }

  async ngAfterViewInit() {
    const base = (window as any).__DOM_BENCHMARK_BASELINE__ ?? performance.now()
    await this.raf2()
    const end = performance.now()
    this.initialRow = {
      op: 'initial',
      tasks: 0,
      ms: end - base,
      heapBeforeMB: null,
      heapAfterMB: this.readHeapUsedMB(),
    }
    this.benchRows.set([this.initialRow])
  }
}
