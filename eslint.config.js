const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

module.exports = defineConfig([
  { ignores: ['.agents/**', 'android/**', 'dist/**', 'modules/**/build/**'] },
  expo,
]);
