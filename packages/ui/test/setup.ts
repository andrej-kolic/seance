import '@testing-library/jest-dom/vitest';

// jsdom has <dialog> but neither showModal() nor close(); these open and close
// it as a browser does, without the modal part.
HTMLDialogElement.prototype.showModal = function showModal() {
  this.open = true;
};
HTMLDialogElement.prototype.close = function close() {
  if (!this.open) return;
  this.open = false;
  this.dispatchEvent(new Event('close'));
};
