# ADHD Insights — Full‑Stack React + Node/Express

An interactive, visually pleasing web app to explore your ADHD datasets.

## Tech Stack
- **Frontend:** React (Vite), React Router, Tailwind CSS, Recharts, TanStack Table
- **Backend:** Node.js + Express
- **Data:** CSV files loaded at server start from `server/data/`

## Quick Start

### 1) Install and run the server
```bash
cd server
npm install
npm run dev
```
The server starts on http://localhost:5174 by default (reverse proxy for dev). API base at `/api`.

> If port is in use, set `PORT=4000` in `.env` and restart.

### 2) Install and run the client
Open a second terminal:
```bash
cd client
npm install
npm run dev
```
Vite dev server runs on http://localhost:5173 and proxies API calls to the server.

### 3) Build for production
```bash
# Build client
cd client
npm run build

# Serve built frontend via Express
cd ../server
npm run start
```
Production server will serve the React build and the API on the same origin.

## Datasets
Place CSVs in `server/data/` with these names (already added for you if you uploaded them):
- `processed_conditions_data.csv`
- `processed_factors_data.csv`
- `processed_performance_data.csv`
- `processed_treatment_data.csv`

## Pages & Features
- **Dashboard:** KPI cards + overview charts
- **Conditions Explorer:** Filterable tables + charts
- **Factors Explorer:** Interactive correlation-style explorer
- **Performance Explorer:** Trend lines and distribution plots
- **Treatment Explorer:** Interventions, uptake, and outcomes
- **Compare:** Side-by-side compare by cohort / region / subgroup

## Notes
- The backend performs an in-memory load of CSVs at startup and exposes tidy `/api/*` endpoints.
- Adjust the CSV column names in `server/src/loadData.js` mapping if needed.
