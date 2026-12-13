export default [
  {
    files: ['js/**/*.js', 'tests/**/*.js', 'scripts/**/*.mjs', 'sw.js'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'module' },
    rules: {
      complexity: ['error', 10],
      'max-depth': ['error', 3],
      'max-params': ['error', 4],
      'no-unused-vars': 'error',
      eqeqeq: 'error',
    },
  },
  {
    // El service worker es un script clásico con sus propios globales.
    files: ['sw.js'],
    languageOptions: {
      sourceType: 'script',
      globals: { self: 'readonly', caches: 'readonly', clients: 'readonly', fetch: 'readonly', Promise: 'readonly' },
    },
    rules: { 'no-undef': 'error' },
  },
];
