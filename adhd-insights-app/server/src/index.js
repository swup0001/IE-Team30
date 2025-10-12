import express from 'express';
import morgan from 'morgan';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { loadAllData, getDatasetsSummary } from './loadData.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(morgan('dev'));
app.use(cors());
app.use(express.json());

// Load CSVs into memory at startup
const store = await loadAllData();

// Simple health check
app.get('/api/health', (req, res) => {
  res.json({ ok: true, datasets: Object.keys(store) });
});

// Summary (counts, basic stats)
app.get('/api/summary', (req, res) => {
  res.json(getDatasetsSummary(store));
});

// Raw endpoints
app.get('/api/conditions', (req, res) => res.json(store.conditions || []));
app.get('/api/factors', (req, res) => res.json(store.factors || []));
app.get('/api/performance', (req, res) => res.json(store.performance || []));
app.get('/api/treatment', (req, res) => res.json(store.treatment || []));

// Example: grouped endpoint by a field (?by=State or ?by=Gender)
app.get('/api/group', (req, res) => {
  const { ds='factors', by } = req.query;
  const data = store[ds] || [];
  if (!by) return res.status(400).json({ error: "Query param 'by' is required" });
  const groups = {};
  for (const row of data) {
    const key = row[by] ?? 'Unknown';
    (groups[key] ||= []).push(row);
  }
  res.json(Object.entries(groups).map(([k,v]) => ({ key: k, count: v.length })));
});

// Serve production build of client if exists
const clientDist = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(clientDist));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(clientDist, 'index.html'), (err) => {
    if (err) next();
  });
});

const PORT = process.env.PORT || 5174;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
