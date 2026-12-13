import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'php-app/**/*', 'node_modules/**/*', 'src/**/*', 'api/**/*', '*.ts', '*.tsx', '*.js'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
