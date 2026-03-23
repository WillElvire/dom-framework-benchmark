import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Baseline for measuring initial render time.
window.__DOM_BENCHMARK_BASELINE__ = performance.now()

createRoot(document.getElementById('root')!).render(
  <App />,
)
