import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import * as simpleIcons from "simple-icons";
import subsetFont from "subset-font";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "config.json");
const DATA_PATH = path.join(__dirname, "data", "github.json");
const CARDS_DIR = path.join(__dirname, "cards");
const README_PATH = path.join(ROOT, "README.md");

const FONT_REGULAR_PATH = path.join(
  ROOT,
  "node_modules",
  "@fontsource",
  "jetbrains-mono",
  "files",
  "jetbrains-mono-latin-400-normal.woff2"
);
const FONT_BOLD_PATH = path.join(
  ROOT,
  "node_modules",
  "@fontsource",
  "jetbrains-mono",
  "files",
  "jetbrains-mono-latin-700-normal.woff2"
);

// Build slug -> path lookup from simple-icons once
const ICON_BY_SLUG = new Map();
for (const value of Object.values(simpleIcons)) {
  if (value && typeof value === "object" && typeof value.slug === "string" && typeof value.path === "string") {
    ICON_BY_SLUG.set(value.slug.toLowerCase(), value.path);
  }
}

// Clean fallback line icons (24x24 viewBox) when simple-icons does not include a brand
const FALLBACK_LINE_ICONS = {
  linkedin: `<rect x="3" y="3" width="18" height="18" rx="3.5" fill="none" stroke="CURRENT" stroke-width="1.9"/><line x1="8" y1="10.5" x2="8" y2="16.5" stroke="CURRENT" stroke-width="1.9" stroke-linecap="round"/><circle cx="8" cy="7.5" r="1.1" fill="CURRENT"/><path d="M12 16.5v-6m0 2c0-1.4 1.1-2.2 2.3-2.2 1.4 0 2.2.9 2.2 2.4v3.8" fill="none" stroke="CURRENT" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
  mail: `<rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="CURRENT" stroke-width="1.9"/><path d="M4 6.5l8 6 8-6" fill="none" stroke="CURRENT" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
  email: `<rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="CURRENT" stroke-width="1.9"/><path d="M4 6.5l8 6 8-6" fill="none" stroke="CURRENT" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
  default: `<rect x="4" y="4" width="6.5" height="6.5" rx="1.5" fill="none" stroke="CURRENT" stroke-width="1.9"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" fill="none" stroke="CURRENT" stroke-width="1.9"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" fill="none" stroke="CURRENT" stroke-width="1.9"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" fill="none" stroke="CURRENT" stroke-width="1.9"/>`,
};

// Crisp 5x7 pixel font for the Header name
const PIXEL_FONT_5X7 = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  0: ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
  1: ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  2: ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  3: ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  4: ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  5: ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  6: ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
  7: ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  8: ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  9: ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  "_": ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
};

const LANG_COLORS_LIGHT = ["#E1141A", "#9A0B10", "#F06458", "#D97706", "#7A5E5A", "#C7A69E"];
const LANG_COLORS_DARK = ["#FF5A5E", "#E1141A", "#F59E0B", "#FB7185", "#A98F8B", "#634144"];

const PROJECT_LANG_DOT = {
  Python: { light: "#E1141A", dark: "#FF5A5E" },
  "Jupyter Notebook": { light: "#D97706", dark: "#F59E0B" },
  TypeScript: { light: "#9A0B10", dark: "#FB7185" },
  JavaScript: { light: "#B45309", dark: "#FBBF24" },
  "C++": { light: "#7A5E5A", dark: "#A98F8B" },
};

function esc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shortHash(text) {
  return crypto.createHash("sha1").update(text).digest("hex").slice(0, 7);
}

function wrapLines(text, maxChars, maxLines = 2) {
  const words = text.trim().split(/\s+/);
  const lines = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  // If words remain, truncate last line cleanly
  const consumed = lines.join(" ").split(/\s+/).length;
  if (consumed < words.length && lines.length === maxLines) {
    const rest = [lines[maxLines - 1], ...words.slice(consumed)].join(" ");
    lines[maxLines - 1] = rest.length > maxChars ? `${rest.slice(0, maxChars - 3).trim()}...` : rest;
  }
  return lines;
}

function fmtNumber(n) {
  return new Intl.NumberFormat("en-US").format(Math.round(n));
}

function renderIcon(slug, x, y, size, color) {
  const key = String(slug || "").toLowerCase();
  const siPath = ICON_BY_SLUG.get(key);
  const scale = (size / 24).toFixed(4);
  if (siPath) {
    return `<g transform="translate(${x} ${y}) scale(${scale})"><path d="${siPath}" fill="${color}"/></g>`;
  }
  const fallback = FALLBACK_LINE_ICONS[key] || FALLBACK_LINE_ICONS.default;
  return `<g transform="translate(${x} ${y}) scale(${scale})">${fallback.replaceAll("CURRENT", color)}</g>`;
}

// Subset JetBrains Mono Regular + Bold to only characters actually used in each SVG
async function buildFontCss(fontBuffers, usedText) {
  const uniqueChars = [...new Set([" ", ...usedText])].join("");
  const [regSub, boldSub] = await Promise.all([
    subsetFont(fontBuffers.regular, uniqueChars, { targetFormat: "woff2" }),
    subsetFont(fontBuffers.bold, uniqueChars, { targetFormat: "woff2" }),
  ]);
  return [
    `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:400;src:url(data:font/woff2;base64,${regSub.toString("base64")}) format('woff2');}`,
    `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:700;src:url(data:font/woff2;base64,${boldSub.toString("base64")}) format('woff2');}`,
  ].join("\n");
}

function extractTextFromSvgBody(body) {
  const matches = body.match(/<text[^>]*>[\s\S]*?<\/text>/g) || [];
  return matches
    .map((m) =>
      m
        .replace(/<[^>]+>/g, "")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
    )
    .join("");
}

async function wrapSvg({ width, height, title, css, body, fontBuffers }) {
  const usedText = extractTextFromSvgBody(body);
  const fontCss = await buildFontCss(fontBuffers, usedText);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">`,
    `<title>${esc(title)}</title>`,
    `<style><![CDATA[`,
    fontCss,
    `text{font-family:'JetBrains Mono',monospace;}`,
    css,
    `@media (prefers-reduced-motion:reduce){*{animation:none!important;}}`,
    `]]></style>`,
    body,
    `</svg>`,
    "",
  ].join("\n");
}

function cardFrame(w, h, theme) {
  return `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18" fill="${theme.card}" stroke="${theme.border}" stroke-width="2"/>`;
}

function sampleBadge(x, y, theme) {
  return [
    `<g>`,
    `<rect x="${x}" y="${y}" width="106" height="24" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1.2"/>`,
    `<rect x="${x + 10}" y="${y + 8}" width="8" height="8" rx="2" fill="${theme.squares[3]}"/>`,
    `<text x="${x + 24}" y="${y + 16}" font-size="11" font-weight="700" fill="${theme.secondary}">Sample data</text>`,
    `</g>`,
  ].join("");
}

// Load avatar photo -> 40x40 normalized shade grid (null = background empty square, 0..6 = luminance bucket)
async function buildAvatarGrid(config) {
  const avatarAbs = path.join(ROOT, config.avatar.path);
  const meta = await sharp(avatarAbs).metadata();
  const w = meta.width || 400;
  const h = meta.height || 400;
  const crop = config.avatar.crop || { left: 0.08, top: 0.02, width: 0.84, height: 0.84 };
  const bgThreshold = config.avatar.bgThreshold ?? 240;

  const extractLeft = Math.max(0, Math.round(w * crop.left));
  const extractTop = Math.max(0, Math.round(h * crop.top));
  const extractWidth = Math.min(w - extractLeft, Math.round(w * crop.width));
  const extractHeight = Math.min(h - extractTop, Math.round(h * crop.height));

  const { data } = await sharp(avatarAbs)
    .extract({ left: extractLeft, top: extractTop, width: extractWidth, height: extractHeight })
    .resize(40, 40, { fit: "cover", kernel: "lanczos3" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rawLum = new Array(1600).fill(null);
  const fgLums = [];

  for (let i = 0; i < 1600; i += 1) {
    const r = data[i * 3];
    const g = data[i * 3 + 1];
    const b = data[i * 3 + 2];
    const spread = Math.max(r, g, b) - Math.min(r, g, b);
    const isBg = r >= bgThreshold && g >= bgThreshold && b >= bgThreshold && spread <= 22;
    if (!isBg) {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      rawLum[i] = lum;
      fgLums.push(lum);
    }
  }

  // Remove 1px neutral-gray anti-aliased halo along white studio background edge (e.g. hair outline)
  const isNull = (idx) => rawLum[idx] === null;
  for (let row = 0; row < 40; row += 1) {
    for (let col = 0; col < 40; col += 1) {
      const i = row * 40 + col;
      if (rawLum[i] === null) continue;
      const r = data[i * 3];
      const g = data[i * 3 + 1];
      const b = data[i * 3 + 2];
      const spread = Math.max(r, g, b) - Math.min(r, g, b);
      const touchesBg =
        (row > 0 && isNull(i - 40)) ||
        (row < 39 && isNull(i + 40)) ||
        (col > 0 && isNull(i - 1)) ||
        (col < 39 && isNull(i + 1));
      if (touchesBg && spread <= 16 && rawLum[i] >= 120) {
        rawLum[i] = null;
      }
    }
  }

  const cleanFgLums = rawLum.filter((v) => v !== null).sort((a, b) => a - b);
  const low = cleanFgLums[Math.floor(cleanFgLums.length * 0.04)] ?? 10;
  const high = cleanFgLums[Math.floor(cleanFgLums.length * 0.96)] ?? 230;
  const span = Math.max(1, high - low);

  // Returns grid[row][col] = null (empty background) or 0..6 (0=darkest pixel, 6=brightest pixel)
  const grid = [];
  for (let row = 0; row < 40; row += 1) {
    const rArr = [];
    for (let col = 0; col < 40; col += 1) {
      const lum = rawLum[row * 40 + col];
      if (lum === null) {
        rArr.push(null);
      } else {
        const norm = Math.max(0, Math.min(1, (lum - low) / span));
        const bucket = Math.min(6, Math.floor(norm * 7));
        rArr.push(bucket);
      }
    }
    grid.push(rArr);
  }
  return grid;
}

// Build deterministic sample data when profile/data/github.json does not exist
function buildSampleData() {
  const rand = seededRand(20260505);
  const weeks = [];
  const end = new Date("2026-12-25T00:00:00Z");
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 52 * 7 + 1);
  // Align to Sunday
  start.setUTCDate(start.getUTCDate() - start.getUTCDay());

  const flatDays = [];
  let cursor = new Date(start);
  for (let w = 0; w < 52; w += 1) {
    const week = [];
    for (let d = 0; d < 7; d += 1) {
      const iso = cursor.toISOString().slice(0, 10);
      const dayIndex = w * 7 + d;
      let count = 0;
      // Create a clear 21-day longest streak around weeks 30..33
      if (dayIndex >= 214 && dayIndex <= 234) {
        count = 3 + Math.floor(rand() * 9);
      } else if (dayIndex >= 355 && dayIndex <= 363) {
        // Current streak of 9 days
        count = 2 + Math.floor(rand() * 7);
      } else {
        const r = rand();
        if (r > 0.42) {
          count = Math.floor(Math.pow(rand(), 1.8) * 10) + 1;
        }
      }
      const level = count === 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : count <= 7 ? 3 : 4;
      const entry = { date: iso, count, level };
      week.push(entry);
      flatDays.push(entry);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    weeks.push(week);
  }

  const total = flatDays.reduce((s, d) => s + d.count, 0);
  const longestDates = flatDays.slice(214, 235).map((d) => d.date);
  const fmt = (iso) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
  const fmtShort = (iso) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });

  return {
    isSample: true,
    stats: {
      commits: 418,
      prs: 26,
      issues: 14,
      stars: 38,
      repos: 9,
      followers: 12,
    },
    languages: [
      { name: "Python", bytes: 460000, pct: 46 },
      { name: "Jupyter", bytes: 220000, pct: 22 },
      { name: "TypeScript", bytes: 160000, pct: 16 },
      { name: "JavaScript", bytes: 90000, pct: 9 },
      { name: "C++", bytes: 70000, pct: 7 },
    ],
    calendar: {
      totalContributions: total,
      weeks,
    },
    streak: {
      total,
      totalRange: `${fmt(flatDays[0].date)} - ${fmt(flatDays[flatDays.length - 1].date)}`,
      current: 9,
      currentRange: `${fmtShort(flatDays[355].date)} - ${fmtShort(flatDays[363].date)}`,
      longest: longestDates.length,
      longestRange: `${fmtShort(longestDates[0])} - ${fmtShort(longestDates[longestDates.length - 1])}`,
      longestDates,
    },
  };
}

// Largest-remainder rounding so language squares sum to exactly 100
function allocateLanguageSquares(languages) {
  const clean = languages
    .filter((l) => l.pct > 0)
    .map((l) => ({
      name: l.name === "Jupyter Notebook" ? "Jupyter" : l.name,
      pct: l.pct,
    }));
  if (!clean.length) {
    return [{ name: "Python", squares: 100, pct: 100 }];
  }

  let grouped = clean.slice(0, 5);
  if (clean.length > 5) {
    const otherPct = clean.slice(5).reduce((s, l) => s + l.pct, 0);
    if (otherPct >= 0.5) {
      grouped.push({ name: "Other", pct: otherPct });
    }
  }

  const totalPct = grouped.reduce((s, l) => s + l.pct, 0);
  const raw = grouped.map((l) => {
    const exact = (l.pct / totalPct) * 100;
    return { name: l.name, floor: Math.floor(exact), frac: exact - Math.floor(exact) };
  });
  let remainder = 100 - raw.reduce((s, x) => s + x.floor, 0);
  const order = raw.map((x, idx) => ({ idx, frac: x.frac })).sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < remainder; i += 1) {
    raw[order[i % order.length].idx].floor += 1;
  }
  return raw
    .filter((x) => x.floor > 0)
    .map((x) => ({ name: x.name, squares: x.floor, pct: x.floor }));
}

// ============================================================
// CARD 1: HEADER (1280 x 420)
// ============================================================
async function renderHeaderCard(config, avatarGrid, mode, fontBuffers) {
  const theme = config.theme[mode];
  const W = 1280;
  const H = 420;
  const isDark = mode === "dark";

  // Build 40x40 avatar squares
  const avatarX = 40;
  const avatarY = 40;
  const avatarPitch = 8.5;
  const avatarSize = 7.1;
  const avatarRects = [];

  for (let row = 0; row < 40; row += 1) {
    for (let col = 0; col < 40; col += 1) {
      const bucket = avatarGrid[row][col];
      let fill;
      let cls;
      if (bucket === null) {
        fill = theme.squares[0];
        cls = "av-bg";
      } else {
        // Light mode: dark pixels (0) -> darkest red (6), bright skin (6) -> pale blush (0)
        // Dark mode: dark pixels (0) -> deep burgundy (0), bright skin (6) -> bright lit coral (6)
        const shadeIdx = isDark ? bucket : 6 - bucket;
        fill = theme.avatarShades[shadeIdx];
        const band = Math.floor(((row + col) / 78) * 24);
        cls = `av av-${band}`;
      }
      const x = (avatarX + col * avatarPitch).toFixed(1);
      const y = (avatarY + row * avatarPitch).toFixed(1);
      avatarRects.push(
        `<rect class="${cls}" x="${x}" y="${y}" width="${avatarSize}" height="${avatarSize}" rx="1.6" fill="${fill}"/>`
      );
    }
  }

  // Build 5x7 pixel font mask for headerName
  const text = config.headerName.toUpperCase();
  const cols = [];
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === " ") {
      cols.push([0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]);
      continue;
    }
    const glyph = PIXEL_FONT_5X7[ch] || PIXEL_FONT_5X7["-"];
    for (let c = 0; c < 5; c += 1) {
      const colBits = [];
      for (let r = 0; r < 7; r += 1) {
        colBits.push(glyph[r][c] === "1" ? 1 : 0);
      }
      cols.push(colBits);
    }
    if (i < text.length - 1 && text[i + 1] !== " ") {
      cols.push([0, 0, 0, 0, 0, 0, 0]);
    }
  }

  const padX = 2;
  const padY = 2;
  const gridCols = cols.length + padX * 2;
  const gridRows = 7 + padY * 2;
  const rightAreaX = 426;
  const rightAreaW = 814;
  const pitch = Math.min(13.2, Number((rightAreaW / gridCols).toFixed(2)));
  const sqSize = Number((pitch * 0.8).toFixed(2));
  const gridW = (gridCols - 1) * pitch + sqSize;
  const gridX = rightAreaX;
  const gridY = 96;

  const rand = seededRand(50506);
  const nameRects = [];
  const sweepColCount = 24;

  for (let r = 0; r < gridRows; r += 1) {
    for (let c = 0; c < gridCols; c += 1) {
      const lx = c - padX;
      const ly = r - padY;
      const isLetter = lx >= 0 && lx < cols.length && ly >= 0 && ly < 7 && cols[lx][ly] === 1;
      const x = (gridX + c * pitch).toFixed(1);
      const y = (gridY + r * pitch).toFixed(1);

      const rv = rand();
      const randLevel = rv < 0.45 ? 0 : rv < 0.72 ? 1 : rv < 0.9 ? 2 : 3;
      const sweepBand = Math.floor((c / Math.max(1, gridCols - 1)) * (sweepColCount - 1));

      if (isLetter) {
        // Resting state = full lit letter square
        nameRects.push(
          `<rect class="nm nm-${sweepBand} nr-${randLevel}" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="2.2" fill="${theme.squares[4]}"/>`
        );
      } else {
        // Resting state = quiet graph square (mostly empty, few faint level-1)
        const quietLevel = rv < 0.86 ? 0 : 1;
        const activeClass = randLevel > 0 ? `bg-r${randLevel} bg-b${sweepBand % 8}` : "bg-q";
        nameRects.push(
          `<rect class="${activeClass}" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="2.2" fill="${theme.squares[quietLevel]}"/>`
        );
      }
    }
  }

  // Generate CSS wave delays for avatar (25 bands) and name columns (24 bands)
  const avatarWaveCss = Array.from({ length: 25 }, (_, i) => {
    const delay = (i * 0.055).toFixed(2);
    return `.av-${i}{animation:av-pop 12s cubic-bezier(.22,1,.36,1) ${delay}s infinite;}`;
  }).join("\n");

  const sweepColor = isDark ? "#FFE5E6" : "#FF8E8A";
  const nameWaveCss = Array.from({ length: sweepColCount }, (_, i) => {
    const delay = (i * 0.055).toFixed(2);
    return `.nm-${i}{animation:nm-build 12s ease-in-out ${delay}s infinite;}`;
  }).join("\n");

  const bgRandomCss = [1, 2, 3]
    .map((lvl) => {
      const c = theme.squares[lvl];
      return `@keyframes bg-f${lvl}{0%,7%{fill:${c};}18%,82%{fill:${theme.squares[0]};}90%,96%{fill:${c};}100%{fill:${c};}}`;
    })
    .join("\n");
  const bgBandCss = [1, 2, 3]
    .map((lvl) =>
      Array.from({ length: 8 }, (_, b) => `.bg-r${lvl}.bg-b${b}{animation:bg-f${lvl} 12s ease ${(b * 0.08).toFixed(2)}s infinite;}`).join("\n")
    )
    .join("\n");

  const css = `
    .av{transform-box:fill-box;transform-origin:center;}
    @keyframes av-pop{
      0%,3%{opacity:0;transform:scale(.2);}
      12%,82%{opacity:1;transform:scale(1);}
      91%,97%{opacity:0;transform:scale(.25);}
      100%{opacity:0;transform:scale(.2);}
    }
    ${avatarWaveCss}
    .nm{transform-box:fill-box;transform-origin:center;}
    @keyframes nm-build{
      0%,4%{fill:${theme.squares[1]};transform:scale(.9);}
      10%{fill:${theme.squares[3]};transform:scale(1.06);}
      15%{fill:${sweepColor};transform:scale(1.08);}
      21%,44%{fill:${theme.squares[4]};transform:scale(1);}
      49%{fill:${sweepColor};transform:scale(1.06);}
      55%,82%{fill:${theme.squares[4]};transform:scale(1);}
      90%,96%{fill:${theme.squares[1]};transform:scale(.9);}
      100%{fill:${theme.squares[1]};transform:scale(.9);}
    }
    ${nameWaveCss}
    ${bgRandomCss}
    ${bgBandCss}
    .meta-fade{animation:meta-in 12s ease infinite;}
    @keyframes meta-in{
      0%,8%{opacity:0;transform:translateY(6px);}
      20%,83%{opacity:1;transform:translateY(0);}
      92%,100%{opacity:0;transform:translateY(4px);}
    }
    .pulse-dot{animation:dot-pulse 2.4s ease-in-out infinite;}
    @keyframes dot-pulse{0%,100%{opacity:1;}50%{opacity:.35;}}
  `;

  const legendStartX = rightAreaX + Math.max(520, gridW - 180);
  const legendSquares = theme.squares
    .map(
      (c, i) =>
        `<rect x="${(legendStartX + 46 + i * 16).toFixed(1)}" y="357" width="12" height="12" rx="2.5" fill="${c}"/>`
    )
    .join("");

  const body = [
    cardFrame(W, H, theme),
    // Subtle frame behind 40x40 avatar
    `<rect x="32" y="32" width="356" height="356" rx="14" fill="${theme.card}" stroke="${theme.border}" stroke-width="1.5"/>`,
    avatarRects.join(""),
    // Top eyebrow row
    `<rect class="pulse-dot" x="${rightAreaX}" y="53" width="10" height="10" rx="2.5" fill="${theme.squares[4]}"/>`,
    `<text x="${rightAreaX + 18}" y="63" font-size="14" font-weight="700" fill="${theme.secondary}">@${esc(config.username)}</text>`,
    `<text x="${(rightAreaX + gridW).toFixed(1)}" y="63" text-anchor="end" font-size="12" font-weight="400" fill="${theme.secondary}">40x40 PIXEL IDENTITY</text>`,
    // Pixel name contribution grid
    nameRects.join(""),
    // Role + Location underneath
    `<g class="meta-fade">`,
    `<text x="${rightAreaX}" y="286" font-size="24" font-weight="700" fill="${theme.text}">${esc(config.role)}</text>`,
    `<rect x="${rightAreaX}" y="309" width="10" height="10" rx="2.5" fill="${theme.squares[3]}"/>`,
    `<text x="${rightAreaX + 18}" y="319" font-size="14" font-weight="400" fill="${theme.secondary}">${esc(config.location)}  ·  ${esc(config.affiliation)}</text>`,
    `</g>`,
    // Bottom horizontal rule + square legend
    `<line x1="${rightAreaX}" y1="344" x2="${(rightAreaX + gridW).toFixed(1)}" y2="344" stroke="${theme.border}" stroke-width="1.5"/>`,
    `<text x="${rightAreaX}" y="368" font-size="12" font-weight="400" fill="${theme.secondary}">BUILT FROM CONTRIBUTION SQUARES</text>`,
    `<text x="${legendStartX}" y="368" font-size="11" fill="${theme.secondary}">Less</text>`,
    legendSquares,
    `<text x="${(legendStartX + 132).toFixed(1)}" y="368" font-size="11" fill="${theme.secondary}">More</text>`,
  ].join("\n");

  return wrapSvg({
    width: W,
    height: H,
    title: `${config.headerName} — ${config.role}`,
    css,
    body,
    fontBuffers,
  });
}

// ============================================================
// CARD 2: ABOUT (git log --graph panel, 1280 x 316)
// ============================================================
async function renderAboutCard(config, mode, fontBuffers) {
  const theme = config.theme[mode];
  const W = 1280;
  const rows = config.about;
  const rowGap = 52;
  const startY = 108;
  const H = startY + (rows.length - 1) * rowGap + 56;
  const branchX = 64;
  const lineTop = startY;
  const lineBottom = startY + (rows.length - 1) * rowGap;
  const lineLen = lineBottom - lineTop;

  const commitMarkup = rows
    .map((item, idx) => {
      const y = startY + idx * rowGap;
      const hash = shortHash(item.message);
      const isHead = idx === 0;
      const nodeColor = isHead ? theme.squares[4] : theme.squares[3 - Math.min(2, idx - 1)];
      const msgX = isHead ? 320 : 178;

      return [
        `<g class="c-row c-${idx}">`,
        isHead
          ? `<rect x="${branchX - 10}" y="${y - 10}" width="20" height="20" rx="5" fill="${theme.squares[1]}" opacity="0.55"/>`
          : "",
        `<rect class="c-node" x="${branchX - 6}" y="${y - 6}" width="12" height="12" rx="3" fill="${nodeColor}"/>`,
        `<text x="96" y="${y + 5}" font-size="15" font-weight="700" fill="${theme.squares[isHead ? 4 : 3]}">${hash}</text>`,
        isHead
          ? `<rect x="174" y="${y - 13}" width="132" height="24" rx="6" fill="${theme.squares[0]}" stroke="${theme.squares[3]}" stroke-width="1.4"/><text x="240" y="${y + 3}" text-anchor="middle" font-size="12" font-weight="700" fill="${theme.squares[4]}">HEAD -&gt; main</text>`
          : "",
        `<text x="${msgX}" y="${y + 5}" font-size="16" font-weight="${isHead ? 700 : 400}" fill="${theme.text}">${esc(item.message)}</text>`,
        `<text x="1236" y="${y + 5}" text-anchor="end" font-size="13" font-weight="400" fill="${theme.secondary}">${esc(item.date)}</text>`,
        `</g>`,
      ].join("");
    })
    .join("\n");

  const rowCss = rows
    .map((_, idx) => {
      const delay = (idx * 0.42).toFixed(2);
      return `.c-${idx}{animation:row-in 12s cubic-bezier(.22,1,.36,1) ${delay}s infinite;}`;
    })
    .join("\n");

  const css = `
    .branch-line{stroke-dasharray:${lineLen};stroke-dashoffset:0;animation:draw-branch 12s ease-in-out infinite;}
    @keyframes draw-branch{
      0%,3%{stroke-dashoffset:${lineLen};}
      22%,84%{stroke-dashoffset:0;}
      93%,100%{stroke-dashoffset:${lineLen};}
    }
    .c-row{transform-box:fill-box;transform-origin:left center;}
    @keyframes row-in{
      0%,3%{opacity:0;transform:translateX(-12px);}
      12%,82%{opacity:1;transform:translateX(0);}
      91%,100%{opacity:0;transform:translateX(-6px);}
    }
    ${rowCss}
  `;

  const body = [
    cardFrame(W, H, theme),
    `<rect x="40" y="34" width="12" height="12" rx="3" fill="${theme.squares[4]}"/>`,
    `<text x="62" y="45" font-size="13" font-weight="700" letter-spacing="1.5" fill="${theme.secondary}">ABOUT</text>`,
    `<text x="1236" y="45" text-anchor="end" font-size="13" fill="${theme.secondary}">$ git log --graph --oneline -n ${rows.length}</text>`,
    `<line x1="40" y1="68" x2="1240" y2="68" stroke="${theme.border}" stroke-width="1.5"/>`,
    `<line x1="${branchX}" y1="${lineTop}" x2="${branchX}" y2="${lineBottom}" stroke="${theme.squares[0]}" stroke-width="3" stroke-linecap="round"/>`,
    `<line class="branch-line" x1="${branchX}" y1="${lineTop}" x2="${branchX}" y2="${lineBottom}" stroke="${theme.squares[3]}" stroke-width="3" stroke-linecap="round"/>`,
    commitMarkup,
  ].join("\n");

  return wrapSvg({
    width: W,
    height: H,
    title: `About ${config.headerName} — git log`,
    css,
    body,
    fontBuffers,
  });
}

// ============================================================
// CARD 3: STACK (8 square tiles per row, 1280 wide)
// ============================================================
async function renderStackCard(config, mode, fontBuffers) {
  const theme = config.theme[mode];
  const tools = config.stack.slice(0, 16);
  const cols = 8;
  const rows = Math.ceil(tools.length / cols);
  const W = 1280;
  const tileSize = 136;
  const gap = 14;
  const marginX = Math.round((W - (cols * tileSize + (cols - 1) * gap)) / 2);
  const startY = 82;
  const H = startY + rows * tileSize + (rows - 1) * gap + 36;

  const tiles = tools
    .map((tool, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = marginX + col * (tileSize + gap);
      const y = startY + row * (tileSize + gap);
      const label = tool.name.length > 13 ? `${tool.name.slice(0, 12)}.` : tool.name;
      const accent = theme.squares[2 + ((col + row) % 3)];

      return [
        `<g class="tile t-${i}">`,
        `<rect x="${x}" y="${y}" width="${tileSize}" height="${tileSize}" rx="14" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1.5"/>`,
        `<rect x="${x + tileSize - 18}" y="${y + 12}" width="6" height="6" rx="1.5" fill="${accent}"/>`,
        renderIcon(tool.icon, x + 46, y + 32, 44, theme.text),
        `<text x="${x + tileSize / 2}" y="${y + 110}" text-anchor="middle" font-size="13" font-weight="700" fill="${theme.text}">${esc(label)}</text>`,
        `</g>`,
      ].join("");
    })
    .join("\n");

  const tileCss = tools
    .map((_, i) => {
      const delay = (i * 0.085).toFixed(2);
      return `.t-${i}{animation:tile-flip 12s cubic-bezier(.22,1,.36,1) ${delay}s infinite;}`;
    })
    .join("\n");

  const css = `
    .tile{transform-box:fill-box;transform-origin:center;}
    @keyframes tile-flip{
      0%,3%{opacity:0;transform:scaleX(0) scaleY(.92);}
      11%{opacity:1;transform:scaleX(1.04) scaleY(1);}
      15%,82%{opacity:1;transform:scaleX(1) scaleY(1);}
      90%,100%{opacity:0;transform:scaleX(0) scaleY(.92);}
    }
    ${tileCss}
  `;

  const body = [
    cardFrame(W, H, theme),
    `<rect x="40" y="34" width="12" height="12" rx="3" fill="${theme.squares[4]}"/>`,
    `<text x="62" y="45" font-size="13" font-weight="700" letter-spacing="1.5" fill="${theme.secondary}">TECH STACK</text>`,
    `<text x="1236" y="45" text-anchor="end" font-size="13" fill="${theme.secondary}">${tools.length} TOOLS</text>`,
    `<line x1="40" y1="64" x2="1240" y2="64" stroke="${theme.border}" stroke-width="1.5"/>`,
    tiles,
  ].join("\n");

  return wrapSvg({
    width: W,
    height: H,
    title: `Tech Stack — ${tools.map((t) => t.name).join(", ")}`,
    css,
    body,
    fontBuffers,
  });
}

// ============================================================
// CARD 4: STATS (half width 630 x 410, log-scale block towers)
// ============================================================
async function renderStatsCard(config, data, mode, fontBuffers) {
  const theme = config.theme[mode];
  const W = 630;
  const H = 410;
  const metrics = [
    { label: "Commits", value: data.stats.commits },
    { label: "PRs", value: data.stats.prs },
    { label: "Issues", value: data.stats.issues },
    { label: "Stars", value: data.stats.stars },
    { label: "Repos", value: data.stats.repos },
  ];

  const maxBlocks = 10;
  const blockW = 68;
  const blockH = 16;
  const blockGap = 5;
  const pitchY = blockH + blockGap;
  const baselineY = 342;
  const colPitch = 108;
  const startX = Math.round((W - (metrics.length * blockW + (metrics.length - 1) * (colPitch - blockW))) / 2);

  const elements = [];
  const blockCssRules = [];

  metrics.forEach((m, colIdx) => {
    const x = startX + colIdx * colPitch;
    const cx = x + blockW / 2;
    const filled =
      m.value <= 0
        ? 1
        : Math.min(maxBlocks, Math.max(1, Math.round(Math.log10(m.value + 1) * 3.15)));

    // Empty guide slots matching tower height so numbers float cleanly above
    for (let b = 0; b < filled; b += 1) {
      const y = baselineY - (b + 1) * pitchY + blockGap;
      elements.push(
        `<rect x="${x}" y="${y}" width="${blockW}" height="${blockH}" rx="4" fill="${theme.squares[0]}" opacity="0.85"/>`
      );
    }

    // Active stacked blocks
    for (let b = 0; b < filled; b += 1) {
      const y = baselineY - (b + 1) * pitchY + blockGap;
      const ratio = filled === 1 ? 0 : b / (filled - 1);
      const shadeIdx = m.value <= 0 ? 1 : Math.min(4, 1 + Math.round(ratio * 3));
      const cls = `blk-${colIdx}-${b}`;
      const delay = (colIdx * 0.24 + b * 0.08).toFixed(2);
      blockCssRules.push(`.${cls}{animation:blk-drop 11s cubic-bezier(.22,1,.36,1) ${delay}s infinite;}`);
      elements.push(
        `<rect class="blk ${cls}" x="${x}" y="${y}" width="${blockW}" height="${blockH}" rx="4" fill="${theme.squares[shadeIdx]}"/>`
      );
    }

    // Number on top of tower
    const topY = baselineY - filled * pitchY - 8;
    const valDelay = (colIdx * 0.24 + filled * 0.08 + 0.08).toFixed(2);
    blockCssRules.push(`.val-${colIdx}{animation:val-in 11s ease ${valDelay}s infinite;}`);
    elements.push(
      `<text class="val-${colIdx}" x="${cx}" y="${topY}" text-anchor="middle" font-size="18" font-weight="700" fill="${theme.text}">${esc(fmtNumber(m.value))}</text>`
    );

    // Label beneath tower
    elements.push(
      `<text x="${cx}" y="372" text-anchor="middle" font-size="13" font-weight="400" fill="${theme.secondary}">${esc(m.label)}</text>`
    );
  });

  const css = `
    .blk{transform-box:fill-box;transform-origin:center;}
    @keyframes blk-drop{
      0%,3%{opacity:0;transform:translateY(-26px) scale(.88);}
      12%,83%{opacity:1;transform:translateY(0) scale(1);}
      92%,100%{opacity:0;transform:translateY(10px) scale(.92);}
    }
    @keyframes val-in{
      0%,4%{opacity:0;transform:translateY(-8px);}
      14%,83%{opacity:1;transform:translateY(0);}
      92%,100%{opacity:0;transform:translateY(-4px);}
    }
    ${blockCssRules.join("\n")}
  `;

  const body = [
    cardFrame(W, H, theme),
    `<rect x="36" y="34" width="12" height="12" rx="3" fill="${theme.squares[4]}"/>`,
    `<text x="58" y="45" font-size="13" font-weight="700" letter-spacing="1.5" fill="${theme.secondary}">GITHUB STATS</text>`,
    data.isSample
      ? sampleBadge(W - 142, 28, theme)
      : `<text x="${W - 36}" y="45" text-anchor="end" font-size="12" fill="${theme.secondary}">LOG SCALE</text>`,
    `<line x1="36" y1="68" x2="${W - 36}" y2="68" stroke="${theme.border}" stroke-width="1.5"/>`,
    elements.join("\n"),
  ].join("\n");

  return wrapSvg({
    width: W,
    height: H,
    title: `GitHub Stats — ${metrics.map((m) => `${m.label}: ${m.value}`).join(", ")}`,
    css,
    body,
    fontBuffers,
  });
}

// ============================================================
// CARD 5: LANGUAGES (half width 630 x 410, 10x10 waffle grid)
// ============================================================
async function renderLanguagesCard(config, data, mode, fontBuffers) {
  const theme = config.theme[mode];
  const W = 630;
  const H = 410;
  const palette = mode === "dark" ? LANG_COLORS_DARK : LANG_COLORS_LIGHT;
  const alloc = allocateLanguageSquares(data.languages);

  // Build 100 square colors in order
  const cellColors = [];
  alloc.forEach((lang, idx) => {
    const color = palette[idx % palette.length];
    for (let k = 0; k < lang.squares; k += 1) {
      cellColors.push(color);
    }
  });
  while (cellColors.length < 100) cellColors.push(theme.squares[0]);

  const gridX = 40;
  const gridY = 92;
  const pitch = 27;
  const sqSize = 22;

  const gridRects = [];
  for (let i = 0; i < 100; i += 1) {
    const row = Math.floor(i / 10);
    const col = i % 10;
    const x = gridX + col * pitch;
    const y = gridY + row * pitch;
    const band = Math.floor(i / 4); // 25 wave groups (0..24)
    gridRects.push(
      `<rect x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="4.5" fill="${theme.squares[0]}"/>`,
      `<rect class="lsq lb-${band}" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="4.5" fill="${cellColors[i]}"/>`
    );
  }

  const legendX = 338;
  const legendStartY = 106;
  const legendGap = 44;
  const legendItems = alloc
    .map((lang, idx) => {
      const y = legendStartY + idx * legendGap;
      const color = palette[idx % palette.length];
      const name = lang.name.length > 13 ? `${lang.name.slice(0, 12)}.` : lang.name;
      return [
        `<g class="leg leg-${idx}">`,
        `<rect x="${legendX}" y="${y}" width="16" height="16" rx="4" fill="${color}"/>`,
        `<text x="${legendX + 26}" y="${y + 13}" font-size="14" font-weight="700" fill="${theme.text}">${esc(name)}</text>`,
        `<text x="${W - 40}" y="${y + 13}" text-anchor="end" font-size="14" font-weight="700" fill="${theme.secondary}">${lang.pct}%</text>`,
        `</g>`,
      ].join("");
    })
    .join("\n");

  const waveCss = Array.from({ length: 25 }, (_, b) => {
    const delay = (b * 0.08).toFixed(2);
    return `.lb-${b}{animation:lsq-pop 11s cubic-bezier(.22,1,.36,1) ${delay}s infinite;}`;
  }).join("\n");
  const legCss = alloc
    .map((_, idx) => `.leg-${idx}{animation:leg-in 11s ease ${(idx * 0.14).toFixed(2)}s infinite;}`)
    .join("\n");

  const css = `
    .lsq{transform-box:fill-box;transform-origin:center;}
    @keyframes lsq-pop{
      0%,3%{opacity:0;transform:scale(.15);}
      11%,83%{opacity:1;transform:scale(1);}
      91%,100%{opacity:0;transform:scale(.2);}
    }
    ${waveCss}
    @keyframes leg-in{
      0%,4%{opacity:0;transform:translateX(8px);}
      15%,83%{opacity:1;transform:translateX(0);}
      92%,100%{opacity:0;transform:translateX(4px);}
    }
    ${legCss}
  `;

  const body = [
    cardFrame(W, H, theme),
    `<rect x="36" y="34" width="12" height="12" rx="3" fill="${theme.squares[4]}"/>`,
    `<text x="58" y="45" font-size="13" font-weight="700" letter-spacing="1.5" fill="${theme.secondary}">TOP LANGUAGES</text>`,
    data.isSample
      ? sampleBadge(W - 142, 28, theme)
      : `<text x="${W - 36}" y="45" text-anchor="end" font-size="12" fill="${theme.secondary}">1 SQ = 1%</text>`,
    `<line x1="36" y1="68" x2="${W - 36}" y2="68" stroke="${theme.border}" stroke-width="1.5"/>`,
    gridRects.join(""),
    legendItems,
    `<text x="40" y="384" font-size="12" fill="${theme.secondary}">10x10 grid · each square represents 1% of code</text>`,
  ].join("\n");

  return wrapSvg({
    width: W,
    height: H,
    title: `Top Languages — ${alloc.map((l) => `${l.name} ${l.pct}%`).join(", ")}`,
    css,
    body,
    fontBuffers,
  });
}

// ============================================================
// CARD 6: STREAK (full year graph + longest streak highlight, 1280 x 320)
// ============================================================
async function renderStreakCard(config, data, mode, fontBuffers) {
  const theme = config.theme[mode];
  const W = 1280;
  const H = 320;
  const weeks = data.calendar.weeks.slice(-53);
  const longestIndexMap = new Map();
  (data.streak.longestDates || []).forEach((iso, idx) => longestIndexMap.set(iso, idx));
  const longestLen = Math.max(1, longestIndexMap.size);

  const calX = 76;
  const calY = 112;
  const pitch = 15.6;
  const sqSize = 12.2;
  const isDark = mode === "dark";
  const streakGlow = isDark ? "#FFD6D7" : "#680509";

  // Month labels
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthLabels = [];
  let lastMonth = -1;
  weeks.forEach((week, wi) => {
    const first = week[0];
    if (!first) return;
    const m = Number(first.date.slice(5, 7)) - 1;
    if (m !== lastMonth && wi > 0) {
      monthLabels.push(
        `<text x="${(calX + wi * pitch).toFixed(1)}" y="${calY - 12}" font-size="11" fill="${theme.secondary}">${monthNames[m]}</text>`
      );
      lastMonth = m;
    } else if (lastMonth === -1) {
      lastMonth = m;
    }
  });

  const dayLabels = [
    { row: 1, text: "Mon" },
    { row: 3, text: "Wed" },
    { row: 5, text: "Fri" },
  ]
    .map(
      (d) =>
        `<text x="${calX - 10}" y="${(calY + d.row * pitch + 10).toFixed(1)}" text-anchor="end" font-size="11" fill="${theme.secondary}">${d.text}</text>`
    )
    .join("");

  const calRects = [];
  const streakCssRules = [];

  weeks.forEach((week, wi) => {
    const colBand = Math.floor((wi / Math.max(1, weeks.length - 1)) * 25);
    week.forEach((day, di) => {
      const x = (calX + wi * pitch).toFixed(1);
      const y = (calY + di * pitch).toFixed(1);
      const baseColor = theme.squares[Math.min(4, Math.max(0, day.level))];
      const streakOrder = longestIndexMap.get(day.date);

      if (streakOrder !== undefined) {
        const cls = `ls-${streakOrder}`;
        // Light up longest streak one day at a time AFTER the year graph finishes building
        const delay = (2.1 + (streakOrder / longestLen) * 1.9).toFixed(2);
        streakCssRules.push(
          `.${cls}{animation:streak-lit 14s ease-in-out ${delay}s infinite;}`
        );
        calRects.push(
          `<rect class="csq cb-${colBand}" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="2.6" fill="${baseColor}"/>`,
          `<rect class="lsq-hi ${cls}" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="2.6" fill="${theme.squares[4]}" stroke="${streakGlow}" stroke-width="1.6"/>`
        );
      } else {
        calRects.push(
          `<rect class="csq cb-${colBand}" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="2.6" fill="${baseColor}"/>`
        );
      }
    });
  });

  const colCss = Array.from({ length: 26 }, (_, b) => {
    const delay = (b * 0.065).toFixed(2);
    return `.cb-${b}{animation:cal-pop 14s cubic-bezier(.22,1,.36,1) ${delay}s infinite;}`;
  }).join("\n");

  const css = `
    .csq,.lsq-hi{transform-box:fill-box;transform-origin:center;}
    @keyframes cal-pop{
      0%,2%{opacity:0;transform:scale(.25);}
      10%,84%{opacity:1;transform:scale(1);}
      92%,100%{opacity:0;transform:scale(.25);}
    }
    ${colCss}
    @keyframes streak-lit{
      0%,2%{opacity:0;transform:scale(.6);}
      7%{opacity:1;transform:scale(1.24);}
      12%,64%{opacity:1;transform:scale(1);}
      74%,100%{opacity:0;transform:scale(.6);}
    }
    ${streakCssRules.join("\n")}
    .stat-side{animation:side-in 14s ease infinite;}
    @keyframes side-in{
      0%,6%{opacity:0;transform:translateX(10px);}
      16%,84%{opacity:1;transform:translateX(0);}
      93%,100%{opacity:0;transform:translateX(6px);}
    }
  `;

  const legendSquares = theme.squares
    .map(
      (c, i) =>
        `<rect x="${calX + 42 + i * 16}" y="254" width="12" height="12" rx="2.5" fill="${c}"/>`
    )
    .join("");

  const sideX = 948;
  const body = [
    cardFrame(W, H, theme),
    `<rect x="40" y="34" width="12" height="12" rx="3" fill="${theme.squares[4]}"/>`,
    `<text x="62" y="45" font-size="13" font-weight="700" letter-spacing="1.5" fill="${theme.secondary}">CONTRIBUTION STREAK</text>`,
    data.isSample
      ? sampleBadge(W - 146, 28, theme)
      : `<text x="${W - 40}" y="45" text-anchor="end" font-size="12" fill="${theme.secondary}">LAST 52 WEEKS</text>`,
    `<line x1="40" y1="68" x2="${W - 40}" y2="68" stroke="${theme.border}" stroke-width="1.5"/>`,
    monthLabels.join(""),
    dayLabels,
    calRects.join(""),
    // Legend
    `<text x="${calX}" y="264" font-size="11" fill="${theme.secondary}">Less</text>`,
    legendSquares,
    `<text x="${calX + 128}" y="264" font-size="11" fill="${theme.secondary}">More</text>`,
    `<rect x="${calX + 190}" y="254" width="12" height="12" rx="2.5" fill="${theme.squares[4]}" stroke="${streakGlow}" stroke-width="1.5"/>`,
    `<text x="${calX + 210}" y="264" font-size="11" font-weight="700" fill="${theme.secondary}">Longest streak</text>`,
    // Right divider & streak stats
    `<line x1="922" y1="86" x2="922" y2="282" stroke="${theme.border}" stroke-width="1.5"/>`,
    `<g class="stat-side">`,
    `<text x="${sideX}" y="110" font-size="11" font-weight="700" letter-spacing="1.2" fill="${theme.secondary}">TOTAL CONTRIBUTIONS</text>`,
    `<text x="${sideX}" y="140" font-size="26" font-weight="700" fill="${theme.text}">${esc(fmtNumber(data.streak.total))}</text>`,
    `<text x="${sideX}" y="158" font-size="11" fill="${theme.secondary}">${esc(data.streak.totalRange)}</text>`,
    `<line x1="${sideX}" y1="173" x2="1236" y2="173" stroke="${theme.border}" stroke-width="1"/>`,
    `<text x="${sideX}" y="194" font-size="11" font-weight="700" letter-spacing="1.2" fill="${theme.secondary}">CURRENT STREAK</text>`,
    `<text x="${sideX}" y="220" font-size="22" font-weight="700" fill="${theme.text}">${data.streak.current} ${data.streak.current === 1 ? "day" : "days"}</text>`,
    `<text x="${sideX + 124}" y="218" font-size="11" fill="${theme.secondary}">${esc(data.streak.currentRange)}</text>`,
    `<line x1="${sideX}" y1="234" x2="1236" y2="234" stroke="${theme.border}" stroke-width="1"/>`,
    `<text x="${sideX}" y="255" font-size="11" font-weight="700" letter-spacing="1.2" fill="${theme.squares[4]}">LONGEST STREAK</text>`,
    `<text x="${sideX}" y="281" font-size="22" font-weight="700" fill="${theme.squares[4]}">${data.streak.longest} ${data.streak.longest === 1 ? "day" : "days"}</text>`,
    `<text x="${sideX + 124}" y="279" font-size="11" fill="${theme.secondary}">${esc(data.streak.longestRange)}</text>`,
    `</g>`,
  ].join("\n");

  return wrapSvg({
    width: W,
    height: H,
    title: `Contribution Streak — Total ${data.streak.total}, Current ${data.streak.current}d, Longest ${data.streak.longest}d`,
    css,
    body,
    fontBuffers,
  });
}

// ============================================================
// CARD 7A: PROJECTS HEADING (1280 x 82)
// ============================================================
async function renderProjectsHeadingCard(config, mode, fontBuffers) {
  const theme = config.theme[mode];
  const W = 1280;
  const H = 82;

  const decoSquares = Array.from({ length: 12 }, (_, i) => {
    const shade = theme.squares[1 + (i % 4)];
    const x = W - 40 - (12 - i) * 18;
    return `<rect class="ph ph-${i}" x="${x}" y="34" width="12" height="12" rx="3" fill="${shade}"/>`;
  }).join("");

  const decoCss = Array.from({ length: 12 }, (_, i) =>
    `.ph-${i}{animation:ph-pop 12s cubic-bezier(.22,1,.36,1) ${(i * 0.07).toFixed(2)}s infinite;}`
  ).join("\n");

  const css = `
    .ph{transform-box:fill-box;transform-origin:center;}
    @keyframes ph-pop{
      0%,4%{opacity:0;transform:scale(.2);}
      14%,84%{opacity:1;transform:scale(1);}
      92%,100%{opacity:0;transform:scale(.2);}
    }
    ${decoCss}
  `;

  const body = [
    cardFrame(W, H, theme),
    `<rect x="40" y="34" width="14" height="14" rx="3.5" fill="${theme.squares[4]}"/>`,
    `<text x="66" y="46" font-size="15" font-weight="700" letter-spacing="1.8" fill="${theme.text}">FEATURED PROJECTS</text>`,
    `<text x="292" y="46" font-size="13" fill="${theme.secondary}">Click any card to open repository</text>`,
    decoSquares,
  ].join("\n");

  return wrapSvg({
    width: W,
    height: H,
    title: "Featured Projects",
    css,
    body,
    fontBuffers,
  });
}

// ============================================================
// CARD 7B: SINGLE PROJECT CARD (630 x 232)
// ============================================================
async function renderProjectCard(project, index, config, mode, fontBuffers) {
  const theme = config.theme[mode];
  const W = 630;
  const H = 232;
  const descLines = wrapLines(project.description, 52, 2);
  const nameSize = project.name.length > 30 ? 17 : project.name.length > 24 ? 19 : 21;
  const langDot =
    PROJECT_LANG_DOT[project.language]?.[mode] || theme.squares[3];

  // Top pixel bar (8 squares)
  const topSquares = Array.from({ length: 8 }, (_, i) => {
    const shade = theme.squares[1 + ((i + index) % 4)];
    return `<rect class="psq ps-${i}" x="${34 + i * 16}" y="28" width="11" height="11" rx="2.5" fill="${shade}"/>`;
  }).join("");

  // Tags aligned cleanly from right edge
  const tags = (project.tags || []).slice(0, 3);
  const tagNodes = [];
  let cursorX = W - 34;
  for (let i = tags.length - 1; i >= 0; i -= 1) {
    const label = tags[i];
    const pillW = Math.round(label.length * 7.4 + 20);
    cursorX -= pillW;
    tagNodes.unshift(
      `<rect x="${cursorX}" y="172" width="${pillW}" height="26" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1.2"/>`,
      `<text x="${cursorX + pillW / 2}" y="189" text-anchor="middle" font-size="11.5" font-weight="400" fill="${theme.secondary}">${esc(label)}</text>`
    );
    cursorX -= 8;
  }

  const psCss = Array.from({ length: 8 }, (_, i) =>
    `.ps-${i}{animation:ps-pop 12s cubic-bezier(.22,1,.36,1) ${(index * 0.18 + i * 0.06).toFixed(2)}s infinite;}`
  ).join("\n");

  const css = `
    .psq{transform-box:fill-box;transform-origin:center;}
    @keyframes ps-pop{
      0%,3%{opacity:0;transform:scale(.15);}
      12%,83%{opacity:1;transform:scale(1);}
      92%,100%{opacity:0;transform:scale(.2);}
    }
    ${psCss}
    .p-body{animation:p-in 12s ease ${(index * 0.18).toFixed(2)}s infinite;}
    @keyframes p-in{
      0%,4%{opacity:0;transform:translateY(6px);}
      15%,83%{opacity:1;transform:translateY(0);}
      92%,100%{opacity:0;transform:translateY(4px);}
    }
  `;

  const body = [
    cardFrame(W, H, theme),
    topSquares,
    // Crisp arrow-up-right icon (top right)
    `<g transform="translate(${W - 54} 26)" fill="none" stroke="${theme.secondary}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 15L15 5M7 5h8v8"/></g>`,
    `<g class="p-body">`,
    `<text x="34" y="76" font-size="${nameSize}" font-weight="700" fill="${theme.text}">${esc(project.name)}</text>`,
    descLines
      .map(
        (line, li) =>
          `<text x="34" y="${110 + li * 24}" font-size="14" font-weight="400" fill="${theme.secondary}">${esc(line)}</text>`
      )
      .join(""),
    `<line x1="34" y1="156" x2="${W - 34}" y2="156" stroke="${theme.border}" stroke-width="1.2"/>`,
    `<rect x="34" y="179" width="12" height="12" rx="3" fill="${langDot}"/>`,
    `<text x="54" y="189" font-size="13" font-weight="700" fill="${theme.text}">${esc(project.language)}</text>`,
    tagNodes.join(""),
    `</g>`,
  ].join("\n");

  return wrapSvg({
    width: W,
    height: H,
    title: `${project.name} — ${project.description}`,
    css,
    body,
    fontBuffers,
  });
}

// ============================================================
// CARD 8: LINK BUTTON (305 x 112)
// ============================================================
async function renderLinkCard(link, index, config, mode, fontBuffers) {
  const theme = config.theme[mode];
  const W = 305;
  const H = 112;
  const handleText = link.handle.length > 25 ? `${link.handle.slice(0, 23)}..` : link.handle;
  const handleSize = link.handle.length > 20 ? 10.5 : link.handle.length > 17 ? 11.2 : 12;

  const sideBars = Array.from({ length: 4 }, (_, i) => {
    const shade = theme.squares[1 + i];
    return `<rect class="lb lb-${i}" x="${W - 28}" y="${24 + i * 17}" width="11" height="11" rx="2.5" fill="${shade}"/>`;
  }).join("");

  const lbCss = Array.from({ length: 4 }, (_, i) =>
    `.lb-${i}{animation:lb-pop 10s cubic-bezier(.22,1,.36,1) ${(index * 0.16 + i * 0.08).toFixed(2)}s infinite;}`
  ).join("\n");

  const css = `
    .lb,.l-ico{transform-box:fill-box;transform-origin:center;}
    @keyframes lb-pop{
      0%,4%{opacity:0;transform:scale(.15);}
      14%,82%{opacity:1;transform:scale(1);}
      92%,100%{opacity:0;transform:scale(.2);}
    }
    ${lbCss}
    .l-ico{animation:ico-pop 10s cubic-bezier(.22,1,.36,1) ${(index * 0.16).toFixed(2)}s infinite;}
    @keyframes ico-pop{
      0%,3%{opacity:0;transform:scale(.6);}
      14%,82%{opacity:1;transform:scale(1);}
      92%,100%{opacity:0;transform:scale(.7);}
    }
  `;

  const body = [
    cardFrame(W, H, theme),
    `<g class="l-ico">`,
    `<rect x="22" y="26" width="60" height="60" rx="13" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1.5"/>`,
    renderIcon(link.icon, 38, 42, 28, theme.text),
    `</g>`,
    `<text x="98" y="52" font-size="16" font-weight="700" fill="${theme.text}">${esc(link.label)}</text>`,
    `<text x="98" y="75" font-size="${handleSize}" font-weight="400" fill="${theme.secondary}">${esc(handleText)}</text>`,
    sideBars,
  ].join("\n");

  return wrapSvg({
    width: W,
    height: H,
    title: `${link.label} — ${link.handle}`,
    css,
    body,
    fontBuffers,
  });
}

// ============================================================
// CARD 9: FOOTER (1280 x 148)
// ============================================================
async function renderFooterCard(config, mode, fontBuffers) {
  const theme = config.theme[mode];
  const W = 1280;
  const H = 148;
  const barCount = 44;
  const pitch = 27.2;
  const sqW = 21;
  const sqH = 21;
  const startX = Math.round((W - ((barCount - 1) * pitch + sqW)) / 2);

  const barRects = [];
  const barCss = [];
  for (let i = 0; i < barCount; i += 1) {
    const x = (startX + i * pitch).toFixed(1);
    const shade = theme.squares[1 + Math.min(3, Math.floor((i / barCount) * 4))];
    const delay = (0.35 + i * 0.055).toFixed(2);
    barCss.push(`.fb-${i}{animation:fb-fill 12s cubic-bezier(.22,1,.36,1) ${delay}s infinite;}`);
    barRects.push(
      `<rect x="${x}" y="68" width="${sqW}" height="${sqH}" rx="4.5" fill="${theme.squares[0]}"/>`,
      `<rect class="fb fb-${i}" x="${x}" y="68" width="${sqW}" height="${sqH}" rx="4.5" fill="${shade}"/>`
    );
  }

  const css = `
    .fb{transform-box:fill-box;transform-origin:center;}
    @keyframes fb-fill{
      0%,3%{opacity:0;transform:scale(.15);}
      10%,82%{opacity:1;transform:scale(1);}
      91%,100%{opacity:0;transform:scale(.2);}
    }
    ${barCss.join("\n")}
    .done-msg{animation:done-in 12s ease infinite;}
    @keyframes done-in{
      0%,24%{opacity:0;transform:translateY(5px);}
      32%,84%{opacity:1;transform:translateY(0);}
      92%,100%{opacity:0;transform:translateY(3px);}
    }
    .cmd-cur{animation:cur-blink 1.1s steps(2,end) infinite;}
    @keyframes cur-blink{0%,100%{opacity:1;}50%{opacity:0;}}
  `;

  const body = [
    cardFrame(W, H, theme),
    `<rect x="44" y="32" width="12" height="12" rx="3" fill="${theme.squares[4]}"/>`,
    `<text x="66" y="43" font-size="15" font-weight="700" fill="${theme.text}">$ git push origin main</text>`,
    `<rect class="cmd-cur" x="272" y="30" width="9" height="16" rx="2" fill="${theme.squares[4]}"/>`,
    `<text x="${W - 44}" y="43" text-anchor="end" font-size="13" fill="${theme.secondary}">main -&gt; origin/main</text>`,
    barRects.join(""),
    `<g class="done-msg">`,
    `<rect x="44" y="109" width="14" height="14" rx="3.5" fill="${theme.squares[4]}"/>`,
    `<path d="M47.5 116l2.5 2.5 5-5" fill="none" stroke="${theme.card}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<text x="68" y="121" font-size="14" font-weight="700" fill="${theme.squares[4]}">Everything up-to-date</text>`,
    `<text x="${W - 44}" y="121" text-anchor="end" font-size="12" fill="${theme.secondary}">@${esc(config.username)} · auto-updated daily</text>`,
    `</g>`,
  ].join("\n");

  return wrapSvg({
    width: W,
    height: H,
    title: "git push origin main — Everything up-to-date",
    css,
    body,
    fontBuffers,
  });
}

// ============================================================
// README.md GENERATOR (<picture> with prefers-color-scheme)
// ============================================================
function pictureTag(name, alt, width) {
  return [
    `<picture>`,
    `  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg" />`,
    `  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg" />`,
    `  <img alt="${esc(alt)}" src="profile/cards/${name}-dark.svg" width="${width}" />`,
    `</picture>`,
  ].join("\n");
}

function linkedPicture(url, name, alt, width) {
  return `<a href="${esc(url)}">\n${pictureTag(name, alt, width)}\n</a>`;
}

function buildReadme(config) {
  const p = config.projects;
  const links = config.links;

  return [
    `<div align="center">`,
    ``,
    pictureTag("header", `${config.headerName} — ${config.role}`, "100%"),
    ``,
    pictureTag("about", `About ${config.headerName} as a git log graph`, "100%"),
    ``,
    pictureTag("stack", `Tech stack of ${config.headerName}`, "100%"),
    ``,
    `<p>`,
    pictureTag("stats", `GitHub statistics for @${config.username}`, "49%"),
    pictureTag("languages", `Top programming languages for @${config.username}`, "49%"),
    `</p>`,
    ``,
    pictureTag("streak", `Contribution calendar and streak for @${config.username}`, "100%"),
    ``,
    pictureTag("projects-heading", "Featured projects", "100%"),
    ``,
    `<p>`,
    linkedPicture(p[0].url, "project-1", `${p[0].name}: ${p[0].description}`, "49%"),
    linkedPicture(p[1].url, "project-2", `${p[1].name}: ${p[1].description}`, "49%"),
    `</p>`,
    ``,
    `<p>`,
    linkedPicture(p[2].url, "project-3", `${p[2].name}: ${p[2].description}`, "49%"),
    linkedPicture(p[3].url, "project-4", `${p[3].name}: ${p[3].description}`, "49%"),
    `</p>`,
    ``,
    `<p>`,
    ...links.map((link) =>
      linkedPicture(link.url, `link-${link.id}`, `${link.label} (${link.handle})`, "23%")
    ),
    `</p>`,
    ``,
    pictureTag("footer", "git push origin main — Everything up-to-date", "100%"),
    ``,
    `</div>`,
    "",
  ].join("\n");
}

async function loadData() {
  try {
    const raw = await fs.readFile(DATA_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return { ...parsed, isSample: false };
  } catch {
    return buildSampleData();
  }
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
  const data = await loadData();
  const [regular, bold, avatarGrid] = await Promise.all([
    fs.readFile(FONT_REGULAR_PATH),
    fs.readFile(FONT_BOLD_PATH),
    buildAvatarGrid(config),
  ]);
  const fontBuffers = { regular, bold };

  await fs.mkdir(CARDS_DIR, { recursive: true });

  const jobs = [];
  for (const mode of ["light", "dark"]) {
    jobs.push(
      ["header", renderHeaderCard(config, avatarGrid, mode, fontBuffers)],
      ["about", renderAboutCard(config, mode, fontBuffers)],
      ["stack", renderStackCard(config, mode, fontBuffers)],
      ["stats", renderStatsCard(config, data, mode, fontBuffers)],
      ["languages", renderLanguagesCard(config, data, mode, fontBuffers)],
      ["streak", renderStreakCard(config, data, mode, fontBuffers)],
      ["projects-heading", renderProjectsHeadingCard(config, mode, fontBuffers)],
      ...config.projects.map((proj, idx) => [
        `project-${idx + 1}`,
        renderProjectCard(proj, idx, config, mode, fontBuffers),
      ]),
      ...config.links.map((link, idx) => [
        `link-${link.id}`,
        renderLinkCard(link, idx, config, mode, fontBuffers),
      ]),
      ["footer", renderFooterCard(config, mode, fontBuffers)]
    );

    const rendered = await Promise.all(
      jobs.splice(0).map(async ([name, promise]) => ({
        file: `${name}-${mode}.svg`,
        svg: await promise,
      }))
    );

    await Promise.all(
      rendered.map(({ file, svg }) => fs.writeFile(path.join(CARDS_DIR, file), svg, "utf8"))
    );
  }

  await fs.writeFile(README_PATH, buildReadme(config), "utf8");
  const files = (await fs.readdir(CARDS_DIR)).filter((f) => f.endsWith(".svg"));
  console.log(
    `Rendered ${files.length} SVG cards (${data.isSample ? "sample data" : "live GitHub data"}) and updated README.md.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
