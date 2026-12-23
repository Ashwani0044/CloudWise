import { useEffect, useState } from "react";
import { CostChart } from "../components/Charts.jsx";
import React from 'react';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://localhost:4000").replace(/\/$/, "");

export default function ComparePage() {
  const [scenarios, setScenarios] = useState([]);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(["", ""]);
  useEffect(() => {
    fetch(`${API_BASE}/api/scenarios`)
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || `Request failed (${response.status}).`);
        return body;
      })
      .then(setScenarios)
      .catch((cause) => setError(cause.message));
  }, []);
  const pair = selected.map((id) => scenarios.find((scenario) => scenario.id === id));
  return (
    <section className="page-card">
      <p className="eyebrow">SCENARIO WORKSPACE</p>
      <h1>Compare scenarios</h1>
      {error && <p className="error">{error}</p>}
      {!error && scenarios.length === 0 && <p className="muted">Save at least one estimate to compare scenarios.</p>}
      <div className="compare-selectors">
        {selected.map((id, index) => (
          <label key={index}>Scenario {index + 1}
            <select value={id} onChange={(event) => setSelected((old) => old.map((value, i) => i === index ? event.target.value : value))}>
              <option value="">Choose a saved scenario</option>
              {scenarios.map((scenario) => <option value={scenario.id} key={scenario.id}>{scenario.name}</option>)}
            </select>
          </label>
        ))}
      </div>
      {pair.every(Boolean) && (
        <div className="compare-grid">
          {pair.map((scenario) => (
            <article className="compare-column" key={scenario.id}>
              <h2><a href={`/scenario/${scenario.id}`}>{scenario.name}</a></h2>
              <p>{scenario.result_json.recommendation.serviceModel} · {scenario.result_json.recommendation.deploymentModel}</p>
              <CostChart costs={scenario.result_json.costBreakdown} />
              <p className="muted">Peak {scenario.result_json.recommendation.peakRps} req/s · {scenario.input_json.users} users</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
