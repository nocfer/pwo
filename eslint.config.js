const { defineConfig } = require('eslint/config')
const expoConfig = require('eslint-config-expo/flat')
const eslintConfigPrettier = require('eslint-config-prettier')

module.exports = defineConfig([
  expoConfig,
  eslintConfigPrettier,
  {
    // Repositories are the only app-facing data contract: features must not
    // reach past them to a Driver, a migration, or the composition root.
    // See docs/adr/0004-sqlite-on-every-platform-including-web.md.
    files: ['app/**', 'components/**', 'hooks/**', 'context/**', 'lib/**'],
    ignores: [
      'context/RepositoryContext.tsx',
      'lib/db/**',
      'lib/repositories/**'
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/lib/db', '@/lib/db/*', '@/lib/db/**'],
              message:
                'Reach data through Repositories — the hooks in @/hooks/data, or useLiveQuery / readRepositories(useLocalStoreState()) from @/context/RepositoryContext — never a Driver or SQL.'
            }
          ]
        }
      ]
    }
  },
  {
    ignores: [
      'dist/*',
      'node_modules/*',
      '.expo/*',
      'coverage/*',
      '_bmad/*',
      '_bmad_output/*'
    ]
  }
])
