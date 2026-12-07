import type { ReactNode } from "react";

export interface AdminSideLayoutItem {
  id: string;
  label: string;
  hint?: string;
}

/** Side menu box + content panel used by every Admin Functions page (same look as Schedule Settings). */
export function AdminSideLayout({
  title,
  subtitle,
  navLabel,
  items,
  activeId,
  onSelect,
  emptyText,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  navLabel: string;
  items: AdminSideLayoutItem[];
  activeId: string;
  onSelect: (id: string) => void;
  emptyText?: string;
  children: ReactNode;
}) {
  return (
    <section className="neris-report-layout reporting-admin-layout">
      <aside className="panel neris-sidebar reporting-admin-sidebar">
        <div className="neris-sidebar-header">
          <h2>{title}</h2>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
        <nav className="neris-section-nav" aria-label={navLabel}>
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              className={item.id === activeId ? "active" : ""}
              aria-current={item.id === activeId ? "true" : undefined}
              onClick={() => onSelect(item.id)}
            >
              {item.hint ? (
                <>
                  <span className="dispatch-parsing-nav-label">{item.label}</span>
                  <span className="dispatch-parsing-nav-hint">{item.hint}</span>
                </>
              ) : (
                item.label
              )}
            </button>
          ))}
          {items.length === 0 && emptyText ? <p className="field-hint admin-side-empty">{emptyText}</p> : null}
        </nav>
      </aside>
      <article className="panel neris-form-panel reporting-admin-content">{children}</article>
    </section>
  );
}
