import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

/** Small pop-up for a message the person must read before continuing (for example a form error). */
export function MessageDialog({
  title = "Please check this",
  message,
  onClose,
}: {
  title?: string;
  message: string;
  onClose: () => void;
}) {
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    okRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div className="department-editor-backdrop message-dialog-backdrop" role="alertdialog" aria-modal="true" aria-labelledby="message-dialog-title">
      <article className="panel message-dialog">
        <h2 id="message-dialog-title">{title}</h2>
        <p>{message}</p>
        <div className="message-dialog-actions">
          <button ref={okRef} type="button" className="primary-button compact-button" onClick={onClose}>
            OK
          </button>
        </div>
      </article>
    </div>,
    document.body,
  );
}
