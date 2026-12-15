import SiteHeader from "../components/SiteHeader.jsx";
import GroupedBarChart from "../components/GroupedBarChart.jsx";
import GoalDifferenceHistogram from "../components/GoalDifferenceHistogram.jsx";
import { getPublicTeamHistoryStatistics } from "../../lib/team-history-stats.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function formatPointAverage(value) {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(Math.ceil(value));
}

function formatGoalDifference(value) {
  return value > 0 ? `+${value}` : String(value);
}

function formatHistoryDate(value) {
  if (!value) return null;
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function formatRecordDescription(record) {
  const competition = record.matchType === "cup"
    ? `Coupe${record.cupPhase ? ` · ${record.cupPhase}` : ""}`
    : "Saison régulière";
  return [record.opponentName && `contre ${record.opponentName}`, formatHistoryDate(record.matchDate), record.seasonLabel, competition]
    .filter(Boolean).join(" · ");
}

function formatStreakPeriod(streak) {
  if (!streak) return null;
  const reference = (match) => [formatHistoryDate(match.matchDate), match.seasonLabel].filter(Boolean).join(" · ");
  const start = reference(streak.start);
  const end = reference(streak.end);
  if (!start && !end) return "dates indisponibles";
  if (!start) return `jusqu’au ${end}`;
  if (!end) return `à partir du ${start}`;
  return start === end ? `le ${start}` : `du ${start} au ${end}`;
}

function HistoryRecordCard({ title, record, type }) {
  const value = !record ? null : type === "mostGoals"
    ? `${record.totalGoals} buts (${record.goalsFor}–${record.goalsAgainst})`
    : `${record.goalsFor}–${record.goalsAgainst} · écart de ${Math.abs(record.goalDifference)} but${Math.abs(record.goalDifference) === 1 ? "" : "s"}`;
  return <article className="card">
    <h3 className="team-history-card-heading">{title}</h3>
    {record ? <><strong className="team-history-metric team-history-metric-compact">{value}</strong><p className="muted team-history-card-detail">{formatRecordDescription(record)}</p></> : <p className="muted">Aucun match détaillé disponible.</p>}
  </article>;
}

function HistoryStreakCard({ title, streak, description }) {
  return <article className="card">
    <h3 className="team-history-card-heading">{title}</h3>
    {streak ? <><strong className="team-history-metric">{streak.matchCount} match{streak.matchCount === 1 ? "" : "s"}</strong><p className="muted team-history-card-detail">{formatStreakPeriod(streak)}</p></> : <p className="muted">Aucune série enregistrée.</p>}
    <p className="muted team-history-card-description">{description}</p>
  </article>;
}

export default function TeamHistoryStatisticsPage() {
  const data = getPublicTeamHistoryStatistics();
  const categories = data.seasons.map((season) => season.label);
  const rankedSeasons = data.seasons.filter((season) => season.rank !== null);
  const averageRank = rankedSeasons.length
    ? rankedSeasons.reduce((total, season) => total + season.rank, 0) / rankedSeasons.length
    : null;
  const goalDifference = data.totals.goalsFor - data.totals.goalsAgainst;
  const regularStatistics = data.insights.competitions.regular;
  const competitionSummaries = [
    {
      title: "Saison régulière",
      statistics: Object.fromEntries(Object.keys(regularStatistics).map((key) => [
        key,
        regularStatistics[key] + data.aggregateOnlyTotals[key],
      ])),
    },
    { title: "Coupe", statistics: data.insights.competitions.cup },
  ];

  return <><SiteHeader/><main className="container">
    <section className="hero">
      <h1>Historique de l’équipe</h1>
      <p>Évolution de Team Roquette par saison et division, matchs de saison régulière et de coupe compris.</p>
    </section>
    {data.seasons.length > 0 && <nav className="team-history-mobile-nav" aria-label="Accès rapide aux statistiques">
      <a href="#team-history-summary">Repères</a>
      <a href="#team-history-competitions">Compétitions</a>
      <a href="#team-history-records">Records</a>
      <a href="#team-history-streaks">Séries</a>
      <a href="#team-history-seasons">Saisons</a>
      <a href="#team-history-charts">Graphiques</a>
    </nav>}
    {data.seasons.length > 0 && <section id="team-history-summary" className="section team-history-summary">
      <h2>Repères toutes saisons</h2>
      <div className="team-history-summary-rows">
        <div className="team-history-overview">
          <article className="card"><span className="muted">Saisons</span><strong className="team-history-metric">{data.seasons.length}</strong></article>
          <article className="card"><span className="muted">Matchs</span><strong className="team-history-metric">{data.totals.matchCount}</strong></article>
          <article className="card"><span className="muted">V · N · D · F</span><strong className="team-history-metric team-history-metric-compact">{data.totals.wins} · {data.totals.draws} · {data.totals.losses} · {data.totals.forfeits}</strong></article>
        </div>
        <div className="team-history-overview">
          <article className="card"><span className="muted">Points moyens / saison</span><strong className="team-history-metric">{formatPointAverage(data.totals.points)}</strong></article>
          <article className="card"><span className="muted" title="Moyenne calculée sur les saisons dont le classement est disponible">Classement moyen / saison</span><strong className="team-history-metric">{averageRank === null ? "—" : formatPointAverage(averageRank)}</strong></article>
          <article className="card"><span className="muted">Clean sheets (matchs joués)</span><strong className="team-history-metric">{data.insights.cleanSheets}</strong></article>
        </div>
        <div className="team-history-overview">
          <article className="card"><span className="muted">Buts marqués</span><strong className="team-history-metric">{data.totals.goalsFor}</strong></article>
          <article className="card"><span className="muted">Buts encaissés</span><strong className="team-history-metric">{data.totals.goalsAgainst}</strong></article>
          <article className="card"><span className="muted">Différence de buts</span><strong className="team-history-metric">{formatGoalDifference(goalDifference)}</strong></article>
        </div>
      </div>
    </section>}


    {data.seasons.length === 0 ? <section className="panel"><p>Aucune saison n’est encore disponible.</p></section> : <>
      <section id="team-history-competitions" className="section">
        <h2>Bilan par compétition</h2>
        <div className="team-history-overview">
          {competitionSummaries.map(({ title, statistics }) => <article className="card" key={title}>
            <h3 className="team-history-card-heading">{title}</h3>
            <p className="team-history-insight-row"><span>Matchs</span><strong>{statistics.matchCount}</strong></p>
            <p className="team-history-insight-row"><span>V · N · D · F</span><strong>{statistics.wins} · {statistics.draws} · {statistics.losses} · {statistics.forfeits}</strong></p>
            <p className="team-history-insight-row"><span>Buts marqués · encaissés · diff.</span><strong>{statistics.goalsFor} · {statistics.goalsAgainst} · {formatGoalDifference(statistics.goalsFor - statistics.goalsAgainst)}</strong></p>
          </article>)}
        </div>
        <p className="muted">Les forfaits sont inclus dans les défaites.</p>
      </section>
      {data.insights.blackBeast && <section className="section">
        <h2>Rivalité historique</h2>
        <div className="team-history-overview">
          <article className="card">
            <h3 className="team-history-card-heading">Bête noire de Team Roquette</h3>
            <strong className="team-history-metric">{data.insights.blackBeast.opponentName}</strong>
            <p className="muted team-history-card-detail">{data.insights.blackBeast.matchCount} matchs · {data.insights.blackBeast.wins} victoire{data.insights.blackBeast.wins === 1 ? "" : "s"} · {data.insights.blackBeast.draws} nul{data.insights.blackBeast.draws === 1 ? "" : "s"} · {data.insights.blackBeast.losses} défaite{data.insights.blackBeast.losses === 1 ? "" : "s"}</p>
          </article>
        </div>
        <p className="muted">Calculé à partir des matchs de saison régulière détaillés ; les saisons agrégées sans adversaire identifié ne sont pas prises en compte.</p>
      </section>}
      <section id="team-history-records" className="section">
        <h2>Records de match</h2>
        <div className="team-history-overview">
          <HistoryRecordCard title="Plus grande victoire" record={data.insights.records.biggestWin} type="win"/>
          <HistoryRecordCard title="Plus lourde défaite" record={data.insights.records.biggestLoss} type="loss"/>
          <HistoryRecordCard title="Match le plus prolifique" record={data.insights.records.mostGoals} type="mostGoals"/>
        </div>
        <p className="muted">Les records de victoire et de défaite reposent sur le score enregistré ; les matchs reclassés après un forfait général sont exclus.</p>
      </section>
      <section id="team-history-streaks" className="section">
        <h2>Séries historiques</h2>
        <div className="team-history-overview">
          <HistoryStreakCard title="Plus longue série de victoires" streak={data.insights.streaks.wins} description="Victoires consécutives, toutes compétitions confondues."/>
          <HistoryStreakCard title="Plus longue série de défaites" streak={data.insights.streaks.losses} description="Défaites et forfaits consécutifs, toutes compétitions confondues."/>
          <HistoryStreakCard title="Plus longue série sans défaite" streak={data.insights.streaks.unbeaten} description="Victoires et matchs nuls consécutifs, toutes compétitions confondues."/>
          <HistoryStreakCard title="Série sans défaite en cours" streak={data.insights.streaks.currentUnbeaten} description="Victoires et matchs nuls consécutifs depuis la dernière défaite."/>
        </div>
      </section>
      {data.aggregateOnlySeasons.length > 0 && <p className="muted section">Les saisons {data.aggregateOnlySeasons.join(", ")} sont incluses au bilan de saison régulière à partir de leurs totaux agrégés. Sans scores détaillés, elles restent exclues des records, des séries et du nombre de clean sheets.</p>}
      <section id="team-history-seasons" className="section">
        <h2>Bilan par saison</h2>
        <p className="muted team-history-scroll-hint">Faites défiler horizontalement pour consulter toutes les colonnes.</p>
        <div className="panel table-wrap">
          <table className="team-history-table">
            <thead><tr><th>Saison</th><th>Division</th><th>Classement</th><th>Matchs</th><th>Buts marqués</th><th>Buts encaissés</th><th>Points rég.</th><th>V</th><th>N</th><th>D</th><th>F</th></tr></thead>
            <tbody>{data.seasons.map((season) => <tr key={season.id}>
              <th scope="row">{season.label}</th><td>{season.division}</td><td>{season.rank ?? "—"}</td><td>{season.matchCount}</td><td>{season.goalsFor}</td><td>{season.goalsAgainst}</td><td>{season.points}</td>
              <td>{season.wins}</td><td>{season.draws}</td><td>{season.losses}</td><td>{season.forfeits}</td>
            </tr>)}</tbody>
            <tfoot><tr><th scope="row" colSpan="3">Totaux (moyenne des points)</th><td>{data.totals.matchCount}</td><td>{data.totals.goalsFor}</td><td>{data.totals.goalsAgainst}</td><td>{formatPointAverage(data.totals.points)}</td>
              <td>{data.totals.wins}</td><td>{data.totals.draws}</td><td>{data.totals.losses}</td><td>{data.totals.forfeits}</td>
            </tr></tfoot>
          </table>
        </div>
      </section>
      <section id="team-history-charts" className="section chart-grid team-history-charts">
        <GroupedBarChart title="Points par saison (saison régulière)" categories={categories} leftAxisLabel="Points" series={[
          { key: "points", label: "Points", color: "#176b45", values: data.seasons.map((season) => season.points) },
        ]}/>
        <GroupedBarChart title="Buts marqués et encaissés par saison" categories={categories} leftAxisLabel="Buts" leftAxisMaximum={160} leftAxisTicks={[0, 40, 80, 120, 160]} series={[
          { key: "goalsFor", label: "Buts marqués", color: "#176b45", values: data.seasons.map((season) => season.goalsFor) },
          { key: "goalsAgainst", label: "Buts encaissés", color: "#9b3025", values: data.seasons.map((season) => season.goalsAgainst) },
        ]}/>
        <GoalDifferenceHistogram categories={categories} values={data.seasons.map((season) => season.goalsFor - season.goalsAgainst)}/>
        <GroupedBarChart title="Résultats par saison" categories={categories} leftAxisLabel="Matchs" leftAxisMaximum={26} leftAxisTicks={[0, 7, 13, 20, 26]} barGroupScale={0.7} series={[
          { key: "wins", label: "Victoires", color: "#176b45", values: data.seasons.map((season) => season.wins) },
          { key: "draws", label: "Nuls", color: "#d69b00", values: data.seasons.map((season) => season.draws) },
          { key: "losses", label: "Défaites", color: "#9b3025", values: data.seasons.map((season) => season.losses) },
          { key: "forfeits", label: "Forfaits", color: "#18231c", values: data.seasons.map((season) => season.forfeits) },
        ]}/>
      </section>
    </>}
  </main></>;
}
