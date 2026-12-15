import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("public player career statistics rank complete and active in-progress rookies", () => {
  const directory = mkdtempSync(join(tmpdir(), "team-roquette-rookies-"));
  const databasePath = join(directory, "rookies.sqlite");
  const script = `
    import assert from 'node:assert/strict';
    import { join } from 'node:path';
    import { pathToFileURL } from 'node:url';
    const root = process.cwd();
    const { getDatabase } = await import(pathToFileURL(join(root, 'src/lib/db.js')));
    const db = getDatabase();
    const now = new Date().toISOString();
    const insertSeason = db.prepare('INSERT INTO seasons (id, label, division, created_at, updated_at) VALUES (?, ?, ?, ?, ?)');
    for (const [id, label] of [['s22', '2022-2023'], ['s23', '2023-2024'], ['s24', '2024-2025'], ['s25', '2025-2026']]) {
      insertSeason.run(id, label, 'Division 1', now, now);
    }
    const insertPlayer = db.prepare('INSERT INTO players (id, first_name, last_name, status, is_fake, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
    for (const [id, first, last, status] of [
      ['alice', 'Alice', 'Alpha', 'actif'],
      ['bea', 'Bea', 'Bravo', 'retraité'],
      ['cara', 'Cara', 'Charlie', 'retraité'],
      ['dana', 'Dana', 'History', 'actif'],
      ['morgan', 'Morgan', 'Progress', 'actif'],
      ['rita', 'Rita', 'Retired', 'retraité'],
    ]) insertPlayer.run(id, first, last, status, 0, now, now);

    const insertRoster = db.prepare('INSERT OR IGNORE INTO season_players (season_id, player_id, is_active) VALUES (?, ?, 1)');
    const insertMatch = db.prepare('INSERT INTO matches (id, season_id, match_type, slot_number, match_date, team_a_id, roquette_side, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
    const insertStats = db.prepare('INSERT INTO player_match_stats (match_id, player_id, presence, goals) VALUES (?, ?, ?, ?)');
    function addAppearance(playerId, seasonId, matchNumber, goals, { status = 'terminé', cup = false } = {}) {
      insertRoster.run(seasonId, playerId);
      const year = seasonId === 's22' ? '2022' : seasonId === 's23' ? '2023' : seasonId === 's24' ? '2024' : '2025';
      const matchId = playerId + '-' + seasonId + '-' + matchNumber + '-' + status;
      insertMatch.run(matchId, seasonId, cup ? 'cup' : 'regular', matchNumber, year + '-08-' + String(matchNumber).padStart(2, '0'),
        cup ? null : 'team-roquette', cup ? 'A' : null, status, now, now);
      insertStats.run(matchId, playerId, 1, goals);
    }
    function tenMatches(playerId, goalsAtMatch, cupEveryOther = false) {
      for (let index = 0; index < 10; index += 1) {
        const seasonId = index < 5 ? 's23' : 's24';
        addAppearance(playerId, seasonId, index % 5 + 1, goalsAtMatch(index), { cup: cupEveryOther && index % 2 === 1 });
      }
    }
    tenMatches('alice', index => 2, true);
    addAppearance('alice', 's25', 1, 100);
    addAppearance('alice', 's23', 0, 100, { status: 'annulé' });
    addAppearance('alice', 's23', 0, 100, { status: 'à venir' });
    tenMatches('bea', index => 2);
    for (let index = 0; index < 9; index += 1) {
      addAppearance('cara', index < 5 ? 's23' : 's24', index % 5 + 1, 5);
    }
    db.prepare('INSERT INTO season_player_totals (season_id, player_id, appearances, goals, assists, mom, referee_payments, wins) VALUES (?, ?, ?, ?, 0, 0, 0, NULL)')
      .run('s22', 'dana', 5, 50);
    tenMatches('dana', index => 10);
    for (let index = 0; index < 3; index += 1) addAppearance('morgan', 's25', index + 1, 4);
    for (let index = 0; index < 4; index += 1) addAppearance('rita', 's25', index + 1, 50);
    for (let index = 0; index < 10; index += 1) {
      addAppearance('player-csc', index < 5 ? 's23' : 's24', index % 5 + 1, 50);
    }

    const { getPublicPlayerCareerStatistics } = await import(pathToFileURL(join(root, 'src/lib/player-career-stats.js')));
    const statistics = getPublicPlayerCareerStatistics();
    assert.equal(statistics.currentSeasonLabel, '2025-2026');
    assert.deepEqual(statistics.rookieRanking, [
      { rank: 1, player: 'Alice A.', goals: 20, matchesToReachGoals: 10, appearances: 10, arrivalSeason: '2023-2024', inProgress: false },
      { rank: 2, player: 'Bea B.', goals: 20, matchesToReachGoals: 10, appearances: 10, arrivalSeason: '2023-2024', inProgress: false },
      { rank: 3, player: 'Morgan P.', goals: 12, matchesToReachGoals: 3, appearances: 3, arrivalSeason: '2025-2026', inProgress: true },
    ]);
    console.log('best rookie query OK');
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
    assert.match(result.stdout, /best rookie query OK/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
