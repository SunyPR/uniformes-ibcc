/** Reglas de arquitectura. Ver docs/AUDITORIA.md */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'Las dependencias circulares vuelven frágil cualquier cambio.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'frontend-no-importa-api',
      severity: 'error',
      comment: 'El código del navegador no puede importar la API del servidor (guarda credenciales).',
      from: { path: '^src/', pathNot: '\\.test\\.js$' },
      to: { path: '^api/' },
    },
    {
      name: 'frontend-sin-librerias-de-servidor',
      severity: 'error',
      comment: 'Google Sheets y sus credenciales solo viven en el servidor: nunca en el bundle de Vite.',
      from: { path: '^src/', pathNot: '\\.test\\.js$' },
      to: { path: 'node_modules/(google-auth-library|google-spreadsheet)' },
    },
    {
      name: 'no-dependencia-de-desarrollo-en-produccion',
      severity: 'error',
      comment: 'El código de producción no debe depender de devDependencies.',
      from: { path: '^(src|api)/', pathNot: '\\.test\\.js$' },
      to: { dependencyTypes: ['npm-dev'] },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: false,
    exclude: { path: '\\.test\\.js$' },
  },
}
