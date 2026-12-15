"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function SeasonDivisionForm({ season }) {
  const router = useRouter();
  const [label, setLabel] = useState(season.label);
  const [division, setDivision] = useState(season.division);
  const [promotedCount, setPromotedCount] = useState(String(season.promotedCount ?? 5));
  const [relegatedCount, setRelegatedCount] = useState(String(season.relegatedCount ?? 5));
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  async function submit(event) {
    event.preventDefault(); setMessage(""); setError(false);
    const response = await fetch(`/api/admin/seasons/${season.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ label, division, promotedCount: Number(promotedCount), relegatedCount: Number(relegatedCount) }) });
    const data = await response.json();
    if (!response.ok) { setError(true); setMessage(data.error || "Modification impossible."); return; }
    setMessage("Saison mise à jour.");
    router.refresh();
  }
  return <form className="season-division-form" onSubmit={submit}>
    <div className="season-division-fields">
      <label>Libellé saison<input value={label} onChange={(e) => setLabel(e.target.value)} pattern="[0-9]{4}-[0-9]{4}" required maxLength={9}/></label>
      <label>Division<input value={division} onChange={(e) => setDivision(e.target.value)} required maxLength={100}/></label>
      <label>Nombre de promus<input type="number" min="0" max="26" step="1" value={promotedCount} onChange={(e) => setPromotedCount(e.target.value)} required/></label>
      <label>Nombre de relégués<input type="number" min="0" max="26" step="1" value={relegatedCount} onChange={(e) => setRelegatedCount(e.target.value)} required/></label>
      <button className="button secondary">Enregistrer</button>
    </div>
    <div className="season-division-footer">
      <span className="muted season-division-note">Les repères sont masqués si les deux groupes ne tiennent pas dans le classement.</span>
      {message && <span className={error ? "notice error" : "muted"} role="status">{message}</span>}
    </div>
  </form>;
}
