import SiteHeader from "../components/SiteHeader.jsx";
import TeamStandingsEvolutionChart from "../components/TeamStandingsEvolutionChart.jsx";
import { listSeasons } from "../../lib/seasons.js";
import { getPublicTeamStandings } from "../../lib/standings.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function TeamStandingsPage({ searchParams }) {
  const seasons = listSeasons();
  const query = await searchParams;
  const requestedSeasonId = typeof query?.saison === "string" ? query.saison : "";
  const season = seasons.find((item) => item.id === requestedSeasonId) ?? seasons[0] ?? null;
  const data = season ? getPublicTeamStandings(season.id) : { standings: [] };
  const promotionCount = Number(season?.promotedCount ?? 5);
  const relegationCount = Number(season?.relegatedCount ?? 5);
  const movementCount = promotionCount + relegationCount;
  const showMovementGroups = movementCount > 0 && data.standings.length >= movementCount;

  return <><SiteHeader/><main className="container">
    <section className="hero">
      <h1>Classement des équipes</h1>
      <p>Classement de la saison régulière</p>
    </section>
    {!season ? <section className="panel"><p>Aucune saison n’est encore publiée.</p></section> : <>
      <section className="panel section team-standings-controls">
        <div className="team-standings-controls-top">
          <div className="team-standings-season">
            <span className="eyebrow">Saison sélectionnée</span>
            <strong>{season.label}</strong>
            <span>{season.division}</span>
          </div>
          <form method="get" className="inline team-standings-form">
            <label>Saison<select name="saison" defaultValue={season.id} aria-label="Choisir une saison">
              {seasons.map((item) => <option key={item.id} value={item.id}>{item.label} — {item.division}</option>)}
            </select></label>
            <button className="button secondary">Afficher</button>
          </form>
        </div>
        <div className="team-standings-info">
          {data.aggregateOnly && <p className="muted">Bilan saisonnier agrégé : aucun match ni adversaire individuel n’est enregistré.</p>}
        </div>
      </section>
      {data.standings.length === 0 ? <section className="panel"><p>Aucune équipe n’est encore associée aux matchs de cette saison.</p></section> :
        <section className="section team-standings-results">
          <div className="team-standings-section-heading">
            <div><span className="eyebrow">Saison régulière</span><h2>Classement général</h2></div>
            <span className="team-standings-count">{data.standings.length} {data.standings.length === 1 ? "équipe" : "équipes"}</span>
          </div>
          {showMovementGroups && <div className="team-standings-legend" aria-label="Repères de promotion et de relégation">
            {promotionCount > 0 && <span><i className="team-standings-legend-swatch team-standings-legend-promotion" aria-hidden="true"/>{promotionCount} {promotionCount === 1 ? "premier promu" : "premiers promus"} la saison prochaine</span>}
            {relegationCount > 0 && <span><i className="team-standings-legend-swatch team-standings-legend-relegation" aria-hidden="true"/>{relegationCount} {relegationCount === 1 ? "dernier relégué" : "derniers relégués"} la saison prochaine</span>}
          </div>}
          <p className="muted team-standings-scroll-hint">Faites défiler le tableau pour consulter toutes les statistiques.</p>
          <div className="panel table-wrap team-standings-table-wrap">
            <table className="standings-table team-standings-table" aria-label={`Classement des équipes — ${season.label}, ${season.division}`}>
              <thead><tr><th scope="col">#</th><th scope="col">Équipe</th><th scope="col" title="Points après déduction des pénalités">Pts</th><th scope="col" title="Matchs joués">MJ</th><th scope="col" title="Victoires">V</th><th scope="col" title="Nuls">N</th><th scope="col" title="Défaites">D</th><th scope="col" title="Forfaits">F</th><th scope="col" title="Buts pour">BP</th><th scope="col" title="Buts contre">BC</th><th scope="col" title="Différence de buts">Diff.</th><th scope="col" title="Points de pénalité retirés">Pénalité</th></tr></thead>
              <tbody>{data.standings.map((team, index) => {
                const rowClasses = [
                  team.isRoquette && "standing-roquette",
                  showMovementGroups && promotionCount > 0 && index < promotionCount && "standing-promotion",
                  showMovementGroups && relegationCount > 0 && index >= data.standings.length - relegationCount && "standing-relegation",
                ].filter(Boolean).join(" ");
                return <tr className={rowClasses} key={team.teamName}>
                  <td><span className={`standing-rank${index < 3 ? ` standing-rank-top-${index + 1}` : ""}`}>{index + 1}</span></td>
                  <th scope="row">{team.teamName}</th><td><strong className="standing-points">{team.points}<span> pts</span></strong></td><td>{team.roundsPlayed}</td><td>{team.wins}</td><td>{team.draws}</td><td>{team.losses}</td><td>{team.forfeits}</td><td>{team.goalsFor}</td><td>{team.goalsAgainst}</td><td>{team.goalDifference}</td><td>{team.penaltyPoints}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          {data.standingsEvolution.length > 0
            ? <TeamStandingsEvolutionChart rounds={data.standingsEvolution} teams={data.standings}/>
            : <div className="panel team-standings-evolution-empty"><p className="muted">{data.hasHistoricalTeamTotals
              ? "L’évolution par journée n’est pas disponible pour une saison disposant de totaux historiques agrégés."
              : "Aucune journée n’est disponible dans le calendrier de cette saison."}</p></div>}
        </section>}
    </>}
  </main></>;
}
