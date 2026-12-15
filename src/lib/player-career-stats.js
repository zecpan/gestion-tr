import "server-only";
import { calculateGoalkeeperStatistics, calculatePlayerStatisticsByStatus, calculateRookieRanking } from "./business.js";
import { getDatabase } from "./db.js";

export function getPublicPlayerCareerStatistics() {
  const db = getDatabase();
  const currentSeasonLabel = db.prepare("SELECT label FROM seasons ORDER BY label DESC LIMIT 1").get()?.label ?? null;
  const totalMatches = db.prepare(
    `SELECT
       (SELECT COALESCE(SUM(matches_played), 0) FROM season_team_totals WHERE team_id = 'team-roquette') +
       (SELECT COUNT(*) FROM matches m
        WHERE m.status NOT IN ('à venir', 'annulé')
          AND (m.team_a_id = 'team-roquette' OR m.team_b_id = 'team-roquette'
            OR (m.match_type = 'cup' AND m.roquette_side IN ('A', 'B')))
          AND NOT EXISTS (
            SELECT 1 FROM season_team_totals historical
            WHERE historical.season_id = m.season_id AND historical.team_id = 'team-roquette'
          )) AS total`
  ).get().total;

  const players = db.prepare(
    `SELECT p.id, p.first_name AS firstName, p.last_name AS lastName, p.status,
       COALESCE(stats.appearances, 0) AS appearances,
       COALESCE(stats.winAppearances, 0) AS winAppearances,
       COALESCE(stats.goals, 0) AS goals,
       COALESCE(stats.assists, 0) AS assists,
       COALESCE(stats.mom, 0) AS mom,
       CASE WHEN COALESCE(stats.unknownWins, 0) > 0 THEN NULL ELSE COALESCE(stats.wins, 0) END AS wins
     FROM players p
     LEFT JOIN (
       SELECT playerId, SUM(appearances) AS appearances, SUM(winAppearances) AS winAppearances,
         SUM(goals) AS goals, SUM(assists) AS assists, SUM(mom) AS mom, SUM(wins) AS wins,
         MAX(unknownWins) AS unknownWins
       FROM (
         SELECT pms.player_id AS playerId,
           SUM(pms.presence) AS appearances,
           SUM(CASE WHEN s.label >= '2018-2019' THEN pms.presence ELSE 0 END) AS winAppearances,
           SUM(pms.goals) AS goals,
           SUM(pms.assists) AS assists,
           SUM(pms.mom) AS mom,
           SUM(CASE WHEN s.label >= '2018-2019' AND pms.presence = 1 AND (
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
           ) THEN 1 ELSE 0 END) AS wins,
           0 AS unknownWins
         FROM player_match_stats pms
         JOIN matches m ON m.id = pms.match_id
         JOIN seasons s ON s.id = m.season_id
         WHERE m.status NOT IN ('à venir', 'annulé')
           AND (m.team_a_id = 'team-roquette' OR m.team_b_id = 'team-roquette'
             OR (m.match_type = 'cup' AND m.roquette_side IN ('A', 'B')))
           AND NOT EXISTS (
             SELECT 1 FROM season_player_totals historical
             WHERE historical.season_id = m.season_id AND historical.player_id = pms.player_id
           )
         GROUP BY pms.player_id
         UNION ALL
         SELECT historical.player_id AS playerId, historical.appearances,
           CASE WHEN s.label >= '2018-2019' THEN historical.appearances ELSE 0 END AS winAppearances,
           historical.goals, historical.assists, historical.mom, COALESCE(historical.wins, 0) AS wins,
           CASE WHEN s.label >= '2018-2019' AND historical.wins IS NULL THEN 1 ELSE 0 END AS unknownWins
         FROM season_player_totals historical
         JOIN season_team_totals teamTotals ON teamTotals.season_id = historical.season_id
           AND teamTotals.team_id = 'team-roquette'
         JOIN seasons s ON s.id = historical.season_id
       ) totalsBySource
       GROUP BY playerId
     ) stats ON stats.playerId = p.id
     WHERE p.is_fake = 0
       AND EXISTS (SELECT 1 FROM season_players sp WHERE sp.player_id = p.id)`
  ).all();

  const rookieAppearances = db.prepare(
    `SELECT p.id AS playerId, p.first_name AS firstName, p.last_name AS lastName, p.status AS status,
       pms.presence AS presence, pms.goals AS goals, s.label AS seasonLabel,
       m.match_date AS matchDate, m.id AS matchId, COALESCE(r.round_number, 0) AS roundNumber,
       COALESCE(m.slot_number, 0) AS slotNumber
     FROM player_match_stats pms
     JOIN players p ON p.id = pms.player_id
     JOIN matches m ON m.id = pms.match_id
     JOIN seasons s ON s.id = m.season_id
     LEFT JOIN rounds r ON r.id = m.round_id
     WHERE p.is_fake = 0 AND pms.presence = 1
       AND m.status NOT IN ('à venir', 'annulé')
       AND (m.team_a_id = 'team-roquette' OR m.team_b_id = 'team-roquette'
         OR (m.match_type = 'cup' AND m.roquette_side IN ('A', 'B')))
       AND EXISTS (
         SELECT 1 FROM season_players sp
         WHERE sp.season_id = m.season_id AND sp.player_id = p.id
       )
       AND NOT EXISTS (
         SELECT 1 FROM season_player_totals currentTotals
         WHERE currentTotals.season_id = m.season_id AND currentTotals.player_id = p.id
       )
       AND NOT EXISTS (
         SELECT 1 FROM season_player_totals earlierTotals
         JOIN seasons earlierSeason ON earlierSeason.id = earlierTotals.season_id
         WHERE earlierTotals.player_id = p.id AND earlierTotals.appearances > 0
           AND earlierSeason.label <= s.label
       )
     ORDER BY p.id, s.label, m.match_date, r.round_number, m.slot_number, m.id`
  ).all();
  const rookieRanking = calculateRookieRanking(rookieAppearances);

  const goalkeeperPlayer = players.find((player) =>
    player.firstName.toLocaleLowerCase("fr-FR") === "maxime" &&
    player.lastName.trim()[0]?.toLocaleUpperCase("fr-FR") === "L");
  const goalkeeperStatistics = goalkeeperPlayer ? {
    ...calculateGoalkeeperStatistics(db.prepare(
      `SELECT m.match_type AS matchType, m.status, pms.presence,
         m.team_a_id AS teamAId, m.team_b_id AS teamBId, m.roquette_side AS roquetteSide,
         m.score_a AS scoreA, m.score_b AS scoreB,
         m.original_score_a AS originalScoreA, m.original_score_b AS originalScoreB,
         m.forfeiting_team_id AS forfeitingTeamId, sf.team_id AS generalForfeiterId,
         COALESCE(goalTotals.cscGoals, 0) AS cscGoals,
         COALESCE(goalTotals.otherPlayerGoals, 0) AS otherPlayerGoals
       FROM player_match_stats pms
       JOIN matches m ON m.id = pms.match_id
       LEFT JOIN season_team_forfeits sf
         ON sf.season_id = m.season_id AND sf.team_id = m.forfeiting_team_id
       LEFT JOIN (
         SELECT match_id,
           SUM(CASE WHEN player_id = 'player-csc' THEN goals ELSE 0 END) AS cscGoals,
           SUM(CASE WHEN player_id <> 'player-csc' THEN goals ELSE 0 END) AS otherPlayerGoals
         FROM player_match_stats
         GROUP BY match_id
       ) goalTotals ON goalTotals.match_id = m.id
       WHERE pms.player_id = ? AND pms.presence = 1
         AND (m.team_a_id = 'team-roquette' OR m.team_b_id = 'team-roquette'
           OR (m.match_type = 'cup' AND m.roquette_side IN ('A', 'B')))
       ORDER BY m.match_date, m.id`
    ).all(goalkeeperPlayer.id)),
    appearances: goalkeeperPlayer.appearances,
    goals: goalkeeperPlayer.goals,
    assists: goalkeeperPlayer.assists,
  } : null;

  const hasAggregateOnlySeasons = Boolean(db.prepare(
    "SELECT 1 FROM season_team_totals WHERE team_id = 'team-roquette' LIMIT 1"
  ).get());
  const standings = calculatePlayerStatisticsByStatus(players, totalMatches);
  return {
    totalMatches,
    currentSeasonLabel,
    hasAggregateOnlySeasons,
    activeStandings: standings.active,
    retiredStandings: standings.retired,
    rookieRanking,
    goalkeeperStatistics,
  };
}
