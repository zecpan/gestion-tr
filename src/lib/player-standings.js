import "server-only";
import { calculatePlayerStatistics, toPlayerDisplayName } from "./business.js";
import { getDatabase } from "./db.js";

export function getPublicSeasonPlayerStandings(seasonId = null) {
  const db = getDatabase();
  const season = seasonId
    ? db.prepare("SELECT id, label, division FROM seasons WHERE id = ?").get(seasonId)
    : db.prepare("SELECT id, label, division FROM seasons ORDER BY label DESC LIMIT 1").get();
  if (!season) return { season: null, totalMatches: 0, standings: [], matchdays: [], goalProgression: [] };

  const actualTotalMatches = db.prepare(
    `SELECT COUNT(*) AS total
     FROM matches m
     WHERE m.season_id = ? AND m.status NOT IN ('à venir', 'annulé')
       AND (m.team_a_id = 'team-roquette' OR m.team_b_id = 'team-roquette'
         OR (m.match_type = 'cup' AND m.roquette_side IN ('A', 'B')))`
  ).get(season.id).total;
  const historicalTeamTotals = db.prepare(
    "SELECT matches_played AS matchesPlayed FROM season_team_totals WHERE season_id = ? AND team_id = 'team-roquette'"
  ).get(season.id);
  const totalMatches = historicalTeamTotals?.matchesPlayed ?? actualTotalMatches;
  const aggregateOnly = Boolean(historicalTeamTotals) && actualTotalMatches === 0;

  const players = db.prepare(
    `SELECT p.id, p.first_name AS firstName, p.last_name AS lastName,
       COALESCE(historical.appearances, stats.appearances, 0) AS appearances,
       COALESCE(historical.appearances, stats.appearances, 0) AS winAppearances,
       COALESCE(historical.goals, stats.goals, 0) AS goals,
       COALESCE(historical.assists, stats.assists, 0) AS assists,
       COALESCE(historical.mom, stats.mom, 0) AS mom,
       CASE WHEN historical.player_id IS NOT NULL THEN NULL ELSE COALESCE(stats.wins, 0) END AS wins
     FROM season_players sp
     JOIN players p ON p.id = sp.player_id
     LEFT JOIN (
       SELECT pms.player_id,
         SUM(pms.presence) AS appearances,
         SUM(pms.goals) AS goals,
         SUM(pms.assists) AS assists,
         SUM(pms.mom) AS mom,
         SUM(CASE WHEN pms.presence = 1 AND (
           (m.status = 'terminé' AND (
             (m.roquette_side = 'A' AND m.score_a > m.score_b) OR
             (m.roquette_side = 'B' AND m.score_b > m.score_a)
           )) OR
           (m.status = 'forfait' AND (
             (m.forfeiting_team_id IS NOT NULL AND m.forfeiting_team_id <> 'team-roquette') OR
             (m.forfeiting_team_id IS NULL AND (
               (m.roquette_side = 'A' AND m.score_a > m.score_b) OR
               (m.roquette_side = 'B' AND m.score_b > m.score_a)
             ))
           ))
         ) THEN 1 ELSE 0 END) AS wins
       FROM player_match_stats pms
       JOIN matches m ON m.id = pms.match_id
       WHERE m.season_id = ? AND m.status NOT IN ('à venir', 'annulé')
         AND (m.team_a_id = 'team-roquette' OR m.team_b_id = 'team-roquette'
           OR (m.match_type = 'cup' AND m.roquette_side IN ('A', 'B')))
       GROUP BY pms.player_id
     ) stats ON stats.player_id = p.id
     LEFT JOIN season_player_totals historical ON historical.season_id = sp.season_id AND historical.player_id = p.id
     WHERE sp.season_id = ? AND sp.is_active = 1 AND p.is_fake = 0`
  ).all(season.id, season.id);

  const standings = calculatePlayerStatistics(players, totalMatches);
  const matchdays = db.prepare(
    `SELECT r.round_number AS roundNumber, MAX(m.match_date) AS teamMatchDate
     FROM rounds r
     JOIN matches m ON m.round_id = r.id AND m.match_type = 'regular'
       AND m.status = 'terminé'
       AND (m.team_a_id = 'team-roquette' OR m.team_b_id = 'team-roquette')
     WHERE r.season_id = ?
     GROUP BY r.id, r.round_number`
  ).all(season.id).sort((a, b) => {
    if (a.teamMatchDate && b.teamMatchDate) {
      return a.teamMatchDate.localeCompare(b.teamMatchDate) || a.roundNumber - b.roundNumber;
    }
    if (a.teamMatchDate) return -1;
    if (b.teamMatchDate) return 1;
    return a.roundNumber - b.roundNumber;
  }).map(({ roundNumber }) => Number(roundNumber));
  const goalRows = db.prepare(
    `SELECT p.id AS playerId, p.first_name AS firstName, p.last_name AS lastName,
       r.round_number AS roundNumber, SUM(pms.goals) AS goals
     FROM season_players sp
     JOIN players p ON p.id = sp.player_id
     JOIN player_match_stats pms ON pms.player_id = p.id
     JOIN matches m ON m.id = pms.match_id AND m.season_id = sp.season_id
     JOIN rounds r ON r.id = m.round_id
     WHERE sp.season_id = ? AND sp.is_active = 1 AND p.is_fake = 0
       AND m.match_type = 'regular' AND m.status = 'terminé'
       AND (m.team_a_id = 'team-roquette' OR m.team_b_id = 'team-roquette')
       AND NOT EXISTS (
         SELECT 1 FROM season_player_totals historical
         WHERE historical.season_id = sp.season_id AND historical.player_id = p.id
       )
     GROUP BY p.id, r.round_number
     HAVING SUM(pms.goals) > 0
     ORDER BY p.last_name, p.first_name, r.round_number`
  ).all(season.id);
  const goalsByPlayer = new Map();
  for (const row of goalRows) {
    const player = goalsByPlayer.get(row.playerId) ?? {
      firstName: row.firstName,
      lastName: row.lastName,
      goalsByMatchday: new Map(),
    };
    player.goalsByMatchday.set(row.roundNumber, Number(row.goals));
    goalsByPlayer.set(row.playerId, player);
  }
  const goalProgression = [...goalsByPlayer.values()].map((player) => {
    let totalGoals = 0;
    const values = matchdays.map((roundNumber) => {
      totalGoals += player.goalsByMatchday.get(roundNumber) ?? 0;
      return totalGoals;
    });
    return {
      player: toPlayerDisplayName(player.firstName, player.lastName),
      totalGoals,
      values,
      lastName: player.lastName,
      firstName: player.firstName,
    };
  }).sort((a, b) => b.totalGoals - a.totalGoals ||
    a.lastName.localeCompare(b.lastName, "fr-FR") || a.firstName.localeCompare(b.firstName, "fr-FR"))
    .map(({ lastName, firstName, ...player }) => player);

  return {
    season: { id: season.id, label: season.label, division: season.division },
    totalMatches,
    aggregateOnly,
    standings,
    matchdays,
    goalProgression,
  };
}
