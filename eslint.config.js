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
    // eslint-config-expo 58 turns on the React Compiler lint rules, which our
    // code predates: 75 sites, mostly refs read during render by animation
    // code. Downgraded to warnings so the lint gate stays usable during the
    // redesign; ticket 15 ("Adopt the React Compiler lint rules") pays it down.
    files: ['app/**', 'components/**', 'hooks/**', 'context/**', 'lib/**'],
    rules: {
      'react-hooks/refs': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/use-memo': 'warn',
      'react-hooks/preserve-manual-memoization': 'warn'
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
