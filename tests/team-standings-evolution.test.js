import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("public team standings expose cumulative ranks for every scheduled round", () => {
  const directory = mkdtempSync(join(tmpdir(), "team-roquette-standings-evolution-"));
  const databasePath = join(directory, "standings-evolution.sqlite");
  const script = `
    import assert from 'node:assert/strict';
    import { join } from 'node:path';
    import { pathToFileURL } from 'node:url';
    const root = process.cwd();
    const { getDatabase } = await import(pathToFileURL(join(root, 'src/lib/db.js')));
    const db = getDatabase();
    const now = new Date().toISOString();
    db.prepare('INSERT INTO seasons (id, label, division, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .run('season-evolution', '2025-2026', 'Division 1', now, now);
    const insertTeam = db.prepare('INSERT INTO teams (id, name, is_roquette, forfait_general) VALUES (?, ?, ?, 0)');
    insertTeam.run('alpha', 'Alpha', 0);
    insertTeam.run('bravo', 'Bravo', 0);
    insertTeam.run('charlie', 'Charlie', 0);
    insertTeam.run('delta', 'Delta', 0);
    const insertSeasonTeam = db.prepare('INSERT INTO season_teams (season_id, team_id) VALUES (?, ?)');
    for (const id of ['team-roquette', 'bravo', 'charlie', 'delta']) insertSeasonTeam.run('season-evolution', id);
    const insertRound = db.prepare('INSERT INTO rounds (id, season_id, round_number) VALUES (?, ?, ?)');
    for (let number = 1; number <= 4; number += 1) insertRound.run('r' + number, 'season-evolution', number);
    const insertMatch = db.prepare("INSERT INTO matches (id, season_id, round_id, match_type, slot_number, team_a_id, team_b_id, score_a, score_b, status, created_at, updated_at) VALUES (?, 'season-evolution', ?, 'regular', ?, ?, ?, ?, ?, ?, ?, ?)");
    function match(id, round, slot, teamA, teamB, scoreA, scoreB, status = 'terminé') {
      insertMatch.run(id, 'r' + round, slot, teamA, teamB, scoreA, scoreB, status, now, now);
    }
    match('r1-a', 1, 1, 'team-roquette', 'bravo', 1, 0);
    match('r1-b', 1, 2, 'charlie', 'delta', 2, 0);
    match('r2-pending', 2, 1, 'team-roquette', 'charlie', null, null, 'à venir');
    match('r2-played', 2, 2, 'bravo', 'delta', 1, 0);
    match('r3-a', 3, 1, 'team-roquette', 'delta', 3, 0);
    match('r3-b', 3, 2, 'bravo', 'charlie', 1, 0);

    const { getPublicTeamStandings } = await import(pathToFileURL(join(root, 'src/lib/standings.js')));
    const data = getPublicTeamStandings('season-evolution');
    assert.equal(data.totalScheduledMatches, 4);
    assert.deepEqual(data.standingsEvolution.map(day => day.roundNumber), [1, 2, 3, 4]);
    assert.deepEqual(data.standingsEvolution.map(day => day.standings.map(({ teamName, rank, points }) => [teamName, rank, points])), [
      [['Charlie', 1, 4], ['Team Roquette', 2, 4], ['Bravo', 3, 1], ['Delta', 4, 1]],
      [['Bravo', 1, 5], ['Charlie', 2, 4], ['Team Roquette', 3, 4], ['Delta', 4, 2]],
      [['Bravo', 1, 9], ['Team Roquette', 2, 8], ['Charlie', 3, 5], ['Delta', 4, 3]],
      [['Bravo', 1, 9], ['Team Roquette', 2, 8], ['Charlie', 3, 5], ['Delta', 4, 3]],
    ]);
    console.log('team standings evolution query OK');
  `;
  try {
    const result = spawnSync(process.execPath, ["--conditions=react-server", "--input-type=module", "-e", script], {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_PATH: databasePath },
      encoding: "utf8",
      timeout: 30000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
    assert.match(result.stdout, /team standings evolution query OK/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
