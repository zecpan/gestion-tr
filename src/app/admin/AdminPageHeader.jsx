export default function AdminPageHeader({ username, title, description, children }) {
  return <header className="admin-page-hero">
    <div className="admin-page-hero-copy">
      <span className="eyebrow">Administration · {username}</span>
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
    <div className="admin-page-hero-side">
      {children && <div className="admin-page-hero-actions">{children}</div>}
      <div className="admin-page-brand" aria-hidden="true">
        <span className="admin-page-monogram">TR</span>
        <span className="admin-page-brand-note">TEAM ROQUETTE<br/>GESTION SPORTIVE</span>
      </div>
    </div>
  </header>;
}
