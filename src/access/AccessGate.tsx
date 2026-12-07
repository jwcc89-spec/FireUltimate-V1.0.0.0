import type { MouseEvent, ReactNode } from "react";
import { Lock, LockOpen } from "lucide-react";
import { useAccessEdit } from "./accessEditContext";

/**
 * Hides its children when the signed-in person lacks `permission`.
 * In Edit Access mode it outlines them and adds a lock that opens the access drawer.
 * The server still enforces the same key; this only keeps the screen in step with it.
 */
export function AccessGate({
  permission,
  label,
  children,
}: {
  permission: string;
  label?: string;
  children: ReactNode;
}) {
  const { me, editMode, openAccessDrawer } = useAccessEdit();
  if (editMode) {
    const open = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      openAccessDrawer(permission);
    };
    return (
      <span className="access-gate is-editing" data-access-key={permission}>
        {children}
        <button
          type="button"
          className="access-gate-lock"
          title={`Edit access: ${label ?? permission}`}
          aria-label={`Edit access: ${label ?? permission}`}
          onClick={open}
        >
          <Lock size={11} aria-hidden="true" />
        </button>
      </span>
    );
  }
  if (me && me.grants[permission] === false) return null;
  return <>{children}</>;
}

/** Edit Access mode bar for a whole page: who can open it and who can change it. */
export function AccessPageBar({ view, edit }: { view: string; edit?: string }) {
  const { editMode, openAccessDrawer } = useAccessEdit();
  if (!editMode) return null;
  return (
    <div className="access-page-bar" role="group" aria-label="Page access">
      <Lock size={14} aria-hidden="true" />
      <strong>Page access</strong>
      <button type="button" className="secondary-button compact-button" onClick={() => openAccessDrawer(view)}>
        View
      </button>
      {edit ? (
        <button type="button" className="secondary-button compact-button" onClick={() => openAccessDrawer(edit)}>
          Edit
        </button>
      ) : null}
    </div>
  );
}

export function EditAccessToggle() {
  const { me, editMode, setEditMode } = useAccessEdit();
  if (!me?.canEditAccess) return null;
  return (
    <button
      type="button"
      className={`secondary-button compact-button access-edit-toggle${editMode ? " is-active" : ""}`}
      aria-pressed={editMode}
      title={editMode ? "Stop editing access" : "Click a lock on any button or page to change who can use it"}
      onClick={() => setEditMode(!editMode)}
    >
      {editMode ? <LockOpen size={14} aria-hidden="true" /> : <Lock size={14} aria-hidden="true" />}
      <span>{editMode ? "Done editing access" : "Edit Access"}</span>
    </button>
  );
}
