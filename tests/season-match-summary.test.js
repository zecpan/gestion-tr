import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("season match summary counts only completed and upcoming matches and sums completed goals", () => {
  const directory = mkdtempSync(join(tmpdir(), "team-roquette-season-summary-"));
  const databasePath = join(directory, "season-summary.sqlite");
  const script = `
    import assert from 'node:assert/strict';
    import { join } from 'node:path';
    import { pathToFileURL } from 'node:url';
    const root = process.cwd();
    const { getDatabase } = await import(pathToFileURL(join(root, 'src/lib/db.js')));
    const db = getDatabase();
    const now = new Date().toISOString();
    db.prepare('INSERT INTO seasons (id, label, division, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .run('season-summary', '2025-2026', 'Division 1', now, now);
    const insertMatch = db.prepare('INSERT INTO matches (id, season_id, match_type, score_a, score_b, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    insertMatch.run('regular-finished', 'season-summary', 'regular', 2, 1, 'terminé', now, now);
    insertMatch.run('cup-finished', 'season-summary', 'cup', 4, 0, 'terminé', now, now);
    insertMatch.run('regular-upcoming', 'season-summary', 'regular', null, null, 'à venir', now, now);
    insertMatch.run('cup-upcoming', 'season-summary', 'cup', null, null, 'à venir', now, now);
    insertMatch.run('forfeit', 'season-summary', 'regular', 3, 0, 'forfait', now, now);
    insertMatch.run('cancelled', 'season-summary', 'cup', 5, 2, 'annulé', now, now);

    const { getSeasonMatchSummary } = await import(pathToFileURL(join(root, 'src/lib/matches.js')));
    assert.deepEqual(getSeasonMatchSummary('season-summary'), {
      playedMatchCount: 2,
      upcomingMatchCount: 2,
      totalGoals: 7,
    });
    assert.deepEqual(getSeasonMatchSummary('empty-season'), {
      playedMatchCount: 0,
      upcomingMatchCount: 0,
      totalGoals: 0,
    });
    assert.deepEqual(getSeasonMatchSummary(''), {
      playedMatchCount: 0,
      upcomingMatchCount: 0,
      totalGoals: 0,
    });
    console.log('season match summary query OK');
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
    assert.match(result.stdout, /season match summary query OK/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
