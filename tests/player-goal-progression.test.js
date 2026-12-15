import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("player goal progression uses completed Team Roquette match dates and only includes detailed scorers", () => {
  const directory = mkdtempSync(join(tmpdir(), "team-roquette-player-goals-by-round-"));
  const databasePath = join(directory, "player-goals-by-round.sqlite");
  const script = `
    import assert from 'node:assert/strict';
    import { join } from 'node:path';
    import { pathToFileURL } from 'node:url';
    const root = process.cwd();
    const { getDatabase } = await import(pathToFileURL(join(root, 'src/lib/db.js')));
    const db = getDatabase();
    const now = new Date().toISOString();
    db.prepare('INSERT INTO seasons (id, label, division, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .run('goals-season', '2025-2026', 'Division 1', now, now);
    db.prepare('INSERT INTO teams (id, name, is_roquette, forfait_general) VALUES (?, ?, 0, 0)')
      .run('goal-opponent', 'Adversaire');
    const insertPlayer = db.prepare('INSERT INTO players (id, first_name, last_name, status, is_fake, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const [id, firstName, lastName] of [
      ['alice', 'Alice', 'Alpha'], ['bea', 'Bea', 'Bravo'], ['zero', 'Zoe', 'Zero'],
      ['cup-only', 'Camille', 'Cup'], ['history', 'Hugo', 'History'],
    ]) insertPlayer.run(id, firstName, lastName, 'actif', 0, now, now);
    const addRoster = db.prepare('INSERT INTO season_players (season_id, player_id, is_active) VALUES (?, ?, 1)');
    for (const id of ['alice', 'bea', 'zero', 'cup-only', 'history']) addRoster.run('goals-season', id);
    const insertRound = db.prepare('INSERT INTO rounds (id, season_id, round_number) VALUES (?, ?, ?)');
    for (let round = 1; round <= 4; round += 1) insertRound.run('round-' + round, 'goals-season', round);
    const insertMatch = db.prepare("INSERT INTO matches (id, season_id, round_id, match_type, slot_number, match_date, team_a_id, team_b_id, roquette_side, score_a, score_b, status, created_at, updated_at) VALUES (?, 'goals-season', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
    function addMatch(id, { round = null, type = 'regular', slot = 1, status = 'terminé', side = null } = {}) {
      const dateByRound = { 1: 14, 2: 7, 3: 21, 4: 28 };
      const matchDate = round === null ? '2025-10-30' : '2025-09-' + String(dateByRound[round]).padStart(2, '0');
      insertMatch.run(id, round === null ? null : 'round-' + round, type, slot, matchDate,
        type === 'regular' ? 'team-roquette' : null, type === 'regular' ? 'goal-opponent' : null,
        side, status === 'terminé' ? 2 : null, status === 'terminé' ? 0 : null, status, now, now);
    }
    const insertStats = db.prepare('INSERT INTO player_match_stats (match_id, player_id, presence, goals) VALUES (?, ?, 1, ?)');
    for (const [round, aliceGoals, beaGoals] of [[1, 1, 0], [2, 2, 1], [3, 1, 2]]) {
      const id = 'regular-' + round;
      addMatch(id, { round });
      insertStats.run(id, 'alice', aliceGoals);
      insertStats.run(id, 'bea', beaGoals);
      insertStats.run(id, 'zero', 0);
    }
    addMatch('cancelled', { round: 3, slot: 2, status: 'annulé' });
    insertStats.run('cancelled', 'alice', 100);
    addMatch('upcoming', { round: 3, slot: 3, status: 'à venir' });
    insertStats.run('upcoming', 'alice', 90);
    addMatch('cup', { type: 'cup', side: 'A' });
    insertStats.run('cup', 'cup-only', 5);
    addMatch('upcoming-only-round', { round: 4, status: 'à venir' });
    db.prepare('INSERT INTO season_player_totals (season_id, player_id, appearances, goals, assists, mom, referee_payments, wins) VALUES (?, ?, 3, 8, 0, 0, 0, NULL)')
      .run('goals-season', 'history');

    const { getPublicSeasonPlayerStandings } = await import(pathToFileURL(join(root, 'src/lib/player-standings.js')));
    const data = getPublicSeasonPlayerStandings('goals-season');
    assert.deepEqual(data.matchdays, [2, 1, 3]);
    assert.deepEqual(data.goalProgression, [
      { player: 'Alice A.', totalGoals: 4, values: [2, 3, 4] },
      { player: 'Bea B.', totalGoals: 3, values: [1, 1, 3] },
    ]);
    console.log('player goal progression query OK');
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
    assert.match(result.stdout, /player goal progression query OK/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
