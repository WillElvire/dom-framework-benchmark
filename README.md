# DOM Framework Benchmark (React / Angular / Vue / Svelte)

Each subfolder contains a simple to-do list app that supports:

- Add tasks (name + priority)
- View tasks (with priority)
- Update tasks (edit name + priority)
- Remove tasks

Every app also includes an in-browser benchmark that measures (time to) DOM updates for:

- Add `N` tasks
- Update those tasks
- Remove them

It also attempts to read heap usage via `performance.memory` (works in Chromium; shown as `n/a` elsewhere).

## Run locally

### React
`cd react && npm run dev`

### Vue
`cd vue && npm run dev`

### Svelte
`cd svelte && npm run dev`

### Angular
`cd angular/angular-benchmark && npm run start`

## How to benchmark

1. Open the app in the same browser (preferably Chromium-based).
2. Set “Tasks per stage” to the desired value (example: `1000`).
3. Click “Run benchmark”.
4. Copy the initial render time and the add/update/remove timings from the results table.

