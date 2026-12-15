import "server-only";
import { getDatabase } from "./db.js";
import { recordAudit } from "./audit.js";
import { validateTeamPenaltyInput } from "./business.js";
import { listSeasonTeams } from "./team-forfeits.js";

function inTransaction(db, action) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = action();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export function listSeasonTeamPenalties(seasonId) {
  if (typeof seasonId !== "string" || !seasonId.trim() || seasonId.length > 100) return new Map();
  return new Map(getDatabase().prepare(
    "SELECT team_id AS teamId, penalty_points AS penaltyPoints FROM season_team_penalties WHERE season_id = ?"
  ).all(seasonId).map((row) => [row.teamId, Number(row.penaltyPoints)]));
}

export function listSeasonTeamsWithPenalties(seasonId) {
  const penalties = listSeasonTeamPenalties(seasonId);
  return listSeasonTeams(seasonId).map((team) => ({
    ...team,
    penaltyPoints: penalties.get(team.id) ?? 0,
  }));
}

export function setSeasonTeamPenalty(seasonId, input, actor) {
  const validation = validateTeamPenaltyInput({ ...(input ?? {}), seasonId });
  if (!validation.ok) return validation;
  const { teamId, penaltyPoints } = validation.value;
  const db = getDatabase();
  const season = db.prepare("SELECT id, label FROM seasons WHERE id = ?").get(seasonId);
  if (!season) return { ok: false, status: 404, error: "Saison introuvable." };
  const team = db.prepare("SELECT id, name FROM teams WHERE id = ?").get(teamId);
  if (!team) return { ok: false, status: 404, error: "Équipe introuvable." };
  const participates = db.prepare(
    `SELECT 1 FROM season_teams WHERE season_id = ? AND team_id = ?
     UNION ALL
     SELECT 1 FROM matches WHERE season_id = ? AND match_type = 'regular'
       AND (team_a_id = ? OR team_b_id = ?) LIMIT 1`
  ).get(seasonId, teamId, seasonId, teamId, teamId);
  if (!participates) return { ok: false, status: 404, error: "Cette équipe n’appartient pas à la saison sélectionnée." };

  return inTransaction(db, () => {
    const existing = db.prepare(
      "SELECT penalty_points AS penaltyPoints FROM season_team_penalties WHERE season_id = ? AND team_id = ?"
    ).get(seasonId, teamId);
    const previousPoints = Number(existing?.penaltyPoints ?? 0);
    if (previousPoints === penaltyPoints) {
      return { ok: true, teamId, teamName: team.name, penaltyPoints, unchanged: true };
    }

    const updatedAt = new Date().toISOString();
    db.prepare(
      `INSERT INTO season_team_penalties (season_id, team_id, penalty_points, updated_at, updated_by)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (season_id, team_id) DO UPDATE SET
         penalty_points = excluded.penalty_points,
         updated_at = excluded.updated_at,
         updated_by = excluded.updated_by`
    ).run(seasonId, teamId, penaltyPoints, updatedAt, actor);
    recordAudit({
      actor,
      action: "team.season-penalty.set",
      entityType: "season_team",
      entityId: `${seasonId}:${teamId}`,
      before: { seasonId, seasonLabel: season.label, teamId, teamName: team.name, penaltyPoints: previousPoints },
      after: { seasonId, seasonLabel: season.label, teamId, teamName: team.name, penaltyPoints },
    });
    return { ok: true, teamId, teamName: team.name, penaltyPoints, unchanged: false };
  });
}
