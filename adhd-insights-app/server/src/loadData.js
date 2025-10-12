import fs from 'fs';
import path from 'path';
import { parse } from 'csv-parse/sync';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, '..', 'data');

function readCsvIfExists(fname) {
  const fpath = path.join(DATA_DIR, fname);
  if (!fs.existsSync(fpath)) return [];
  const content = fs.readFileSync(fpath, 'utf-8');
  const records = parse(content, { columns: true, skip_empty_lines: true });
  return records;
}

export async function loadAllData() {
  const conditions = readCsvIfExists('processed_conditions_data.csv');
  const factors    = readCsvIfExists('processed_factors_data.csv');
  const performance= readCsvIfExists('processed_performance_data.csv');
  const treatment  = readCsvIfExists('processed_treatment_data.csv');
  return { conditions, factors, performance, treatment };
}

function numericColumns(rows) {
  if (!rows.length) return [];
  const first = rows[0];
  const cols = Object.keys(first);
  return cols.filter(c => rows.every(r => r[c] === '' || !isNaN(Number(r[c]))));
}

export function getDatasetsSummary(store) {
  const out = {};
  for (const [key, rows] of Object.entries(store)) {
    if (!rows || !rows.length) { out[key] = { rows: 0 }; continue; }
    const numCols = numericColumns(rows);
    const stats = {};
    for (const col of numCols) {
      const vals = rows.map(r => Number(r[col])).filter(v => !isNaN(v));
      if (!vals.length) continue;
      const sum = vals.reduce((a,b)=>a+b,0);
      const mean = sum / vals.length;
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      stats[col] = { count: vals.length, mean, min, max };
    }
    out[key] = { rows: rows.length, numeric_columns: numCols, stats };
  }
  return out;
}
