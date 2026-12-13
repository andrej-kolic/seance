import '@testing-library/jest-dom/vitest';
import { configureLogging } from '@repo/commons';
import { configure } from '@testing-library/react';

// Tests that make an RPC request fail on purpose would otherwise print core's
// [error] lines among the test results.
configureLogging({ level: 'silent' });

// Browsers treat http://localhost, jsdom's address, as a secure context; jsdom
// doesn't, so Kit's browser build would refuse to sign or verify.
Object.defineProperty(globalThis, 'isSecureContext', { value: true });

// The first test in a file renders the dashboard cold: loading the lazy route
// and Kit took 1.1 s on a busy CI runner, past the default 1 s for `findBy…`.
// It stays under Vitest's 5 s test timeout, so a real hang still names the
// query that waited.
configure({ asyncUtilTimeout: 3000 });

// jsdom has <dialog> but neither showModal() nor close(); these open and close
// it as a browser does, without the modal part. @repo/ui's test setup has the
// same lines, for its Dialog's own tests.
HTMLDialogElement.prototype.showModal = function showModal() {
  this.open = true;
};
HTMLDialogElement.prototype.close = function close() {
  if (!this.open) return;
  this.open = false;
  this.dispatchEvent(new Event('close'));
};
