import {
  COUNTRY_ERAS,
  DATASET_LIST,
  MONTHS,
  getConceptionWindow,
  getContextualFact,
  getDataset,
  getYearDataset,
  isLeapYear,
} from './data.js';
import { renderShareCard } from './card.js';

const THEME_KEY = 'onyx.theme.v1';

// DOM references
const countryTabs = document.getElementById('country-tabs');
const monthSelect = document.getElementById('month-select');
const daySelect = document.getElementById('day-select');
const yearField = document.getElementById('year-field');
const yearSelect = document.getElementById('year-select');
const btnRandom = document.getElementById('btn-random');
const btnToday = document.getElementById('btn-today');
const btnCommon = document.getElementById('btn-common');
const btnRarest = document.getElementById('btn-rarest');
const btnTheme = document.getElementById('btn-theme');

const heroControlsRow = document.getElementById('hero-controls-row');
const tierBadge = document.getElementById('tier-badge');
const measureBadge = document.getElementById('measure-badge');
const eraSwitch = document.getElementById('era-switch');
const yearResetPill = document.getElementById('year-reset-pill');
const yearResetLabel = document.getElementById('year-reset-label');
const resultDateHeading = document.getElementById('result-date-heading');
const rankNumber = document.getElementById('rank-number');
const rankDenom = document.getElementById('rank-denom');
const meterCommonLabel = document.getElementById('meter-common-label');
const percentileLabel = document.getElementById('percentile-label');
const meterThumb = document.getElementById('meter-thumb');
const meterThumbCompare = document.getElementById('meter-thumb-compare');
const statPrimaryLabel = document.getElementById('stat-primary-label');
const statPrimaryUnit = document.getElementById('stat-primary-unit');
const statUsBirths = document.getElementById('stat-us-births');
const statUsSub = document.getElementById('stat-us-sub');
const statTwinsLabel = document.getElementById('stat-twins-label');
const statTwinsUnit = document.getElementById('stat-twins-unit');
const statTwinsSub = document.getElementById('stat-twins-sub');
const statGlobalTwins = document.getElementById('stat-global-twins');
const statVsAvg = document.getElementById('stat-vs-avg');
const statTierDesc = document.getElementById('stat-tier-desc');
const statConception = document.getElementById('stat-conception');
const resultFact = document.getElementById('result-fact');

const btnOpenCard = document.getElementById('btn-open-card');
const btnCompare = document.getElementById('btn-compare');
const comparePanel = document.getElementById('compare-panel');
const compareMonthSelect = document.getElementById('compare-month-select');
const compareDaySelect = document.getElementById('compare-day-select');
const btnCompareClear = document.getElementById('btn-compare-clear');
const compareSummary = document.getElementById('compare-summary');

const worldGrid = document.getElementById('world-grid');
const worldSummary = document.getElementById('world-summary');

const shareDialog = document.getElementById('share-dialog');
const btnCloseCard = document.getElementById('btn-close-card');
const shareCardCanvas = document.getElementById('share-card-canvas');
const cardNameInput = document.getElementById('card-name-input');
const cardFormatGroup = document.getElementById('card-format-group');
const cardThemeGroup = document.getElementById('card-theme-group');
const btnCardCopy = document.getElementById('btn-card-copy');
const btnCardDownload = document.getElementById('btn-card-download');
const btnCardShare = document.getElementById('btn-card-share');

const heatmapFigure = document.getElementById('heatmap-figure');
const heatmapGrid = document.getElementById('heatmap-grid');
const heatmapTooltip = document.getElementById('heatmap-tooltip');
const heatmapSummary = document.getElementById('heatmap-summary');
const datasetSourceNote = document.getElementById('dataset-source-note');
const inspectorDate = document.getElementById('inspector-date');
const inspectorRank = document.getElementById('inspector-rank');
const inspectorBirths = document.getElementById('inspector-births');

const monthBarsContainer = document.getElementById('month-bars');
const monthsPeak = document.getElementById('months-peak');
const listMostCommon = document.getElementById('list-most-common');
const listRarest = document.getElementById('list-rarest');
const footerYear = document.getElementById('footer-year');
const toastEl = document.getElementById('toast');
const liveAnnouncer = document.getElementById('live-announcer');

const WORLD_COUNTRIES = ['us', 'uk', 'de', 'fr', 'br', 'nz', 'my'];

let currentDatasetId = 'allWeighted';
let currentYear = null; // null = All years, or integer year
let currentDataset = getDataset(currentDatasetId);
let currentKey = '9-9';
let compareKey = null; // Optional 2nd birthday for side-by-side comparison
let cardFormat = 'square';
let cardTheme = 'light';

const cellMap = new Map();
let announceTimer = null;
let toastTimer = null;

function announce(message) {
  if (announceTimer) clearTimeout(announceTimer);
  liveAnnouncer.textContent = '';
  announceTimer = setTimeout(() => {
    liveAnnouncer.textContent = message;
  }, 50);
}

function showToast(message) {
  if (toastTimer) clearTimeout(toastTimer);
  toastEl.textContent = message;
  if (typeof toastEl.showPopover === 'function') {
    try {
      toastEl.hidePopover();
    } catch {
      // Not open yet
    }
    toastEl.showPopover();
  } else {
    toastEl.hidden = false;
  }
  toastTimer = setTimeout(() => {
    if (typeof toastEl.hidePopover === 'function') {
      try {
        toastEl.hidePopover();
      } catch {
        // Already hidden
      }
    } else {
      toastEl.hidden = true;
    }
  }, 2400);
}

/** Map rarity rank (#1 = rarest, #366 = most common) onto 12 frequency steps (1 = lowest births, 12 = highest births) */
function getHeatStep(rank, totalDays) {
  return Math.min(12, Math.max(1, Math.ceil((rank / totalDays) * 12)));
}

function formatCompactCount(n) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${Math.round(n / 1_000)}K`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

function formatSignedPercent(val) {
  const rounded = val.toFixed(1);
  return val >= 0 ? `+${rounded}%` : `${rounded}%`;
}

function formatValue(value, dataset) {
  return dataset.metricKind === 'index' ? value.toFixed(1) : value.toLocaleString();
}

function formatValueWithUnit(value, dataset) {
  if (dataset.isSingleYear) return value.toLocaleString();
  if (dataset.metricKind === 'index') return `${value.toFixed(1)} idx`;
  return dataset.metricKind === 'residents'
    ? value.toLocaleString()
    : `${value.toLocaleString()}/day`;
}

/* ==========================================================================
   Theme Toggle (Onyx onyx.theme.v1)
   ========================================================================== */
function syncThemeButtonLabel() {
  const active = document.documentElement.getAttribute('data-theme') || 'light';
  const next = active === 'dark' ? 'light' : 'dark';
  const label = `Switch to ${next} theme`;
  btnTheme.setAttribute('aria-label', label);
  btnTheme.setAttribute('title', label);
}

function toggleTheme() {
  const active = document.documentElement.getAttribute('data-theme') || 'light';
  const next = active === 'dark' ? 'light' : 'dark';
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    // Ignore storage errors
  }
  if (typeof window.__onyxTheme === 'function') {
    window.__onyxTheme();
  } else {
    document.documentElement.setAttribute('data-theme', next);
    document.documentElement.style.colorScheme = next;
  }
  syncThemeButtonLabel();
  announce(`Switched to ${next} theme.`);
}

/* ==========================================================================
   Country Tabs & Era / Year Switchers
   ========================================================================== */
function renderCountryTabs() {
  const frag = document.createDocumentFragment();
  for (const ds of DATASET_LIST) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tab-btn';
    btn.dataset.country = ds.id;
    btn.title = `${ds.name} (${ds.years})`;
    btn.textContent = ds.name;
    btn.addEventListener('click', () => {
      if (ds.id === getParentCountryId(currentDatasetId)) return;
      selectCountry(ds.id, { preserveYear: true, announceChange: true });
    });
    frag.appendChild(btn);
  }
  countryTabs.appendChild(frag);
}

function getParentCountryId(datasetId) {
  if (datasetId === 'us1969') return 'us';
  if (datasetId === 'all' || datasetId === 'allWeighted') return 'allWeighted';
  return datasetId;
}

function renderEraSwitch(datasetId) {
  const parentId = getParentCountryId(datasetId);
  const eras = COUNTRY_ERAS[parentId];
  if (!eras) {
    eraSwitch.hidden = true;
    eraSwitch.innerHTML = '';
    return;
  }

  eraSwitch.hidden = false;
  eraSwitch.innerHTML = '';
  const frag = document.createDocumentFragment();
  for (const era of eras) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `era-btn${era.id === datasetId ? ' is-active' : ''}`;
    btn.textContent = era.label;
    btn.setAttribute('aria-pressed', era.id === datasetId ? 'true' : 'false');
    btn.addEventListener('click', () => {
      if (era.id === currentDatasetId) return;
      selectCountry(era.id, { preserveYear: false, announceChange: true });
    });
    frag.appendChild(btn);
  }
  eraSwitch.appendChild(frag);
}

function populateYearSelect(baseDataset, selectedYear) {
  const years = baseDataset.availableYears || [];
  yearSelect.innerHTML = '';

  if (years.length === 0) {
    yearField.hidden = true;
    yearSelect.disabled = true;
    yearSelect.value = '';
    return null;
  }

  yearField.hidden = false;
  yearSelect.disabled = false;
  yearSelect.title = `Filter ${baseDataset.name} to a specific birth year`;

  const allOpt = document.createElement('option');
  allOpt.value = '';
  allOpt.textContent = 'All years';
  yearSelect.appendChild(allOpt);

  const frag = document.createDocumentFragment();
  for (const y of years) {
    const opt = document.createElement('option');
    opt.value = String(y);
    opt.textContent = String(y);
    frag.appendChild(opt);
  }
  yearSelect.appendChild(frag);

  const validYear = selectedYear && years.includes(selectedYear) ? selectedYear : null;
  yearSelect.value = validYear ? String(validYear) : '';
  return validYear;
}

async function selectCountry(
  countryId,
  { year = null, preserveYear = false, updateUrl = true, announceChange = false } = {}
) {
  const baseDataset = getDataset(countryId);
  currentDatasetId = baseDataset.id;
  const activeTabId = getParentCountryId(currentDatasetId);

  countryTabs.querySelectorAll('.tab-btn').forEach((btn) => {
    const active = btn.dataset.country === activeTabId;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-current', active ? 'true' : 'false');
  });

  renderEraSwitch(currentDatasetId);
  measureBadge.hidden = baseDataset.metricKind !== 'residents';

  const desiredYear = preserveYear ? currentYear : year;
  currentYear = populateYearSelect(baseDataset, desiredYear);

  if (currentYear) {
    currentDataset = await getYearDataset(currentDatasetId, currentYear);
  } else {
    currentDataset = baseDataset;
  }

  applyDatasetToView({ updateUrl, announceChange });
}

async function selectYear(yearValue) {
  const baseDataset = getDataset(currentDatasetId);
  const parsed = yearValue ? Number(yearValue) : null;
  currentYear = parsed && baseDataset.availableYears?.includes(parsed) ? parsed : null;
  yearSelect.value = currentYear ? String(currentYear) : '';

  if (currentYear) {
    currentDataset = await getYearDataset(currentDatasetId, currentYear);
  } else {
    currentDataset = baseDataset;
  }

  applyDatasetToView({ updateUrl: true, announceChange: true });
}

function syncHeroControlsRow() {
  if (currentYear) {
    yearResetPill.hidden = false;
    yearResetLabel.textContent = `Showing ${currentYear}`;
  } else {
    yearResetPill.hidden = true;
  }
  heroControlsRow.hidden = eraSwitch.hidden && measureBadge.hidden && yearResetPill.hidden;
}

function applyDatasetToView({ updateUrl = true, announceChange = false } = {}) {
  syncHeroControlsRow();
  statPrimaryLabel.textContent = currentDataset.metricLabel;
  statPrimaryUnit.textContent = currentDataset.metricUnit;
  heatmapSummary.textContent = currentDataset.isSingleYear
    ? `${currentDataset.name} · ${currentDataset.selectedYear} (${currentDataset.totalDays} days) · 12-step violet scale`
    : `${currentDataset.name} (${currentDataset.years}) · 12-step violet scale`;
  datasetSourceNote.textContent = `Source: ${currentDataset.source}`;

  updateHeatmapCells();
  renderMonthlyBars();
  renderExtremes();

  const [m, d] = currentKey.split('-').map(Number);
  selectBirthday(m, d, { updateUrl, announceSelection: false });

  if (announceChange) {
    const entry = currentDataset.byKey.get(currentKey);
    const scope = currentDataset.isSingleYear
      ? `${currentDataset.name} (${currentDataset.selectedYear})`
      : `${currentDataset.name} (${currentDataset.years})`;
    announce(`Showing ${scope}. ${entry.label} ranks #${entry.rank} of ${currentDataset.totalDays}.`);
  }
}

/* ==========================================================================
   Picker Controls
   ========================================================================== */
function populateMonthSelect() {
  const frag = document.createDocumentFragment();
  for (const m of MONTHS) {
    const opt = document.createElement('option');
    opt.value = String(m.index);
    opt.textContent = m.name;
    frag.appendChild(opt);
  }
  monthSelect.appendChild(frag);
}

function getMaxDaysForMonth(monthIndex) {
  if (monthIndex === 2 && currentDataset.isSingleYear && !isLeapYear(currentDataset.selectedYear)) {
    return 28;
  }
  return MONTHS[monthIndex - 1].days;
}

function populateDaySelect(monthIndex, selectedDay) {
  const maxDays = getMaxDaysForMonth(monthIndex);
  const clampedDay = Math.min(selectedDay, maxDays);

  daySelect.innerHTML = '';
  const frag = document.createDocumentFragment();
  for (let d = 1; d <= maxDays; d++) {
    const opt = document.createElement('option');
    opt.value = String(d);
    opt.textContent = String(d);
    frag.appendChild(opt);
  }
  daySelect.appendChild(frag);
  daySelect.value = String(clampedDay);
  return clampedDay;
}

/* ==========================================================================
   Heatmap Rendering & Updating
   ========================================================================== */
function showCellTooltip(btn, entry) {
  const figRect = heatmapFigure.getBoundingClientRect();
  const cellRect = btn.getBoundingClientRect();
  const rawLeft = cellRect.left - figRect.left + cellRect.width / 2;
  const clampedLeft = Math.min(figRect.width - 110, Math.max(110, rawLeft));
  const top = cellRect.top - figRect.top;

  const valText = currentDataset.isSingleYear
    ? `${entry.avgBirths.toLocaleString()} births`
    : formatValueWithUnit(entry.avgBirths, currentDataset);

  heatmapTooltip.innerHTML = `<strong>${entry.shortLabel}</strong> <span class="tt-rank">#${entry.rank}</span> <span class="tt-muted">&middot; ${valText}</span>`;
  heatmapTooltip.style.left = `${clampedLeft}px`;
  heatmapTooltip.style.top = `${top}px`;
  heatmapTooltip.hidden = false;
}

function hideCellTooltip() {
  heatmapTooltip.hidden = true;
}

function buildHeatmapSkeleton() {
  const frag = document.createDocumentFragment();

  const corner = document.createElement('div');
  corner.setAttribute('aria-hidden', 'true');
  frag.appendChild(corner);

  for (let d = 1; d <= 31; d++) {
    const hdr = document.createElement('div');
    hdr.className = 'heatmap-day-hdr';
    hdr.textContent = String(d);
    hdr.setAttribute('aria-hidden', 'true');
    frag.appendChild(hdr);
  }

  for (const m of MONTHS) {
    const rowLabel = document.createElement('div');
    rowLabel.className = 'heatmap-month-lbl';
    rowLabel.textContent = m.short;
    rowLabel.setAttribute('aria-hidden', 'true');
    frag.appendChild(rowLabel);

    for (let d = 1; d <= 31; d++) {
      if (d > m.days) {
        const empty = document.createElement('span');
        empty.className = 'heatmap-empty';
        empty.setAttribute('aria-hidden', 'true');
        frag.appendChild(empty);
        continue;
      }

      const key = `${m.index}-${d}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'heatmap-cell hm-1';
      btn.dataset.key = key;
      btn.dataset.month = String(m.index);
      btn.dataset.day = String(d);
      btn.setAttribute('aria-pressed', 'false');

      btn.addEventListener('mouseenter', () => {
        const entry = currentDataset.byKey.get(key);
        if (entry) {
          updateInspector(entry);
          showCellTooltip(btn, entry);
        }
      });
      btn.addEventListener('focus', () => {
        const entry = currentDataset.byKey.get(key);
        if (entry) {
          updateInspector(entry);
          showCellTooltip(btn, entry);
        }
      });
      btn.addEventListener('blur', hideCellTooltip);
      btn.addEventListener('click', () => {
        if (!currentDataset.byKey.has(key)) return;
        selectBirthday(m.index, d, { announceSelection: true });
      });

      cellMap.set(key, btn);
      frag.appendChild(btn);
    }
  }

  heatmapGrid.appendChild(frag);

  heatmapGrid.addEventListener('mouseleave', () => {
    hideCellTooltip();
    const selected = currentDataset.byKey.get(currentKey);
    if (selected) updateInspector(selected);
  });

  heatmapGrid.addEventListener('keydown', (e) => {
    const target = e.target;
    if (!(target instanceof HTMLButtonElement) || !target.dataset.key) return;

    let m = Number(target.dataset.month);
    let d = Number(target.dataset.day);

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      d = d < getMaxDaysForMonth(m) ? d + 1 : 1;
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      d = d > 1 ? d - 1 : getMaxDaysForMonth(m);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      m = m < 12 ? m + 1 : 1;
      d = Math.min(d, getMaxDaysForMonth(m));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      m = m > 1 ? m - 1 : 12;
      d = Math.min(d, getMaxDaysForMonth(m));
    } else {
      return;
    }

    const nextCell = cellMap.get(`${m}-${d}`);
    if (nextCell && !nextCell.disabled) nextCell.focus();
  });
}

function updateHeatmapCells() {
  for (const [key, btn] of cellMap.entries()) {
    const entry = currentDataset.byKey.get(key);
    if (!entry) {
      btn.className = 'heatmap-cell is-unavailable';
      btn.disabled = true;
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute(
        'aria-label',
        `February 29 did not occur in ${currentDataset.selectedYear}`
      );
      continue;
    }
    btn.disabled = false;
    const step = getHeatStep(entry.rank, currentDataset.totalDays);
    const selected = key === currentKey;
    const compared = Boolean(compareKey && key === compareKey && key !== currentKey);
    btn.className = `heatmap-cell hm-${step}${selected ? ' is-selected' : ''}${compared ? ' is-compared' : ''}`;
    btn.setAttribute(
      'aria-label',
      `${entry.label} (${currentDataset.name}): rank ${entry.rank} of ${currentDataset.totalDays}, ${formatValueWithUnit(entry.avgBirths, currentDataset)}`
    );
  }
}

function updateInspector(entry) {
  inspectorDate.textContent = entry.weekday ? `${entry.label} (${entry.weekday.slice(0, 3)})` : entry.label;
  inspectorRank.textContent = `#${entry.rank} of ${currentDataset.totalDays}`;
  if (entry.isLeapDay && entry.leapYearBirths) {
    inspectorBirths.textContent = `${entry.avgBirths.toLocaleString()}/yr (${entry.leapYearBirths.toLocaleString()} on leap years)`;
  } else if (currentDataset.isSingleYear) {
    inspectorBirths.textContent = `${entry.avgBirths.toLocaleString()} births`;
  } else {
    inspectorBirths.textContent = formatValueWithUnit(entry.avgBirths, currentDataset);
  }
}

/* ==========================================================================
   Monthly Seasonality & Extremes
   ========================================================================== */
function renderMonthlyBars() {
  const { monthlyStats } = currentDataset;
  const sortedMonths = [...monthlyStats].sort((a, b) => b.avgDailyBirths - a.avgDailyBirths);
  const busiest = sortedMonths[0];
  const quietest = sortedMonths[sortedMonths.length - 1];

  const peakSuffix = currentDataset.isSingleYear
    ? `${busiest.avgDailyBirths.toLocaleString()}/day`
    : formatValueWithUnit(busiest.avgDailyBirths, currentDataset);
  monthsPeak.textContent = `Busiest ${busiest.name} · ${peakSuffix}`;

  const spread = Math.max(1, busiest.avgDailyBirths - quietest.avgDailyBirths);
  const minVal = Math.max(0, quietest.avgDailyBirths - spread * 0.65);
  const maxVal = busiest.avgDailyBirths + spread * 0.12;

  monthBarsContainer.innerHTML = '';
  const frag = document.createDocumentFragment();
  for (const m of monthlyStats) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'month-row';
    row.dataset.month = String(m.index);
    row.setAttribute('aria-pressed', 'false');

    const pct = Math.max(10, Math.round(((m.avgDailyBirths - minVal) / (maxVal - minVal)) * 100));

    row.innerHTML = `
      <span class="month-row-name">${m.short}</span>
      <div class="month-bar-track" aria-hidden="true">
        <div class="month-bar-fill" style="width: ${pct}%"></div>
      </div>
      <span class="month-row-val">${formatValue(m.avgDailyBirths, currentDataset)}</span>
    `;

    row.addEventListener('click', () => {
      const curr = currentDataset.byKey.get(currentKey);
      const day = curr ? Math.min(curr.day, getMaxDaysForMonth(m.index)) : 1;
      selectBirthday(m.index, day, { announceSelection: true });
    });

    frag.appendChild(row);
  }
  monthBarsContainer.appendChild(frag);
}

function renderExtremes() {
  const rarest10 = currentDataset.sorted.slice(0, 10);
  const mostCommon10 = currentDataset.sorted.slice(-10).reverse();

  const populateList = (container, items) => {
    container.innerHTML = '';
    const frag = document.createDocumentFragment();
    for (const entry of items) {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'extreme-btn';
      btn.dataset.key = entry.key;
      btn.innerHTML = `
        <span class="extreme-label"><span class="extreme-rank">#${entry.rank}</span>${entry.shortLabel}</span>
        <span class="extreme-births">${formatValueWithUnit(entry.avgBirths, currentDataset)}</span>
      `;
      btn.addEventListener('click', () => {
        selectBirthday(entry.month, entry.day, { announceSelection: true });
      });
      li.appendChild(btn);
      frag.appendChild(li);
    }
    container.appendChild(frag);
  };

  populateList(listRarest, rarest10);
  populateList(listMostCommon, mostCommon10);
}

/* ==========================================================================
   Around the World Comparison Strip
   ========================================================================== */
function renderWorldComparison(month, day) {
  const key = `${month}-${day}`;
  const activeParent = getParentCountryId(currentDatasetId);
  const items = [];

  for (const id of WORLD_COUNTRIES) {
    const ds = getDataset(id);
    const entry = ds.byKey.get(key);
    if (!entry) continue;
    items.push({ ds, entry });
  }

  items.sort((a, b) => a.entry.rank - b.entry.rank);

  if (items.length > 0) {
    const top = items[0];
    const bottom = items[items.length - 1];
    worldSummary.textContent = `Rarest in ${top.ds.shortName} (#${top.entry.rank}) · Most common in ${bottom.ds.shortName} (#${bottom.entry.rank})`;
  }

  worldGrid.innerHTML = '';
  const frag = document.createDocumentFragment();
  for (const { ds, entry } of items) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'listitem';
    const isCurrent = activeParent === ds.id;
    btn.className = `world-tile${isCurrent ? ' is-current' : ''}`;
    btn.title = `Switch to ${ds.name} (${ds.years})`;
    const rarityStep = Math.min(12, Math.max(1, Math.ceil(((ds.totalDays + 1 - entry.rank) / ds.totalDays) * 12)));
    const barW = Math.max(8, entry.rarityPct);

    btn.innerHTML = `
      <span class="world-tile-country">${ds.shortName}</span>
      <span class="world-tile-rank">#${entry.rank}</span>
      <span class="world-tile-bar" aria-hidden="true">
        <span class="world-tile-bar-fill hm-${rarityStep}" style="width: ${barW}%"></span>
      </span>
      <span class="world-tile-delta">${formatSignedPercent(entry.vsAveragePct)}</span>
    `;

    btn.addEventListener('click', () => {
      if (activeParent === ds.id) return;
      selectCountry(ds.id, { preserveYear: false, announceChange: true });
    });

    frag.appendChild(btn);
  }
  worldGrid.appendChild(frag);
}

/* ==========================================================================
   Compare a 2nd Birthday
   ========================================================================== */
function populateCompareSelects(month, day) {
  if (compareMonthSelect.options.length === 0) {
    const frag = document.createDocumentFragment();
    for (const m of MONTHS) {
      const opt = document.createElement('option');
      opt.value = String(m.index);
      opt.textContent = m.name;
      frag.appendChild(opt);
    }
    compareMonthSelect.appendChild(frag);
  }
  compareMonthSelect.value = String(month);

  const maxD = getMaxDaysForMonth(month);
  const clamped = Math.min(day, maxD);
  compareDaySelect.innerHTML = '';
  const frag = document.createDocumentFragment();
  for (let d = 1; d <= maxD; d++) {
    const opt = document.createElement('option');
    opt.value = String(d);
    opt.textContent = String(d);
    frag.appendChild(opt);
  }
  compareDaySelect.appendChild(frag);
  compareDaySelect.value = String(clamped);
  return `${month}-${clamped}`;
}

function updateCompareUI() {
  for (const [key, btn] of cellMap.entries()) {
    btn.classList.toggle('is-compared', Boolean(compareKey && key === compareKey && key !== currentKey));
  }

  if (!compareKey) {
    meterThumbCompare.hidden = true;
    compareSummary.textContent = '';
    btnCompare.classList.remove('is-active');
    btnCompare.setAttribute('aria-expanded', 'false');
    return;
  }

  const primary = currentDataset.byKey.get(currentKey);
  const secondary = currentDataset.byKey.get(compareKey);
  if (!primary || !secondary) {
    meterThumbCompare.hidden = true;
    compareSummary.textContent = 'Selected comparison date does not occur in this year.';
    return;
  }

  btnCompare.classList.add('is-active');
  btnCompare.setAttribute('aria-expanded', 'true');

  const cmpThumbPct = Math.min(98, Math.max(2, secondary.commonalityPct));
  meterThumbCompare.style.left = `${cmpThumbPct}%`;
  meterThumbCompare.hidden = false;

  if (primary.key === secondary.key) {
    compareSummary.innerHTML = `<strong>${secondary.label}</strong> is the same date (#${secondary.rank}). Pick a different birthday to compare.`;
    return;
  }

  const diff = secondary.rank - primary.rank;
  const absDiff = Math.abs(diff);
  const relation = diff < 0
    ? `${absDiff} ${absDiff === 1 ? 'spot' : 'spots'} rarer than ${primary.shortLabel}`
    : `${absDiff} ${absDiff === 1 ? 'spot' : 'spots'} more common than ${primary.shortLabel}`;

  compareSummary.innerHTML = `<strong>${secondary.label}</strong> ranks <strong>#${secondary.rank}</strong> rarest (${formatValueWithUnit(secondary.avgBirths, currentDataset)}) &mdash; ${relation}.`;
}

/* ==========================================================================
   Selection & State Sync
   ========================================================================== */
function selectBirthday(month, day, { updateUrl = true, announceSelection = false } = {}) {
  const clampedDay = populateDaySelect(month, day);
  monthSelect.value = String(month);

  const key = `${month}-${clampedDay}`;
  const entry = currentDataset.byKey.get(key);
  if (!entry) return;

  const prevCell = cellMap.get(currentKey);
  if (prevCell) {
    prevCell.classList.remove('is-selected');
    prevCell.setAttribute('aria-pressed', 'false');
  }

  currentKey = key;

  const nextCell = cellMap.get(currentKey);
  if (nextCell && !nextCell.disabled) {
    nextCell.classList.add('is-selected');
    nextCell.setAttribute('aria-pressed', 'true');
  }

  const totalDays = currentDataset.totalDays;
  tierBadge.textContent = entry.weekday ? `${entry.weekday} · ${entry.tier.label}` : entry.tier.label;
  resultDateHeading.textContent = entry.label;
  rankNumber.classList.remove('is-updating');
  void rankNumber.offsetWidth;
  rankNumber.classList.add('is-updating');
  rankNumber.textContent = `#${entry.rank}`;
  rankDenom.textContent = currentDataset.isSingleYear
    ? `rarest of ${totalDays} days in ${currentDataset.selectedYear}`
    : `rarest of ${totalDays} days`;
  meterCommonLabel.textContent = `Most common (#${totalDays})`;

  if (entry.rank === 1) {
    percentileLabel.textContent = currentDataset.isSingleYear
      ? `The quietest day of ${currentDataset.selectedYear} in ${currentDataset.name}`
      : `The #1 rarest birthday in ${currentDataset.name}`;
  } else if (entry.rank === totalDays) {
    percentileLabel.textContent = currentDataset.isSingleYear
      ? `The busiest day of ${currentDataset.selectedYear} in ${currentDataset.name}`
      : `The most common birthday in ${currentDataset.name}`;
  } else if (!currentDataset.isSingleYear && entry.rank === 2) {
    percentileLabel.textContent = 'Rarest everyday birthday (only Feb 29 is rarer)';
  } else {
    const pctText = entry.rarityPct === 0 ? '<1' : String(entry.rarityPct);
    percentileLabel.textContent = currentDataset.isSingleYear
      ? `Quieter than ${pctText}% of days in ${currentDataset.selectedYear}`
      : `Rarer than ${pctText}% of birthdays`;
  }

  const thumbPct = Math.min(98, Math.max(2, entry.commonalityPct));
  meterThumb.style.left = `${thumbPct}%`;

  statUsBirths.textContent = formatValue(entry.avgBirths, currentDataset);
  if (currentDataset.isSingleYear) {
    statUsSub.textContent = `${currentDataset.selectedYear} daily average: ${currentDataset.overallAvg.toLocaleString()}/day`;
  } else if (currentDataset.metricKind === 'index') {
    statUsSub.textContent = 'Equal-weighted across 7 countries (100.0 = typical day)';
  } else if (entry.isLeapDay && entry.leapYearBirths) {
    statUsSub.textContent = `${entry.leapYearBirths.toLocaleString()} on leap years (${currentDataset.leapYears} in ${currentDataset.totalYears} yrs)`;
  } else if (currentDataset.metricKind === 'residents') {
    statUsSub.textContent = `Living residents (not daily births) · typical day ${currentDataset.overallAvg.toLocaleString()}`;
  } else {
    statUsSub.textContent = `Yearly average: ${currentDataset.overallAvg.toLocaleString()}/day`;
  }

  statTwinsLabel.textContent = currentDataset.popInfo.label;
  if (currentDataset.metricKind === 'residents' || currentDataset.isSingleYear) {
    statGlobalTwins.textContent = `1 in ${entry.oneInN.toLocaleString()}`;
    statTwinsUnit.textContent = currentDataset.isSingleYear ? 'babies' : '';
    statTwinsSub.textContent = `${(entry.shareOfYear * 100).toFixed(2)}% of ${currentDataset.popInfo.popText}`;
  } else {
    statGlobalTwins.textContent = formatCompactCount(entry.estimatedTwins);
    statTwinsUnit.textContent = 'people';
    statTwinsSub.textContent = `Scaled to ${currentDataset.popInfo.popText}`;
  }

  statVsAvg.textContent = formatSignedPercent(entry.vsAveragePct);
  statVsAvg.classList.toggle('is-positive', entry.vsAveragePct > 0.05);
  statVsAvg.classList.toggle('is-negative', entry.vsAveragePct < -0.05);
  statTierDesc.textContent = entry.tier.description;
  statConception.textContent = `Est. conception: ~${getConceptionWindow(entry.month, entry.day)}`;
  resultFact.textContent = getContextualFact(entry, currentDataset);

  updateInspector(entry);
  renderWorldComparison(entry.month, entry.day);
  updateCompareUI();

  monthBarsContainer.querySelectorAll('.month-row').forEach((row) => {
    const isActive = Number(row.dataset.month) === entry.month;
    row.classList.toggle('is-active-month', isActive);
    row.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  });

  document.querySelectorAll('.extreme-btn').forEach((btn) => {
    btn.classList.toggle('is-selected', btn.dataset.key === currentKey);
  });

  const now = new Date();
  const todayKey = `${now.getMonth() + 1}-${now.getDate()}`;
  btnToday.classList.toggle('is-active', currentKey === todayKey);
  btnCommon.classList.toggle('is-active', currentKey === currentDataset.mostCommon.key);
  btnRarest.classList.toggle('is-active', currentKey === currentDataset.rarest.key);

  document.title = 'Birthday Rarity';

  if (updateUrl) {
    const url = new URL(window.location.href);
    url.searchParams.set('country', currentDatasetId);
    url.searchParams.set('m', String(entry.month));
    url.searchParams.set('d', String(entry.day));
    if (currentYear) {
      url.searchParams.set('y', String(currentYear));
    } else {
      url.searchParams.delete('y');
    }
    window.history.replaceState(null, '', url);
  }

  if (announceSelection) {
    announce(`Selected ${entry.label} in ${currentDataset.name}, rank ${entry.rank} of ${totalDays}.`);
  }
}

/* ==========================================================================
   Shareable Photo Card Dialog
   ========================================================================== */
function drawCurrentShareCard() {
  const entry = currentDataset.byKey.get(currentKey);
  if (!entry) return;
  renderShareCard(shareCardCanvas, {
    dataset: currentDataset,
    entry,
    name: cardNameInput.value,
    format: cardFormat,
    theme: cardTheme,
  });
}

function getCardBlob() {
  return new Promise((resolve, reject) => {
    shareCardCanvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to generate PNG image'));
    }, 'image/png');
  });
}

function getCardFilename() {
  const entry = currentDataset.byKey.get(currentKey);
  const slugName = cardNameInput.value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const slugDate = (entry ? entry.shortLabel : 'birthday').toLowerCase().replace(/\s+/g, '-');
  const yr = currentYear ? `-${currentYear}` : '';
  return `birthday-rarity${slugName ? '-' + slugName : ''}-${slugDate}${yr}.png`;
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function syncCardThemeButtons() {
  cardThemeGroup.querySelectorAll('[data-card-theme]').forEach((btn) => {
    const active = btn.dataset.cardTheme === cardTheme;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function syncCardFormatButtons() {
  cardFormatGroup.querySelectorAll('[data-format]').forEach((btn) => {
    const active = btn.dataset.format === cardFormat;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function supportsNativeFileShare() {
  if (!navigator.share || !navigator.canShare) return false;
  try {
    const probe = new File([''], 'card.png', { type: 'image/png' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

async function openShareDialog() {
  cardTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  syncCardThemeButtons();
  syncCardFormatButtons();

  const nativeShare = supportsNativeFileShare();
  btnCardShare.hidden = !nativeShare;
  btnCardDownload.className = nativeShare ? 'secondary-btn' : 'primary-btn';

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }
  drawCurrentShareCard();
  shareDialog.showModal();
  cardNameInput.focus();
}

function wireShareDialog() {
  btnOpenCard.addEventListener('click', openShareDialog);
  btnCloseCard.addEventListener('click', () => shareDialog.close());

  // Close on backdrop click only while the name field is still empty
  shareDialog.addEventListener('click', (e) => {
    if (e.target === shareDialog && !cardNameInput.value.trim()) {
      shareDialog.close();
    }
  });

  cardNameInput.addEventListener('input', drawCurrentShareCard);

  cardFormatGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-format]');
    if (!btn) return;
    cardFormat = btn.dataset.format;
    syncCardFormatButtons();
    drawCurrentShareCard();
  });

  cardThemeGroup.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-card-theme]');
    if (!btn) return;
    cardTheme = btn.dataset.cardTheme;
    syncCardThemeButtons();
    drawCurrentShareCard();
  });

  btnCardDownload.addEventListener('click', async () => {
    drawCurrentShareCard();
    const blob = await getCardBlob();
    triggerBlobDownload(blob, getCardFilename());
    showToast('Photo card downloaded');
    announce('Photo card downloaded as PNG.');
  });

  btnCardCopy.addEventListener('click', async () => {
    drawCurrentShareCard();
    try {
      const blob = await getCardBlob();
      if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        showToast('Photo card copied to clipboard');
        announce('Photo card copied to clipboard.');
        return;
      }
    } catch {
      // Fall through to download fallback
    }
    const blob = await getCardBlob();
    triggerBlobDownload(blob, getCardFilename());
    showToast('Image copy unsupported here — downloaded PNG instead');
  });

  btnCardShare.addEventListener('click', async () => {
    drawCurrentShareCard();
    const entry = currentDataset.byKey.get(currentKey);
    const blob = await getCardBlob();
    const filename = getCardFilename();
    const file = new File([blob], filename, { type: 'image/png' });
    const text = entry
      ? `${entry.label} ranks #${entry.rank} of ${currentDataset.totalDays} (${currentDataset.name})`
      : 'How rare is your birthday?';

    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Birthday Rarity', text });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    // Graceful fallback when native file sharing is unavailable on desktop
    triggerBlobDownload(blob, filename);
    showToast('Downloaded PNG — ready to share on social media');
    announce('Downloaded PNG ready to share.');
  });
}

/* ==========================================================================
   Initialization
   ========================================================================== */
function init() {
  footerYear.textContent = String(new Date().getFullYear());
  syncThemeButtonLabel();

  renderCountryTabs();
  populateMonthSelect();
  buildHeatmapSkeleton();
  wireShareDialog();

  btnTheme.addEventListener('click', toggleTheme);

  monthSelect.addEventListener('change', () => {
    const m = Number(monthSelect.value);
    const d = Number(daySelect.value) || 1;
    selectBirthday(m, d, { announceSelection: true });
  });

  daySelect.addEventListener('change', () => {
    const m = Number(monthSelect.value);
    const d = Number(daySelect.value);
    selectBirthday(m, d, { announceSelection: true });
  });

  yearSelect.addEventListener('change', () => {
    selectYear(yearSelect.value);
  });

  yearResetPill.addEventListener('click', () => {
    selectYear('');
  });

  btnCompare.addEventListener('click', () => {
    const opening = comparePanel.hidden;
    comparePanel.hidden = !opening;
    if (opening) {
      if (!compareKey) {
        const fallback = currentKey === currentDataset.mostCommon.key
          ? currentDataset.rarest
          : currentDataset.mostCommon;
        compareKey = populateCompareSelects(fallback.month, fallback.day);
      }
      updateCompareUI();
      compareMonthSelect.focus();
    } else {
      compareKey = null;
      updateCompareUI();
    }
  });

  compareMonthSelect.addEventListener('change', () => {
    const m = Number(compareMonthSelect.value);
    const d = Number(compareDaySelect.value) || 1;
    compareKey = populateCompareSelects(m, d);
    updateCompareUI();
  });

  compareDaySelect.addEventListener('change', () => {
    const m = Number(compareMonthSelect.value);
    const d = Number(compareDaySelect.value);
    compareKey = `${m}-${d}`;
    updateCompareUI();
  });

  btnCompareClear.addEventListener('click', () => {
    compareKey = null;
    comparePanel.hidden = true;
    updateCompareUI();
  });

  btnRandom.addEventListener('click', () => {
    const randomEntry =
      currentDataset.sorted[Math.floor(Math.random() * currentDataset.sorted.length)];
    selectBirthday(randomEntry.month, randomEntry.day, { announceSelection: true });
  });

  btnToday.addEventListener('click', () => {
    const now = new Date();
    selectBirthday(now.getMonth() + 1, now.getDate(), { announceSelection: true });
  });

  btnCommon.addEventListener('click', () => {
    selectBirthday(currentDataset.mostCommon.month, currentDataset.mostCommon.day, {
      announceSelection: true,
    });
  });

  btnRarest.addEventListener('click', () => {
    selectBirthday(currentDataset.rarest.month, currentDataset.rarest.day, {
      announceSelection: true,
    });
  });

  // Keyboard shortcuts: R (random), T (today), S (share card), [ / ] (prev/next day)
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (shareDialog.open) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      btnRandom.click();
    } else if (e.key === 't' || e.key === 'T') {
      e.preventDefault();
      btnToday.click();
    } else if (e.key === 's' || e.key === 'S') {
      e.preventDefault();
      openShareDialog();
    } else if (e.key === '[' || e.key === ']') {
      e.preventDefault();
      const list = currentDataset.days;
      const idx = list.findIndex((item) => item.key === currentKey);
      if (idx === -1) return;
      const nextIdx = e.key === ']'
        ? (idx + 1) % list.length
        : (idx - 1 + list.length) % list.length;
      const target = list[nextIdx];
      selectBirthday(target.month, target.day, { announceSelection: true });
    }
  });

  const params = new URLSearchParams(window.location.search);
  const urlCountry = params.get('country') || 'allWeighted';
  const urlYear = params.get('y') ? Number(params.get('y')) : null;
  const urlMonth = Number(params.get('m'));
  const urlDay = Number(params.get('d'));

  if (
    Number.isInteger(urlMonth) &&
    urlMonth >= 1 &&
    urlMonth <= 12 &&
    Number.isInteger(urlDay) &&
    urlDay >= 1 &&
    urlDay <= MONTHS[urlMonth - 1].days
  ) {
    currentKey = `${urlMonth}-${urlDay}`;
  } else {
    const now = new Date();
    currentKey = `${now.getMonth() + 1}-${now.getDate()}`;
  }

  selectCountry(urlCountry, { year: urlYear, updateUrl: false });
}

init();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.protocol === 'http:')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
