import js from '@eslint/js'
import globals from 'globals'
import sonarjs from 'eslint-plugin-sonarjs'

// Umbrales de auditoría: ver docs/AUDITORIA.md. No se desactivan con comentarios.
const umbrales = {
  complexity: ['error', 10],
  'max-depth': ['error', 3],
  'sonarjs/cognitive-complexity': ['error', 15],
  'sonarjs/no-identical-functions': 'error',
  'no-empty': ['error', { allowEmptyCatch: false }],
  // `React` se importa por costumbre aunque el runtime JSX automático no lo necesita.
  'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^(_|React$)' }],
}

export default [
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'reports/**',
      '.stryker-tmp/**',
      '.tools/**',
      '.vercel/**',
      'dev/video-demo/salida/**',
      '.retos/**',
      '.claude/**', // copias de trabajo de otras sesiones (git worktree) y skills de rsc-harness
      '.antigravity/**',
      '.cursor/**',
      '.rsc/**',
      '01-TOOLS/**',
      '02-DOCS/**',
    ],
  },
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx,mjs}'],
    plugins: { sonarjs },
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: umbrales,
  },
  {
    files: ['src/**/*.{js,jsx}'],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    files: ['api/**/*.js', 'dev/scripts/**/*.js', 'dev/video-demo/**/*.mjs', 'vite.config.js', '**/*.test.js'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    // grabar.mjs y las pruebas de punta a punta ejecutan parte de su código dentro de la página (page.evaluate)
    files: ['dev/video-demo/grabar.mjs', 'dev/e2e/**/*.e2e.js'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    // Atlas de estudio: scripts clásicos que se abren con doble clic y comparten el global ATLAS
    files: ['docs/aprendizaje/**/*.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.browser, ATLAS: 'writable' } },
  },
  {
    // k6 corre su propio motor de JavaScript con estas variables globales
    files: ['dev/e2e/**/*.k6.js'],
    languageOptions: { globals: { __ENV: 'readonly', __VU: 'readonly', __ITER: 'readonly' } },
  },
]
