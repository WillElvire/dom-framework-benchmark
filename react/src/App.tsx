import { useEffect, useMemo, useRef, useState } from 'react'
import './App.css'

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

declare global {
  interface Window {
    __DOM_BENCHMARK_BASELINE__?: number
  }
}

const raf2 = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  )

function readHeapUsedMB(): number | null {
  type PerformanceMemory = { usedJSHeapSize: number }
  type PerformanceWithMemory = Performance & { memory?: PerformanceMemory }

  const mem = (performance as PerformanceWithMemory).memory
  const used = mem?.usedJSHeapSize
  return typeof used === 'number' ? used / (1024 * 1024) : null
}

function formatMB(value: number | null) {
  return typeof value === 'number' ? `${value.toFixed(2)} MB` : 'n/a'
}

export default function App() {
  const nextIdRef = useRef(1)
  const [tasks, setTasks] = useState<Task[]>([])

  const [newName, setNewName] = useState('')
  const [newPriority, setNewPriority] = useState<Priority>('Medium')

  const [editingId, setEditingId] = useState<number | null>(null)
  const [editingName, setEditingName] = useState('')
  const [editingPriority, setEditingPriority] = useState<Priority>('Medium')

  const [benchCount, setBenchCount] = useState(1000)
  const [benchRows, setBenchRows] = useState<BenchRow[]>([])
  const [benchStatus, setBenchStatus] = useState('Ready')

  const clearBenchmark = () => {
    setBenchRows([])
    setBenchStatus('Ready')
  }

  const addTask = () => {
    const name = newName.trim()
    if (!name) return
    const id = nextIdRef.current++
    setTasks((prev) => [...prev, { id, name, priority: newPriority }])
    setNewName('')
    setNewPriority('Medium')
  }

  const startEdit = (task: Task) => {
    setEditingId(task.id)
    setEditingName(task.name)
    setEditingPriority(task.priority)
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditingName('')
    setEditingPriority('Medium')
  }

  const saveEdit = () => {
    if (editingId == null) return
    const name = editingName.trim()
    if (!name) return
    setTasks((prev) =>
      prev.map((t) =>
        t.id === editingId
          ? { ...t, name, priority: editingPriority }
          : t,
      ),
    )
    cancelEdit()
  }

  const removeTask = (id: number) => {
    setTasks((prev) => prev.filter((t) => t.id !== id))
  }

  const heapSnapshot = useMemo(() => readHeapUsedMB(), [])

  useEffect(() => {
    const base = window.__DOM_BENCHMARK_BASELINE__ ?? performance.now()
    ;(async () => {
      await raf2()
      const end = performance.now()
      setBenchRows([
        {
          op: 'initial',
          tasks: 0,
          ms: end - base,
          heapBeforeMB: null,
          heapAfterMB: readHeapUsedMB(),
        },
      ])
    })().catch((err) => {
      console.error(err)
      setBenchStatus('Initial benchmark failed')
    })
  }, [])

  async function measureStage(op: Exclude<BenchOp, 'initial'>, count: number, apply: () => void) {
    const heapBeforeMB = readHeapUsedMB()
    const start = performance.now()
    apply()
    await raf2()
    const end = performance.now()
    const heapAfterMB = readHeapUsedMB()
    setBenchRows((prev) => [
      ...prev,
      { op, tasks: count, ms: end - start, heapBeforeMB, heapAfterMB },
    ])
  }

  const runBenchmark = async () => {
    const n = Math.max(0, Math.floor(benchCount))
    if (!Number.isFinite(n) || n <= 0) return

    // Preserve the initial render measurement (if present).
    setBenchRows((prev) => prev.filter((r) => r.op === 'initial'))
    setBenchStatus('Benchmark running...')
    setTasks([])
    await raf2()

    // Add
    await measureStage('add', n, () => {
      const startId = nextIdRef.current
      const created: Task[] = Array.from({ length: n }, (_, i) => {
        const id = startId + i
        return {
          id,
          name: `Task ${i + 1}`,
          priority: PRIORITIES[i % PRIORITIES.length],
        }
      })
      nextIdRef.current = startId + n
      setTasks(created)
    })

    // Update
    await measureStage('update', n, () => {
      setTasks((prev) =>
        prev.map((t, i) => {
          const nextPriority = PRIORITIES[(i + 1) % PRIORITIES.length]
          return {
            ...t,
            name: `${t.name} (updated)`,
            priority: nextPriority,
          }
        }),
      )
    })

    // Remove all
    await measureStage('remove', n, () => {
      setTasks([])
    })

    setBenchStatus('Done')
  }

  return (
    <div className="bench-root">
      <header className="bench-header">
        <div className="bench-title">React DOM benchmark</div>
        <div className="bench-subtitle">
          Add, update, delete tasks + timing (and heap in Chromium).
        </div>
      </header>

      <section className="bench-card">
        <h2>1) Manual DOM operations</h2>

        <div className="bench-form">
          <input
            className="bench-input"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Task name"
          />
          <select
            className="bench-select"
            value={newPriority}
            onChange={(e) => setNewPriority(e.target.value as Priority)}
          >
            {PRIORITIES.map((p) => (
              <option value={p} key={p}>
                {p}
              </option>
            ))}
          </select>
          <button className="bench-btn" onClick={addTask}>
            Add
          </button>
        </div>

        <div className="bench-table-wrap">
          <table className="bench-table">
            <thead>
              <tr>
                <th style={{ width: '52%' }}>Task</th>
                <th style={{ width: '20%' }}>Priority</th>
                <th style={{ width: '28%' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {tasks.length === 0 ? (
                <tr>
                  <td colSpan={3} className="bench-empty">
                    No tasks yet.
                  </td>
                </tr>
              ) : (
                tasks.map((t) => {
                  const isEditing = editingId === t.id
                  return (
                    <tr key={t.id}>
                      <td>
                        {isEditing ? (
                          <input
                            className="bench-input"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                          />
                        ) : (
                          <span className="bench-task-name">{t.name}</span>
                        )}
                      </td>
                      <td>
                        {isEditing ? (
                          <select
                            className="bench-select"
                            value={editingPriority}
                            onChange={(e) =>
                              setEditingPriority(e.target.value as Priority)
                            }
                          >
                            {PRIORITIES.map((p) => (
                              <option value={p} key={p}>
                                {p}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className={`bench-badge pri-${t.priority.toLowerCase()}`}>
                            {t.priority}
                          </span>
                        )}
                      </td>
                      <td>
                        {isEditing ? (
                          <div className="bench-actions">
                            <button className="bench-btn bench-btn-primary" onClick={saveEdit}>
                              Save
                            </button>
                            <button className="bench-btn" onClick={cancelEdit}>
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="bench-actions">
                            <button className="bench-btn" onClick={() => startEdit(t)}>
                              Edit
                            </button>
                            <button className="bench-btn bench-btn-danger" onClick={() => removeTask(t.id)}>
                              Remove
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bench-card">
        <h2>2) Benchmark: Add / Update / Remove</h2>

        <div className="bench-benchmark-controls">
          <label className="bench-label">
            Tasks per stage:&nbsp;
            <input
              className="bench-input bench-input-small"
              type="number"
              min={1}
              step={1}
              value={benchCount}
              onChange={(e) => setBenchCount(Number(e.target.value))}
            />
          </label>

          <button className="bench-btn bench-btn-primary" onClick={runBenchmark} disabled={benchStatus !== 'Ready'}>
            Run benchmark
          </button>
          <button className="bench-btn" onClick={clearBenchmark}>
            Clear results
          </button>
        </div>

        <div className="bench-status">
          {benchStatus}
          {heapSnapshot != null ? (
            <span className="bench-heap-note">
              &nbsp;Heap sample: {formatMB(heapSnapshot)}
            </span>
          ) : null}
        </div>

        <div className="bench-results-wrap">
          <table className="bench-results">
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
              {benchRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="bench-empty">
                    No results yet.
                  </td>
                </tr>
              ) : (
                benchRows.map((r, idx) => (
                  <tr key={`${r.op}-${idx}`}>
                    <td className="bench-op">{r.op}</td>
                    <td>{r.tasks}</td>
                    <td className="bench-ms">{r.ms.toFixed(2)}</td>
                    <td>{formatMB(r.heapBeforeMB)}</td>
                    <td>{formatMB(r.heapAfterMB)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
