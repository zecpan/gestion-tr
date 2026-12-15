import { redirect } from "next/navigation";
import AdminNavigation from "./AdminNavigation.jsx";
import AdminPageHeader from "./AdminPageHeader.jsx";
import SeasonCreateForm from "./SeasonCreateForm.jsx";
import SeasonDivisionForm from "./SeasonDivisionForm.jsx";
import SeasonTeamForm from "./SeasonTeamForm.jsx";

import { getAdminSession } from "../../lib/auth.js";
import { listSeasons } from "../../lib/seasons.js";
import { listRecentAudit } from "../../lib/audit.js";
import { listSeasonTeams } from "../../lib/season-teams.js";

const auditDateFormatter = new Intl.DateTimeFormat("fr-FR", {
  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
});

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminPage() {
  const admin = await getAdminSession();
  if (!admin) redirect("/admin/login");
  const seasons = listSeasons();
  const audit = listRecentAudit(15);
  return <><AdminNavigation/><main className="container admin-page">
    <AdminPageHeader username={admin.username} title="Gestion des saisons" description="Créez les saisons, définissez les divisions et gérez les équipes de Team Roquette."/>
    <section className="panel section"><h2>Créer une saison</h2><SeasonCreateForm/></section>
    <section className="section admin-seasons-section">
      <div className="season-list-heading">
        <div>
          <span className="eyebrow">Effectifs par saison</span>
          <h2>Saisons enregistrées</h2>
          <p className="muted">Modifiez les paramètres et les équipes de chaque saison.</p>
        </div>
        <span className="season-list-count">{seasons.length} {seasons.length === 1 ? "saison" : "saisons"}</span>
      </div>
      {seasons.length === 0 ? <div className="panel season-empty-state"><p>Aucune saison. La première création génèrera le calendrier vide.</p></div> :
        <div className="season-card-list">{seasons.map((season) => <article className="panel season-card" key={season.id}>
          <header className="season-card-heading">
            <div className="season-card-title">
              <span className="season-card-mark" aria-hidden="true">S</span>
              <div><span className="eyebrow">Saison</span><h3>{season.label}</h3><p>{season.division}</p></div>
            </div>
            <div className="season-match-count"><strong>{season.matchCount}</strong><span>matchs au calendrier</span></div>
          </header>
          <div className="season-card-grid">
            <section className="season-card-panel season-settings-panel">
              <div className="season-card-subheading"><div><span className="eyebrow">Configuration</span><h4>Paramètres de saison</h4></div></div>
              <SeasonDivisionForm season={season}/>
            </section>
            <SeasonTeamForm season={season} teams={listSeasonTeams(season.id)}/>
          </div>
        </article>)}</div>}
    </section>
    <section className="section"><h2>Historique récent</h2>
      {audit.length === 0 ? <div className="panel"><p>Aucune action enregistrée pour le moment.</p></div> : <div className="panel table-wrap"><p className="muted mobile-scroll-hint">Faites défiler horizontalement pour consulter l’historique.</p><table><thead><tr><th>Date</th><th>Administrateur</th><th>Action</th><th>Objet</th></tr></thead><tbody>
        {audit.map((entry) => <tr key={entry.id}><td>{auditDateFormatter.format(new Date(entry.createdAt))}</td><td>{entry.actor}</td><td>{entry.action}</td><td>{entry.entityType}</td></tr>)}
      </tbody></table></div>}
    </section>
  </main></>;
}
