import { useEffect, useState } from "react";
import { getTenantMenus, saveTenantMenus, type MenuSwitchMenu, type PlatformTenant } from "../../api/platform";

interface Props {
  tenant: PlatformTenant;
  onClose: () => void;
  onSaved: () => void;
}

function checksFrom(menus: MenuSwitchMenu[]): Record<string, boolean> {
  const checks: Record<string, boolean> = {};
  for (const menu of menus) {
    checks[menu.path] = menu.enabled;
    for (const page of menu.submenus) checks[page.path] = page.enabled;
  }
  return checks;
}

/** Fire Ultimate HQ turns menus and pages on or off for one department. */
export function TenantMenusPanel({ tenant, onClose, onSaved }: Props) {
  const [menus, setMenus] = useState<MenuSwitchMenu[] | null>(null);
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    getTenantMenus(tenant.id)
      .then((payload) => {
        if (!active) return;
        setMenus(payload.menus);
        setChecks(checksFrom(payload.menus));
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load menus.");
      });
    return () => {
      active = false;
    };
  }, [tenant.id]);

  const setMenu = (menu: MenuSwitchMenu, on: boolean) => {
    setNotice("");
    setChecks((previous) => {
      const next = { ...previous, [menu.path]: on };
      for (const page of menu.submenus) next[page.path] = on;
      return next;
    });
  };

  const setPage = (menu: MenuSwitchMenu, pagePath: string, on: boolean) => {
    setNotice("");
    setChecks((previous) => {
      const next = { ...previous, [pagePath]: on };
      next[menu.path] = menu.submenus.some((page) => next[page.path] !== false);
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = await saveTenantMenus(tenant.id, checks);
      setMenus(payload.menus);
      setChecks(checksFrom(payload.menus));
      setNotice("Saved. The department sees the change the next time its pages load.");
      onSaved();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save menus.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <article className="panel">
      <h2>Menus for {tenant.name}</h2>
      <p className="panel-description">
        Unchecked menus and pages are hidden for every person in this department, and the server refuses their data.
        Checking one page under an unchecked menu shows that page and its menu. Dashboard and Admin Functions are always on.
      </p>
      {error ? <p className="panel-description">{error}</p> : null}
      {notice ? <p className="panel-description">{notice}</p> : null}
      {menus === null && !error ? <p className="panel-description">Loading menus…</p> : null}
      {menus ? (
        <div className="settings-form">
          <div className="button-row">
            <button type="button" className="primary-button" onClick={() => void save()} disabled={saving}>
              {saving ? "Saving…" : "Save menus"}
            </button>
          </div>
          {menus.map((menu) => (
            <div key={menu.path} className="submenu-settings-group">
              <label>
                <input
                  type="checkbox"
                  checked={checks[menu.path] !== false}
                  onChange={(event) => setMenu(menu, event.target.checked)}
                />
                <strong> {menu.title}</strong>
              </label>
              <ul className="settings-list">
                {menu.submenus.map((page) => (
                  <li key={page.path}>
                    <label>
                      <input
                        type="checkbox"
                        checked={checks[page.path] !== false}
                        onChange={(event) => setPage(menu, page.path, event.target.checked)}
                      />
                      <span>{page.label}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="button-row">
            <button type="button" className="primary-button" onClick={() => void save()} disabled={saving}>
              {saving ? "Saving…" : "Save menus"}
            </button>
            <button type="button" className="secondary-button" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="secondary-button" onClick={onClose}>
          Close
        </button>
      )}
    </article>
  );
}
