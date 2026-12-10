import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { Dialog } from '..';

function getDialog() {
  const dialog = screen.getByRole('dialog');
  if (!(dialog instanceof HTMLDialogElement)) throw new Error('No <dialog>');
  return dialog;
}

// Stops rendering the dialog on close, as callers do.
function ClosableDialog({ onClose }: { onClose: () => void }) {
  const [isOpen, setIsOpen] = useState(true);
  return isOpen ? (
    <Dialog
      title="Send SOL"
      onClose={() => {
        onClose();
        setIsOpen(false);
      }}
    >
      Form
    </Dialog>
  ) : null;
}

describe('Dialog', () => {
  it('opensNamedByItsTitle_whenRendered', () => {
    render(
      <Dialog title="Send SOL" onClose={() => {}}>
        Form
      </Dialog>,
    );

    const dialog = screen.getByRole('dialog', { name: 'Send SOL' });
    expect(dialog).toHaveAttribute('open');
    expect(dialog).toHaveTextContent('Form');
  });

  it('callsOnClose_whenCloseIsClicked', () => {
    const onClose = vi.fn<() => void>();
    render(
      <Dialog title="Send SOL" onClose={onClose}>
        Form
      </Dialog>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledOnce();
  });

  it('callsOnCloseOnce_whenCloseIsClickedAndTheCallerRemovesIt', () => {
    const onClose = vi.fn<() => void>();
    render(<ClosableDialog onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('disablesCloseAndEscape_whenItCannotClose', () => {
    render(
      <Dialog title="Send SOL" canClose={false} onClose={() => {}}>
        Form
      </Dialog>,
    );

    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();
    const cancel = new Event('cancel', { cancelable: true });
    getDialog().dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
  });

  it('reopens_whenTheBrowserClosesItWhileItCannotClose', () => {
    const onClose = vi.fn<() => void>();
    render(
      <Dialog title="Send SOL" canClose={false} onClose={onClose}>
        Form
      </Dialog>,
    );

    // As a second Escape does, which skips the cancel event.
    getDialog().close();

    expect(getDialog()).toHaveAttribute('open');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('callsOnClose_whenTheBrowserClosesIt', () => {
    const onClose = vi.fn<() => void>();
    render(
      <Dialog title="Send SOL" onClose={onClose}>
        Form
      </Dialog>,
    );

    // As Escape does.
    getDialog().close();

    expect(onClose).toHaveBeenCalledOnce();
  });

  it('ignoresACloseEvent_whileTheDialogIsOpen', () => {
    const onClose = vi.fn<() => void>();
    render(
      <Dialog title="Send SOL" onClose={onClose}>
        Form
      </Dialog>,
    );

    // As StrictMode's close event arrives after the dialog reopened.
    screen.getByRole('dialog').dispatchEvent(new Event('close'));

    expect(onClose).not.toHaveBeenCalled();
  });
});
