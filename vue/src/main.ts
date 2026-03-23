import { createApp } from 'vue'
import './style.css'
import App from './App.vue'

// Baseline for measuring initial render time.
;(window as any).__DOM_BENCHMARK_BASELINE__ = performance.now()

createApp(App).mount('#app')
