import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { canOpenPath, type UserRole } from "../appData";
import { useAccessEdit } from "./accessEditContext";
import { ModuleSettingsDrawer } from "./ModuleSettingsDrawer";
import type { ModuleSettings } from "./moduleSettingsMap";

export function GearIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path
        fill="currentColor"
        d="M19.14 12.94a7.07 7.07 0 0 0 .06-.94 7.07 7.07 0 0 0-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.03 7.03 0 0 0-1.62-.94l-.36-2.54a.5.5 0 0 0-.5-.42h-3.84a.5.5 0 0 0-.5.42l-.36 2.54a7.03 7.03 0 0 0-1.62.94l-2.39-.96a.5.5 0 0 0-.6.22L2.67 8.84a.5.5 0 0 0 .12.64l2.03 1.58a7.07 7.07 0 0 0-.06.94c0 .32.02.63.06.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32a.5.5 0 0 0 .6.22l2.39-.96c.5.38 1.04.7 1.62.94l.36 2.54a.5.5 0 0 0 .5.42h3.84a.5.5 0 0 0 .5-.42l.36-2.54a7.03 7.03 0 0 0 1.62-.94l2.39.96a.5.5 0 0 0 .6-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58ZM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7Z"
      />
    </svg>
  );
}

/**
 * Settings gear for one or more modules. Hidden unless the person may open at least one of their
 * settings screens; with a single screen it goes straight there (except in Edit Access mode, which
 * always opens the drawer so its locks are reachable), otherwise it opens a drawer.
 */
export function ModuleSettingsGear({
  modules,
  title,
  className = "secondary-button compact-button module-settings-gear",
}: {
  modules: ModuleSettings[];
  title: string;
  className?: string;
}) {
  const navigate = useNavigate();
  const { me, editMode } = useAccessEdit();
  const [open, setOpen] = useState(false);
  const allowed = useMemo(() => {
    if (!me) return [];
    const role = me.role as UserRole;
    return modules
      .map((module) => ({
        ...module,
        links: module.links.filter(
          (link) => me.grants[link.permission] === true && canOpenPath(link.path.split("?")[0], role, me.grants),
        ),
      }))
      .filter((module) => module.links.length > 0);
  }, [me, modules]);

  const links = allowed.flatMap((module) => module.links);
  if (links.length === 0) return null;

  const openPath = (path: string) => {
    setOpen(false);
    navigate(path);
  };

  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={title}
        title={title}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (links.length === 1 && !editMode) openPath(links[0].path);
          else setOpen(true);
        }}
      >
        <GearIcon />
      </button>
      {open ? <ModuleSettingsDrawer title={title} modules={allowed} onOpen={openPath} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
