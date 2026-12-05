import '@testing-library/jest-dom/vitest';
import { configure } from '@testing-library/react';

// Browsers treat http://localhost, jsdom's address, as a secure context; jsdom
// doesn't, so Kit's browser build would refuse to sign or verify.
Object.defineProperty(globalThis, 'isSecureContext', { value: true });

// The first test in a file renders /wallet cold: loading the lazy route and
// Kit took 1.1 s on a busy CI runner, past the default 1 s for `findBy…`.
// It stays under Vitest's 5 s test timeout, so a real hang still names the
// query that waited.
configure({ asyncUtilTimeout: 3000 });
