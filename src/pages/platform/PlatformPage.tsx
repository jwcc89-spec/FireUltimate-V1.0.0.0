import { useCallback, useEffect, useState } from "react";
import { getPlatformTenants, type PlatformTenant } from "../../api/platform";
import { TenantMenusPanel } from "./TenantMenusPanel";

export function PlatformPage() {
  const [tenants, setTenants] = useState<PlatformTenant[] | null>(null);
  const [error, setError] = useState("");
  const [menuTenantId, setMenuTenantId] = useState("");

  const load = useCallback(() => {
    getPlatformTenants()
      .then((payload) => setTenants(payload.tenants))
      .catch((loadError: unknown) => {
        setError(loadError instanceof Error ? loadError.message : "Could not load departments.");
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const menuTenant = tenants?.find((tenant) => tenant.id === menuTenantId);

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>SuperAdmin</h1>
          <p>Every department on Fire Ultimate. Turn menus and pages on or off for a department with Menus.</p>
        </div>
      </header>
      <section className="panel-grid">
        <article className="panel">
          {error ? <p className="panel-description">{error}</p> : null}
          {!error && tenants === null ? <p className="panel-description">Loading departments…</p> : null}
          {tenants ? (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Department</th>
                    <th>Slug</th>
                    <th>Web address</th>
                    <th>Status</th>
                    <th>Users</th>
                    <th>Created</th>
                    <th>Menus</th>
                  </tr>
                </thead>
                <tbody>
                  {tenants.map((tenant) => (
                    <tr key={tenant.id}>
                      <td>{tenant.name}</td>
                      <td>{tenant.slug}</td>
                      <td>
                        {tenant.hostname || "—"}
                        {tenant.otherHostnames.map((hostname) => (
                          <div key={hostname} className="panel-description">
                            {hostname}
                          </div>
                        ))}
                      </td>
                      <td>{tenant.status}</td>
                      <td>{tenant.userCount}</td>
                      <td>{tenant.createdAt.slice(0, 10)}</td>
                      <td>
                        <button type="button" className="secondary-button" onClick={() => setMenuTenantId(tenant.id)}>
                          Menus{tenant.menusOff > 0 ? ` (${tenant.menusOff} off)` : ""}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {tenants.length === 0 ? (
                    <tr>
                      <td colSpan={7}>No departments yet.</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          ) : null}
        </article>
        {menuTenant ? (
          <TenantMenusPanel key={menuTenant.id} tenant={menuTenant} onClose={() => setMenuTenantId("")} onSaved={load} />
        ) : null}
      </section>
    </section>
  );
}
