import { redirect } from "next/navigation";
import AdminNavigation from "../AdminNavigation.jsx";
import TeamPenaltyManagement from "../TeamPenaltyManagement.jsx";
import AdminPageHeader from "../AdminPageHeader.jsx";
import { getAdminSession } from "../../../lib/auth.js";
import { listSeasonTeamsWithPenalties } from "../../../lib/team-penalties.js";
import { listSeasons } from "../../../lib/seasons.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminPenaltiesPage({ searchParams }) {
  const admin = await getAdminSession();
  if (!admin) redirect("/admin/login");
  const seasons = listSeasons();
  const query = await searchParams;
  const requestedSeasonId = typeof query?.saison === "string" ? query.saison : "";
  const season = seasons.find((item) => item.id === requestedSeasonId) ?? seasons[0] ?? null;
  const teams = season ? listSeasonTeamsWithPenalties(season.id) : [];

  return <><AdminNavigation/><main className="container admin-page">
    <AdminPageHeader username={admin.username} title="Pénalités" description="Ajustez manuellement les points retirés aux équipes pour une saison."/>
    {!season ? <section className="panel section"><p>Créez d’abord une saison avant de gérer les pénalités.</p><a className="button" href="/admin">Créer une saison</a></section> : <>
      <section className="panel section admin-season-panel">
        <form method="get" className="inline">
          <label>Saison<select name="saison" defaultValue={season.id}>
            {seasons.map((item) => <option key={item.id} value={item.id}>{item.label} — {item.division}</option>)}
          </select></label>
          <button className="button secondary">Afficher</button>
        </form>
        <p className="muted">{season.label} · {season.division}</p>
      </section>
      <TeamPenaltyManagement key={season.id} season={season} teams={teams}/>
    </>}
  </main></>;
}
