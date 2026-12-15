"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function TeamPenaltyManagement({ season, teams }) {
  const router = useRouter();
  const [selectedTeamId, setSelectedTeamId] = useState(teams[0]?.id ?? "");
  const [penalties, setPenalties] = useState(() => Object.fromEntries(teams.map((team) => [team.id, team.penaltyPoints])));
  const [penaltyPoints, setPenaltyPoints] = useState(String(teams[0]?.penaltyPoints ?? 0));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  function selectTeam(teamId) {
    setSelectedTeamId(teamId);
    setPenaltyPoints(String(penalties[teamId] ?? 0));
    setMessage("");
    setError(false);
  }

  async function savePenalty(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError(false);
    try {
      const response = await fetch(`/api/admin/seasons/${season.id}/team-penalties`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ teamId: selectedTeamId, penaltyPoints: Number(penaltyPoints) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "L’enregistrement a échoué.");
      setPenalties((current) => ({ ...current, [selectedTeamId]: data.penaltyPoints }));
      setPenaltyPoints(String(data.penaltyPoints));
      setMessage(data.unchanged ? "La pénalité enregistrée est déjà à cette valeur." : "Pénalité enregistrée.");
      router.refresh();
    } catch (err) {
      setError(true);
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="section">
    <h2>Classement de saison régulière — {season.label}</h2>
    <p className="muted">Saisissez le nombre de points à retirer. La nouvelle valeur remplace la pénalité précédente pour cette équipe et cette saison.</p>
    {teams.length === 0 ? <div className="panel"><p>Aucune équipe n’est associée à cette saison.</p></div> :
      <form className="panel form-grid team-penalty-form" onSubmit={savePenalty}>
        <label htmlFor="penalty-team">Équipe
          <select id="penalty-team" value={selectedTeamId} onChange={(event) => selectTeam(event.target.value)}>
            {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
          </select>
        </label>
        <label htmlFor="penalty-points">Points à retirer
          <input id="penalty-points" name="penaltyPoints" type="number" min="0" step="1" required value={penaltyPoints}
            onChange={(event) => setPenaltyPoints(event.target.value)} />
        </label>
        <p className="muted">Pénalité actuelle : {penalties[selectedTeamId] ?? 0} point(s). Saisissez 0 pour l’annuler.</p>
        <button className="button" type="submit" disabled={busy || !selectedTeamId}>
          {busy ? "Enregistrement…" : "Enregistrer la pénalité"}
        </button>
        {message && <p className={error ? "notice error" : "notice"} role={error ? "alert" : "status"}>{message}</p>}
      </form>}
  </section>;
}
