import SiteHeader from "./components/SiteHeader.jsx";
import { getPublicSeasonResults } from "../lib/public-data.js";
import { getPublicTeamStandings } from "../lib/standings.js";
import { getCompletedMatchProbabilities, getUpcomingMatchProbabilities } from "../lib/match-probabilities.js";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function getParisDate() {
  const parts = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function formatDate(value) {
  if (!value) return "Date à renseigner";
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function formatGoalAverage(goals, matchesPlayed) {
  return matchesPlayed > 0
    ? (goals / matchesPlayed).toLocaleString("fr-FR", { maximumFractionDigits: 1 })
    : "—";
}

export default function HomePage() {
  const { season, matches } = getPublicSeasonResults();
  const standingsData = season ? getPublicTeamStandings(season.id) : null;
  const standings = standingsData?.standings ?? [];
  const roquetteRank = standings.findIndex((team) => team.isRoquette);
  const teamStanding = roquetteRank === -1 ? null : standings[roquetteRank];
  const winRate = teamStanding && teamStanding.roundsPlayed > 0
    ? Math.round(teamStanding.wins / teamStanding.roundsPlayed * 100)
    : null;
  const today = getParisDate();
  const nextMatch = matches.find((match) =>
    (match.teamAIsRoquette || match.teamBIsRoquette || match.type === "cup") &&
    match.status === "à venir" && match.date && match.date >= today
  );
  const opponent = nextMatch && (nextMatch.type === "cup"
    ? nextMatch.teamB
    : nextMatch.teamAIsRoquette ? nextMatch.teamB : nextMatch.teamA);
  const isRoquetteTeamA = nextMatch && (nextMatch.type === "cup" || nextMatch.teamAIsRoquette);
  const nextMatchTeamA = !nextMatch ? null : isRoquetteTeamA ? "TEAM ROQUETTE" : opponent || nextMatch.teamA || "Équipe A";
  const nextMatchTeamB = !nextMatch ? null : isRoquetteTeamA ? opponent || nextMatch.teamB || "Équipe B" : "TEAM ROQUETTE";
  const nextMatchProbabilities = nextMatch ? getUpcomingMatchProbabilities(nextMatch.id) : null;
  const lastResult = matches.filter((match) =>
    (match.teamAIsRoquette || match.teamBIsRoquette || match.type === "cup") &&
    (match.status === "terminé" || match.status === "forfait") &&
    match.scoreA !== null && match.scoreB !== null
  ).at(-1) ?? null;
  const isLastResultRoquetteTeamA = lastResult && (lastResult.type === "cup" || lastResult.teamAIsRoquette);
  const lastResultOpponent = lastResult
    ? isLastResultRoquetteTeamA ? lastResult.teamB : lastResult.teamA
    : null;
  const lastResultGoalsFor = lastResult
    ? isLastResultRoquetteTeamA ? lastResult.scoreA : lastResult.scoreB
    : null;
  const lastResultGoalsAgainst = lastResult
    ? isLastResultRoquetteTeamA ? lastResult.scoreB : lastResult.scoreA
    : null;
  const lastResultOutcome = !lastResult ? null : lastResultGoalsFor > lastResultGoalsAgainst
    ? "Victoire"
    : lastResultGoalsFor < lastResultGoalsAgainst ? "Défaite" : "Match nul";
  const lastResultProbabilities = lastResult ? getCompletedMatchProbabilities(lastResult.id) : null;
  const lastResultRoquetteWinPercentage = !lastResultProbabilities ? null : isLastResultRoquetteTeamA
    ? lastResultProbabilities.teamAWinPercentage
    : lastResultProbabilities.teamBWinPercentage;
  const lastResultOpponentWinPercentage = !lastResultProbabilities ? null : isLastResultRoquetteTeamA
    ? lastResultProbabilities.teamBWinPercentage
    : lastResultProbabilities.teamAWinPercentage;

  return <>
    <SiteHeader />
    <main className="container">
      <section className="hero home-hero">
        <span className="eyebrow">Club · Saison après saison</span>
        <h1>Team Roquette</h1>
        <p>Retrouvez les résultats, classements et statistiques de l’équipe.</p>
        <div className="inline home-hero-actions">
          <a className="button" href="/resultats">Voir les résultats</a>
          <a className="button secondary" href="/classement-equipes">Consulter les classements</a>
          <a className="button secondary" href="/statistiques-joueurs">Statistiques joueurs</a>
          <a className="button secondary" href="/statistiques-equipe">Historique équipe</a>
        </div>
      </section>
      {season && <section className="section">
        <h2>Récapitulatif de la saison {season.label}</h2>
        <p className="muted">{season.division} · Saison régulière</p>
        {teamStanding ? <div className="home-season-detail-grid">
          <article className="panel home-results-summary" aria-label="Résumé des résultats">
            <div className="home-results-body">
              <p className="home-results-key-stat"><span>Matchs joués</span><strong>{teamStanding.roundsPlayed} sur {standingsData?.totalScheduledMatches ?? "—"}</strong></p>
              <div className="home-results-win-rate">
                <div><span>Taux de victoire</span><strong>{winRate === null ? "—" : `${winRate}%`}</strong></div>
                <div className="home-results-progress" role="progressbar" aria-label="Taux de victoire" aria-valuemin={0} aria-valuemax={100} aria-valuenow={winRate ?? 0}>
                  <span style={{ width: `${winRate ?? 0}%` }} />
                </div>
              </div>
              <div className="home-results-records">
                <div className="home-results-record home-results-wins"><strong>{teamStanding.wins}</strong><span>Victoires</span></div>
                <div className="home-results-record home-results-draws"><strong>{teamStanding.draws}</strong><span>Nuls</span></div>
                <div className="home-results-record home-results-losses"><strong>{teamStanding.losses}</strong><span>Défaites</span></div>
              </div>
              <div className="home-results-details">
                <p className="home-results-key-stat"><span>Classement</span><strong>{roquetteRank + 1} sur {standings.length}</strong></p>
                <p className="home-results-key-stat"><span>Points (4-2-1)</span><strong>{teamStanding.points}</strong></p>
              </div>
            </div>
          </article>
          <article className="panel home-goal-statistics" aria-label="Statistiques de buts">
            <div className="home-goal-statistics-grid">
              <div className="home-goal-statistic home-goal-statistic-scored">
                <strong>{teamStanding.goalsFor}</strong>
                <span>Buts marqués</span>
              </div>
              <div className="home-goal-statistic home-goal-statistic-conceded">
                <strong>{teamStanding.goalsAgainst}</strong>
                <span>Buts encaissés</span>
              </div>
              <div className={`home-goal-statistic home-goal-statistic-difference ${teamStanding.goalDifference >= 0 ? "home-goal-statistic-positive" : "home-goal-statistic-negative"}`}>
                <strong>{teamStanding.goalDifference > 0 ? "+" : ""}{teamStanding.goalDifference}</strong>
                <span>Différence de buts</span>
              </div>
            </div>
            <div className="home-goal-statistics-averages">
              <p><span>Moyenne buts/match</span><strong>{formatGoalAverage(teamStanding.goalsFor, teamStanding.roundsPlayed)}</strong></p>
              <p><span>Moyenne buts encaissés/match</span><strong>{formatGoalAverage(teamStanding.goalsAgainst, teamStanding.roundsPlayed)}</strong></p>
            </div>
          </article>
        </div> : <div className="panel"><p>Le bilan de la saison n’est pas encore disponible.</p></div>}
        <nav className="inline section" aria-label={`Plus d’informations sur la saison ${season.label}`}>
          <a className="button secondary" href={`/classement-equipes?saison=${encodeURIComponent(season.id)}`}>Classement complet</a>
          <a className="button secondary" href={`/resultats?saison=${encodeURIComponent(season.id)}`}>Tous les résultats</a>
          <a className="button secondary" href={`/classement-joueurs?saison=${encodeURIComponent(season.id)}`}>Classement des joueurs</a>
        </nav>
      </section>}
      <section className="section">
        <h2>Prochain match</h2>
        {!nextMatch ? <div className="panel"><p>Aucun prochain match n’est programmé pour le moment.</p></div> :
          <article className="panel match-card match-roquette">
            <div className="match-meta">
              <span className="match-round">{season.label} · {season.division}</span>
              <span className="match-round">{nextMatch.type === "cup" ? nextMatch.phase || "Coupe" : nextMatch.round ? `Journée ${nextMatch.round}` : "Saison régulière"}</span>
              <span className={`match-date ${nextMatch.date === today ? "date-today" : "date-future"}`}>{formatDate(nextMatch.date)}</span>
            </div>
            <div className="match-scoreline">
              <span className={isRoquetteTeamA ? "team-name team-roquette-name" : "team-name"}>{isRoquetteTeamA ? "TEAM ROQUETTE" : opponent || "Adversaire à confirmer"}</span>
              <strong className="match-score">VS</strong>
              <span className={!isRoquetteTeamA ? "team-name team-roquette-name" : "team-name"}>{isRoquetteTeamA ? opponent || "Adversaire à confirmer" : "TEAM ROQUETTE"}</span>
            </div>
            <div className="home-match-probabilities" role="group" aria-label={`Probabilités estimées : ${nextMatchTeamA} contre ${nextMatchTeamB}`}>
              {nextMatchProbabilities ? <>
                <div className="home-match-probability-bar">
                  <div className={`home-match-probability-segment ${isRoquetteTeamA ? "home-match-probability-roquette" : "home-match-probability-opponent"}`} role="img" aria-label={`Victoire de ${nextMatchTeamA} : ${nextMatchProbabilities.teamAWinPercentage}%`}><strong>{nextMatchProbabilities.teamAWinPercentage}%</strong></div>
                  <div className="home-match-probability-segment home-match-probability-draw" role="img" aria-label={`Match nul : ${nextMatchProbabilities.drawPercentage}%`}><strong>{nextMatchProbabilities.drawPercentage}%</strong></div>
                  <div className={`home-match-probability-segment ${!isRoquetteTeamA ? "home-match-probability-roquette" : "home-match-probability-opponent"}`} role="img" aria-label={`Victoire de ${nextMatchTeamB} : ${nextMatchProbabilities.teamBWinPercentage}%`}><strong>{nextMatchProbabilities.teamBWinPercentage}%</strong></div>
                </div>
                <div className="home-match-probability-legend" aria-hidden="true">
                  <span>{nextMatchTeamA}</span><span>Match nul</span><span>{nextMatchTeamB}</span>
                </div>
              </> : <div className="home-match-probability-unavailable">Probabilités indisponibles</div>}
            </div>
            <a className="button secondary" href="/resultats">Voir le calendrier</a>
          </article>}
      </section>
      <section className="section">
        <h2>Dernier résultat</h2>
        {!lastResult ? <div className="panel"><p>Aucun résultat n’est encore enregistré pour cette saison.</p></div> :
          <article className="panel match-card match-roquette">
            <div className="match-meta">
              <span className="match-round">{season.label} · {season.division}</span>
              <span className="match-round">{lastResult.type === "cup" ? lastResult.phase || "Coupe" : lastResult.round ? `Journée ${lastResult.round}` : "Saison régulière"}</span>
              <span className={`match-date ${!lastResult.date ? "date-neutral" : lastResult.date === today ? "date-today" : "date-past-score"}`}>{formatDate(lastResult.date)}</span>
              <span className="match-status">{lastResultOutcome}{lastResult.status === "forfait" ? " · Forfait" : ""}</span>
            </div>
            <div className="match-scoreline">
              <span className="team-name team-roquette-name">TEAM ROQUETTE</span>
              <strong className="match-score">{lastResultGoalsFor} – {lastResultGoalsAgainst}</strong>
              <span className="team-name">{lastResultOpponent || "Adversaire à confirmer"}</span>
            </div>
            <div className="home-match-probabilities" role="group" aria-label={`Probabilités estimées avant le match : TEAM ROQUETTE contre ${lastResultOpponent || "Adversaire à confirmer"}`}>
              {lastResultProbabilities ? <>
                <div className="home-match-probability-bar">
                  <div className="home-match-probability-segment home-match-probability-roquette" role="img" aria-label={`Victoire de TEAM ROQUETTE : ${lastResultRoquetteWinPercentage}%`}><strong>{lastResultRoquetteWinPercentage}%</strong></div>
                  <div className="home-match-probability-segment home-match-probability-draw" role="img" aria-label={`Match nul : ${lastResultProbabilities.drawPercentage}%`}><strong>{lastResultProbabilities.drawPercentage}%</strong></div>
                  <div className="home-match-probability-segment home-match-probability-opponent" role="img" aria-label={`Victoire de ${lastResultOpponent || "l’adversaire"} : ${lastResultOpponentWinPercentage}%`}><strong>{lastResultOpponentWinPercentage}%</strong></div>
                </div>
                <div className="home-match-probability-legend" aria-hidden="true">
                  <span>TEAM ROQUETTE</span><span>Match nul</span><span>{lastResultOpponent || "Adversaire"}</span>
                </div>
              </> : <div className="home-match-probability-unavailable">Probabilités indisponibles</div>}
            </div>
            <a className="button secondary" href={`/resultats?saison=${encodeURIComponent(season.id)}`}>Voir tous les résultats</a>
          </article>}
      </section>
    </main>
    <footer className="footer">Team Roquette · Informations sportives publiques</footer>
  </>;
}
