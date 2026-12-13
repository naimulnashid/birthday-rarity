/**
 * Builds datasets.generated.js and data/years/<id>.json from the official files in data/:
 *  1. United States (1994–2014): US_births_1994-2003_CDC_NCHS.csv + US_births_2000-2014_SSA.csv
 *  2. United States (1969–1988): US_births_1969-1988_CDC_NBER.csv
 *  3. England & Wales (1995–2025): EnglandWales_births_ONS.xlsx (Table 12)
 *  4. Germany (2014–2025): Germany_births_Destatis.xlsx (Table 12612-20)
 *  5. France (1998–2024): France_births_INSEE_T79JNAIS.csv (INSEE T79JNAIS, France entière)
 *  6. Brazil (1996–2018): Brazil_births_1996-2018_SINASC.csv (68.2M DATASUS / SINASC records)
 *  7. New Zealand (1980–2023): NZ_births_1980-2023_StatsNZ.xlsx (Births rank & residents tables)
 *  8. Malaysia (1920–2022): Malaysia_births_data_gov_my.csv (complete years 1920–2022)
 *
 * Usage: node scripts/build-data.mjs
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dataDir = path.join(rootDir, 'data');
const yearsDir = path.join(dataDir, 'years');
const outPath = path.join(rootDir, 'datasets.generated.js');

const MONTH_DAYS = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const isLeapYear = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

fs.mkdirSync(yearsDir, { recursive: true });

/* ==========================================================================
   Lightweight Zero-Dependency XLSX Reader
   ========================================================================== */
function decodeXml(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extractXlsx(xlsxPath) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bday-xlsx-'));
  if (process.platform === 'win32') {
    execFileSync('powershell.exe', [
      '-NoProfile',
      '-Command',
      `Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::ExtractToDirectory('${xlsxPath.replace(/'/g, "''")}', '${tmpDir.replace(/'/g, "''")}')`,
    ]);
  } else {
    execFileSync('unzip', ['-qq', '-o', xlsxPath, '-d', tmpDir]);
  }
  return tmpDir;
}

function readSharedStrings(dir) {
  const p = path.join(dir, 'xl', 'sharedStrings.xml');
  if (!fs.existsSync(p)) return [];
  const xml = fs.readFileSync(p, 'utf8');
  const strings = [];
  for (const m of xml.matchAll(/<si>([\s\S]*?)<\/si>/g)) {
    const parts = [...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => decodeXml(t[1]));
    strings.push(parts.join(''));
  }
  return strings;
}

function listSheets(dir) {
  const wb = fs.readFileSync(path.join(dir, 'xl', 'workbook.xml'), 'utf8');
  const rels = fs.readFileSync(path.join(dir, 'xl', '_rels', 'workbook.xml.rels'), 'utf8');
  const relMap = new Map();
  for (const m of rels.matchAll(/Id="([^"]+)"[^>]*Target="([^"]+)"/g)) {
    relMap.set(m[1], m[2]);
  }
  const sheets = [];
  for (const m of wb.matchAll(/<sheet[^>]*name="([^"]+)"[^>]*r:id="([^"]+)"/g)) {
    sheets.push({ name: decodeXml(m[1]), target: relMap.get(m[2]) });
  }
  return sheets;
}

function readSheetRows(dir, target, sharedStrings) {
  const cleanTarget = target.replace(/^\/?xl\//, '');
  const xml = fs.readFileSync(path.join(dir, 'xl', cleanTarget), 'utf8');
  const rows = [];
  for (const rm of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
    const row = {};
    for (const cm of rm[1].matchAll(/<c\s+r="([A-Z]+)\d+"([^/>]*)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const col = cm[1];
      const attrs = cm[2];
      const body = cm[3] || '';
      if (!body) continue;
      const tMatch = attrs.match(/\bt="([^"]+)"/);
      const type = tMatch ? tMatch[1] : '';
      let val = '';
      if (type === 's') {
        const vm = body.match(/<v>(\d+)<\/v>/);
        val = vm ? sharedStrings[Number(vm[1])] ?? '' : '';
      } else if (type === 'inlineStr') {
        val = [...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => decodeXml(t[1])).join('');
      } else {
        const vm = body.match(/<v>([^<]*)<\/v>/);
        val = vm ? vm[1] : '';
      }
      row[col] = val;
    }
    rows.push(row);
  }
  return rows;
}

function emptyMonthTable() {
  const t = {};
  for (let m = 1; m <= 12; m++) t[m] = new Array(MONTH_DAYS[m]).fill(0);
  return t;
}

function emptyYearMonths(year) {
  const arr = [];
  for (let m = 1; m <= 12; m++) {
    const days = m === 2 ? (isLeapYear(year) ? 29 : 28) : MONTH_DAYS[m];
    arr.push(new Array(days).fill(0));
  }
  return arr;
}

function writeYearlyJson(id, byYear) {
  const years = Object.keys(byYear)
    .map(Number)
    .sort((a, b) => b - a);
  fs.writeFileSync(path.join(yearsDir, `${id}.json`), JSON.stringify(byYear), 'utf8');
  return years;
}

/* ==========================================================================
   1. United States (1994–2014, CDC NCHS + SSA)
   ========================================================================== */
function buildUS() {
  const parse = (filename, minY, maxY) =>
    fs
      .readFileSync(path.join(dataDir, filename), 'utf8')
      .trim()
      .split(/\r?\n/)
      .slice(1)
      .map((line) => {
        const [year, month, day, , births] = line.split(',').map(Number);
        return { year, month, day, births };
      })
      .filter((r) => r.year >= minY && r.year <= maxY);

  const rows = [
    ...parse('US_births_1994-2003_CDC_NCHS.csv', 1994, 1999),
    ...parse('US_births_2000-2014_SSA.csv', 2000, 2014),
  ];

  const totalYears = 21;
  const buckets = new Map();
  const byYear = {};

  for (const r of rows) {
    if (!byYear[r.year]) byYear[r.year] = emptyYearMonths(r.year);
    byYear[r.year][r.month - 1][r.day - 1] = r.births;

    const key = `${r.month}-${r.day}`;
    if (!buckets.has(key)) buckets.set(key, { m: r.month, d: r.day, sum: 0, count: 0 });
    const b = buckets.get(key);
    b.sum += r.births;
    b.count += 1;
  }

  const daily = emptyMonthTable();
  let leapYearAvg = 0;
  let leapYears = 0;

  for (const b of buckets.values()) {
    const isLeap = b.m === 2 && b.d === 29;
    if (isLeap) {
      leapYearAvg = Math.round(b.sum / b.count);
      leapYears = b.count;
      daily[2][28] = Math.round(b.sum / totalYears);
    } else {
      daily[b.m][b.d - 1] = Math.round(b.sum / b.count);
    }
  }

  const availableYears = writeYearlyJson('us', byYear);

  return {
    id: 'us',
    name: 'United States',
    shortName: 'US',
    years: '1994–2014',
    source: 'U.S. CDC (1994–1999) & SSA (2000–2014)',
    metricKind: 'dailyBirths',
    metricLabel: 'Avg. U.S. births',
    metricUnit: '/day',
    totalYears,
    leapYears,
    leapYearAvg,
    availableYears,
    daily,
  };
}

/* ==========================================================================
   1b. United States (1969–1988, CDC NCHS / NBER Natality)
   ========================================================================== */
function buildUS1969() {
  const lines = fs
    .readFileSync(path.join(dataDir, 'US_births_1969-1988_CDC_NBER.csv'), 'utf8')
    .trim()
    .split(/\r?\n/)
    .slice(1);

  const exactDays = new Map();

  for (const line of lines) {
    const [yStr, mStr, dStr, , bStr] = line.split(',');
    const year = Number(yStr);
    const month = Number(mStr);
    const day = Number(dStr);
    const births = Number(bStr);
    if (!Number.isInteger(year) || year < 1969 || year > 1988) continue;
    if (!Number.isInteger(month) || month < 1 || month > 12) continue;
    const maxD = month === 2 ? (isLeapYear(year) ? 29 : 28) : MONTH_DAYS[month];
    if (!Number.isInteger(day) || day < 1 || day > maxD) continue;
    if (!Number.isFinite(births) || births <= 0) continue;

    const k = `${year}-${month}-${day}`;
    exactDays.set(k, (exactDays.get(k) || 0) + births);
  }

  const totalYears = 20;
  const buckets = new Map();
  const byYear = {};

  for (const [k, births] of exactDays.entries()) {
    const [y, m, d] = k.split('-').map(Number);
    if (!byYear[y]) byYear[y] = emptyYearMonths(y);
    byYear[y][m - 1][d - 1] = births;

    const md = `${m}-${d}`;
    if (!buckets.has(md)) buckets.set(md, { m, d, sum: 0, count: 0 });
    const b = buckets.get(md);
    b.sum += births;
    b.count += 1;
  }

  const daily = emptyMonthTable();
  let leapYearAvg = 0;
  let leapYears = 0;

  for (const b of buckets.values()) {
    const isLeap = b.m === 2 && b.d === 29;
    if (isLeap) {
      leapYearAvg = Math.round(b.sum / b.count);
      leapYears = b.count;
      daily[2][28] = Math.round(b.sum / totalYears);
    } else {
      daily[b.m][b.d - 1] = Math.round(b.sum / b.count);
    }
  }

  const availableYears = writeYearlyJson('us1969', byYear);

  return {
    id: 'us1969',
    name: 'United States',
    shortName: 'US 1969–88',
    years: '1969–1988',
    source: 'U.S. CDC NCHS / NBER Natality (1969–1988)',
    metricKind: 'dailyBirths',
    metricLabel: 'Avg. U.S. births',
    metricUnit: '/day',
    totalYears,
    leapYears,
    leapYearAvg,
    availableYears,
    daily,
  };
}

/* ==========================================================================
   2. England & Wales (1995–2025, UK ONS Table 12)
   ========================================================================== */
function buildUK() {
  const dir = extractXlsx(path.join(dataDir, 'EnglandWales_births_ONS.xlsx'));
  try {
    const ss = readSharedStrings(dir);
    const sheets = listSheets(dir);
    const sheet = sheets.find((s) => /12/.test(s.name)) || sheets[sheets.length - 1];
    const rows = readSheetRows(dir, sheet.target, ss);

    const headerRow = rows.find((r) => Object.values(r).includes('2025') && Object.values(r).includes('1995'));
    if (!headerRow) throw new Error('Could not locate ONS Table 12 year header row');

    const yearCols = Object.entries(headerRow)
      .filter(([, val]) => /^\d{4}$/.test(String(val).trim()))
      .map(([col, val]) => ({ col, year: Number(val) }));

    const totalYears = yearCols.length;
    const daily = emptyMonthTable();
    const byYear = {};
    for (const { year } of yearCols) byYear[year] = emptyYearMonths(year);

    let leapYearAvg = 0;
    let leapYears = 0;

    for (const r of rows) {
      const dateStr = String(r.A || '').trim();
      const match = dateStr.match(/^(\d{2})\/(\d{2})$/);
      if (!match) continue;
      const day = Number(match[1]);
      const month = Number(match[2]);
      if (month < 1 || month > 12 || day < 1 || day > MONTH_DAYS[month]) continue;

      let sum = 0;
      let count = 0;
      for (const { col, year } of yearCols) {
        const raw = String(r[col] ?? '').trim();
        if (/^\d+(\.\d+)?$/.test(raw)) {
          const val = Math.round(Number(raw));
          sum += val;
          count += 1;
          if (day <= byYear[year][month - 1].length) {
            byYear[year][month - 1][day - 1] = val;
          }
        }
      }

      if (month === 2 && day === 29) {
        leapYearAvg = Math.round(sum / count);
        leapYears = count;
        daily[2][28] = Math.round(sum / totalYears);
      } else {
        daily[month][day - 1] = Math.round(sum / count);
      }
    }

    const yearsSorted = yearCols.map((y) => y.year).sort((a, b) => a - b);
    const availableYears = writeYearlyJson('uk', byYear);

    return {
      id: 'uk',
      name: 'England & Wales',
      shortName: 'UK (E&W)',
      years: `${yearsSorted[0]}–${yearsSorted[yearsSorted.length - 1]}`,
      source: 'UK Office for National Statistics (ONS Table 12)',
      metricKind: 'dailyBirths',
      metricLabel: 'Avg. E&W births',
      metricUnit: '/day',
      totalYears,
      leapYears,
      leapYearAvg,
      availableYears,
      daily,
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/* ==========================================================================
   3. Germany (2014–2025, Destatis Table 12612-20)
   ========================================================================== */
function buildDE() {
  const dir = extractXlsx(path.join(dataDir, 'Germany_births_Destatis.xlsx'));
  try {
    const ss = readSharedStrings(dir);
    const sheets = listSheets(dir);
    const sheet = sheets.find((s) => s.name === '12612-20');
    if (!sheet) throw new Error('Could not find sheet 12612-20 in Germany_births_Destatis.xlsx');

    const rows = readSheetRows(dir, sheet.target, ss);
    const dateHeaderRow = rows.find((r) => r.B === '01.01.' && r.C === '02.01.');
    if (!dateHeaderRow) throw new Error('Could not find date header row in Destatis 12612-20');

    const dateCols = [];
    for (const [col, val] of Object.entries(dateHeaderRow)) {
      const m = String(val).trim().match(/^(\d{2})\.(\d{2})\.$/);
      if (m) dateCols.push({ col, day: Number(m[1]), month: Number(m[2]) });
    }

    const yearRows = rows
      .map((r) => {
        const m = String(r.A || '').trim().match(/^(\d{4})(?:\s+\d+)?$/);
        return m ? { year: Number(m[1]), row: r } : null;
      })
      .filter(Boolean);

    const years = yearRows.map((x) => x.year).sort((a, b) => a - b);
    const totalYears = years.length;
    const daily = emptyMonthTable();
    const byYear = {};
    for (const y of years) byYear[y] = emptyYearMonths(y);

    let leapYearAvg = 0;
    let leapYears = 0;

    for (const { col, month, day } of dateCols) {
      let sum = 0;
      let count = 0;
      for (const { year, row: r } of yearRows) {
        const raw = String(r[col] ?? '').trim();
        if (/^\d+(\.\d+)?$/.test(raw)) {
          const val = Math.round(Number(raw));
          sum += val;
          count += 1;
          if (day <= byYear[year][month - 1].length) {
            byYear[year][month - 1][day - 1] = val;
          }
        }
      }
      if (month === 2 && day === 29) {
        leapYearAvg = Math.round(sum / count);
        leapYears = count;
        daily[2][28] = Math.round(sum / totalYears);
      } else {
        daily[month][day - 1] = Math.round(sum / count);
      }
    }

    const availableYears = writeYearlyJson('de', byYear);

    return {
      id: 'de',
      name: 'Germany',
      shortName: 'DE',
      years: `${years[0]}–${years[years.length - 1]}`,
      source: `Destatis Germany (Table 12612-20, ${years[0]}–${years[years.length - 1]})`,
      metricKind: 'dailyBirths',
      metricLabel: 'Avg. Germany births',
      metricUnit: '/day',
      totalYears,
      leapYears,
      leapYearAvg,
      availableYears,
      daily,
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/* ==========================================================================
   4. France (1998–2024 France entière, INSEE T79JNAIS)
   ========================================================================== */
function buildFR() {
  const lines = fs
    .readFileSync(path.join(dataDir, 'France_births_INSEE_T79JNAIS.csv'), 'utf8')
    .trim()
    .split(/\r?\n/)
    .slice(1);

  const yearsSet = new Set();
  const buckets = new Map();
  const byYear = {};

  for (const line of lines) {
    const [champ, yearStr, monthStr, dayStr, birthsStr] = line.split(';');
    if (champ !== 'FR') continue;
    if (!/^\d{4}$/.test(yearStr) || !/^\d{2}$/.test(monthStr) || !/^\d{2}$/.test(dayStr)) continue;

    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);
    const births = Number(birthsStr);
    if (!Number.isFinite(births) || month < 1 || month > 12 || day < 1 || day > MONTH_DAYS[month]) continue;

    yearsSet.add(year);
    if (!byYear[year]) byYear[year] = emptyYearMonths(year);
    if (day <= byYear[year][month - 1].length) {
      byYear[year][month - 1][day - 1] = births;
    }

    const key = `${month}-${day}`;
    if (!buckets.has(key)) buckets.set(key, { m: month, d: day, sum: 0, count: 0 });
    const b = buckets.get(key);
    b.sum += births;
    b.count += 1;
  }

  const years = [...yearsSet].sort((a, b) => a - b);
  const totalYears = years.length;
  const daily = emptyMonthTable();
  let leapYearAvg = 0;
  let leapYears = 0;

  for (const b of buckets.values()) {
    const isLeap = b.m === 2 && b.d === 29;
    if (isLeap) {
      leapYearAvg = Math.round(b.sum / b.count);
      leapYears = b.count;
      daily[2][28] = Math.round(b.sum / totalYears);
    } else {
      daily[b.m][b.d - 1] = Math.round(b.sum / b.count);
    }
  }

  const availableYears = writeYearlyJson('fr', byYear);

  return {
    id: 'fr',
    name: 'France',
    shortName: 'FR',
    years: `${years[0]}–${years[years.length - 1]}`,
    source: `INSEE France (T79JNAIS, ${years[0]}–${years[years.length - 1]})`,
    metricKind: 'dailyBirths',
    metricLabel: 'Avg. France births',
    metricUnit: '/day',
    totalYears,
    leapYears,
    leapYearAvg,
    availableYears,
    daily,
  };
}

/* ==========================================================================
   5. Brazil (1996–2018, Ministry of Health DATASUS / SINASC)
   ========================================================================== */
function buildBR() {
  const csvPath = path.join(dataDir, 'Brazil_births_1996-2018_SINASC.csv');
  const lines = fs.readFileSync(csvPath, 'utf8').trim().split(/\r?\n/).slice(1);

  const yearsSet = new Set();
  const buckets = new Map();
  const byYear = {};

  for (const line of lines) {
    const [yStr, mStr, dStr, bStr] = line.split(',');
    const year = Number(yStr);
    const month = Number(mStr);
    const day = Number(dStr);
    const births = Number(bStr);
    if (!Number.isInteger(year) || !Number.isFinite(births)) continue;

    yearsSet.add(year);
    if (!byYear[year]) byYear[year] = emptyYearMonths(year);
    if (day <= byYear[year][month - 1].length) {
      byYear[year][month - 1][day - 1] = births;
    }

    const key = `${month}-${day}`;
    if (!buckets.has(key)) buckets.set(key, { m: month, d: day, sum: 0, count: 0 });
    const b = buckets.get(key);
    b.sum += births;
    b.count += 1;
  }

  const years = [...yearsSet].sort((a, b) => a - b);
  const totalYears = years.length;
  const daily = emptyMonthTable();
  let leapYearAvg = 0;
  let leapYears = 0;

  for (const b of buckets.values()) {
    const isLeap = b.m === 2 && b.d === 29;
    if (isLeap) {
      leapYearAvg = Math.round(b.sum / b.count);
      leapYears = b.count;
      daily[2][28] = Math.round(b.sum / totalYears);
    } else {
      daily[b.m][b.d - 1] = Math.round(b.sum / b.count);
    }
  }

  const availableYears = writeYearlyJson('br', byYear);

  return {
    id: 'br',
    name: 'Brazil',
    shortName: 'BR',
    years: `${years[0]}–${years[years.length - 1]}`,
    source: `Brazil Ministry of Health · DATASUS / SINASC (${years[0]}–${years[years.length - 1]})`,
    metricKind: 'dailyBirths',
    metricLabel: 'Avg. Brazil births',
    metricUnit: '/day',
    totalYears,
    leapYears,
    leapYearAvg,
    availableYears,
    daily,
  };
}

/* ==========================================================================
   6. New Zealand (1980–2023, Stats NZ — aggregate only)
   ========================================================================== */
function buildNZ() {
  const dir = extractXlsx(path.join(dataDir, 'NZ_births_1980-2023_StatsNZ.xlsx'));
  try {
    const ss = readSharedStrings(dir);
    const sheets = listSheets(dir);
    const rankRows = readSheetRows(dir, sheets[0].target, ss);
    const peopleRows = readSheetRows(dir, sheets[1].target, ss);

    const monthCols = ['B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M'];
    const daily = emptyMonthTable();
    const officialRanks = emptyMonthTable();

    for (const r of peopleRows) {
      const day = Number(r.A);
      if (!Number.isInteger(day) || day < 1 || day > 31 || r.C === 'Feb') continue;
      for (let m = 1; m <= 12; m++) {
        if (day > MONTH_DAYS[m]) continue;
        const val = Number(r[monthCols[m - 1]]);
        if (Number.isFinite(val) && val > 0) daily[m][day - 1] = Math.round(val);
      }
    }

    for (const r of rankRows) {
      const day = Number(r.A);
      if (!Number.isInteger(day) || day < 1 || day > 31 || r.C === 'Feb') continue;
      for (let m = 1; m <= 12; m++) {
        if (day > MONTH_DAYS[m]) continue;
        const val = Number(r[monthCols[m - 1]]);
        if (Number.isInteger(val) && val > 0) officialRanks[m][day - 1] = val;
      }
    }

    return {
      id: 'nz',
      name: 'New Zealand',
      shortName: 'NZ',
      years: '1980–2023',
      source: 'Stats NZ (1980–2023, scaled to 5.4M population)',
      metricKind: 'residents',
      metricLabel: 'Est. NZ residents',
      metricUnit: 'people',
      totalYears: 44,
      leapYears: 11,
      leapYearAvg: null,
      availableYears: [],
      daily,
      officialRanks,
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/* ==========================================================================
   7. Malaysia (1920–2022 complete years, data.gov.my)
   ========================================================================== */
function buildMY() {
  const lines = fs
    .readFileSync(path.join(dataDir, 'Malaysia_births_data_gov_my.csv'), 'utf8')
    .trim()
    .split(/\r?\n/)
    .slice(1);

  const totalYears = 2022 - 1920 + 1;
  const buckets = new Map();
  const byYear = {};

  for (const line of lines) {
    const [dateStr, state, birthsStr] = line.split(',');
    if (state !== 'Malaysia') continue;
    const [yStr, mStr, dStr] = dateStr.split('-');
    const year = Number(yStr);
    if (year < 1920 || year > 2022) continue;
    const month = Number(mStr);
    const day = Number(dStr);
    const births = Number(birthsStr);
    if (!Number.isFinite(births)) continue;

    if (!byYear[year]) byYear[year] = emptyYearMonths(year);
    if (day <= byYear[year][month - 1].length) {
      byYear[year][month - 1][day - 1] = births;
    }

    const key = `${month}-${day}`;
    if (!buckets.has(key)) buckets.set(key, { m: month, d: day, sum: 0, count: 0 });
    const b = buckets.get(key);
    b.sum += births;
    b.count += 1;
  }

  const daily = emptyMonthTable();
  let leapYearAvg = 0;
  let leapYears = 0;

  for (const b of buckets.values()) {
    const isLeap = b.m === 2 && b.d === 29;
    if (isLeap) {
      leapYearAvg = Math.round(b.sum / b.count);
      leapYears = b.count;
      daily[2][28] = Math.round(b.sum / totalYears);
    } else {
      daily[b.m][b.d - 1] = Math.round(b.sum / b.count);
    }
  }

  const availableYears = writeYearlyJson('my', byYear);

  return {
    id: 'my',
    name: 'Malaysia',
    shortName: 'MY',
    years: '1920–2022',
    source: 'data.gov.my / JPN Malaysia (1920–2022)',
    metricKind: 'dailyBirths',
    metricLabel: 'Avg. Malaysia births',
    metricUnit: '/day',
    totalYears,
    leapYears,
    leapYearAvg,
    availableYears,
    daily,
  };
}

/* ==========================================================================
   8. Combined — Equal-Weighted (7 Countries) & Birth-Weighted (6 Countries)
   ========================================================================== */
function buildCombined(countryDatasets) {
  const daily = emptyMonthTable();
  const normalizedPerCountry = countryDatasets.map((ds) => {
    let total = 0;
    for (let m = 1; m <= 12; m++) {
      for (let d = 1; d <= MONTH_DAYS[m]; d++) total += ds.daily[m][d - 1];
    }
    const mean = total / (365 + ds.leapYears / ds.totalYears);
    return { ds, mean };
  });

  for (let m = 1; m <= 12; m++) {
    for (let d = 1; d <= MONTH_DAYS[m]; d++) {
      let sumIndex = 0;
      for (const { ds, mean } of normalizedPerCountry) {
        sumIndex += (ds.daily[m][d - 1] / mean) * 100;
      }
      daily[m][d - 1] = Math.round((sumIndex / normalizedPerCountry.length) * 10) / 10;
    }
  }

  return {
    id: 'all',
    name: 'Combined',
    shortName: '7-Country',
    years: 'Equal-weighted · 7 countries',
    source: 'Equal-weighted index of US, England & Wales, Germany, France, Brazil, New Zealand (resident-count) & Malaysia',
    metricKind: 'index',
    metricLabel: '7-country index',
    metricUnit: 'avg = 100',
    totalYears: 4,
    leapYears: 1,
    leapYearAvg: null,
    availableYears: [],
    daily,
  };
}

function buildCombinedWeighted(dailyBirthDatasets) {
  const daily = emptyMonthTable();
  let leapYearAvgSum = 0;

  for (const ds of dailyBirthDatasets) {
    leapYearAvgSum += ds.leapYearAvg || 0;
    for (let m = 1; m <= 12; m++) {
      for (let d = 1; d <= MONTH_DAYS[m]; d++) {
        daily[m][d - 1] += ds.daily[m][d - 1];
      }
    }
  }

  return {
    id: 'allWeighted',
    name: 'Combined',
    shortName: '6-Country',
    years: 'Birth-weighted · 6 countries',
    source: 'Sum of avg. daily births across US, England & Wales, Germany, France, Brazil & Malaysia (excludes NZ resident-count data)',
    metricKind: 'dailyBirths',
    metricLabel: 'Combined daily births',
    metricUnit: '/day',
    totalYears: 4,
    leapYears: 1,
    leapYearAvg: leapYearAvgSum,
    availableYears: [],
    daily,
  };
}

const usModern = buildUS();
const us1969 = buildUS1969();
const uk = buildUK();
const de = buildDE();
const fr = buildFR();
const br = buildBR();
const nz = buildNZ();
const my = buildMY();

const datasets = {
  all: buildCombined([usModern, uk, de, fr, br, nz, my]),
  allWeighted: buildCombinedWeighted([usModern, uk, de, fr, br, my]),
  us: usModern,
  us1969,
  uk,
  de,
  fr,
  br,
  nz,
  my,
};

const banner = `// Auto-generated by scripts/build-data.mjs from official files in data/. Do not edit by hand.\n`;
const output = `${banner}export const RAW_DATASETS = ${JSON.stringify(datasets, null, 2)};\n`;
fs.writeFileSync(outPath, output, 'utf8');

for (const ds of Object.values(datasets)) {
  const yrs = ds.availableYears.length
    ? `${ds.availableYears.length} individual years (${ds.availableYears[ds.availableYears.length - 1]}–${ds.availableYears[0]})`
    : 'aggregate only';
  console.log(`${ds.id}: ${yrs}`);
}
