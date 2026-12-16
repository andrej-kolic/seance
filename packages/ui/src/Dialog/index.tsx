import React, { useEffect, useId, useRef } from 'react';
import { Button } from '../shadcn/button';

interface DialogProps {
  /** The heading at the top, which names the dialog, such as `Send SOL`. */
  title: string;
  /** Called on Close or Escape; the caller then stops rendering the dialog. */
  onClose: () => void;
  /**
   * False while the dialog must stay open, such as during a send whose result
   * would be lost: Close is disabled and Escape does nothing. Defaults to true.
   */
  canClose?: boolean;
  children: React.ReactNode;
}

/**
 * A modal dialog with a title and a Close button. It is open while it is
 * rendered, so the caller shows it with `{isOpen && <Dialog …>}`, and its
 * content starts afresh each time it opens. Opening it focuses the first
 * control in `children`, such as a form's first field, or else Close. While
 * it is open, the rest of the page can't be clicked or focused.
 */
export function Dialog({
  title,
  onClose,
  canClose = true,
  children,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // Only showModal() makes the dialog modal; the `open` attribute doesn't.
  // https://react.dev/learn/synchronizing-with-effects#controlling-non-react-widgets
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="m-auto w-[min(40rem,calc(100vw-2rem))] grid-cols-[1fr_auto] items-center gap-4 rounded-4xl border bg-popover p-6 text-popover-foreground backdrop:bg-black/40 open:grid"
      aria-labelledby={titleId}
      onCancel={(event) => {
        if (!canClose) event.preventDefault();
      }}
      onClose={(event) => {
        const dialog = event.currentTarget;
        // StrictMode closes and reopens the dialog on mount, and the close
        // event from that arrives once it is open again: only a closed dialog
        // means the user closed it.
        if (dialog.open) return;
        if (canClose) onClose();
        // A second Escape with no click or key press since the first skips
        // the cancel event and closes the dialog (the HTML spec's close
        // watcher), so it reopens instead.
        else if (dialog.isConnected) dialog.showModal();
      }}
    >
      <h2 id={titleId} className="text-base font-medium">
        {title}
      </h2>
      <div className="col-span-full">{children}</div>
      {/* Last in the DOM, and placed top right by CSS: showModal() focuses the
          first control, which is then the content's, such as a form's first
          field. https://www.w3.org/WAI/WCAG22/Techniques/html/H102
          It closes the element, not calling onClose, so the close event is
          the one place that reports a close. */}
      <Button
        variant="outline"
        className="col-start-2 row-start-1"
        disabled={!canClose}
        onClick={() => ref.current?.close()}
      >
        Close
      </Button>
    </dialog>
  );
}
