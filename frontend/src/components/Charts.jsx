import { CLOUDWISE_CONFIG } from "../../../config/cloudwise.config.js";
import React from 'react';

const money = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
}).format(value);

export function CostChart({ costs }) {
  if (!costs) return null;
  const entries = Object.entries(costs);
  const max = Math.max(...entries.map(([, item]) => item.total), 1);
  return (
    <div className="cost-grid">
      {entries.map(([key, item]) => (
        <article className="cost-card" key={key}>
          <div className="cost-card-heading"><strong>{item.label}</strong><b>{money(item.total)}</b></div>
          <div className="cost-bar-track" aria-label={`${item.label}: ${money(item.total)} monthly`}>
            <div className={`cost-bar ${key}`} style={{ width: `${Math.max(3, (item.total / max) * 100)}%` }} />
          </div>
          <dl className="cost-details">
            <div><dt>Compute</dt><dd>{money(item.compute)}</dd></div>
            <div><dt>Storage</dt><dd>{money(item.storage)}</dd></div>
            <div><dt>Transfer out</dt><dd>{money(item.transfer)}</dd></div>
          </dl>
          <p className="muted small">{item.details}</p>
          {item.capacityWarning && <p className="warning">Peak exceeds the on-prem server's raw {CLOUDWISE_CONFIG.rateCard.onPrem.capacityRps} req/s capacity.</p>}
        </article>
      ))}
    </div>
  );
}

export function ElasticityChart({ elasticity }) {
  if (!elasticity) return null;
  const width = 960;
  const height = 260;
  const padding = { left: 36, right: 12, top: 18, bottom: 34 };
  const plotHeight = height - padding.top - padding.bottom;
  const maxInstances = Math.max(elasticity.fixedPeakInstances, 1);
  const groupWidth = (width - padding.left - padding.right) / elasticity.hours.length;
  const y = (count) => padding.top + plotHeight - (count / maxInstances) * plotHeight;
  const peakY = y(elasticity.fixedPeakInstances);
  return (
    <div className="chart-scroll">
      <svg className="elastic-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Hourly needed and active instances compared with fixed peak">
        <line x1={padding.left} x2={width - padding.right} y1={peakY} y2={peakY} className="peak-line" />
        {elasticity.hours.map((hour, index) => {
          const x = padding.left + index * groupWidth;
          const barWidth = Math.max(3, groupWidth * 0.3);
          return (
            <g key={hour.hour}>
              <rect x={x + groupWidth * 0.12} y={y(hour.needed)} width={barWidth} height={Math.max(1, plotHeight - (y(hour.needed) - padding.top))} rx="2" className="needed-bar">
                <title>{hour.hour}:00 needed {hour.needed} instance(s)</title>
              </rect>
              <rect x={x + groupWidth * 0.54} y={y(hour.activeInstances)} width={barWidth} height={Math.max(1, plotHeight - (y(hour.activeInstances) - padding.top))} rx="2" className={hour.slaBreach ? "active-bar breach-bar" : "active-bar"}>
                <title>{hour.hour}:00 active {hour.activeInstances}; {hour.slaBreach ? "SLA breach" : "no breach"}</title>
              </rect>
              {hour.hour % 4 === 0 && <text x={x + groupWidth / 2} y={height - 10} textAnchor="middle" className="axis-label">{String(hour.hour).padStart(2, "0")}</text>}
            </g>
          );
        })}
      </svg>
      <div className="chart-legend">
        <span><i className="legend-swatch needed-bar" /> Needed (elastic)</span>
        <span><i className="legend-swatch active-bar" /> Active (serves traffic)</span>
        <span><i className="legend-swatch peak-line-swatch" /> Fixed peak: {elasticity.fixedPeakInstances}</span>
      </div>
    </div>
  );
}

export function BreakEvenChart({ analysis }) {
  if (!analysis) return null;
  const sample = analysis.points.filter((point) => point.month === 1 || point.month % 3 === 0 || point.month === analysis.points.length);
  const max = Math.max(...analysis.points.flatMap((point) => [point.onPremCumulative, point.cloudCumulative]), 1);
  return (
    <div className="break-even">
      <p>{analysis.breakEvenMonth
        ? `On-premise becomes cheaper than the least-cost cloud option in month ${analysis.breakEvenMonth}.`
        : "On-premise does not become cheaper than the least-cost cloud option within 36 months."}</p>
      <div className="break-even-bars">
        {sample.map((point) => (
          <div className="break-even-column" key={point.month}>
            <div className="break-even-pair">
              <span className="break-even-cloud" style={{ height: `${(point.cloudCumulative / max) * 100}%` }} title={`Cloud: ${money(point.cloudCumulative)}`} />
              <span className="break-even-onprem" style={{ height: `${(point.onPremCumulative / max) * 100}%` }} title={`On-prem: ${money(point.onPremCumulative)}`} />
            </div>
            <small>M{point.month}</small>
          </div>
        ))}
      </div>
      <div className="chart-legend">
        <span><i className="legend-swatch break-even-cloud" /> Least-cost cloud</span>
        <span><i className="legend-swatch break-even-onprem" /> On-premise</span>
        <span className="muted small">Costs are cumulative; on-premise includes the upfront server cost.</span>
      </div>
    </div>
  );
}

export { money, CLOUDWISE_CONFIG };
