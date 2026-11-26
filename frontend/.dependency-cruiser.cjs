const features = [
  'dashboard',
  'geofences',
  'vehicles',
  'tracking',
  'alerts',
  'history',
]
module.exports = {
  forbidden: [
    { name: 'no-cycles', severity: 'error', from: {}, to: { circular: true } },
    {
      name: 'no-unresolved',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: 'shared-does-not-import-product',
      severity: 'error',
      from: { path: '^src/(components|lib|config|types)/' },
      to: { path: '^src/(features|pages|app)/' },
    },
    {
      name: 'features-do-not-import-composition',
      severity: 'error',
      from: { path: '^src/features/' },
      to: { path: '^src/(app|pages)/' },
    },
    ...features.map((feature) => ({
      name: `${feature}-public-entry-only`,
      severity: 'error',
      from: { path: '^src/', pathNot: `^src/features/${feature}/` },
      to: {
        path: `^src/features/${feature}/`,
        pathNot: `^src/features/${feature}/index\.ts$`,
      },
    })),
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: '\.(scss|css)$',
    tsConfig: { fileName: 'tsconfig.app.json' },
    enhancedResolveOptions: {
      extensions: ['.ts', '.tsx', '.js', '.json'],
      conditionNames: ['types', 'import', 'node', 'default'],
      exportsFields: ['exports'],
    },
  },
}
