import { configureLogging } from '@repo/commons';

// Tests that make a request fail on purpose would otherwise print the
// logger's [error] lines among the test results.
configureLogging({ level: 'silent' });
