import { defineConfig } from '@hey-api/openapi-ts'

// Generates the frontend API client from the contract. The generator lives in
// this package because it needs the TypeScript 6 compiler API, while the
// frontend uses the native TypeScript 7 compiler.
export default defineConfig({
  input: 'openapi.yaml',
  output: {
    path: '../frontend/src/api/generated',
    tsConfigPath: '../frontend/tsconfig.app.json',
  },
  // The API is served from the same origin as the web app.
  plugins: [{ name: '@hey-api/client-fetch', baseUrl: false }, '@tanstack/react-query'],
})
