<script lang="ts">
  import { onMount } from 'svelte'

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
  let tasks: Task[] = []

  let newName = ''
  let newPriority: Priority = 'Medium'

  let editingId: number | null = null
  let editingName = ''
  let editingPriority: Priority = 'Medium'

  let benchCount = 1000
  let benchRows: BenchRow[] = []
  let benchStatus = 'Ready'
  let initialRow: BenchRow | null = null

  const heapSnapshot = readHeapUsedMB()

  const addTask = () => {
    const name = newName.trim()
    if (!name) return
    tasks = [...tasks, { id: nextId++, name, priority: newPriority }]
    newName = ''
    newPriority = 'Medium'
  }

  const startEdit = (task: Task) => {
    editingId = task.id
    editingName = task.name
    editingPriority = task.priority
  }

  const cancelEdit = () => {
    editingId = null
    editingName = ''
    editingPriority = 'Medium'
  }

  const saveEdit = () => {
    if (editingId == null) return
    const name = editingName.trim()
    if (!name) return
    tasks = tasks.map((t) =>
      t.id === editingId ? { ...t, name, priority: editingPriority } : t,
    )
    cancelEdit()
  }

  const removeTask = (id: number) => {
    tasks = tasks.filter((t) => t.id !== id)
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
    benchRows = [
      ...benchRows,
      { op, tasks: count, ms: end - start, heapBeforeMB, heapAfterMB },
    ]
  }

  const clearStageResults = () => {
    benchRows = initialRow ? [initialRow] : []
    benchStatus = 'Ready'
  }

  const runBenchmark = async () => {
    const n = Math.max(0, Math.floor(benchCount))
    if (!Number.isFinite(n) || n <= 0) return

    clearStageResults()
    benchStatus = 'Benchmark running...'
    tasks = []
    await raf2()

    // Add
    await measureStage('add', n, () => {
      tasks = Array.from({ length: n }, (_, i) => ({
        id: nextId++,
        name: `Task ${i + 1}`,
        priority: PRIORITIES[i % PRIORITIES.length],
      }))
    })

    // Update
    await measureStage('update', n, () => {
      tasks = tasks.map((t, i) => ({
        ...t,
        name: `${t.name} (updated)`,
        priority: PRIORITIES[(i + 1) % PRIORITIES.length],
      }))
    })

    // Remove all
    await measureStage('remove', n, () => {
      tasks = []
    })

    benchStatus = 'Done'
  }

  onMount(async () => {
    const base = (window as any).__DOM_BENCHMARK_BASELINE__ ?? performance.now()
    await raf2()
    const end = performance.now()
    initialRow = {
      op: 'initial',
      tasks: 0,
      ms: end - base,
      heapBeforeMB: null,
      heapAfterMB: readHeapUsedMB(),
    }
    benchRows = [initialRow]
  })
</script>

<div class="bench-root">
  <header class="bench-header">
    <div class="bench-title">Svelte DOM benchmark</div>
    <div class="bench-subtitle">
      Add, update, delete tasks + timing (and heap in Chromium).
    </div>
  </header>

  <section class="bench-card">
    <h2>1) Manual DOM operations</h2>

    <div class="bench-form">
      <input class="bench-input" bind:value={newName} placeholder="Task name" />
      <select class="bench-select" bind:value={newPriority}>
        {#each PRIORITIES as p}
          <option value={p}>{p}</option>
        {/each}
      </select>
      <button class="bench-btn" on:click={addTask}>Add</button>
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
          {#if tasks.length === 0}
            <tr>
              <td colspan="3" class="bench-empty">No tasks yet.</td>
            </tr>
          {:else}
            {#each tasks as t (t.id)}
              <tr>
                <td>
                  {#if editingId === t.id}
                    <input class="bench-input" bind:value={editingName} />
                  {:else}
                    <span class="bench-task-name">{t.name}</span>
                  {/if}
                </td>
                <td>
                  {#if editingId === t.id}
                    <select class="bench-select" bind:value={editingPriority}>
                      {#each PRIORITIES as p}
                        <option value={p}>{p}</option>
                      {/each}
                    </select>
                  {:else}
                    <span class="bench-badge pri-{t.priority.toLowerCase()}">{t.priority}</span>
                  {/if}
                </td>
                <td>
                  {#if editingId === t.id}
                    <div class="bench-actions">
                      <button class="bench-btn bench-btn-primary" on:click={saveEdit}>
                        Save
                      </button>
                      <button class="bench-btn" on:click={cancelEdit}>
                        Cancel
                      </button>
                    </div>
                  {:else}
                    <div class="bench-actions">
                      <button class="bench-btn" on:click={() => startEdit(t)}>
                        Edit
                      </button>
                      <button class="bench-btn bench-btn-danger" on:click={() => removeTask(t.id)}>
                        Remove
                      </button>
                    </div>
                  {/if}
                </td>
              </tr>
            {/each}
          {/if}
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
          bind:value={benchCount}
        />
      </label>

      <div style="display:flex; gap:10px; flex-wrap:wrap;">
        <button
          class="bench-btn bench-btn-primary"
          on:click={runBenchmark}
          disabled={benchStatus !== 'Ready'}
        >
          Run benchmark
        </button>
        <button class="bench-btn" on:click={clearStageResults}>
          Clear results
        </button>
      </div>
    </div>

    <div class="bench-status">
      {benchStatus}
      <span class="bench-heap-note">&nbsp;Heap sample: {formatMB(heapSnapshot)}</span>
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
          {#if benchRows.length === 0}
            <tr>
              <td colspan="5" class="bench-empty">No results yet.</td>
            </tr>
          {:else}
            {#each benchRows as r, idx (r.op + '-' + idx)}
              <tr>
                <td class="bench-op">{r.op}</td>
                <td>{r.tasks}</td>
                <td class="bench-ms">{r.ms.toFixed(2)}</td>
                <td>{formatMB(r.heapBeforeMB)}</td>
                <td>{formatMB(r.heapAfterMB)}</td>
              </tr>
            {/each}
          {/if}
        </tbody>
      </table>
    </div>
  </section>
</div>
