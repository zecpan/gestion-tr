const PLAYER_COLORS = [
  "#176b45", "#2864b4", "#9b3025", "#d69b00", "#6b4c9a", "#008c95", "#c25487",
  "#627b31", "#875b3c", "#4169a1", "#a33f74", "#68717a", "#bd6b00", "#5b8c74",
];

function axisMaximum(values) {
  const maximum = Math.max(0, ...values);
  if (maximum === 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(maximum));
  const normalized = maximum / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}

function formatValue(value) {
  return value.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
}

export default function PlayerGoalsByMatchdayChart({ matchdays, series }) {
  const chartMatchdays = matchdays
    .map((matchday, index) => ({
      roundNumber: Number.isInteger(matchday) ? matchday : matchday?.roundNumber,
      index,
    }))
    .filter(({ roundNumber }) => Number.isInteger(roundNumber));
  const chartSeries = series.map((player) => ({
    ...player,
    values: chartMatchdays.map(({ index }) => player.values[index] ?? 0),
  }));

  if (chartSeries.length === 0 || chartMatchdays.length === 0) return <section className="chart-panel section">
    <h3>Buts cumulés par journée</h3>
    <p className="muted">Aucun but inscrit en saison régulière avec un détail par journée disponible.</p>
  </section>;

  const width = Math.max(760, chartMatchdays.length * 56 + 150);
  const height = 430;
  const margin = { top: 24, right: 28, bottom: 56, left: 72 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const maximum = axisMaximum(chartSeries.flatMap((player) => player.values));
  const xAt = (index) => chartMatchdays.length === 1
    ? margin.left + plotWidth / 2
    : margin.left + (index / (chartMatchdays.length - 1)) * plotWidth;
  const yAt = (value) => margin.top + plotHeight - (value / maximum) * plotHeight;

  return <section className="chart-panel section player-goal-progression-chart">
    <h3>Buts cumulés par journée</h3>
    <div className="chart-legend" aria-label="Joueurs ayant marqué">
      {series.map((player, index) => <span className="chart-legend-item" key={`${player.player}-${index}`}>
        <span className="player-goal-progression-swatch" style={{ backgroundColor: PLAYER_COLORS[index % PLAYER_COLORS.length] }}/>{player.player}
      </span>)}
    </div>
    <div className="chart-scroll">
      <p className="muted mobile-scroll-hint">Faites défiler horizontalement pour consulter les journées.</p>
      <svg role="img" aria-label="Buts cumulés par journée pour chaque joueur ayant marqué en saison régulière" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {Array.from({ length: 5 }, (_, index) => maximum * index / 4).map((tick, index) => {
          const y = yAt(tick);
          return <g key={`y-${index}`}>
            <line x1={margin.left} y1={y} x2={width - margin.right} y2={y} stroke="#dbe4dd" strokeWidth="1"/>
            <text x={margin.left - 10} y={y + 4} textAnchor="end" fill="#5f6e65" fontSize="11">{formatValue(tick)}</text>
          </g>;
        })}
        {chartMatchdays.map(({ roundNumber }, index) => {
          const x = xAt(index);
          return <g key={`x-${roundNumber}`} title={`Journée ${roundNumber}`}>
            <line x1={x} y1={margin.top} x2={x} y2={height - margin.bottom} stroke="#eef2ef" strokeWidth="1"/>
            <text x={x} y={height - margin.bottom + 20} textAnchor="middle" fill="#5f6e65" fontSize="10">
              J{roundNumber}
            </text>
          </g>;
        })}
        {chartSeries.map((player, playerIndex) => {
          const color = PLAYER_COLORS[playerIndex % PLAYER_COLORS.length];
          const linePoints = player.values.map((value, index) => `${xAt(index)},${yAt(value)}`).join(" ");
          return <g key={`${player.player}-${playerIndex}`}>
            <polyline points={linePoints} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
            {player.values.map((value, index) => {
              const roundNumber = chartMatchdays[index].roundNumber;
              return <text key={roundNumber} x={xAt(index)} y={yAt(value) + 3} textAnchor="middle" fill={color}
                fontSize="10" fontWeight="700" stroke="white" strokeWidth="2" paintOrder="stroke"
                title={`${player.player} · journée ${roundNumber} · ${value} but(s) cumulés`}>
                {formatValue(value)}
              </text>;
            })}
          </g>;
        })}
        <text x={17} y={margin.top + plotHeight / 2} transform={`rotate(-90 17 ${margin.top + plotHeight / 2})`}
          textAnchor="middle" fill="#435248" fontSize="12">Buts cumulés</text>
        <text x={margin.left + plotWidth / 2} y={height - 8} textAnchor="middle" fill="#435248" fontSize="12">Journées régulières</text>
      </svg>
    </div>
  </section>;
}
