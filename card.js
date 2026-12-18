/**
 * Client-side Onyx social photo card generator (Canvas 2D, zero dependencies).
 * Renders 1:1 (1080x1080), 16:9 (1200x630), and 9:16 (1080x1920) PNG cards
 * in both Onyx Dark (#000000) and Onyx Light (#e6e6ea) themes with a mini
 * 366-day 12-step violet calendar heatmap.
 */

import { MONTHS } from './data.js';

export const CARD_FORMATS = {
  square: { id: 'square', label: 'Square (1:1)', width: 1080, height: 1080 },
  landscape: { id: 'landscape', label: 'Wide (16:9)', width: 1200, height: 630 },
  story: { id: 'story', label: 'Story (9:16)', width: 1080, height: 1920 },
};

const PALETTES = {
  dark: {
    canvas: '#000000',
    surface: '#0a0a0b',
    surfaceInset: '#08080a',
    border: '#1e1e22',
    borderStrong: '#2c2c33',
    text: '#f5f5f7',
    textDim: '#a1a1aa',
    textFaint: '#7d7d89',
    accent: '#8b5cf6',
    accentBright: '#a78bfa',
    accentDim: 'rgba(139, 92, 246, 0.16)',
    hmNone: '#0b0b0d',
    hmNoneRing: '#1e1e22',
    hm: [
      '#1c1429', '#271a3d', '#342054', '#43286e',
      '#53318a', '#643ba8', '#7648c7', '#8b5cf6',
      '#9f75f9', '#b592fb', '#ccb2fd', '#e4d4ff',
    ],
  },
  light: {
    canvas: '#e6e6ea',
    surface: '#ffffff',
    surfaceInset: '#eef0f3',
    border: '#e3e5ea',
    borderStrong: '#cfd2d9',
    text: '#16171a',
    textDim: '#52525b',
    textFaint: '#64646e',
    accent: '#7c3aed',
    accentBright: '#6d28d9',
    accentDim: 'rgba(124, 58, 237, 0.1)',
    hmNone: '#f6f7f9',
    hmNoneRing: '#cdd1d8',
    hm: [
      '#ede9fe', '#ddd6fe', '#cabbfd', '#b69ffb',
      '#a182f8', '#8b5cf6', '#7c3aed', '#6d28d9',
      '#5b21b6', '#4c1d95', '#3b1578', '#2a0e59',
    ],
  },
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function getHeatStep(rank, totalDays) {
  return Math.min(12, Math.max(1, Math.ceil(((totalDays + 1 - rank) / totalDays) * 12)));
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

function drawPill(ctx, text, x, y, { bg, fg, border, font, padX = 16, height = 36 }) {
  ctx.font = font;
  const textW = ctx.measureText(text).width;
  const w = textW + padX * 2;
  roundRect(ctx, x, y, w, height, height / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.fillStyle = fg;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(text, x + padX, y + height / 2 + 1);
  return w;
}

function drawMiniHeatmap(ctx, dataset, selectedKey, x, y, w, h, pal) {
  const labelW = 48;
  const gap = Math.max(2, Math.floor(Math.min((w - labelW) / 31, h / 12) * 0.14));
  const cellW = Math.floor((w - labelW - gap * 30) / 31);
  const cellH = Math.floor((h - gap * 11) / 12);
  const cell = Math.max(6, Math.min(cellW, cellH));
  const gridW = labelW + cell * 31 + gap * 30;
  const gridH = cell * 12 + gap * 11;
  const startX = x + Math.floor((w - gridW) / 2);
  const startY = y + Math.floor((h - gridH) / 2);

  const fontSize = Math.max(11, Math.min(15, Math.round(cell * 0.72)));
  ctx.font = `500 ${fontSize}px Geist, "Segoe UI", system-ui, sans-serif`;
  ctx.textBaseline = 'middle';

  let selectedRect = null;

  for (let mIdx = 0; mIdx < 12; mIdx++) {
    const m = MONTHS[mIdx];
    const rowY = startY + mIdx * (cell + gap);

    ctx.fillStyle = pal.textFaint;
    ctx.textAlign = 'right';
    ctx.fillText(m.short, startX + labelW - 10, rowY + cell / 2 + 0.5);

    for (let d = 1; d <= 31; d++) {
      const cellX = startX + labelW + (d - 1) * (cell + gap);
      if (d > m.days) continue;

      const key = `${m.index}-${d}`;
      const entry = dataset.byKey.get(key);
      roundRect(ctx, cellX, rowY, cell, cell, Math.max(2, Math.round(cell * 0.2)));

      if (!entry) {
        ctx.fillStyle = pal.hmNone;
        ctx.fill();
        ctx.strokeStyle = pal.hmNoneRing;
        ctx.lineWidth = 1;
        ctx.stroke();
        continue;
      }

      const step = getHeatStep(entry.rank, dataset.totalDays);
      ctx.fillStyle = pal.hm[step - 1];
      ctx.fill();

      if (key === selectedKey) {
        selectedRect = { x: cellX, y: rowY, size: cell };
      }
    }
  }

  if (selectedRect) {
    const pad = 2;
    roundRect(
      ctx,
      selectedRect.x - pad,
      selectedRect.y - pad,
      selectedRect.size + pad * 2,
      selectedRect.size + pad * 2,
      Math.max(3, Math.round(selectedRect.size * 0.25))
    );
    ctx.strokeStyle = pal.surface;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = pal.text;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
}

function getCardMetrics(entry, dataset) {
  const val1 = dataset.metricKind === 'index' ? entry.avgBirths.toFixed(1) : entry.avgBirths.toLocaleString();
  const sub1 = dataset.metricUnit || '';

  const label2 = dataset.popInfo.label;
  let val2;
  let sub2;
  if (dataset.metricKind === 'residents' || dataset.isSingleYear) {
    val2 = `1 in ${entry.oneInN.toLocaleString()}`;
    sub2 = `${(entry.shareOfYear * 100).toFixed(2)}% share`;
  } else {
    val2 = formatCompactCount(entry.estimatedTwins);
    sub2 = 'people';
  }

  return [
    { label: dataset.metricLabel.toUpperCase(), value: val1, sub: sub1 },
    { label: label2.toUpperCase(), value: val2, sub: sub2 },
    { label: 'VS. TYPICAL DAY', value: formatSignedPercent(entry.vsAveragePct), sub: entry.tier.label },
  ];
}

function drawFittedText(ctx, text, x, y, maxW, startSize, weight, fontFamily) {
  let size = startSize;
  ctx.font = `${weight} ${size}px ${fontFamily}`;
  while (size > 16 && ctx.measureText(text).width > maxW) {
    size -= 2;
    ctx.font = `${weight} ${size}px ${fontFamily}`;
  }
  ctx.fillText(text, x, y);
  return size;
}

function drawWrappedLines(ctx, text, x, y, maxW, lineHeight, maxLines = 4) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
}

export function renderShareCard(canvas, { dataset, entry, name = '', format = 'square', theme = 'dark' }) {
  const spec = CARD_FORMATS[format] || CARD_FORMATS.square;
  const pal = PALETTES[theme] || PALETTES.dark;
  const { width: W, height: H } = spec;

  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const fontFamily = 'Geist, "Segoe UI Variable", "Segoe UI", system-ui, sans-serif';

  // Canvas background
  ctx.fillStyle = pal.canvas;
  ctx.fillRect(0, 0, W, H);

  const isWide = format === 'landscape';
  const isStory = format === 'story';
  const pad = isWide ? 36 : isStory ? 60 : 52;
  const cardX = pad;
  const cardY = pad;
  const cardW = W - pad * 2;
  const cardH = H - pad * 2;

  // Main Onyx Surface Card
  roundRect(ctx, cardX, cardY, cardW, cardH, 24);
  ctx.fillStyle = pal.surface;
  ctx.fill();

  // Subtle clipped top violet hairline + ambient radial glow behind rank
  ctx.save();
  roundRect(ctx, cardX, cardY, cardW, cardH, 24);
  ctx.clip();

  const glowRadius = isWide ? 360 : isStory ? 460 : 420;
  const glow = ctx.createRadialGradient(
    cardX + cardW * 0.88,
    cardY + (isWide ? 110 : 180),
    0,
    cardX + cardW * 0.88,
    cardY + (isWide ? 110 : 180),
    glowRadius
  );
  glow.addColorStop(0, pal.accentDim);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cardX, cardY, cardW, cardH);

  const barGrad = ctx.createLinearGradient(cardX, 0, cardX + cardW, 0);
  barGrad.addColorStop(0, pal.hm[4]);
  barGrad.addColorStop(0.5, pal.accent);
  barGrad.addColorStop(1, pal.hm[11]);
  ctx.fillStyle = barGrad;
  ctx.fillRect(cardX, cardY, cardW, 5);
  ctx.restore();

  roundRect(ctx, cardX, cardY, cardW, cardH, 24);
  ctx.strokeStyle = pal.borderStrong;
  ctx.lineWidth = 2;
  ctx.stroke();

  const innerPad = isWide ? 40 : isStory ? 54 : 48;
  const x0 = cardX + innerPad;
  const y0 = cardY + innerPad;
  const innerW = cardW - innerPad * 2;

  // Top Header Row: Brand + Scope Pill
  ctx.fillStyle = pal.accentDim;
  roundRect(ctx, x0, y0, 40, 40, 10);
  ctx.fill();
  ctx.strokeStyle = pal.borderStrong;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Mini calendar icon inside brand box
  ctx.strokeStyle = pal.accentBright;
  ctx.lineWidth = 2.2;
  roundRect(ctx, x0 + 10, y0 + 12, 20, 18, 3);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x0 + 10, y0 + 18);
  ctx.lineTo(x0 + 30, y0 + 18);
  ctx.stroke();

  ctx.font = `600 22px ${fontFamily}`;
  ctx.fillStyle = pal.text;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('Birthday Rarity', x0 + 54, y0 + 21);

  const scopeLabel = dataset.isSingleYear
    ? `${dataset.name} · ${dataset.selectedYear}`
    : `${dataset.name} · ${dataset.years}`;
  ctx.font = `500 18px ${fontFamily}`;
  const scopeW = ctx.measureText(scopeLabel).width + 32;
  drawPill(ctx, scopeLabel, x0 + innerW - scopeW, y0 + 2, {
    bg: pal.surfaceInset,
    fg: pal.textDim,
    border: pal.borderStrong,
    font: `500 18px ${fontFamily}`,
    padX: 16,
    height: 36,
  });

  // Identity & Rank Section
  const cleanName = name.trim().slice(0, 36);
  const heroY = y0 + (isWide ? 72 : isStory ? 104 : 84);

  // Measure right-hand rank block width first so left-side text never collides
  const rankFontSize = isWide ? 84 : isStory ? 124 : 108;
  ctx.font = `700 ${rankFontSize}px ${fontFamily}`;
  const rankNumW = ctx.measureText(`#${entry.rank}`).width;
  ctx.font = `500 ${isWide ? 20 : 24}px ${fontFamily}`;
  const rankDenomW = ctx.measureText(`of ${dataset.totalDays} days`).width;
  const rankBlockW = Math.max(rankNumW, rankDenomW) + 32;
  const leftMaxW = innerW - rankBlockW;

  // On Story (9:16), give the full name its own full-width line above the date & rank row
  let rowY = heroY;
  if (cleanName) {
    const possessive = cleanName.endsWith('s') || cleanName.endsWith('S') ? `${cleanName}’` : `${cleanName}’s`;
    const nameLine = `${possessive} birthday`;
    ctx.fillStyle = pal.textDim;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    if (isStory) {
      drawFittedText(ctx, nameLine, x0, heroY, innerW, 40, 600, fontFamily);
      rowY = heroY + 62;
    } else {
      drawFittedText(ctx, nameLine, x0, heroY, leftMaxW, isWide ? 28 : 34, 600, fontFamily);
    }
  }

  const dateY = cleanName && !isStory ? heroY + (isWide ? 40 : 48) : rowY;
  ctx.fillStyle = pal.text;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  const dateFontUsed = drawFittedText(
    ctx,
    entry.label,
    x0,
    dateY,
    leftMaxW,
    isWide ? 52 : isStory ? 72 : 62,
    700,
    fontFamily
  );

  const badgeText = (entry.weekday ? `${entry.weekday} · ${entry.tier.label}` : entry.tier.label).toUpperCase();
  const badgeY = dateY + Math.round(dateFontUsed * 1.24);
  drawPill(ctx, badgeText, x0, badgeY, {
    bg: pal.accentDim,
    fg: pal.accentBright,
    border: pal.borderStrong,
    font: `600 ${isWide ? 14 : 16}px ${fontFamily}`,
    padX: 16,
    height: isWide ? 32 : 36,
  });

  // Big Hero Rank on Right
  ctx.font = `700 ${rankFontSize}px ${fontFamily}`;
  ctx.fillStyle = pal.accentBright;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText(`#${entry.rank}`, x0 + innerW, rowY - (isWide ? 6 : 8));

  ctx.font = `500 ${isWide ? 20 : 24}px ${fontFamily}`;
  ctx.fillStyle = pal.textDim;
  ctx.fillText(`of ${dataset.totalDays} days`, x0 + innerW, rowY + rankFontSize - (isWide ? 8 : 6));

  // Percentile Meter
  const meterY = badgeY + (isWide ? 56 : isStory ? 90 : 70);
  const pctText =
    entry.rank === 1
      ? `The #1 most common birthday in ${dataset.name}`
      : entry.rank === dataset.totalDays
        ? `The rarest calendar birthday in ${dataset.name}`
        : `More common than ${entry.commonalityPct === 0 ? '<1' : entry.commonalityPct}% of days`;

  ctx.font = `600 ${isWide ? 18 : 22}px ${fontFamily}`;
  ctx.fillStyle = pal.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(pctText, x0, meterY);

  const trackY = meterY + (isWide ? 30 : 38);
  const trackH = isWide ? 12 : 16;
  const grad = ctx.createLinearGradient(x0, 0, x0 + innerW, 0);
  pal.hm.forEach((color, idx) => grad.addColorStop(idx / 11, color));
  roundRect(ctx, x0, trackY, innerW, trackH, trackH / 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = pal.borderStrong;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const thumbPct = Math.min(0.98, Math.max(0.02, entry.commonalityPct / 100));
  const thumbX = x0 + innerW * thumbPct;
  ctx.beginPath();
  ctx.arc(thumbX, trackY + trackH / 2, isWide ? 11 : 14, 0, Math.PI * 2);
  ctx.fillStyle = pal.surface;
  ctx.fill();
  ctx.strokeStyle = pal.text;
  ctx.lineWidth = 4;
  ctx.stroke();

  // 3 Stat Tiles
  const metrics = getCardMetrics(entry, dataset);
  const statsY = trackY + (isWide ? 36 : isStory ? 76 : 54);
  const statGap = isWide ? 16 : 20;
  const statW = (innerW - statGap * 2) / 3;
  const statH = isWide ? 104 : isStory ? 164 : 126;

  metrics.forEach((m, i) => {
    const sx = x0 + i * (statW + statGap);
    roundRect(ctx, sx, statsY, statW, statH, 14);
    ctx.fillStyle = pal.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = `600 ${isWide ? 12 : 14}px ${fontFamily}`;
    ctx.fillStyle = pal.textFaint;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawFittedText(ctx, m.label, sx + 18, statsY + (isWide ? 14 : 20), statW - 36, isWide ? 12 : 14, 600, fontFamily);

    ctx.fillStyle = pal.text;
    drawFittedText(
      ctx,
      m.value,
      sx + 18,
      statsY + (isWide ? 38 : isStory ? 58 : 48),
      statW - 36,
      isWide ? 30 : isStory ? 42 : 34,
      700,
      fontFamily
    );

    if (m.sub) {
      ctx.fillStyle = pal.textDim;
      drawFittedText(
        ctx,
        m.sub,
        sx + 18,
        statsY + (isWide ? 76 : isStory ? 114 : 92),
        statW - 36,
        isWide ? 13 : isStory ? 18 : 15,
        500,
        fontFamily
      );
    }
  });

  // Mini 366-Day Heatmap (on Square & Story)
  const footerY = cardY + cardH - innerPad - 18;
  if (!isWide) {
    const hmBoxY = statsY + statH + (isStory ? 56 : 28);
    // On Story (9:16), size the heatmap box snugly to the 12x31 grid aspect ratio and add a fact panel below
    const maxHmBoxH = footerY - hmBoxY - (isStory ? 44 : 22);
    const hmBoxH = isStory ? Math.min(440, maxHmBoxH) : maxHmBoxH;

    roundRect(ctx, x0, hmBoxY, innerW, hmBoxH, 16);
    ctx.fillStyle = pal.surfaceInset;
    ctx.fill();
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const hmHeaderY = hmBoxY + 20;
    ctx.font = `600 16px ${fontFamily}`;
    ctx.fillStyle = pal.textDim;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Every day of the year', x0 + 22, hmHeaderY);

    const sw = 12;
    const swGap = 3;
    const totalSwW = 12 * sw + 11 * swGap;
    const swStartX = x0 + innerW - 22 - totalSwW;
    for (let s = 0; s < 12; s++) {
      roundRect(ctx, swStartX + s * (sw + swGap), hmHeaderY + 2, sw, sw, 2);
      ctx.fillStyle = pal.hm[s];
      ctx.fill();
    }

    drawMiniHeatmap(
      ctx,
      dataset,
      entry.key,
      x0 + 18,
      hmBoxY + 52,
      innerW - 36,
      hmBoxH - 68,
      pal
    );

    if (isStory) {
      const noteY = hmBoxY + hmBoxH + 40;
      const noteH = footerY - noteY - 36;
      if (noteH >= 120) {
        roundRect(ctx, x0, noteY, innerW, noteH, 16);
        ctx.fillStyle = pal.surfaceInset;
        ctx.fill();
        ctx.strokeStyle = pal.border;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.font = `600 16px ${fontFamily}`;
        ctx.fillStyle = pal.accentBright;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText('BIRTHDAY INSIGHT', x0 + 28, noteY + 28);

        const summaryLine = dataset.isSingleYear
          ? `${entry.label} fell on a ${entry.weekday} in ${dataset.name}, with ${entry.avgBirths.toLocaleString()} babies born that day (#${entry.rank} of ${dataset.totalDays}).`
          : `${entry.label} ranks #${entry.rank} of ${dataset.totalDays} in ${dataset.name} (${dataset.years}) — ${entry.tier.description}`;

        ctx.font = `400 24px ${fontFamily}`;
        ctx.fillStyle = pal.textDim;
        drawWrappedLines(ctx, summaryLine, x0 + 28, noteY + 66, innerW - 56, 36, 4);
      }
    }
  }

  // Footer Attribution (width-aware truncation so it never collides with right brand)
  const footerFontSize = isWide ? 15 : 17;
  ctx.font = `600 ${footerFontSize}px ${fontFamily}`;
  const brandLabelW = ctx.measureText('Birthday Rarity').width;
  const maxSourceW = innerW - brandLabelW - 28;

  ctx.font = `400 ${footerFontSize}px ${fontFamily}`;
  let sourceText = `Source: ${dataset.source}`;
  if (ctx.measureText(sourceText).width > maxSourceW) {
    while (sourceText.length > 12 && ctx.measureText(`${sourceText}…`).width > maxSourceW) {
      sourceText = sourceText.slice(0, -1);
    }
    sourceText = `${sourceText.trimEnd()}…`;
  }

  ctx.fillStyle = pal.textFaint;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(sourceText, x0, footerY + 14);

  ctx.textAlign = 'right';
  ctx.fillStyle = pal.accentBright;
  ctx.font = `600 ${footerFontSize}px ${fontFamily}`;
  ctx.fillText('Birthday Rarity', x0 + innerW, footerY + 14);
}
