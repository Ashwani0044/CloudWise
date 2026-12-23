
import React from 'react';

export default function HowWeDecide() {
  return (
    <section className="page-card">
      <p className="eyebrow">TRANSPARENT RULES</p>
      <h1>How we decide</h1>
      <p className="muted">CloudWise uses the same fictional ABES rate card and explicit rules for every estimate.</p>
      <h2>Service models</h2>
      <ul className="decision-list">
        <li><b>IaaS:</b> selected whenever OS-level control is required; it allows VM and operating-system administration.</li>
        <li><b>SaaS:</b> selected for a steady workload at or below the PaaS single-instance capacity when there are named users and no OS control requirement.</li>
        <li><b>PaaS:</b> selected for bursty or larger workloads without OS-level control; managed app instances reduce operations work.</li>
      </ul>
      <h2>Deployment models</h2>
      <ul className="decision-list">
        <li><b>Private:</b> selected when data must stay on campus and the profile is not classified as bursty.</li>
        <li><b>Hybrid:</b> selected when campus data must be retained locally and traffic is bursty, allowing connected public-cloud burst capacity.</li>
        <li><b>Public:</b> selected when no on-campus data constraint is set, for simple elastic capacity.</li>
        <li><b>Community:</b> not selected automatically; use when several organizations share a common compliance, mission, or access requirement.</li>
      </ul>
      <h2>Burst and capacity math</h2>
      <p>Burstiness means peak RPS is at least twice the mean RPS. For each hour, the engine computes
        {" "}needed = max(minimum instances, ceil(RPS / (capacity × target utilization)). The demand is served by
        the previously active count; scale changes take effect next hour. A breach is reported when active
        instances × raw capacity is less than that hour's RPS.</p>
      <h2>Cost assumptions</h2>
      <ul className="decision-list">
        <li>On-demand IaaS chooses the cheapest of the three VM sizes for the 24-hour curve, repeated 30 times.</li>
        <li>Reserved IaaS holds the same peak instance count for all 720 hours and applies the 40% discount.</li>
        <li>PaaS bills required instance-hours at its card rate; SaaS bills users; on-premise amortizes the server over 36 months plus monthly upkeep.</li>
        <li>Storage and transfer charges are shown separately and applied consistently to each option.</li>
      </ul>
    </section>
  );
}
