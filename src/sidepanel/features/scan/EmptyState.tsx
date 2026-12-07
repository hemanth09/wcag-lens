export function EmptyState() {
  return (
    <div className="empty">
      <h1>Check this page for accessibility issues</h1>
      <p>WCAG Lens tests against WCAG 2.2 A and AA using axe-core, then explains each issue and suggests a fix.</p>
      <p className="small">The scan runs entirely in your browser. Nothing is uploaded.</p>
    </div>
  );
}
