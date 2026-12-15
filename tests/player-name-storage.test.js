import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { migratePlayerSurnamesToInitials } from "../src/lib/player-name.js";

test("player migration retains first names and stores only surname initials", () => {
  const database = new DatabaseSync(":memory:");
  try {
    database.exec(`
      CREATE TABLE players (
        id TEXT PRIMARY KEY,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        is_fake INTEGER NOT NULL DEFAULT 0
      );
    `);
    const insert = database.prepare("INSERT INTO players VALUES (?, ?, ?, ?)");
    insert.run("player-1", "Jean", "Dupont", 0);
    insert.run("player-2", "Élodie", "Éclair", 0);
    insert.run("player-3", "Élodie", "e\u0301tienne", 0);
    insert.run("player-4", "Alice", "M", 0);
    insert.run("player-csc", "CSC", "", 1);

    migratePlayerSurnamesToInitials(database);
    const storedPlayers = () => database.prepare(
      "SELECT id, first_name AS firstName, last_name AS lastName FROM players ORDER BY id"
    ).all().map(({ id, firstName, lastName }) => [id, firstName, lastName]);
    const expected = [
      ["player-1", "Jean", "D"],
      ["player-2", "Élodie", "É"],
      ["player-3", "Élodie", "E\u0301"],
      ["player-4", "Alice", "M"],
      ["player-csc", "CSC", ""],
    ];
    assert.deepEqual(storedPlayers(), expected);

    migratePlayerSurnamesToInitials(database);
    assert.deepEqual(storedPlayers(), expected);
  } finally {
    database.close();
  }
});
