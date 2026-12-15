import "server-only";
import { getDatabase } from "./db.js";

function poissonDistribution(expectedGoals) {
  if (!Number.isFinite(expectedGoals) || expectedGoals < 0) return null;
  const maxGoals = Math.max(20, Math.ceil(expectedGoals + 10 * Math.sqrt(expectedGoals + 1) + 10));
  if (maxGoals > 1000) return null;

  const probabilities = [];
  let logFactorial = 0;
  for (let goals = 0; goals <= maxGoals; goals += 1) {
    if (goals > 1) logFactorial += Math.log(goals);
    const logProbability = expectedGoals === 0
      ? goals === 0 ? 0 : Number.NEGATIVE_INFINITY
      : -expectedGoals + goals * Math.log(expectedGoals) - logFactorial;
    probabilities.push(Math.exp(logProbability));
  }
  const total = probabilities.reduce((sum, probability) => sum + probability, 0);
  if (!(total > 0) || !Number.isFinite(total)) return null;
  return probabilities.map((probability) => probability / total);
}

function roundedPercentages(probabilities) {
  const percentages = probabilities.map((probability) => probability * 100);
  const rounded = percentages.map(Math.floor);
  let remaining = 100 - rounded.reduce((sum, percentage) => sum + percentage, 0);
  const order = percentages
    .map((percentage, index) => ({ index, remainder: percentage - rounded[index] }))
    .sort((a, b) => b.remainder - a.remainder)
    .map(({ index }) => index);
  for (let index = 0; index < remaining; index += 1) rounded[order[index % order.length]] += 1;
  return rounded;
}

function getMatchProbabilities(matchId, expectedStatus, beforeMatchDate = false) {
  if (typeof matchId !== "string" || !matchId || matchId.length > 100) return null;
  const db = getDatabase();
  const targetMatch = db.prepare(
    `SELECT season_id AS seasonId, team_a_id AS teamAId, team_b_id AS teamBId,
       match_date AS matchDate, status
     FROM matches WHERE id = ?`
  ).get(matchId);
  if (
    targetMatch?.status !== expectedStatus ||
    !targetMatch.teamAId || !targetMatch.teamBId || targetMatch.teamAId === targetMatch.teamBId ||
    (beforeMatchDate && (typeof targetMatch.matchDate !== "string" || !targetMatch.matchDate))
  ) return null;

  const cutoffDate = beforeMatchDate ? targetMatch.matchDate : null;
  const playedMatches = db.prepare(
    `SELECT team_a_id AS teamAId, team_b_id AS teamBId, score_a AS scoreA, score_b AS scoreB
     FROM matches
     WHERE season_id = ? AND match_type IN ('regular', 'cup') AND status = 'terminé'
       AND team_a_id IS NOT NULL AND team_b_id IS NOT NULL
       AND score_a IS NOT NULL AND score_b IS NOT NULL
       AND (? IS NULL OR match_date < ?)`
  ).all(targetMatch.seasonId, cutoffDate, cutoffDate);
  const teamStats = new Map();
  let totalGoals = 0;
  let matchCount = 0;
  const addAppearance = (teamId, goalsFor, goalsAgainst) => {
    const stats = teamStats.get(teamId) ?? { matches: 0, goalsFor: 0, goalsAgainst: 0 };
    stats.matches += 1;
    stats.goalsFor += goalsFor;
    stats.goalsAgainst += goalsAgainst;
    teamStats.set(teamId, stats);
  };

  for (const match of playedMatches) {
    const scoreA = Number(match.scoreA);
    const scoreB = Number(match.scoreB);
    if (!Number.isSafeInteger(scoreA) || scoreA < 0 || !Number.isSafeInteger(scoreB) || scoreB < 0) continue;
    addAppearance(match.teamAId, scoreA, scoreB);
    addAppearance(match.teamBId, scoreB, scoreA);
    totalGoals += scoreA + scoreB;
    matchCount += 1;
  }

  const teamAStats = teamStats.get(targetMatch.teamAId);
  const teamBStats = teamStats.get(targetMatch.teamBId);
  if (!matchCount || !teamAStats?.matches || !teamBStats?.matches) return null;

  const leagueAverageGoals = totalGoals / (2 * matchCount);
  const expectedGoalsA = leagueAverageGoals === 0
    ? 0
    : (teamAStats.goalsFor / teamAStats.matches) * (teamBStats.goalsAgainst / teamBStats.matches) / leagueAverageGoals;
  const expectedGoalsB = leagueAverageGoals === 0
    ? 0
    : (teamBStats.goalsFor / teamBStats.matches) * (teamAStats.goalsAgainst / teamAStats.matches) / leagueAverageGoals;
  const scoreProbabilitiesA = poissonDistribution(expectedGoalsA);
  const scoreProbabilitiesB = poissonDistribution(expectedGoalsB);
  if (!scoreProbabilitiesA || !scoreProbabilitiesB) return null;

  const outcomes = [0, 0, 0];
  for (let scoreA = 0; scoreA < scoreProbabilitiesA.length; scoreA += 1) {
    for (let scoreB = 0; scoreB < scoreProbabilitiesB.length; scoreB += 1) {
      const probability = scoreProbabilitiesA[scoreA] * scoreProbabilitiesB[scoreB];
      outcomes[scoreA > scoreB ? 0 : scoreA === scoreB ? 1 : 2] += probability;
    }
  }
  const totalProbability = outcomes.reduce((sum, probability) => sum + probability, 0);
  if (!(totalProbability > 0)) return null;
  const [teamAWinPercentage, drawPercentage, teamBWinPercentage] = roundedPercentages(
    outcomes.map((probability) => probability / totalProbability)
  );
  return { teamAWinPercentage, drawPercentage, teamBWinPercentage };
}

export function getUpcomingMatchProbabilities(matchId) {
  return getMatchProbabilities(matchId, "à venir");
}

export function getCompletedMatchProbabilities(matchId) {
  return getMatchProbabilities(matchId, "terminé", true);
}

