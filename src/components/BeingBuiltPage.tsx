/** Placeholder body for sprint pages (A0). The owning lane replaces it with the real page. */
export function BeingBuiltPage({ title }: { title: string }) {
  return (
    <section className="page-section">
      <header className="page-header">
        <div>
          <h1>{title}</h1>
        </div>
      </header>
      <article className="panel">
        <p className="panel-description">Being built</p>
      </article>
    </section>
  );
}
