import "dotenv/config";
import cors from "cors";
import express from "express";
import { randomUUID } from "node:crypto";
import { pool } from "./db.js";
import { calculateEstimate, validateWorkload } from "./engine.js";

const app = express();
const PORT = process.env.PORT || 4000;

app.use(
  cors({
    origin: process.env.ALLOWED_ORIGIN
      ? process.env.ALLOWED_ORIGIN.split(",").map((s) => s.trim())
      : true,
  })
);
app.use(express.json({ limit: "100kb" }));

function requireDatabase(res) {
  if (pool) return true;
  res.status(503).json({ error: "Scenario storage is unavailable: DATABASE_URL is not configured." });
  return false;
}

// Mandatory health check: stateless, no DB dependency blocking uptime
app.get("/health", (req, res) => {
  res.status(200).json({
    roll_no: process.env.ROLL_NO || "PENDING",
    problem: 2,
    commit: (process.env.COMMIT_SHA || "local").slice(0, 7),
  });
});

// Optional DB readiness probe for debugging (not a replacement for /health)
app.get("/health/db", async (req, res) => {
  if (!pool) {
    return res.status(503).json({ ok: false, reason: "DATABASE_URL not set" });
  }
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, reason: "db_unreachable" });
  }
});

app.post("/api/estimate", (req, res) => {
  const errors = validateWorkload(req.body);
  if (errors.length) return res.status(400).json({ error: "Invalid workload.", details: errors });
  try {
    return res.status(200).json(calculateEstimate(req.body));
  } catch (error) {
    console.error("Estimate calculation failed:", error);
    return res.status(500).json({ error: "Estimate calculation failed." });
  }
});

app.post("/api/scenarios", async (req, res) => {
  const { name, input, workload } = req.body || {};
  const scenarioInput = input || workload;
  if (typeof name !== "string" || !name.trim() || name.length > 100) {
    return res.status(400).json({ error: "name must be a non-empty string of 100 characters or fewer." });
  }
  const errors = validateWorkload(scenarioInput);
  if (errors.length) return res.status(400).json({ error: "Invalid workload.", details: errors });
  if (!requireDatabase(res)) return;
  try {
    const calculated = calculateEstimate(scenarioInput);
    const id = randomUUID();
    const saved = await pool.query(
      "INSERT INTO scenarios (id, name, input_json, result_json) VALUES ($1, $2, $3, $4) RETURNING id, name, input_json, result_json, created_at",
      [id, name.trim(), scenarioInput, calculated]
    );
    return res.status(201).json(saved.rows[0]);
  } catch (error) {
    console.error("Scenario save failed:", error);
    return res.status(500).json({ error: "Unable to save scenario." });
  }
});

app.get("/api/scenarios", async (req, res) => {
  if (!requireDatabase(res)) return;
  try {
    const scenarios = await pool.query(
      "SELECT id, name, input_json, result_json, created_at FROM scenarios ORDER BY created_at DESC LIMIT 100"
    );
    return res.json(scenarios.rows);
  } catch (error) {
    console.error("Scenario list failed:", error);
    return res.status(500).json({ error: "Unable to list scenarios." });
  }
});

app.get("/api/scenarios/:id", async (req, res) => {
  if (!requireDatabase(res)) return;
  try {
    const scenario = await pool.query(
      "SELECT id, name, input_json, result_json, created_at FROM scenarios WHERE id = $1",
      [req.params.id]
    );
    if (!scenario.rowCount) return res.status(404).json({ error: "Scenario not found." });
    return res.json(scenario.rows[0]);
  } catch (error) {
    console.error("Scenario retrieval failed:", error);
    return res.status(500).json({ error: "Unable to retrieve scenario." });
  }
});

app.use((error, req, res, next) => {
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({ error: "Request body must be valid JSON." });
  }
  if (error.type === "entity.too.large") return res.status(413).json({ error: "Request body exceeds 100kb." });
  console.error("Unhandled API error:", error);
  return res.status(500).json({ error: "Internal server error." });
});

app.listen(PORT, () => {
  console.log(`CloudWise API listening on port ${PORT}`);
});
