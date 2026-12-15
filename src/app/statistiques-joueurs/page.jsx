import SiteHeader from "../components/SiteHeader.jsx";
import GroupedBarChart from "../components/GroupedBarChart.jsx";
import { getPublicPlayerCareerStatistics } from "../../lib/player-career-stats.js";
import { getPublicTeamHistoryStatistics } from "../../lib/team-history-stats.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function formatAverage(value) {
  return value.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
}

function leaderList(leaders) {
  if (leaders.length === 0) return <p className="muted">Pas encore de statistique.</p>;
  return <ol className="career-leader-list">{leaders.map((leader, index) => <li key={`${leader.player}-${index}`}>
    <div className="career-leader-row"><span>{leader.player}</span><strong className="career-leader-value">{leader.value}</strong></div>
  </li>)}</ol>;
}

const PLAYER_CHARTS = [
  { key: "goals", label: "Buts", summary: "Afficher le graphique des buts", color: "#2864b4" },
  { key: "assists", label: "Passes décisives", summary: "Afficher le graphique des passes décisives", color: "#9b3025" },
  { key: "mom", label: "MOM", summary: "Afficher le graphique MOM", color: "#176b45" },
  { key: "appearances", label: "Présences", summary: "Afficher le graphique des présences", color: "#d69b00" },
];

function PlayerStatisticsGroup({ title, standings }) {
  return <section className="section player-statistics-group">
    <div className="inline player-statistics-heading">
      <h2>{title}</h2>
      <span className="player-count">{standings.length} {standings.length === 1 ? "joueur" : "joueurs"}</span>
    </div>
    {standings.length === 0 ? <div className="panel"><p>Aucun joueur dans cette catégorie.</p></div> : <>
      <div className="panel table-wrap player-statistics-table-wrap">
        <p className="muted mobile-scroll-hint">Faites défiler horizontalement pour consulter toutes les statistiques.</p>
        <table className="player-standings-table" aria-label={`Statistiques des ${title.toLocaleLowerCase("fr-FR")}`}>
          <thead><tr><th scope="col">#</th><th scope="col">Joueur</th><th scope="col">Matchs</th><th scope="col">Buts</th><th scope="col">Buts / matchs</th><th scope="col">Passes</th><th scope="col">Passes / matchs</th><th scope="col">MOM</th><th scope="col" title="Calculé à partir des présences depuis la saison 2018–2019">Taux victoires</th><th scope="col">Taux présence</th></tr></thead>
          <tbody>{standings.map((player, index) => <tr key={`${player.player}-${index}`}>
            <td>{index + 1}</td><th scope="row">{player.player}</th><td>{player.appearances}</td><td>{player.goals}</td><td>{formatAverage(player.goalsPerAppearance)}</td>
            <td>{player.assists}</td><td>{formatAverage(player.assistsPerAppearance)}</td><td>{player.mom}</td><td>{player.winPercentage === null ? "—" : `${player.winPercentage}%`}</td><td>{player.appearancePercentage}%</td>
          </tr>)}</tbody>
        </table>
      </div>
      {PLAYER_CHARTS.map((metric) => {
        const rankedStandings = [...standings].sort((a, b) => b[metric.key] - a[metric.key]);
        return <details className="player-statistics-chart" key={metric.key}>
          <summary>{metric.summary}</summary>
          <GroupedBarChart
            title={`${metric.label} · ${title.toLocaleLowerCase("fr-FR")}`}
            categories={rankedStandings.map((player) => player.player)}
            leftAxisLabel={metric.label}
            series={[
              { key: metric.key, label: metric.label, color: metric.color, values: rankedStandings.map((player) => player[metric.key]) },
            ]}
          />
        </details>;
      })}
    </>}
  </section>;
}

export default function PlayerCareerStatisticsPage() {
  const data = getPublicPlayerCareerStatistics();
  const teamHistoryData = getPublicTeamHistoryStatistics();

  return <><SiteHeader/><main className="container">
    <section className="hero">
      <h1>Statistiques des joueurs</h1>
      <p>Statistiques cumulées en saison régulière et en coupe.</p>
    </section>
    <section className="player-statistics-summary" aria-label="Résumé des statistiques">
      <div className="player-statistics-overview">
        <article className="card"><span className="muted">Joueurs actifs</span><strong className="player-statistics-value">{data.activeStandings.length}</strong></article>
        <article className="card"><span className="muted">Joueurs retraités</span><strong className="player-statistics-value">{data.retiredStandings.length}</strong></article>
        <article className="card"><span className="muted">Matchs (taux présence)</span><strong className="player-statistics-value">{data.totalMatches}</strong></article>
      </div>
    </section>
    <section className="grid player-statistics-leaders section">
      <article className="card"><h2>Top 3 buteurs</h2>{leaderList(teamHistoryData.topScorers)}</article>
      <article className="card"><h2>Top 3 passeurs</h2>{leaderList(teamHistoryData.topAssisters)}</article>
      <article className="card"><h2>Plus de 100 présences</h2>{leaderList(teamHistoryData.playersOver100)}</article>
    </section>
    {data.goalkeeperStatistics && <section className="section">
      <h2>Gardien de but — Maxime L.</h2>
      <div className="player-statistics-overview">
        <article className="card"><span className="muted">Présences au poste de gardien</span><strong className="player-statistics-value">{data.goalkeeperStatistics.appearances}</strong></article>
        <article className="card"><span className="muted">Clean sheets</span><strong className="player-statistics-value">{data.goalkeeperStatistics.cleanSheets}</strong></article>
        <article className="card"><span className="muted">Buts encaissés</span><strong className="player-statistics-value">{data.goalkeeperStatistics.goalsAgainst}</strong></article>
        <article className="card"><span className="muted">Moyenne encaissée / match détaillé</span><strong className="player-statistics-value">{formatAverage(data.goalkeeperStatistics.goalsAgainstPerMatch)}</strong></article>
        <article className="card"><span className="muted">Buts marqués</span><strong className="player-statistics-value">{data.goalkeeperStatistics.goals}</strong></article>
        <article className="card"><span className="muted">Passes décisives</span><strong className="player-statistics-value">{data.goalkeeperStatistics.assists}</strong></article>
      </div>
      <p className="player-statistics-note muted">Chaque présence enregistrée pour Maxime est comptée au poste de gardien. Les clean sheets, buts encaissés et leur moyenne sont calculés sur {data.goalkeeperStatistics.matchCount} matchs joués avec score détaillé ; les forfaits administratifs et saisons agrégées sans matchs détaillés ne permettent pas de compléter ces indicateurs.</p>
    </section>}
    <section className="section player-statistics-rookie">
      <h2>Classement des 10 meilleurs rookies</h2>
      {data.rookieRanking.length > 0 ? <div className="panel table-wrap player-statistics-table-wrap">
        <p className="muted mobile-scroll-hint">Faites défiler horizontalement pour consulter tous les résultats.</p>
        <table className="rookie-ranking-table" aria-label="Classement des 10 meilleurs rookies">
          <thead><tr><th scope="col">Rang</th><th scope="col">Joueur</th><th scope="col">Saison d’arrivée</th><th scope="col">Progression</th><th scope="col">Buts sur les dix premiers matchs</th><th scope="col" title="Nombre de matchs nécessaires pour atteindre le total de buts affiché">Total atteint après</th></tr></thead>
          <tbody>{data.rookieRanking.map((rookie) => {
            const arrivedThisSeason = rookie.arrivalSeason === data.currentSeasonLabel;
            return <tr key={rookie.rank} className={arrivedThisSeason ? "rookie-current-season" : ""}>
              <td>{rookie.rank}</td><th scope="row">{rookie.player}</th>
              <td>{rookie.arrivalSeason}{arrivedThisSeason && <span className="rookie-current-season-badge">Cette saison</span>}</td>
              <td aria-label={`${rookie.appearances} matchs sur 10`}>
                {rookie.appearances}/10
              </td>
              <td>{rookie.goals}</td>
              <td>{rookie.matchesToReachGoals === null ? "—" : `${rookie.matchesToReachGoals} ${rookie.matchesToReachGoals === 1 ? "match" : "matchs"}`}</td>
            </tr>;
          })}</tbody>
        </table>
      </div> : <p className="muted">Aucun rookie admissible à afficher pour le moment.</p>}
      <p className="player-statistics-note muted">Les rookies actifs avant leur dixième match sont affichés avec leur progression ; les joueurs retraités incomplets sont exclus. La saison d’arrivée est celle de la première participation enregistrée. Les joueurs dont l’historique antérieur est disponible uniquement sous forme de totaux agrégés ne sont pas classés, car l’ordre des premiers matchs est inconnu.</p>
    </section>
    <PlayerStatisticsGroup title="Joueurs actifs" standings={data.activeStandings}/>
    <PlayerStatisticsGroup title="Joueurs retraités" standings={data.retiredStandings}/>
  </main></>;
}
