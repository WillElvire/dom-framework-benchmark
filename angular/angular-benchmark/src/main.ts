import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

// Baseline for measuring initial render time.
(window as any).__DOM_BENCHMARK_BASELINE__ = performance.now()

bootstrapApplication(App, appConfig)
  .catch((err) => console.error(err));
