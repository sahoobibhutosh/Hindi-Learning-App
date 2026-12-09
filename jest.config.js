module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/tests/**/*.test.[jt]s?(x)'],
  modulePathIgnorePatterns: ['<rootDir>/android', '<rootDir>/.agents'],
};
