import test from "node:test";
import assert from "node:assert/strict";
import { buildRegularCalendarSlots, calculateRookieRanking, calculateGoalkeeperStatistics, calculatePlayerStatistics, calculatePlayerStatisticsByStatus, calculateTopCareerPlayers, calculateTeamHistoryInsights, calculateTeamRoquetteSeasonStatistics, calculateTeamStandings, calculateTeamStandingsEvolution, applyTeamPenalties, REGULAR_SEASON_ROUNDS, MATCHES_PER_ROUND, toPlayerDisplayName, validateCupMatchInput, validateJerseyNumber, validateMatchPlayerStatsInput, validatePlayerInput, validateRegularMatchInput, validateSeasonHistoricalTotalsInput, validateSeasonInput, validateTeamName, validateTeamPenaltyInput } from "../src/lib/business.js";

test("season label and division are validated", () => {
  assert.equal(validateSeasonInput({ label: "2025-2026", division: "Division 2" }).ok, true);
  assert.equal(validateSeasonInput({ label: "2025-2027", division: "Division 2" }).ok, true);
  assert.equal(validateSeasonInput({ label: "2025/2026", division: "Division 2" }).ok, false);
  assert.equal(validateSeasonInput({ label: "2025-2026", division: "  " }).ok, false);
  assert.deepEqual(validateSeasonInput({ label: "2017-2018", division: "5A", historicalOnly: true }), {
    ok: true, value: { label: "2017-2018", division: "5A", historicalOnly: true, promotedCount: 5, relegatedCount: 5 },
  });
  assert.deepEqual(validateSeasonInput({ label: "2025-2026", division: "D1", promotedCount: 2, relegatedCount: 4 }).value, {
    label: "2025-2026", division: "D1", historicalOnly: false, promotedCount: 2, relegatedCount: 4,
  });
  for (const value of [-1, 1.5, 27, "2", null]) {
    assert.equal(validateSeasonInput({ label: "2025-2026", division: "D1", promotedCount: value }).ok, false);
  }
  assert.equal(validateSeasonInput({ label: "2017-2018", division: "5A", historicalOnly: "yes" }).ok, false);
});

test("season calendar creates exactly 26 rounds with seven empty matches each", () => {
  const rounds = buildRegularCalendarSlots("season-test");
  assert.equal(rounds.length, REGULAR_SEASON_ROUNDS);
  assert.ok(rounds.every((round, index) => round.roundNumber === index + 1));
  assert.ok(rounds.every((round) => round.matches.length === MATCHES_PER_ROUND));
  assert.equal(rounds.flatMap((round) => round.matches).length, 182);
  assert.ok(rounds.flatMap((round) => round.matches).every((match) => match.teamAId === null && match.teamBId === null && match.scoreA === null && match.scoreB === null));
});

test("historical season totals validate match-independent team and player aggregates", () => {
  const input = {
    team: { matchesPlayed: 23, wins: 7, draws: 2, losses: 14, forfeits: 0, goalsFor: 45, goalsAgainst: 71, points: 46 },
    players: [{ playerId: "player-a", appearances: 7, goals: 3, mom: 0 }],
  };
  assert.deepEqual(validateSeasonHistoricalTotalsInput(input), {
    ok: true,
    value: {
      team: input.team,
      players: [{ playerId: "player-a", appearances: 7, goals: 3, assists: 0, mom: 0, refereePayments: 0 }],
    },
  });
  assert.equal(validateSeasonHistoricalTotalsInput({ ...input, team: { ...input.team, matchesPlayed: 22 } }).ok, false);
  assert.equal(validateSeasonHistoricalTotalsInput({ ...input, players: [{ ...input.players[0], goals: -1 }] }).ok, false);
  assert.equal(validateSeasonHistoricalTotalsInput({ ...input, players: [input.players[0], input.players[0]] }).ok, false);
});

test("team names are required and trimmed", () => {
  assert.deepEqual(validateTeamName({ name: "  FC Exemple  " }), { ok: true, value: { name: "FC Exemple" } });
  assert.equal(validateTeamName({ name: " " }).ok, false);
  assert.equal(validateTeamName({ name: "x".repeat(101) }).ok, false);
});

test("player fields are trimmed and default to active", () => {
  assert.deepEqual(validatePlayerInput({ firstName: "  Alice ", lastName: " Martin  " }), {
    ok: true,
    value: { firstName: "Alice", lastName: "M", status: "actif" },
  });
  assert.deepEqual(validatePlayerInput({ firstName: "Élodie", lastName: " e\u0301tienne " }).value, {
    firstName: "Élodie", lastName: "E\u0301", status: "actif",
  });
  assert.equal(validatePlayerInput({ firstName: "Alice", lastName: "Martin", status: "inconnu" }).ok, false);
  assert.equal(validatePlayerInput({ firstName: " ", lastName: "Martin" }).ok, false);
  assert.equal(validatePlayerInput({ firstName: "Alice", lastName: " " }).ok, false);
});

test("jersey number is optional, trimmed and bounded", () => {
  assert.deepEqual(validateJerseyNumber(" 07 "), { ok: true, value: "07" });
  assert.deepEqual(validateJerseyNumber(""), { ok: true, value: null });
  assert.equal(validateJerseyNumber("12345678901").ok, false);
});

test("regular matches validate teams, date, status and integer scores", () => {
  const completed = validateRegularMatchInput({ teamA: "Team Roquette", teamB: "FC Exemple", matchDate: "2026-10-12", status: "terminé", scoreA: "4", scoreB: "3" });
  assert.equal(completed.ok, true);
  assert.deepEqual(completed.value, { teamA: "Team Roquette", teamB: "FC Exemple", matchDate: "2026-10-12", status: "terminé", scoreA: 4, scoreB: 3, forfeitingSide: null });
  assert.equal(validateRegularMatchInput({ teamA: "Même équipe", teamB: "même équipe", matchDate: "2026-10-12" }).ok, false);
  assert.equal(validateRegularMatchInput({ teamA: "A", teamB: "B", matchDate: "2026-02-30", status: "terminé", scoreA: 1, scoreB: 0 }).ok, false);
  assert.equal(validateRegularMatchInput({ teamA: "A", teamB: "B", matchDate: "2026-10-12", status: "terminé", scoreA: 1.5, scoreB: 0 }).ok, false);
  assert.equal(validateRegularMatchInput({ teamA: "A", teamB: "B", matchDate: "2026-10-12", status: "terminé", scoreA: 1 }).ok, false);
  assert.equal(validateRegularMatchInput({ teamA: "A", teamB: "B", matchDate: "2026-10-12", status: "forfait" }).ok, false);
});

test("team standings apply points, forfeit counters, canceled-match exclusion and tie-break order", () => {
  const teams = [
    { id: "tr", name: "Team Roquette", isRoquette: true },
    { id: "alpha", name: "Alpha" },
    { id: "beta", name: "Beta" },
    { id: "zulu", name: "Zulu" },
  ];
  const matches = [
    { roundNumber: 1, teamAId: "tr", teamBId: "alpha", scoreA: 3, scoreB: 1, status: "terminé" },
    { roundNumber: 2, teamAId: "tr", teamBId: "beta", scoreA: 2, scoreB: 2, status: "terminé" },
    { roundNumber: 3, teamAId: "tr", teamBId: "zulu", scoreA: 0, scoreB: 1, status: "terminé" },
    { roundNumber: 4, teamAId: "tr", teamBId: "beta", scoreA: 0, scoreB: 3, status: "forfait", forfeitingTeamId: "tr" },
    { roundNumber: 5, teamAId: "alpha", teamBId: "zulu", scoreA: 5, scoreB: 0, status: "annulé" },
    { roundNumber: 6, teamAId: "tr", teamBId: "alpha", scoreA: null, scoreB: null, status: "à venir" },
  ];
  const standings = calculateTeamStandings(teams, matches);
  assert.deepEqual(standings.map((row) => row.teamName), ["Team Roquette", "Beta", "Zulu", "Alpha"]);
  assert.deepEqual(standings[0], {
    teamId: "tr", teamName: "Team Roquette", isRoquette: true,
    roundsPlayed: 4, wins: 1, draws: 1, losses: 2, forfeits: 1,
    goalsFor: 5, goalsAgainst: 7, goalDifference: -2, points: 7,
  });
  assert.equal(standings[1].points, 6);
  assert.equal(standings[1].forfeits, 0);
  assert.equal(standings[3].points, 1);
});

test("team standings evolution records positions for every round using results available by then", () => {
  const teams = [
    { id: "a", name: "Alpha", isRoquette: true },
    { id: "b", name: "Bravo" },
    { id: "c", name: "Charlie" },
    { id: "d", name: "Delta" },
  ];
  const matches = [
    { roundNumber: 1, teamAId: "a", teamBId: "b", scoreA: 1, scoreB: 0, status: "terminé" },
    { roundNumber: 1, teamAId: "c", teamBId: "d", scoreA: 2, scoreB: 0, status: "terminé" },
    { roundNumber: 2, teamAId: "a", teamBId: "c", scoreA: null, scoreB: null, status: "à venir" },
    { roundNumber: 2, teamAId: "b", teamBId: "d", scoreA: 1, scoreB: 0, status: "terminé" },
    { roundNumber: 3, teamAId: "a", teamBId: "d", scoreA: 3, scoreB: 0, status: "terminé" },
    { roundNumber: 3, teamAId: "b", teamBId: "c", scoreA: 1, scoreB: 0, status: "terminé" },
  ];

  const evolution = calculateTeamStandingsEvolution(teams, matches);
  assert.deepEqual(evolution.map((day) => day.roundNumber), [1, 2, 3]);
  assert.deepEqual(evolution.map((day) => day.standings.map(({ teamName, rank, points }) => [teamName, rank, points])), [
    [["Charlie", 1, 4], ["Alpha", 2, 4], ["Bravo", 3, 1], ["Delta", 4, 1]],
    [["Bravo", 1, 5], ["Charlie", 2, 4], ["Alpha", 3, 4], ["Delta", 4, 2]],
    [["Bravo", 1, 9], ["Alpha", 2, 8], ["Charlie", 3, 5], ["Delta", 4, 3]],
  ]);
});

test("team penalties validate manual point deductions and reorder standings by adjusted points", () => {
  assert.deepEqual(validateTeamPenaltyInput({ seasonId: " season-a ", teamId: " team-a ", penaltyPoints: 3 }), {
    ok: true, value: { seasonId: "season-a", teamId: "team-a", penaltyPoints: 3 },
  });
  for (const penaltyPoints of [-1, 1.5, "2", null, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(validateTeamPenaltyInput({ seasonId: "season-a", teamId: "team-a", penaltyPoints }).ok, false);
  }
  assert.equal(validateTeamPenaltyInput({ seasonId: "", teamId: "team-a", penaltyPoints: 0 }).ok, false);

  const adjusted = applyTeamPenalties([
    { teamId: "a", teamName: "Alpha", points: 8, goalDifference: 8, goalsFor: 12 },
    { teamId: "b", teamName: "Bravo", points: 6, goalDifference: 0, goalsFor: 4 },
    { teamId: "c", teamName: "Charlie", points: 5, goalDifference: 10, goalsFor: 13 },
    { teamId: "d", teamName: "Delta", points: 1, goalDifference: -2, goalsFor: 2 },
  ], new Map([["a", 4], ["c", 1], ["d", 3]]));
  assert.deepEqual(adjusted.map(({ teamName, penaltyPoints, points }) => ({ teamName, penaltyPoints, points })), [
    { teamName: "Bravo", penaltyPoints: 0, points: 6 },
    { teamName: "Charlie", penaltyPoints: 1, points: 4 },
    { teamName: "Alpha", penaltyPoints: 4, points: 4 },
    { teamName: "Delta", penaltyPoints: 3, points: -2 },
  ]);
});

test("general forfeiter gets the documented fixed row while its opponents are awarded wins", () => {
  const teams = [
    { id: "tr", name: "Team Roquette", isRoquette: true },
    { id: "general", name: "Forfait Général", forfaitGeneral: true },
    { id: "fc", name: "FC Exemple" },
  ];
  const standings = calculateTeamStandings(teams, [
    { roundNumber: 1, teamAId: "general", teamBId: "tr", scoreA: 1, scoreB: 2, status: "terminé" },
    { roundNumber: 2, teamAId: "general", teamBId: "fc", scoreA: null, scoreB: null, status: "à venir" },
    { roundNumber: 3, teamAId: "general", teamBId: "fc", scoreA: null, scoreB: null, status: "annulé" },
  ]);
  const general = standings.find((row) => row.teamId === "general");
  assert.deepEqual({ roundsPlayed: general.roundsPlayed, wins: general.wins, draws: general.draws, losses: general.losses, forfeits: general.forfeits, goalsFor: general.goalsFor, goalsAgainst: general.goalsAgainst, goalDifference: general.goalDifference, points: general.points }, {
    roundsPlayed: 26, wins: 0, draws: 0, losses: 26, forfeits: 26, goalsFor: 0, goalsAgainst: 78, goalDifference: -78, points: 0,
  });
  const teamRoquette = standings.find((row) => row.teamId === "tr");
  assert.equal(teamRoquette.wins, 1);
  assert.equal(teamRoquette.goalsFor, 2);
  assert.equal(teamRoquette.goalsAgainst, 1);
  const fc = standings.find((row) => row.teamId === "fc");
  assert.equal(fc.wins, 1);
  assert.equal(fc.goalsFor, 3);
  assert.equal(fc.goalsAgainst, 0);
});

test("cup match inputs require an opponent, phase, date, valid status and complete scores", () => {
  assert.deepEqual(validateCupMatchInput({ opponentName: "FC Coupe", phase: "Demi-finale", matchDate: "2026-10-20" }), {
    ok: true, value: { opponentName: "FC Coupe", phase: "Demi-finale", matchDate: "2026-10-20", status: "à venir", scoreA: null, scoreB: null, forfeitingSide: null },
  });
  assert.equal(validateCupMatchInput({ opponentName: "Team Roquette", phase: "Finale", matchDate: "2026-10-20" }).ok, false);
  assert.equal(validateCupMatchInput({ opponentName: "FC Coupe", phase: "", matchDate: "2026-10-20" }).ok, false);
  assert.equal(validateCupMatchInput({ opponentName: "FC Coupe", phase: "Finale", matchDate: "2026-02-30" }).ok, false);
  assert.equal(validateCupMatchInput({ opponentName: "FC Coupe", phase: "Finale", matchDate: "2026-10-20", status: "terminé", scoreA: 2 }).ok, false);
  assert.equal(validateCupMatchInput({ opponentName: "FC Coupe", phase: "Finale", matchDate: "2026-10-20", status: "forfait", forfeitingSide: "B" }).ok, true);
});

test("match player statistics enforce presence for assists and allow multiple referee payers, including absent payers", () => {
  const accepted = validateMatchPlayerStatsInput({ players: [
    { playerId: "player-a", presence: true, goals: 3, assists: 1, refereePayment: true, mom: true },
    { playerId: "player-b", presence: true, goals: 0, assists: 0, refereePayment: false, mom: true },
    { playerId: "player-csc", presence: false, goals: 2, assists: 0, refereePayment: false, mom: false },
  ] });
  assert.equal(accepted.ok, true);
  assert.equal(validateMatchPlayerStatsInput({ players: [{ playerId: "p", presence: false, goals: 0, assists: 1, refereePayment: false, mom: false }] }).ok, false);
  assert.equal(validateMatchPlayerStatsInput({ players: [{ playerId: "p", presence: false, goals: 0, assists: 0, refereePayment: true, mom: false }] }).ok, true);
  assert.equal(validateMatchPlayerStatsInput({ players: [
    { playerId: "p1", presence: true, goals: 0, assists: 0, refereePayment: true, mom: false },
    { playerId: "p2", presence: true, goals: 0, assists: 0, refereePayment: true, mom: false },
  ] }).ok, true);
  assert.equal(validateMatchPlayerStatsInput({ players: [{ playerId: "p", presence: true, goals: -1, assists: 0, refereePayment: false, mom: false }] }).ok, false);
});

test("general-forfeit standings preserve original Team Roquette goals after the displayed score is rewritten", () => {
  const teams = [
    { id: "tr", name: "Team Roquette", isRoquette: true },
    { id: "general", name: "Forfait Général", forfaitGeneral: true },
  ];
  const [roquette] = calculateTeamStandings(teams, [
    { roundNumber: 1, teamAId: "tr", teamBId: "general", scoreA: 3, scoreB: 0,
      originalScoreA: 1, originalScoreB: 2, status: "forfait", forfeitingTeamId: "general" },
  ]);
  assert.equal(roquette.wins, 1);
  assert.equal(roquette.points, 4);
  assert.equal(roquette.goalsFor, 1);
  assert.equal(roquette.goalsAgainst, 2);
});

test("player statistics calculate career averages and percentages and follow the documented ranking order", () => {
  const rows = calculatePlayerStatistics([
    { firstName: "Alice", lastName: "Martin", appearances: 5, winAppearances: 4, goals: 4, assists: 2, mom: 1, wins: 3 },
    { firstName: "Bernard", lastName: "Dupont", appearances: 5, winAppearances: 5, goals: 4, assists: 3, mom: 1, wins: 4 },
    { firstName: "Camille", lastName: "Durand", appearances: 2, winAppearances: 2, goals: 4, assists: 3, mom: 1, wins: 0 },
    { firstName: "Dany", lastName: "Petit", appearances: 0, winAppearances: 0, goals: 0, assists: 0, mom: 0, wins: 0 },
  ], 10);
  assert.deepEqual(rows.map((row) => row.player), ["Bernard D.", "Camille D.", "Alice M.", "Dany P."]);
  assert.deepEqual({ goalsPerAppearance: rows[0].goalsPerAppearance, assistsPerAppearance: rows[0].assistsPerAppearance,
    winPercentage: rows[0].winPercentage, appearancePercentage: rows[0].appearancePercentage },
  { goalsPerAppearance: 0.8, assistsPerAppearance: 0.6, winPercentage: 80, appearancePercentage: 50 });
  assert.equal(rows.find((row) => row.player === "Alice M.").winPercentage, 75);
  assert.equal(rows[3].winPercentage, null);
  assert.equal(rows[3].appearancePercentage, 0);
  assert.equal(calculatePlayerStatistics([
    { firstName: "Vieux", lastName: "Record", appearances: 8, winAppearances: 0, goals: 0, assists: 0, mom: 0, wins: 0 },
  ], 23)[0].winPercentage, null);
  assert.equal(calculatePlayerStatistics([
    { firstName: "Eli", lastName: "Inconnu", appearances: 2, winAppearances: 2, goals: 0, assists: 0, mom: 0, wins: null },
  ], 23)[0].winPercentage, null);
});

test("career player statistics are split by current active or retired status", () => {
  const result = calculatePlayerStatisticsByStatus([
    { firstName: "Alice", lastName: "Active", status: "actif", appearances: 4, winAppearances: 3, goals: 3, assists: 2, mom: 1, wins: 2 },
    { firstName: "Rita", lastName: "Retired", status: "retraité", appearances: 6, winAppearances: 5, goals: 5, assists: 1, mom: 0, wins: 3 },
    { firstName: "Alan", lastName: "Active", status: "actif", appearances: 2, winAppearances: 2, goals: 1, assists: 0, mom: 0, wins: 1 },
  ], 10);
  assert.deepEqual(result.active.map((player) => player.player), ["Alice A.", "Alan A."]);
  assert.deepEqual(result.retired.map((player) => player.player), ["Rita R."]);
});

test("career player leader lists select the top three by each metric with stable tie ordering", () => {
  const players = [
    { firstName: "Sam", lastName: "Zed", goals: 12, assists: 2 },
    { firstName: "Lee", lastName: "Alpha", goals: 12, assists: 8 },
    { firstName: "Jo", lastName: "Bravo", goals: 10, assists: 8 },
    { firstName: "Bea", lastName: "Charlie", goals: 8, assists: 6 },
    { firstName: "Zero", lastName: "NoStat", goals: 0, assists: 0 },
  ];
  assert.deepEqual(calculateTopCareerPlayers(players, "goals"), [
    { player: "Lee A.", value: 12 }, { player: "Sam Z.", value: 12 }, { player: "Jo B.", value: 10 },
  ]);
  assert.deepEqual(calculateTopCareerPlayers(players, "assists"), [
    { player: "Lee A.", value: 8 }, { player: "Jo B.", value: 8 }, { player: "Bea C.", value: 6 },
  ]);
});

test("rookie rankings use each player's first ten chronological participations and include ties", () => {
  const appearances = [];
  const addPlayerMatches = (playerId, firstName, lastName, count, goalsAtIndex, status = "actif") => {
    for (let index = 0; index < count; index += 1) {
      const isLaterSeason = index >= 5;
      const year = index >= 10 ? "2025" : isLaterSeason ? "2024" : "2023";
      appearances.push({
        playerId, firstName, lastName, presence: 1, status,
        goals: goalsAtIndex(index),
        seasonLabel: index >= 10 ? "2025-2026" : isLaterSeason ? "2024-2025" : "2023-2024",
        matchDate: `${year}-${String((index % 5) + 1).padStart(2, "0")}-01`,
        matchId: `${playerId}-${String(index).padStart(2, "0")}`,
      });
    }
  };
  addPlayerMatches("alice", "Alice", "Alpha", 11, (index) => index === 10 ? 100 : 1);
  addPlayerMatches("bea", "Bea", "Bravo", 10, () => 2);
  addPlayerMatches("cara", "Cara", "Charlie", 9, () => 5, "retraité");
  addPlayerMatches("dara", "Dara", "Delta", 10, () => 2);
  for (const [playerId, firstName, lastName, goals] of [
    ["eli", "Eli", "Echo", 18], ["fay", "Fay", "Foxtrot", 17], ["guy", "Guy", "Golf", 16],
    ["hal", "Hal", "Hotel", 15], ["ivy", "Ivy", "India", 14], ["jay", "Jay", "Juliet", 13],
    ["kay", "Kay", "Kilo", 12], ["leo", "Leo", "Lima", 11],
  ]) addPlayerMatches(playerId, firstName, lastName, 10, (index) => index === 0 ? goals : 0);
  addPlayerMatches("mia", "Mia", "Progress", 4, () => 8, "actif");
  addPlayerMatches("rita", "Rita", "Retired", 4, () => 50, "retraité");

  const ranking = calculateRookieRanking(appearances.reverse());
  assert.equal(ranking.length, 10);
  assert.deepEqual(ranking.slice(0, 3), [
    { rank: 1, player: "Mia P.", goals: 32, matchesToReachGoals: 4, appearances: 4, arrivalSeason: "2023-2024", inProgress: true },
    { rank: 2, player: "Bea B.", goals: 20, matchesToReachGoals: 10, appearances: 10, arrivalSeason: "2023-2024", inProgress: false },
    { rank: 3, player: "Dara D.", goals: 20, matchesToReachGoals: 10, appearances: 10, arrivalSeason: "2023-2024", inProgress: false },
  ]);
  assert.deepEqual(ranking.at(-1), { rank: 10, player: "Kay K.", goals: 12, matchesToReachGoals: 1, appearances: 10, arrivalSeason: "2023-2024", inProgress: false });
  assert.deepEqual(calculateRookieRanking([
    { playerId: "zero-active", firstName: "Noa", lastName: "Novice", status: "actif", presence: 1, goals: 0, seasonLabel: "2025-2026", matchDate: "2025-08-01", matchId: "zero-active-1" },
    { playerId: "zero-retired", firstName: "Oli", lastName: "Retired", status: "retraité", presence: 1, goals: 9, seasonLabel: "2025-2026", matchDate: "2025-08-01", matchId: "zero-retired-1" },
  ]), [
    { rank: 1, player: "Noa N.", goals: 0, matchesToReachGoals: null, appearances: 1, arrivalSeason: "2025-2026", inProgress: true },
  ]);
});

test("rookie ties are broken by the number of appearances needed to reach their goal total", () => {
  const appearances = [];
  for (let index = 0; index < 10; index += 1) appearances.push({
    playerId: "slow-scorer", firstName: "Slow", lastName: "Alpha", status: "retraité", presence: 1,
    goals: index === 9 ? 4 : 0, seasonLabel: "2025-2026", matchDate: `2025-08-${String(index + 1).padStart(2, "0")}`,
    matchId: `slow-${index}`,
  });
  for (let index = 0; index < 4; index += 1) appearances.push({
    playerId: "fast-scorer", firstName: "Fast", lastName: "Zulu", status: "actif", presence: 1,
    goals: index === 3 ? 4 : 0, seasonLabel: "2025-2026", matchDate: `2025-08-${String(index + 1).padStart(2, "0")}`,
    matchId: `fast-${index}`,
  });

  assert.deepEqual(calculateRookieRanking(appearances).map(({ player, goals, matchesToReachGoals }) => ({
    player, goals, matchesToReachGoals,
  })), [
    { player: "Fast Z.", goals: 4, matchesToReachGoals: 4 },
    { player: "Slow A.", goals: 4, matchesToReachGoals: 10 },
  ]);
});

test("Team Roquette season statistics combine regular and cup matches and apply general-forfeit rules", () => {
  const statistics = calculateTeamRoquetteSeasonStatistics([
    { matchType: "regular", teamAId: "team-roquette", teamBId: "alpha", scoreA: 2, scoreB: 1, status: "terminé" },
    { matchType: "cup", roquetteSide: "A", scoreA: 1, scoreB: 1, status: "terminé" },
    { matchType: "regular", roquetteSide: "B", scoreA: 4, scoreB: 2, status: "terminé" },
    { matchType: "regular", roquetteSide: "A", scoreA: 0, scoreB: 3, status: "forfait", forfeitingTeamId: "team-roquette" },
    { matchType: "cup", roquetteSide: "A", scoreA: 3, scoreB: 0, status: "forfait", forfeitingTeamId: "opponent" },
    { matchType: "regular", roquetteSide: "A", scoreA: 3, scoreB: 0, status: "annulé" },
    { matchType: "regular", roquetteSide: "A", scoreA: null, scoreB: null, status: "à venir" },
    { matchType: "cup", roquetteSide: "B", scoreA: null, scoreB: null, status: "à venir" },
    { matchType: "regular", roquetteSide: "B", scoreA: 3, scoreB: 0, originalScoreA: 4, originalScoreB: 1,
      status: "forfait", forfeitingTeamId: "general", generalForfeiterId: "general" },
    { matchType: "regular", roquetteSide: "A", scoreA: 3, scoreB: 0, originalScoreA: null, originalScoreB: null,
      status: "forfait", forfeitingTeamId: "general", generalForfeiterId: "general", cscGoals: 3, otherPlayerGoals: 0 },
    { matchType: "regular", roquetteSide: "A", scoreA: 3, scoreB: 0, status: "forfait", forfeitingTeamId: "general",
      generalForfeiterId: "general", cscGoals: 2, otherPlayerGoals: 0 },
    { matchType: "cup", roquetteSide: "A", scoreA: 3, scoreB: 0, status: "forfait", forfeitingTeamId: "general",
      generalForfeiterId: "general", cscGoals: 3, otherPlayerGoals: 1 },
    { matchType: "regular", roquetteSide: "A", scoreA: 0, scoreB: 3, status: "forfait", forfeitingTeamId: "team-roquette",
      generalForfeiterId: "team-roquette", cscGoals: 0, otherPlayerGoals: 0 },
  ]);
  assert.deepEqual(statistics, {
    matchCount: 7, goalsFor: 12, goalsAgainst: 13, points: 13,
    wins: 4, draws: 1, losses: 2, forfeits: 1,
  });
});

test("goalkeeper statistics use Maxime's appearances and exclude administrative forfeits", () => {
  const match = (matchId, extra = {}) => ({
    matchId, matchType: "regular", status: "terminé", presence: 1,
    teamAId: "team-roquette", teamBId: "opponent", scoreA: 1, scoreB: 0, ...extra,
  });
  const statistics = calculateGoalkeeperStatistics([
    match("regular-clean"),
    match("regular-conceded", { scoreA: 0, scoreB: 2 }),
    match("cup-clean", { matchType: "cup", teamAId: null, teamBId: null, roquetteSide: "B", scoreA: 0, scoreB: 2 }),
    match("played-general-forfeit", { status: "forfait", scoreA: 3, scoreB: 0, originalScoreA: 1, originalScoreB: 0,
      forfeitingTeamId: "opponent", generalForfeiterId: "opponent" }),
    match("administrative-forfeit", { status: "forfait", scoreA: 3, scoreB: 0, forfeitingTeamId: "opponent" }),
    match("pending-general-forfeit", { status: "forfait", scoreA: 3, scoreB: 0, forfeitingTeamId: "opponent",
      generalForfeiterId: "opponent", cscGoals: 3, otherPlayerGoals: 0 }),
    match("not-present", { presence: 0, scoreA: 5, scoreB: 0 }),
  ]);

  assert.deepEqual(statistics, { matchCount: 4, cleanSheets: 3, goalsAgainst: 2, goalsAgainstPerMatch: 0.5 });
});

test("team history insights split competitions and find score records and longest streaks", () => {
  const regular = (matchId, matchDate, scoreA, scoreB, extra = {}) => ({
    matchId, matchDate, seasonLabel: "2025-2026", matchType: "regular", teamAId: "team-roquette",
    teamBId: "opponent", opponentName: "FC Exemple", scoreA, scoreB, status: "terminé", ...extra,
  });
  const cup = (matchId, matchDate, scoreA, scoreB, extra = {}) => ({
    matchId, matchDate, seasonLabel: "2025-2026", matchType: "cup", roquetteSide: "A", cupPhase: "Finale",
    opponentName: "FC Coupe", scoreA, scoreB, status: "terminé", ...extra,
  });
  const insights = calculateTeamHistoryInsights([
    regular("r1", "2026-01-01", 3, 1),
    cup("c1", "2026-01-02", 2, 2),
    regular("r2", "2026-01-03", 1, 0),
    regular("r3", "2026-01-04", 2, 2),
    regular("r4", "2026-01-05", 4, 0),
    regular("r5", "2026-01-06", 0, 5),
    regular("r6", "2026-01-07", 5, 1),
    regular("r7", "2026-01-08", 0, 3, { status: "forfait", forfeitingTeamId: "team-roquette" }),
    cup("c2", "2026-01-09", 6, 0),
    regular("r8", "2026-01-10", 3, 0, {
      status: "forfait", originalScoreA: 1, originalScoreB: 4,
      forfeitingTeamId: "opponent", generalForfeiterId: "opponent",
    }),
    regular("r9", "2026-01-11", 0, 7),
    regular("cancelled", "2026-01-12", 50, 0, { status: "annulé" }),
    regular("upcoming", "2026-01-13", null, null, { status: "à venir" }),
  ]);

  assert.deepEqual(insights.competitions.regular, {
    matchCount: 9, wins: 5, draws: 1, losses: 3, forfeits: 1, goalsFor: 16, goalsAgainst: 23, points: 24,
  });
  assert.deepEqual(insights.competitions.cup, {
    matchCount: 2, wins: 1, draws: 1, losses: 0, forfeits: 0, goalsFor: 8, goalsAgainst: 2, points: null,
  });
  assert.deepEqual(
    [insights.records.biggestWin.goalsFor, insights.records.biggestWin.goalsAgainst, insights.records.biggestWin.opponentName],
    [6, 0, "FC Coupe"],
  );
  assert.deepEqual(
    [insights.records.biggestLoss.goalsFor, insights.records.biggestLoss.goalsAgainst],
    [0, 7],
  );
  assert.equal(insights.records.mostGoals.totalGoals, 7);
  assert.deepEqual(
    [insights.streaks.wins.matchCount, insights.streaks.wins.start.matchDate, insights.streaks.wins.end.matchDate],
    [2, "2026-01-09", "2026-01-10"],
  );
  assert.deepEqual(
    [insights.streaks.unbeaten.matchCount, insights.streaks.unbeaten.start.matchDate, insights.streaks.unbeaten.end.matchDate],
    [5, "2026-01-01", "2026-01-05"],
  );
});

test("team history longest losing streak includes forfeits and ends on a non-loss", () => {
  const insights = calculateTeamHistoryInsights([
    { matchId: "loss-before", matchDate: "2026-01-01", matchType: "regular", teamAId: "team-roquette", scoreA: 0, scoreB: 1, status: "terminé" },
    { matchId: "draw", matchDate: "2026-01-02", matchType: "regular", teamAId: "team-roquette", scoreA: 1, scoreB: 1, status: "terminé" },
    { matchId: "loss", matchDate: "2026-01-03", matchType: "regular", teamAId: "team-roquette", scoreA: 0, scoreB: 2, status: "terminé" },
    { matchId: "forfeit", matchDate: "2026-01-04", matchType: "cup", roquetteSide: "A", scoreA: 0, scoreB: 3, status: "forfait", forfeitingTeamId: "team-roquette" },
    { matchId: "win", matchDate: "2026-01-05", matchType: "regular", teamAId: "team-roquette", scoreA: 2, scoreB: 0, status: "terminé" },
  ]);

  assert.deepEqual(
    [insights.streaks.losses.matchCount, insights.streaks.losses.start.matchDate, insights.streaks.losses.end.matchDate],
    [2, "2026-01-03", "2026-01-04"],
  );
});

test("team clean sheets count played matches with no conceded goals and exclude administrative forfeits", () => {
  const insights = calculateTeamHistoryInsights([
    { matchId: "regular-clean", matchDate: "2026-01-01", matchType: "regular", teamAId: "team-roquette", teamBId: "opponent", scoreA: 1, scoreB: 0, status: "terminé" },
    { matchId: "cup-clean", matchDate: "2026-01-02", matchType: "cup", roquetteSide: "A", scoreA: 2, scoreB: 0, status: "terminé" },
    { matchId: "draw-clean", matchDate: "2026-01-03", matchType: "regular", teamAId: "team-roquette", teamBId: "opponent", scoreA: 0, scoreB: 0, status: "terminé" },
    { matchId: "regular-forfeit-win", matchDate: "2026-01-04", matchType: "regular", teamAId: "team-roquette", teamBId: "opponent", scoreA: 3, scoreB: 0, status: "forfait", forfeitingTeamId: "opponent" },
    { matchId: "played-general-forfeit", matchDate: "2026-01-05", matchType: "regular", teamAId: "team-roquette", teamBId: "opponent", scoreA: 3, scoreB: 0,
      originalScoreA: 2, originalScoreB: 0, status: "forfait", forfeitingTeamId: "opponent", generalForfeiterId: "opponent" },
    { matchId: "pending-general-forfeit", matchDate: "2026-01-06", matchType: "regular", teamAId: "team-roquette", teamBId: "opponent", scoreA: 3, scoreB: 0,
      status: "forfait", forfeitingTeamId: "opponent", generalForfeiterId: "opponent", cscGoals: 3, otherPlayerGoals: 0 },
  ]);

  assert.equal(insights.cleanSheets, 4);
});

test("team history selects the most faced regular opponent never beaten as the black beast", () => {
  let day = 1;
  const match = (opponentId, opponentName, scoreA, scoreB, matchType = "regular") => ({
    matchId: `m${day}`,
    matchDate: `2026-01-${String(day++).padStart(2, "0")}`,
    matchType,
    teamAId: "team-roquette",
    teamBId: opponentId,
    opponentName,
    roquetteSide: "A",
    scoreA,
    scoreB,
    status: "terminé",
  });
  const fannyMatches = [[0, 1], [1, 1], [0, 2], [1, 3], [0, 1], [1, 2]]
    .map(([scoreA, scoreB]) => match("fanny-a", "Fanny club a", scoreA, scoreB));
  const dominiqueMatches = Array.from({ length: 4 }, () => match("dominique", "DOMINIQUE", 0, 2));
  const insights = calculateTeamHistoryInsights([
    ...fannyMatches,
    ...dominiqueMatches,
    match("beatable", "Équipe battue", 0, 1),
    match("beatable", "Équipe battue", 2, 0),
    match("fanny-cup", "Fanny club a", 5, 0, "cup"),
  ]);

  assert.deepEqual(insights.blackBeast, {
    opponentId: "fanny-a",
    opponentName: "Fanny club a",
    matchCount: 6,
    wins: 0,
    draws: 1,
    losses: 5,
    forfeits: 0,
  });
});

test("team history streaks use general-forfeit outcomes and break on indeterminate results", () => {
  const insights = calculateTeamHistoryInsights([
    { matchId: "one", matchDate: "2026-01-01", matchType: "regular", teamAId: "team-roquette", scoreA: 1, scoreB: 0, status: "terminé" },
    { matchId: "invalid-general", matchDate: "2026-01-02", matchType: "regular", roquetteSide: "A", scoreA: 3, scoreB: 0,
      status: "forfait", forfeitingTeamId: "opponent", generalForfeiterId: "opponent", cscGoals: 2, otherPlayerGoals: 0 },
    { matchId: "two", matchDate: "2026-01-03", matchType: "regular", teamAId: "team-roquette", scoreA: 1, scoreB: 0, status: "terminé" },
    { matchId: "unknown", matchDate: "2026-01-04", matchType: "regular", roquetteSide: "A", scoreA: 2, scoreB: 1, status: "forfait" },
    { matchId: "three", matchDate: "2026-01-05", matchType: "regular", teamAId: "team-roquette", scoreA: 1, scoreB: 0, status: "terminé" },
  ]);
  assert.equal(insights.competitions.regular.matchCount, 4);
  assert.equal(insights.streaks.wins.matchCount, 2);
  assert.equal(insights.streaks.unbeaten.matchCount, 2);
});

test("team history reports the unbeaten streak currently in progress", () => {
  const insights = calculateTeamHistoryInsights([
    { matchId: "win-one", matchDate: "2026-01-01", matchType: "regular", teamAId: "team-roquette", scoreA: 1, scoreB: 0, status: "terminé" },
    { matchId: "draw-one", matchDate: "2026-01-02", matchType: "cup", roquetteSide: "A", scoreA: 1, scoreB: 1, status: "terminé" },
    { matchId: "win-two", matchDate: "2026-01-03", matchType: "regular", teamAId: "team-roquette", scoreA: 2, scoreB: 0, status: "terminé" },
    { matchId: "loss", matchDate: "2026-01-04", matchType: "regular", teamAId: "team-roquette", scoreA: 0, scoreB: 1, status: "terminé" },
    { matchId: "draw-two", matchDate: "2026-01-05", matchType: "cup", roquetteSide: "A", scoreA: 0, scoreB: 0, status: "terminé" },
    { matchId: "win-three", matchDate: "2026-01-06", matchType: "regular", teamAId: "team-roquette", scoreA: 1, scoreB: 0, status: "terminé" },
  ]);

  assert.deepEqual(
    [insights.streaks.unbeaten.matchCount, insights.streaks.unbeaten.start.matchDate, insights.streaks.unbeaten.end.matchDate],
    [3, "2026-01-01", "2026-01-03"],
  );
  assert.deepEqual(
    [insights.streaks.currentUnbeaten.matchCount, insights.streaks.currentUnbeaten.start.matchDate, insights.streaks.currentUnbeaten.end.matchDate],
    [2, "2026-01-05", "2026-01-06"],
  );
});

test("public player identity uses the full first name and last-name initial", () => {
  assert.equal(toPlayerDisplayName("Jean-Pierre", "Dupont"), "Jean-Pierre D.");
  assert.equal(toPlayerDisplayName("Élodie", "d'Arcy"), "Élodie D.");
  assert.equal(toPlayerDisplayName("", "Roquette"), "R.");
  assert.equal(toPlayerDisplayName("", ""), "?");
});
