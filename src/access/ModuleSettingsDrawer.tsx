import { ChevronRight, X } from "lucide-react";
import { AccessGate } from "./AccessGate";
import type { ModuleSettings } from "./moduleSettingsMap";

/** Side drawer listing the settings screens a person may open for one or more modules. */
export function ModuleSettingsDrawer({
  title,
  modules,
  onOpen,
  onClose,
}: {
  title: string;
  /** Already filtered to the links this person may open. */
  modules: ModuleSettings[];
  onOpen: (path: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="ems-drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="ems-drawer module-settings-drawer" role="dialog" aria-label={title}>
        <header className="ems-drawer-header">
          <div>
            <h2>{title}</h2>
            <p>Settings you can change for this module.</p>
          </div>
          <button type="button" className="ems-icon-button" aria-label="Close" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="ems-drawer-body">
          {modules.map((module) => (
            <section key={module.id} className="ems-drawer-section">
              {modules.length > 1 ? <h3>{module.title}</h3> : null}
              <div className="module-settings-links">
                {module.links.map((link) => (
                  <AccessGate key={link.path} permission={link.permission} label={`${module.title}: ${link.label}`}>
                    <button type="button" className="module-settings-link" onClick={() => onOpen(link.path)}>
                      <span>{link.label}</span>
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                  </AccessGate>
                ))}
              </div>
            </section>
          ))}
        </div>
      </aside>
    </div>
  );
}
