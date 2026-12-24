# 1. Project overview

**CloudWise** · Name: `[Your full name]` · Roll number: `[Your university roll number]` · Problem chosen: **2 — CloudWise**

> Compare cloud models and simulate elastic scaling using the fictional ABES rate card.

# 2. System parameters + config file path

All system constants and fictional prices are in [`config/cloudwise.config.js`](./config/cloudwise.config.js).

| Parameter | Value |
|---|---:|
| Target utilization | 70% per instance |
| Minimum instances | 1 each hour |
| Scale-up delay | 1 hour; new capacity serves from the next hour |
| Billing month | 30 days / 720 hours |
| IaaS Small / Medium / Large | ₹4 / ₹8 / ₹16 per hour; 100 / 200 / 400 req/s |
| Reserved IaaS | 40% discount; billed all 720 hours |
| PaaS | ₹6/hour; 150 req/s |
| SaaS | ₹150/user/month; unlimited request capacity on the fictional card |
| On-premise | ₹2,40,000 amortized over 36 months + ₹3,000/month |
| Storage / transfer out | ₹2/GB-month / ₹5/GB |

**Formula correction:** the problem sheet's prose has a `+` typo; the intended formula is division:
`needed = max(minInstances, ceil(rps[t] / (capacity * targetUtilization)))`.
The engine applies this formula in `shared/engine.js`. Requests are served by the previously active
instance count; desired scale changes apply at `t + 1`, and a breach is recorded when active raw capacity
is below the current RPS.

# 3. Technical architecture

Architecture diagram source: [`docs/cloudwise_architecture_diagram.svg`](./docs/cloudwise_architecture_diagram.svg).
For the submission upload, export it as `cloudwise_architecture_diagram.pdf`.

- **Frontend — React + Vite (SaaS):** static interface on Vercel Hobby or Netlify Free. Handles the workload form, visualizations, routing, and printable PDF report.
- **Backend — Node.js + Express (PaaS):** stateless API on Render Free or an approved serverless Node host. `GET /health` does not depend on database availability.
- **Database — Neon Postgres (DBaaS/PaaS):** pooled `pg` connection, storing named scenarios in the `scenarios` table; no important data is held in process memory or local disk.
- **Storage:** no object storage is used; scenario data is stored in Postgres.
- **Service models:** the advisor can recommend IaaS, PaaS, or SaaS for the simulated workload. Deployment recommendations are public, private, or hybrid; community deployment is explained on the decision page.

# 4. Proof of zero cost

CloudWise models fictional prices only; it does not provision cloud resources or charge users, and the
application never requests payment-card information. Deploy only to approved free tiers (for example
Vercel/Netlify, Render, and Neon Free), and verify the current eligibility and limits before signup. Do
not enter a card or enable a paid plan for this project.

# 5. Scaling to 800 users

The starter dashboard uses 800 users as the example workload. The React UI is static and can be served
through a CDN; the API is stateless and can run on a free serverless or autoscaling host. If all 800 users
submit estimates at once, the first limits are likely the free API request/concurrency quota or database
connection/compute quota, not session memory. Scenario writes need a healthy Postgres connection, while
`/health` and the pure estimate calculation continue without the database. Keep API payloads small, use the
connection pool, and move to additional stateless API instances/serverless concurrency only within the
approved zero-cost limits. Never enable paid scaling or enter a card for this project.

# 6. Setup & API

Requirements: Node.js 18+ and npm. Neon is optional for local estimation but required for saved scenarios.

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
cd backend
npm install
npm run dev
```

In another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Apply [`db/schema.sql`](./db/schema.sql) to the Neon database before using scenario endpoints. Put the
Neon connection string in `backend/.env` as `DATABASE_URL`; keep SSL enabled. Set the example roll number
to the student's actual roll number and set `COMMIT_SHA` at deployment time. Configure `ALLOWED_ORIGIN`
with the deployed frontend origin(s). Set `VITE_API_BASE_URL` in the frontend environment to the backend
base URL. `frontend/public/_redirects` and `frontend/vercel.json` preserve SPA page routes on direct
Netlify and Vercel visits.

To link an existing Neon project from the repository root, run
`neon init -y --agent vscode --org-id <org-id> --project-id <project-id>`. The CLI writes connection
variables to the root `.env`; the local backend reads `backend/.env`, so set its `DATABASE_URL` to the
same Neon pooled connection string. Both env files are ignored by Git and must stay private.

Environment variable names (examples contain no credentials):

- `backend/.env.example`: `PORT`, `DATABASE_URL`, `ROLL_NO`, `COMMIT_SHA`, `ALLOWED_ORIGIN`
- `frontend/.env.example`: `VITE_API_BASE_URL`

| Method and path | Description |
|---|---|
| `GET /health` | Liveness response `{ roll_no, problem, commit }`; no DB check |
| `GET /health/db` | Optional database readiness probe |
| `POST /api/estimate` | Validate workload JSON and calculate recommendation, 30-day breakdown, 24-hour simulation and bonus analyses |
| `POST /api/scenarios` | Save `{ "name": "...", "input": { ...workload fields... } }` to Neon |
| `GET /api/scenarios` | List up to 100 newest saved scenarios |
| `GET /api/scenarios/:id` | Retrieve a shareable saved scenario |

Estimate workload JSON requires `users` (non-negative integer), `rps` (exactly 24 finite non-negative
numbers), `storageGb` and `transferOutGb` (finite non-negative numbers), and boolean `needsOsControl`
and `onCampusData`. Errors return JSON with a clear message; invalid inputs are HTTP 400 and missing
scenario IDs are HTTP 404. Scenario endpoints return HTTP 503 when `DATABASE_URL` is unset.
Run `npm test` from `backend` for engine tests and `npm run build` from `frontend` for a production build.

# 7. Important links

- Live demo: `[Add deployed frontend URL]`
- Backend health: `[Add deployed backend URL]/health`
- Public GitHub repository: `[Add repository URL]`
- Demo video (2–3 minutes, unlisted): `[Add video URL]`
- Architecture diagram: `cloudwise_architecture_diagram.pdf` (export the source linked in section 3)

# 8. Declaration + AI tools used

Declaration: `[Confirm that this is your own individual work, completed within the hackathon period, and that you can explain every part. Replace this placeholder before submission.]`

AI tools used: **AI assistant using Copilot SDK in VS Code** for implementation assistance. Review, understand,
and verify the code before submission; disclose any additional tools used by the student.



https://cloudwise-ashwani.netlify.app/

https://cloudwise-2r2j.onrender.com/health