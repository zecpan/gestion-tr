const TEAM_COLORS = [
  "#2864b4", "#9b3025", "#d69b00", "#6b4c9a", "#008c95", "#c25487", "#627b31",
  "#875b3c", "#4169a1", "#a33f74", "#68717a", "#bd6b00", "#5b8c74", "#8b5fbf",
];

export default function TeamStandingsEvolutionChart({ rounds, teams }) {
  const chartRounds = rounds.filter((round) => Number.isInteger(round?.roundNumber));
  const width = Math.max(760, chartRounds.length * 58 + 140);
  const height = 420;
  const margin = { top: 24, right: 26, bottom: 54, left: 58 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const xAt = (index) => chartRounds.length === 1
    ? margin.left + plotWidth / 2
    : margin.left + (index / (chartRounds.length - 1)) * plotWidth;
  const yAt = (rank) => teams.length === 1
    ? margin.top + plotHeight / 2
    : margin.top + ((rank - 1) / (teams.length - 1)) * plotHeight;
  const series = teams.map((team, index) => ({
    ...team,
    color: team.isRoquette ? "#176b45" : TEAM_COLORS[index % TEAM_COLORS.length],
  }));

  return <section className="chart-panel standings-evolution-chart">
    <h3>Évolution du classement par journée</h3>
    <p className="standings-evolution-note muted">Chaque journée inclut les résultats enregistrés jusqu’à celle-ci ; les matchs à venir et annulés n’influencent pas le rang. Sans nouveau résultat, les courbes conservent le dernier rang calculé. Les nombres près des marqueurs indiquent les points, pénalités déduites.</p>
    <div className="chart-legend" aria-label="Légende des équipes">
      {series.map((team) => <span className="chart-legend-item" key={team.teamName}>
        <span className="standings-evolution-swatch" style={{ backgroundColor: team.color }}/>{team.teamName}
      </span>)}
    </div>
    <div className="chart-scroll">
      <p className="muted mobile-scroll-hint">Faites défiler horizontalement pour consulter les journées.</p>
      <svg role="img" aria-label="Rang de chaque équipe par journée, rang 1 en haut" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {teams.map((team, index) => {
          const rank = index + 1;
          const y = yAt(rank);
          return <g key={team.teamName}>
            <line x1={margin.left} y1={y} x2={width - margin.right} y2={y} stroke="#dbe4dd" strokeWidth="1"/>
            <text x={margin.left - 12} y={y + 4} textAnchor="end" fill="#5f6e65" fontSize="11">{rank}</text>
          </g>;
        })}
        {chartRounds.map((round, index) => {
          const x = xAt(index);
          return <g key={round.roundNumber}>
            <line x1={x} y1={margin.top} x2={x} y2={height - margin.bottom} stroke="#eef2ef" strokeWidth="1"/>
            <text x={x} y={height - margin.bottom + 22} textAnchor="middle" fill="#435248" fontSize="11">J{round.roundNumber}</text>
          </g>;
        })}
        {series.map((team) => {
          const points = chartRounds.map((round, index) => {
            const rank = round.standings.find((standing) => standing.teamName === team.teamName)?.rank;
            return Number.isInteger(rank) ? `${xAt(index)},${yAt(rank)}` : null;
          }).filter(Boolean).join(" ");
          return <g key={team.teamName}>
            <polyline points={points} fill="none" stroke={team.color} strokeWidth={team.isRoquette ? 3.5 : 2}
              strokeLinecap="round" strokeLinejoin="round"/>
            {chartRounds.map((round, index) => {
              const point = round.standings.find((standing) => standing.teamName === team.teamName);
              if (!Number.isInteger(point?.rank)) return null;
              const x = xAt(index);
              const y = yAt(point.rank);
              return <g key={round.roundNumber}
                title={`${team.teamName} · journée ${round.roundNumber} · rang ${point.rank} · ${point.points} pts`}>
                <text className="standings-evolution-point-value" x={x} y={y + 3} textAnchor="middle"
                  fill={team.color} fontSize="9" fontWeight={team.isRoquette ? "900" : "700"} aria-hidden="true">
                  {point.points}
                </text>
              </g>;
            })}
          </g>;
        })}
        <text x={18} y={margin.top + plotHeight / 2} transform={`rotate(-90 18 ${margin.top + plotHeight / 2})`}
          textAnchor="middle" fill="#435248" fontSize="12">Rang (1 = premier)</text>
        <text x={margin.left + plotWidth / 2} y={height - 8} textAnchor="middle" fill="#435248" fontSize="12">Journée</text>
      </svg>
    </div>
  </section>;
}
