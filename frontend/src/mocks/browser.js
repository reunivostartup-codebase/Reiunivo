import { setupWorker } from 'msw/browser';
import { devHandlers } from './handlers';

// Local runs only: every mocked /api call answers 200 (see devHandlers in ./handlers.js).
// The tests use the strict handlers instead (./node.js).
export const worker = setupWorker(...devHandlers);
