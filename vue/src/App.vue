<script setup lang="ts">
import { onMounted, ref } from 'vue'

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

const raf2 = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  )

function readHeapUsedMB(): number | null {
  const mem = (performance as any)?.memory
  const used = mem?.usedJSHeapSize
  return typeof used === 'number' ? used / (1024 * 1024) : null
}

function formatMB(value: number | null) {
  return typeof value === 'number' ? `${value.toFixed(2)} MB` : 'n/a'
}

let nextId = 1

const tasks = ref<Task[]>([])

const newName = ref('')
const newPriority = ref<Priority>('Medium')

const editingId = ref<number | null>(null)
const editingName = ref('')
const editingPriority = ref<Priority>('Medium')

const benchCount = ref(1000)
const benchRows = ref<BenchRow[]>([])
const benchStatus = ref('Ready')

const initialRow = ref<BenchRow | null>(null)
const heapSnapshot = ref<number | null>(readHeapUsedMB())

const addTask = () => {
  const name = newName.value.trim()
  if (!name) return
  tasks.value = [
    ...tasks.value,
    { id: nextId++, name, priority: newPriority.value },
  ]
  newName.value = ''
  newPriority.value = 'Medium'
}

const startEdit = (task: Task) => {
  editingId.value = task.id
  editingName.value = task.name
  editingPriority.value = task.priority
}

const cancelEdit = () => {
  editingId.value = null
  editingName.value = ''
  editingPriority.value = 'Medium'
}

const saveEdit = () => {
  if (editingId.value == null) return
  const name = editingName.value.trim()
  if (!name) return
  tasks.value = tasks.value.map((t) =>
    t.id === editingId.value
      ? { ...t, name, priority: editingPriority.value }
      : t,
  )
  cancelEdit()
}

const removeTask = (id: number) => {
  tasks.value = tasks.value.filter((t) => t.id !== id)
}

async function measureStage(
  op: Exclude<BenchOp, 'initial'>,
  count: number,
  apply: () => void,
) {
  const heapBeforeMB = readHeapUsedMB()
  const start = performance.now()
  apply()
  await raf2()
  const end = performance.now()
  const heapAfterMB = readHeapUsedMB()
  benchRows.value = [
    ...benchRows.value,
    { op, tasks: count, ms: end - start, heapBeforeMB, heapAfterMB },
  ]
}

const clearStageResults = () => {
  benchRows.value = initialRow.value ? [initialRow.value] : []
  benchStatus.value = 'Ready'
}

const runBenchmark = async () => {
  const n = Math.max(0, Math.floor(benchCount.value))
  if (!Number.isFinite(n) || n <= 0) return

  clearStageResults()
  benchStatus.value = 'Benchmark running...'
  tasks.value = []
  await raf2()

  // Add
  await measureStage('add', n, () => {
    const created: Task[] = Array.from({ length: n }, (_, i) => ({
      id: nextId++,
      name: `Task ${i + 1}`,
      priority: PRIORITIES[i % PRIORITIES.length],
    }))
    tasks.value = created
  })

  // Update
  await measureStage('update', n, () => {
    tasks.value = tasks.value.map((t, i) => ({
      ...t,
      name: `${t.name} (updated)`,
      priority: PRIORITIES[(i + 1) % PRIORITIES.length],
    }))
  })

  // Remove all
  await measureStage('remove', n, () => {
    tasks.value = []
  })

  benchStatus.value = 'Done'
}

onMounted(async () => {
  const base = (window as any).__DOM_BENCHMARK_BASELINE__ ?? performance.now()
  await raf2()
  const end = performance.now()
  const row: BenchRow = {
    op: 'initial',
    tasks: 0,
    ms: end - base,
    heapBeforeMB: null,
    heapAfterMB: readHeapUsedMB(),
  }
  initialRow.value = row
  benchRows.value = [row]
})
</script>

<template>
  <div class="bench-root">
    <header class="bench-header">
      <div class="bench-title">Vue DOM benchmark</div>
      <div class="bench-subtitle">
        Add, update, delete tasks + timing (and heap in Chromium).
      </div>
    </header>

    <section class="bench-card">
      <h2>1) Manual DOM operations</h2>

      <div class="bench-form">
        <input
          class="bench-input"
          v-model="newName"
          placeholder="Task name"
        />
        <select class="bench-select" v-model="newPriority">
          <option v-for="p in PRIORITIES" :key="p" :value="p">{{ p }}</option>
        </select>
        <button class="bench-btn" @click="addTask">Add</button>
      </div>

      <div class="bench-table-wrap">
        <table class="bench-table">
          <thead>
            <tr>
              <th style="width: 52%">Task</th>
              <th style="width: 20%">Priority</th>
              <th style="width: 28%">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="tasks.length === 0">
              <td colspan="3" class="bench-empty">No tasks yet.</td>
            </tr>
            <template v-else>
              <tr v-for="t in tasks" :key="t.id">
                <td>
                  <input
                    v-if="editingId === t.id"
                    class="bench-input"
                    v-model="editingName"
                  />
                  <span v-else class="bench-task-name">{{ t.name }}</span>
                </td>
                <td>
                  <select
                    v-if="editingId === t.id"
                    class="bench-select"
                    v-model="editingPriority"
                  >
                    <option v-for="p in PRIORITIES" :key="p" :value="p">
                      {{ p }}
                    </option>
                  </select>
                  <span
                    v-else
                    class="bench-badge"
                    :class="`pri-${t.priority.toLowerCase()}`"
                  >
                    {{ t.priority }}
                  </span>
                </td>
                <td>
                  <div class="bench-actions" v-if="editingId === t.id">
                    <button
                      class="bench-btn bench-btn-primary"
                      @click="saveEdit"
                    >
                      Save
                    </button>
                    <button class="bench-btn" @click="cancelEdit">
                      Cancel
                    </button>
                  </div>
                  <div class="bench-actions" v-else>
                    <button class="bench-btn" @click="startEdit(t)">
                      Edit
                    </button>
                    <button
                      class="bench-btn bench-btn-danger"
                      @click="removeTask(t.id)"
                    >
                      Remove
                    </button>
                  </div>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </section>

    <section class="bench-card">
      <h2>2) Benchmark: Add / Update / Remove</h2>

      <div class="bench-benchmark-controls">
        <label class="bench-label">
          Tasks per stage:&nbsp;
          <input
            class="bench-input bench-input-small"
            type="number"
            min="1"
            step="1"
            v-model.number="benchCount"
          />
        </label>

        <div class="bench-benchmark-controls-right" style="display:flex; gap:10px; flex-wrap:wrap;">
          <button
            class="bench-btn bench-btn-primary"
            @click="runBenchmark"
            :disabled="benchStatus !== 'Ready'"
          >
            Run benchmark
          </button>
          <button class="bench-btn" @click="clearStageResults">
            Clear results
          </button>
        </div>
      </div>

      <div class="bench-status">
        {{ benchStatus }}
        <span class="bench-heap-note">
          &nbsp;Heap sample: {{ formatMB(heapSnapshot) }}
        </span>
      </div>

      <div class="bench-results-wrap">
        <table class="bench-results">
          <thead>
            <tr>
              <th>Operation</th>
              <th>Tasks</th>
              <th>Time (ms)</th>
              <th>Heap before</th>
              <th>Heap after</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="benchRows.length === 0">
              <td colspan="5" class="bench-empty">No results yet.</td>
            </tr>
            <template v-else>
              <tr
                v-for="(r, idx) in benchRows"
                :key="`${r.op}-${idx}`"
              >
                <td class="bench-op">{{ r.op }}</td>
                <td>{{ r.tasks }}</td>
                <td class="bench-ms">{{ r.ms.toFixed(2) }}</td>
                <td>{{ formatMB(r.heapBeforeMB) }}</td>
                <td>{{ formatMB(r.heapAfterMB) }}</td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
