import { useEffect, useState } from "react";
import { getPlatformTenants, type PlatformTenant } from "../../api/platform";

export function PlatformPage() {
  const [tenants, setTenants] = useState<PlatformTenant[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getPlatformTenants()
      .then((payload) => {
        if (active) setTenants(payload.tenants);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load departments.");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>SuperAdmin</h1>
          <p>Every department on Fire Ultimate. This list is read-only.</p>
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
                    </tr>
                  ))}
                  {tenants.length === 0 ? (
                    <tr>
                      <td colSpan={6}>No departments yet.</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          ) : null}
        </article>
      </section>
    </section>
  );
}
