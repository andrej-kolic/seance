import '@testing-library/jest-dom/vitest';

// Browsers treat http://localhost, jsdom's address, as a secure context; jsdom
// doesn't, so Kit's browser build would refuse to sign or verify.
Object.defineProperty(globalThis, 'isSecureContext', { value: true });
