import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("season player standings follow that season's roster regardless of current global player status", () => {
  const directory = mkdtempSync(join(tmpdir(), "team-roquette-player-standings-"));
  const databasePath = join(directory, "standings.sqlite");
  const script = `
    import assert from 'node:assert/strict';
    import { join } from 'node:path';
    import { pathToFileURL } from 'node:url';
    const root = process.cwd();
    const { getDatabase } = await import(pathToFileURL(join(root, 'src/lib/db.js')));
    const db = getDatabase();
    const now = new Date().toISOString();
    db.prepare('INSERT INTO seasons (id, label, division, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .run('selected-season', '2024-2025', 'Division 1', now, now);
    const insertPlayer = db.prepare('INSERT INTO players (id, first_name, last_name, status, is_fake, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const [id, firstName, status, isFake] of [
      ['active-member', 'Alice', 'actif', 0],
      ['retired-member', 'Rita', 'retraité', 0],
      ['removed-member', 'Xavier', 'retraité', 0],
      ['fake-member', 'CSC', 'actif', 1],
    ]) insertPlayer.run(id, firstName, id, status, isFake, now, now);
    const insertRoster = db.prepare('INSERT INTO season_players (season_id, player_id, jersey_number, is_active) VALUES (?, ?, ?, ?)');
    insertRoster.run('selected-season', 'active-member', '1', 1);
    insertRoster.run('selected-season', 'retired-member', '2', 1);
    insertRoster.run('selected-season', 'removed-member', '3', 0);
    insertRoster.run('selected-season', 'fake-member', '4', 1);
    const insertTotal = db.prepare('INSERT INTO season_player_totals (season_id, player_id, appearances, goals, assists, mom, referee_payments, wins) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    for (const id of ['active-member', 'retired-member', 'removed-member', 'fake-member']) {
      insertTotal.run('selected-season', id, 5, 2, 1, 0, 0, null);
    }
    const { getPublicSeasonPlayerStandings } = await import(pathToFileURL(join(root, 'src/lib/player-standings.js')));
    const names = getPublicSeasonPlayerStandings('selected-season').standings.map(row => row.player).sort();
    assert.deepEqual(names, ['Alice A.', 'Rita R.']);
    console.log('season roster alignment OK');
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
    assert.match(result.stdout, /season roster alignment OK/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
