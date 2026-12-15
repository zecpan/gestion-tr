function formatValue(value) {
  const formatted = value.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  return value > 0 ? `+${formatted}` : formatted;
}

export default function GoalDifferenceHistogram({ categories, values }) {
  const width = Math.max(760, categories.length * 64 + 150);
  const height = 390;
  const margin = { top: 24, right: 28, bottom: 100, left: 78 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;
  const maximum = 70;
  const zeroY = margin.top + plotHeight / 2;
  const scale = (plotHeight / 2) / maximum;
  const groupWidth = categories.length ? plotWidth / categories.length : plotWidth;
  const barWidth = Math.min(34, groupWidth * 0.58);
  const ticks = [-maximum, -maximum / 2, 0, maximum / 2, maximum];

  return <section className="chart-panel">
    <h3>Différence de buts par saison</h3>
    <div className="chart-legend" aria-hidden="true">
      <span className="chart-legend-item"><span className="chart-swatch" style={{ backgroundColor: "#176b45" }}/>Positive</span>
      <span className="chart-legend-item"><span className="chart-swatch" style={{ backgroundColor: "#9b3025" }}/>Négative</span>
    </div>
    <div className="chart-scroll">
      <p className="muted mobile-scroll-hint">Faites défiler horizontalement pour lire toutes les saisons.</p>
      <svg role="img" aria-label="Différence de buts par saison : positif en vert, négatif en rouge" width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {ticks.map((tick, index) => {
          const y = zeroY - tick * scale;
          return <g key={index}>
            <line x1={margin.left} y1={y} x2={width - margin.right} y2={y}
              stroke={tick === 0 ? "#435248" : "#dbe4dd"} strokeWidth={tick === 0 ? 2 : 1}/>
            <text x={margin.left - 9} y={y + 4} textAnchor="end" fill="#5f6e65" fontSize="11">{formatValue(tick)}</text>
          </g>;
        })}
        {categories.map((category, index) => {
          const value = Number(values[index]) || 0;
          const center = margin.left + groupWidth * (index + 0.5);
          const barHeight = Math.abs(value) * scale;
          const x = center - barWidth / 2;
          const y = value > 0 ? zeroY - barHeight : zeroY;
          const color = value > 0 ? "#176b45" : value < 0 ? "#9b3025" : "#5f6e65";
          const labelY = value > 0 ? y - 5 : value < 0 ? y + barHeight + 15 : zeroY - 5;
          return <g key={`${category}-${index}`}>
            {value !== 0 && <rect x={x} y={y} width={barWidth} height={barHeight} rx="2" fill={color}
              title={`${category} · différence de buts : ${formatValue(value)}`}/> }
            <text className="bar-value" x={center} y={labelY} textAnchor="middle" fill="#435248" fontSize="10" fontWeight="700">
              {formatValue(value)}
            </text>
            <text x={center + 4} y={height - margin.bottom + 17} transform={`rotate(-45 ${center + 4} ${height - margin.bottom + 17})`}
              textAnchor="end" fill="#435248" fontSize="11">{category}</text>
          </g>;
        })}
        <text x={17} y={margin.top + plotHeight / 2} transform={`rotate(-90 17 ${margin.top + plotHeight / 2})`}
          textAnchor="middle" fill="#435248" fontSize="12">Différence de buts</text>
      </svg>
    </div>
  </section>;
}
