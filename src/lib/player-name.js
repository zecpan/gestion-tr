let graphemeSegmenter;

export function playerSurnameInitial(value) {
  const surname = typeof value === "string" ? value.trim() : "";
  if (!surname) return "";
  graphemeSegmenter ??= new Intl.Segmenter("fr-FR", { granularity: "grapheme" });
  const firstGrapheme = graphemeSegmenter.segment(surname)[Symbol.iterator]().next().value?.segment ?? "";
  return firstGrapheme.toLocaleUpperCase("fr-FR");
}

export function migratePlayerSurnamesToInitials(database) {
  const hasFakeFlag = database.prepare("PRAGMA table_info(players)").all()
    .some((column) => column.name === "is_fake");
  const players = database.prepare(
    `SELECT id, last_name AS lastName FROM players ${hasFakeFlag ? "WHERE is_fake = 0" : "WHERE id <> 'player-csc'"}`
  ).all();
  const update = database.prepare("UPDATE players SET last_name = ? WHERE id = ?");

  database.exec("BEGIN IMMEDIATE");
  try {
    for (const player of players) {
      const initial = playerSurnameInitial(player.lastName);
      if (initial !== player.lastName) update.run(initial, player.id);
    }
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}
