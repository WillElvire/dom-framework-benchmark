import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'

// Baseline for measuring initial render time.
window.__DOM_BENCHMARK_BASELINE__ = performance.now()

const app = mount(App, {
  target: document.getElementById('app'),
})

export default app
