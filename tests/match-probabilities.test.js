import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("upcoming match probabilities use completed regular and cup scores and exclude forfeits", () => {
  const directory = mkdtempSync(join(tmpdir(), "team-roquette-match-probabilities-"));
  const databasePath = join(directory, "match-probabilities.sqlite");
  const script = `
    import assert from 'node:assert/strict';
    import { join } from 'node:path';
    import { pathToFileURL } from 'node:url';
    const root = process.cwd();
    const { getDatabase } = await import(pathToFileURL(join(root, 'src/lib/db.js')));
    const db = getDatabase();
    const now = new Date().toISOString();
    const insertSeason = db.prepare('INSERT INTO seasons (id, label, division, created_at, updated_at) VALUES (?, ?, ?, ?, ?)');
    insertSeason.run('probability-season', '2025-2026', 'Division 1', now, now);
    insertSeason.run('history-season', '2024-2025', 'Division 1', now, now);
    const insertTeam = db.prepare('INSERT INTO teams (id, name, is_roquette, forfait_general) VALUES (?, ?, 0, 0)');
    for (const [id, name] of [['alpha', 'Alpha'], ['beta', 'Beta'], ['gamma', 'Gamma'], ['delta', 'Delta']]) insertTeam.run(id, name);
    const insertMatch = db.prepare('INSERT INTO matches (id, season_id, match_type, team_a_id, team_b_id, score_a, score_b, status, match_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    function addMatch(id, type, teamA, teamB, scoreA, scoreB, status, matchDate = null, seasonId = 'probability-season') {
      insertMatch.run(id, seasonId, type, teamA, teamB, scoreA, scoreB, status, matchDate, now, now);
    }
    addMatch('upcoming', 'regular', 'alpha', 'beta', null, null, 'à venir');
    addMatch('upcoming-with-unknown-opponent', 'regular', 'alpha', 'delta', null, null, 'à venir');
    addMatch('regular-a', 'regular', 'alpha', 'gamma', 2, 1, 'terminé');
    addMatch('regular-b', 'regular', 'beta', 'gamma', 1, 2, 'terminé');
    addMatch('cup-draw', 'cup', 'alpha', 'beta', 0, 0, 'terminé');
    addMatch('forfeit', 'regular', 'alpha', 'beta', 0, 3, 'forfait');
    addMatch('cancelled', 'cup', 'alpha', 'beta', 8, 0, 'annulé');
    addMatch('history-before-a', 'regular', 'alpha', 'gamma', 2, 1, 'terminé', '2025-02-01', 'history-season');
    addMatch('history-before-b', 'cup', 'beta', 'gamma', 1, 2, 'terminé', '2025-02-02', 'history-season');
    addMatch('history-forfeit', 'regular', 'alpha', 'beta', 0, 20, 'forfait', '2025-02-02', 'history-season');
    addMatch('history-incomplete', 'regular', 'alpha', 'beta', 20, null, 'terminé', '2025-02-02', 'history-season');
    addMatch('history-target', 'regular', 'alpha', 'beta', 1, 0, 'terminé', '2025-02-03', 'history-season');
    addMatch('history-same-date', 'cup', 'alpha', 'beta', 0, 0, 'terminé', '2025-02-03', 'history-season');
    addMatch('history-after', 'regular', 'alpha', 'beta', 20, 0, 'terminé', '2025-02-04', 'history-season');
    addMatch('history-without-date', 'regular', 'alpha', 'beta', 1, 0, 'terminé', null, 'history-season');

    const { getCompletedMatchProbabilities, getUpcomingMatchProbabilities } = await import(pathToFileURL(join(root, 'src/lib/match-probabilities.js')));
    assert.deepEqual(getUpcomingMatchProbabilities('upcoming'), {
      teamAWinPercentage: 55,
      drawPercentage: 36,
      teamBWinPercentage: 9,
    });
    assert.equal(getUpcomingMatchProbabilities('upcoming-with-unknown-opponent'), null);
    assert.equal(getUpcomingMatchProbabilities('missing-match'), null);
    assert.deepEqual(getCompletedMatchProbabilities('history-target'), {
      teamAWinPercentage: 80,
      drawPercentage: 13,
      teamBWinPercentage: 7,
    });
    assert.equal(getCompletedMatchProbabilities('history-forfeit'), null);
    assert.equal(getCompletedMatchProbabilities('history-without-date'), null);
    assert.equal(getCompletedMatchProbabilities('upcoming'), null);
    console.log('upcoming and pre-match probabilities query OK');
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
    assert.match(result.stdout, /upcoming and pre-match probabilities query OK/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
