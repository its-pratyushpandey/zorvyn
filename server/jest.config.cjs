/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/tests/jest.setup.js'],
  testMatch: ['**/tests/**/*.test.js'],
  clearMocks: true,
  // MongoMemoryServer may need a one-time MongoDB binary download/extract.
  // Default Jest timeout (5s) is too low for that on fresh machines.
  testTimeout: 120_000,
  coverageDirectory: 'coverage',
};
