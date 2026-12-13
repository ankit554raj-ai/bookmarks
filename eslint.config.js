import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**', 'dist-extension/**', 'node_modules/**'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
