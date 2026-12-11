// True only for a local `npm run dev` with the mock API on (not in tests, not in a production build).
// Pages use it to skip their own input checks, so any input reaches the mock, which always answers 200.
export const MOCKS_ON = import.meta.env.DEV && import.meta.env.MODE !== 'test' && import.meta.env.VITE_USE_MOCKS !== 'false';
