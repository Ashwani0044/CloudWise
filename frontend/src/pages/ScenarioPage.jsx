import { useEffect, useState } from "react";
import { CostChart, ElasticityChart, BreakEvenChart } from "../components/Charts.jsx";

import React from 'react';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://localhost:4000").replace(/\/$/, "");

export default function ScenarioPage({ id }) {
  const [scenario, setScenario] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/api/scenarios/${encodeURIComponent(id)}`)
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || `Request failed (${response.status}).`);
        return body;
      })
      .then((body) => { if (active) setScenario(body); })
      .catch((cause) => { if (active) setError(cause.message); });
    return () => { active = false; };
  }, [id]);
  if (error) return <section className="page-card"><h1>Scenario unavailable</h1><p className="error">{error}</p></section>;
  if (!scenario) return <section className="page-card"><p>Loading saved scenario…</p></section>;
  const result = scenario.result_json;
  return (
    <main className="dashboard">
      <section className="page-card scenario-heading">
        <div><p className="eyebrow">SHAREABLE SCENARIO</p><h1>{scenario.name}</h1><p className="muted">Saved {new Date(scenario.created_at).toLocaleString()}</p></div>
        <button className="button secondary" onClick={() => window.print()}>Export / print PDF</button>
      </section>
      <Recommendation result={result} />
      <section className="page-card"><h2>30-day cost breakdown</h2><CostChart costs={result.costBreakdown} /></section>
      <section className="page-card">
        <h2>24-hour elasticity</h2>
        <Metrics elasticity={result.elasticity} />
        <ElasticityChart elasticity={result.elasticity} />
      </section>
      <section className="page-card"><h2>Bonus analysis</h2><BreakEvenChart analysis={result.bonuses.breakEven} /><MixedPlan plan={result.bonuses.mixedPlan} /></section>
    </main>
  );
}

export function Recommendation({ result }) {
  if (!result) return null;
  return (
    <section className="recommendation-card">
      <div className="recommendation-title"><div><p className="eyebrow">CLOUDWISE RECOMMENDS</p><h2>{result.recommendation.serviceModel} + {result.recommendation.deploymentModel}</h2></div><span className="recommendation-mark">CW</span></div>
      <div className="reasons">
        <p><b>Service model</b><br />{result.recommendation.serviceReason}</p>
        <p><b>Deployment model</b><br />{result.recommendation.deploymentReason}</p>
      </div>
    </section>
  );
}

export function Metrics({ elasticity }) {
  if (!elasticity) return null;
  return (
    <div className="metric-grid">
      <div><span>Fixed-peak instances</span><strong>{elasticity.fixedPeakInstances}</strong></div>
      <div><span>Capacity waste vs peak</span><strong>{elasticity.overProvisioningWastePercent.toFixed(1)}%</strong></div>
      <div><span>Savings vs fixed peak</span><strong>₹{elasticity.savingsVsFixedPeak.toFixed(0)} <small>({elasticity.savingsVsFixedPeakPercent.toFixed(1)}%)</small></strong></div>
      <div><span>SLA breach hours</span><strong>{elasticity.slaBreachHours.length}{elasticity.slaBreachHours.length > 0 && <small> · {elasticity.slaBreachHours.map((hour) => `${String(hour).padStart(2, "0")}:00`).join(", ")}</small>}</strong></div>
    </div>
  );
}

export function MixedPlan({ plan }) {
  if (!plan) return null;
  return (
    <div className="bonus-result">
      <h3>Mixed reserved + on-demand optimizer</h3>
      <p>{plan.reservedBaseInstances} reserved base instance(s) of {plan.tier}, with on-demand peaks as needed.</p>
      <p><b>Monthly compute:</b> ₹{plan.compute.toFixed(2)} (reserved ₹{plan.reservedCost.toFixed(2)} + on-demand ₹{plan.onDemandPeakCost.toFixed(2)}).</p>
    </div>
  );
}
