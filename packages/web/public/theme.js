// Loaded in the <head>, before the page draws: with the light theme saved, a
// reload would otherwise flash the dark one, which index.html starts with.
// A file, not an inline script, because the Content-Security-Policy of the AWS
// deploy allows only files. `settings` is the key src/stores/settings.ts saves
// under: {"state":{"theme":"light"},"version":0}.
try {
  if (localStorage.getItem('settings')?.includes('"theme":"light"')) {
    document.documentElement.classList.remove('dark');
  }
} catch {
  // Blocked storage throws: keep the dark theme.
}
