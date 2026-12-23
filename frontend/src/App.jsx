import { useMemo, useState } from "react";
import { CLOUDWISE_CONFIG } from "../../config/cloudwise.config.js";
import { calculateEstimate } from "./engine.js";
import { DEFAULT_WORKLOAD, PRESETS } from "./presets.js";
import { BreakEvenChart, CostChart, ElasticityChart } from "./components/Charts.jsx";
import HowWeDecide from "./pages/HowWeDecide.jsx";
import ComparePage from "./pages/ComparePage.jsx";
import ScenarioPage, { Metrics, MixedPlan, Recommendation } from "./pages/ScenarioPage.jsx";
import "./styles.css";
import React from 'react';


const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://localhost:4000").replace(/\/$/, "");
const path = window.location.pathname;

function Navigation() {
  return (
    <header className="topbar">
      <a className="brand" href="/"><span className="brand-icon">CW</span><span>CloudWise<small>ABES CLOUD HACKATHON · PROBLEM 02</small></span></a>
      <nav aria-label="Main navigation">
        <a href="/">Dashboard</a><a href="/how-we-decide">How we decide</a><a href="/compare">Compare</a>
      </nav>
      <span className="status-pill"><i />Cost simulator · no real charges</span>
    </header>
  );
}

function Dashboard() {
  const [workload, setWorkload] = useState(DEFAULT_WORKLOAD);
  const [scenarioName, setScenarioName] = useState("College ERP");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const hourLabels = useMemo(() => Array.from(
    { length: CLOUDWISE_CONFIG.simulation.trafficHours },
    (_, hour) => `${String(hour).padStart(2, "0")}:00`
  ), []);

  function updateField(field, value) {
    setWorkload((current) => ({ ...current, [field]: value }));
  }
  function applyPreset(name) {
    setWorkload((current) => ({ ...current, rps: PRESETS[name] }));
    setScenarioName(name);
  }
  function updateTraffic(hour, value) {
    setWorkload((current) => ({ ...current, rps: current.rps.map((entry, index) => index === hour ? Number(value) : entry) }));
  }
  async function estimate(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const local = calculateEstimate(workload);
      setResult(local);
      try {
        const response = await fetch(`${API_BASE}/api/estimate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(workload),
        });
        const body = await response.json();
        if (!response.ok) throw new Error(body.details?.join(" ") || body.error || `Request failed (${response.status}).`);
        setResult(body);
        setNotice("Estimate calculated by the CloudWise API.");
      } catch (cause) {
        setNotice(`API unavailable; showing the same local calculation engine. ${cause.message}`);
      }
    } catch (cause) {
      setError(cause.validationErrors?.join(" ") || cause.message);
      setResult(null);
    } finally {
      setBusy(false);
    }
  }
  async function saveScenario() {
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API_BASE}/api/scenarios`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: scenarioName || "Untitled workload", input: workload }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.details?.join(" ") || body.error || `Request failed (${response.status}).`);
      window.location.assign(`/scenario/${body.id}`);
    } catch (cause) {
      setError(`Could not save scenario: ${cause.message}`);
    }
  }

  return (
    <main className="dashboard">
      <section className="hero">
        <div><p className="eyebrow">CLOUD ECONOMICS, MADE CLEAR</p><h1>Find the right cloud<br /><span>for your workload.</span></h1>
          <p>Model {CLOUDWISE_CONFIG.simulation.trafficHours} hours of demand. Compare fictional ABES Cloud costs. Make your trade-offs visible.</p></div>
        <div className="hero-stat"><span>{CLOUDWISE_CONFIG.monthDays} days</span><small>billing horizon</small><span>{CLOUDWISE_CONFIG.simulation.trafficHours} hours</span><small>elasticity simulation</small></div>
      </section>

      <div className="workspace-grid">
        <form className="page-card workload-form" onSubmit={estimate}>
          <div className="section-heading"><div><p className="eyebrow">01 / YOUR WORKLOAD</p><h2>Workload inputs</h2></div><span className="step-badge">01</span></div>
          <label>Scenario name<input value={scenarioName} maxLength="100" onChange={(event) => setScenarioName(event.target.value)} /></label>
          <div className="form-grid">
            <label>Concurrent users<input type="number" min="0" max="10000000" step="1" value={workload.users} onChange={(event) => updateField("users", Number(event.target.value))} /></label>
            <label>Storage <span className="input-unit">GB / month</span><input type="number" min="0" step="any" value={workload.storageGb} onChange={(event) => updateField("storageGb", Number(event.target.value))} /></label>
            <label>Transfer out <span className="input-unit">GB / month</span><input type="number" min="0" step="any" value={workload.transferOutGb} onChange={(event) => updateField("transferOutGb", Number(event.target.value))} /></label>
          </div>
          <fieldset className="toggle-group">
            <legend>Workload requirements</legend>
            <label className="check-row"><input type="checkbox" checked={workload.needsOsControl} onChange={(event) => updateField("needsOsControl", event.target.checked)} /><span><b>OS-level control required</b><small>Choose IaaS for VM / operating-system access</small></span></label>
            <label className="check-row"><input type="checkbox" checked={workload.onCampusData} onChange={(event) => updateField("onCampusData", event.target.checked)} /><span><b>Data must stay on campus</b><small>Private or hybrid deployment may be recommended</small></span></label>
          </fieldset>
          <div className="curve-heading"><div><h3>24-hour traffic curve</h3><p className="muted small">Requests per second · each value represents an hour</p></div></div>
          <div className="preset-row"><span>Load a preset</span>{Object.keys(PRESETS).map((name) => <button className="preset-button" type="button" onClick={() => applyPreset(name)} key={name}>{name}</button>)}</div>
          <div className="traffic-grid">
            {workload.rps.map((value, hour) => (
              <label className="traffic-cell" key={hour}><span>{hourLabels[hour]}</span>
                <input aria-label={`RPS at ${hourLabels[hour]}`} type="number" min="0" max="10000000" step="any" value={value} onChange={(event) => updateTraffic(hour, event.target.value)} />
              </label>
            ))}
          </div>
          <div className="traffic-summary"><span>Peak <b>{Math.max(...workload.rps)} req/s</b></span><span>Daily average <b>{(workload.rps.reduce((sum, value) => sum + value, 0) / CLOUDWISE_CONFIG.simulation.trafficHours).toFixed(1)} req/s</b></span></div>
          <button className="button primary full-width" type="submit" disabled={busy}>{busy ? "Calculating…" : "Calculate my cloud plan"}<span>→</span></button>
        </form>

        <div className="results-column">
          {!result && <section className="empty-state"><div className="empty-icon">↗</div><p className="eyebrow">YOUR DECISION, IN CONTEXT</p><h2>Your recommendation will appear here.</h2><p>Enter your workload and calculate to explore service models, monthly costs, and scale-up behaviour.</p><div className="empty-points"><span>✦ Clear recommendations</span><span>✦ Transparent cost model</span><span>✦ No real cloud charges</span></div></section>}
          {error && <div role="alert" className="alert error">{error}</div>}
          {notice && <div role="status" className="alert info">{notice}</div>}
          {result && <>
            <div className="section-heading result-heading"><div><p className="eyebrow">02 / YOUR RECOMMENDATION</p><h2>One clear direction.</h2></div>
              <div className="button-row"><button className="button secondary" onClick={saveScenario}>Save & share</button><button className="button secondary" onClick={() => window.print()}>Export PDF</button></div>
            </div>
            <Recommendation result={result} />
            <section className="page-card"><div className="section-heading"><div><p className="eyebrow">03 / {CLOUDWISE_CONFIG.monthDays}-DAY TOTAL COST</p><h2>Compare your options</h2></div><span className="tag">₹ INR · {CLOUDWISE_CONFIG.monthHours} HRS</span></div>
              <p className="muted small">Compute, storage and transfer out are itemized. Cost assumptions use the ABES fictional rate card.</p>
              <CostChart costs={result.costBreakdown} />
            </section>
            <section className="page-card"><div className="section-heading"><div><p className="eyebrow">04 / ELASTICITY</p><h2>Scale with the day</h2></div><span className="tag">1-HOUR SCALE-UP LAG</span></div>
              <Metrics elasticity={result.elasticity} /><ElasticityChart elasticity={result.elasticity} />
              <p className="muted small">Traffic is served by active instances before scaling takes effect. Red bars indicate an SLA breach during the one-hour delay.</p>
            </section>
            <section className="page-card"><div className="section-heading"><div><p className="eyebrow">05 / BONUS ANALYSIS</p><h2>Plan beyond the estimate</h2></div></div>
              <div className="bonus-grid"><div><h3>On-premise break-even</h3><BreakEvenChart analysis={result.bonuses.breakEven} /></div><MixedPlan plan={result.bonuses.mixedPlan} /></div>
            </section>
          </>}
        </div>
      </div>
    </main>
  );
}

function App() {
  let content;
  if (path === "/how-we-decide") content = <main className="dashboard"><HowWeDecide /></main>;
  else if (path === "/compare") content = <main className="dashboard"><ComparePage /></main>;
  else if (path.startsWith("/scenario/")) content = <ScenarioPage id={decodeURIComponent(path.slice("/scenario/".length))} />;
  else content = <Dashboard />;
  return <><Navigation />{content}<footer className="footer"><span>CloudWise · ABES Engineering College · Fundamental Cloud Computing 25VA302</span><span>Fictional rates. Simulated costs. No cloud billing.</span></footer></>;
}

export default App;
