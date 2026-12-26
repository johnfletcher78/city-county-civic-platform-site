import { createTown } from './town3d.js';
import { makeModels } from './models.js';
import { runBoth } from './county.js';
import { landOn, placeSteps, fieldInfo } from './places.js';
import { initLearn } from './learn.js';

const STORAGE_KEY = 'mn-game';
const VALID_CASES = new Set(['low', 'mid', 'high']);
const LAND_TOOLS = new Set(['homes', 'dense', 'apartments', 'shops', 'industry', 'park']);

// ---------- Formatting helpers ----------
function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function bigMoney(v) {
  const a = Math.abs(v);
  const g = v < 0 ? '-' : '';
  if (a >= 999500) return g + '$' + (a / 1e6).toFixed(1) + 'M';
  if (a >= 1000) return g + '$' + Math.round(a / 1e3) + 'K';
  return g + '$' + Math.round(a);
}

function signedBig(v) {
  const s = bigMoney(v);
  return v > 0 ? '+' + s : s;
}

function exactMoney(v) {
  const a = Math.abs(v);
  const g = v < 0 ? '-' : '';
  return g + '$' + Math.round(a).toLocaleString('en-US');
}

function num(v) {
  return Math.round(v).toLocaleString('en-US');
}

// ---------- Pixel art icons (matching mockup/game/screen/hud.html) ----------
const box = (g, x, y, w, d, h, c) => {
  const P = (...p) => {
    g.beginPath();
    p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q));
    g.fill();
  };
  g.fillStyle = c[0];
  P([x, y], [x + w, y + w / 2], [x + w, y + w / 2 - h], [x, y - h]);
  g.fillStyle = c[1];
  P([x + w, y + w / 2], [x + w + d, y + w / 2 - d / 2], [x + w + d, y + w / 2 - d / 2 - h], [x + w, y + w / 2 - h]);
  g.fillStyle = c[2];
  P([x, y - h], [x + w, y + w / 2 - h], [x + w + d, y + w / 2 - d / 2 - h], [x + d, y - d / 2 - h]);
};

const gable = (g, x, y, w, d, h, r, c) => {
  const P = (...p) => {
    g.beginPath();
    p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q));
    g.fill();
  };
  box(g, x, y, w, d, h, c);
  const a = [x - 1, y - h];
  const b = [x + w, y + w / 2 - h + 1];
  const e = [x + w + d + 1, y + w / 2 - d / 2 - h];
  const f = [x + d, y - d / 2 - h];
  const m1 = [x + w / 2, y + w / 4 - h - r];
  const m2 = [x + w / 2 + d, y + w / 4 - d / 2 - h - r];
  g.fillStyle = c[0];
  P(a, b, m1);
  g.fillStyle = c[3];
  P(b, e, m2, m1);
  g.fillStyle = c[4];
  P(a, m1, m2, f);
};

const W = ['#d9c39a', '#b89a6c', '#efe2c4'];
const R1 = ['#a4553c', '#7b4636'];
const R2 = ['#5f6d72', '#4e5a5e'];
const BR = ['#a85c45', '#8a4836', '#6b625a'];
const GY = ['#b7bcb6', '#8f9690', '#6c7a7e'];
const win = (g, x, y, c = '#40616f') => {
  g.fillStyle = c;
  g.fillRect(x, y, 2, 3);
};

const ICONS = {
  homes: (g) => gable(g, 7, 20, 11, 14, 7, 7, [...W, ...R1]),
  dense: (g) => {
    gable(g, 14, 13, 8, 10, 6, 5, [...W, ...R2]);
    gable(g, 3, 23, 8, 10, 6, 5, [...W, ...R1]);
  },
  apartments: (g) => {
    box(g, 7, 24, 11, 11, 17, BR);
    for (let k = 0; k < 3; k++) {
      for (let q = 0; q < 2; q++) {
        win(g, 10 + q * 4, 12 + k * 5 + q * 2);
        win(g, 21 + q * 4, 16 + k * 5 - q * 2);
      }
    }
  },
  shops: (g) => {
    box(g, 3, 20, 14, 14, 8, ['#e3dcc6', '#c9b99a', '#8a8478']);
    g.fillStyle = '#b23b2e';
    for (let k = 0; k < 6; k++) g.fillRect(4 + k * 2.2, 15 + k, 1.4, 3);
    win(g, 21, 21);
    win(g, 25, 19);
  },
  industry: (g) => {
    box(g, 2, 20, 14, 17, 9, GY);
    g.fillStyle = '#8b4a39';
    g.fillRect(20, 1, 4, 11);
    g.fillStyle = '#e9e4d4';
    g.fillRect(20, 3, 4, 2);
    win(g, 21, 22);
    win(g, 26, 19);
  },
  park: (g) => {
    g.fillStyle = '#7f5a40';
    g.fillRect(16, 21, 3, 9);
    for (const [x, y, r, c] of [
      [17, 14, 10, '#26382a'],
      [16, 13, 9, '#567639'],
      [13, 10, 5, '#7a9843'],
      [12, 8, 2.5, '#a6bb58'],
    ]) {
      g.fillStyle = c;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  },
  school: (g) => {
    box(g, 2, 21, 15, 14, 9, BR);
    win(g, 5, 17);
    win(g, 9, 19);
    win(g, 13, 21);
    g.fillStyle = '#ddd';
    g.fillRect(24, 1, 1, 11);
    g.fillStyle = '#1a56c4';
    g.fillRect(25, 1, 6, 4);
  },
  countySchool: (g) => ICONS.school(g),
  station: (g) => {
    box(g, 2, 21, 15, 14, 10, ['#c9503c', '#97392a', '#6b625a']);
    g.fillStyle = '#f4e7c8';
    g.fillRect(4, 17, 5, 6);
    g.fillRect(11, 20, 5, 6);
  },
  visitors: (g) => {
    for (const [x, c] of [[2, '#b23b2e'], [16, '#1a56c4']]) {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x + 7, 6);
      g.lineTo(x + 14, 26);
      g.lineTo(x, 26);
      g.fill();
      g.fillStyle = '#f4e7c8';
      g.beginPath();
      g.moveTo(x + 7, 6);
      g.lineTo(x + 9, 26);
      g.lineTo(x + 5, 26);
      g.fill();
    }
  },
  taxes: (g) => {
    for (const [y, c] of [
      [24, '#a87400'],
      [19, '#d49300'],
      [14, '#a87400'],
      [9, '#f2a900'],
    ]) {
      g.fillStyle = '#5d3f00';
      g.beginPath();
      g.ellipse(16, y + 2, 11, 5, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = c;
      g.beginPath();
      g.ellipse(16, y, 11, 5, 0, 0, Math.PI * 2);
      g.fill();
    }
  },
  remove: (g) => {
    g.fillStyle = '#3b3b3b';
    g.fillRect(6, 23, 18, 5);
    g.fillStyle = '#e0a100';
    g.fillRect(8, 15, 14, 8);
    g.fillStyle = '#40616f';
    g.fillRect(12, 8, 8, 7);
    g.fillStyle = '#8f9690';
    g.fillRect(25, 14, 3, 14);
  },
  pause: (g) => {
    g.fillRect(3, 3, 4, 10);
    g.fillRect(9, 3, 4, 10);
  },
  play: (g) => {
    for (let k = 0; k < 6; k++) g.fillRect((4 + k * 1.5) | 0, 2 + k, 2, 12 - 2 * k);
  },
  fast: (g) => {
    for (const o of [1, 8]) {
      for (let k = 0; k < 6; k++) g.fillRect((o + k) | 0, 2 + k, 2, 12 - 2 * k);
    }
  },
};

function crisp(c, outline) {
  const g = c.getContext('2d');
  const w = c.width;
  const h = c.height;
  const d = g.getImageData(0, 0, w, h);
  const a = d.data;
  for (let i = 3; i < a.length; i += 4) a[i] = a[i] > 110 ? 255 : 0;
  if (outline) {
    const s = a.slice();
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (s[i + 3]) continue;
        for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const X = x + u;
          const Y = y + v;
          if (X >= 0 && Y >= 0 && X < w && Y < h && s[(Y * w + X) * 4 + 3]) {
            a[i] = 26;
            a[i + 1] = 18;
            a[i + 2] = 12;
            a[i + 3] = 255;
            break;
          }
        }
      }
    }
  }
  g.putImageData(d, 0, 0);
}

function makeToolIcon(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 34;
  c.setAttribute('aria-hidden', 'true');
  const g = c.getContext('2d');
  if (ICONS[kind]) ICONS[kind](g);
  crisp(c, true);
  return c;
}

function paintSpeedIcons(activeSpeed) {
  document.querySelectorAll('#speed canvas[data-i]').forEach((c) => {
    const k = c.dataset.i;
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = k === activeSpeed ? '#231a08' : '#f4e7c8';
    ICONS[k](g);
    crisp(c, false);
    c.style.width = c.style.height = '22px';
  });
}

// ---------- Crops & state ----------
function assignCrops(map, D) {
  const entries = Object.entries(D.crops || {});
  const totalTarget = entries.reduce((s, [, c]) => s + (c.acres || 0), 0) || 1;
  const shares = entries.map(([k, c]) => ({ k, target: (c.acres || 0) / totalTarget, got: 0 }));
  const allFields = [];
  for (let i = 0; i < map.city.fields.length; i++) {
    allFields.push({ id: 't' + i, acres: (map.city.fields[i].c.length / 2) * map.city.acre });
  }
  for (let i = 0; i < map.county.fields.length; i++) {
    allFields.push({ id: 'c' + i, acres: (map.county.fields[i].c.length / 2) * map.county.acre });
  }
  const totalAcres = allFields.reduce((s, f) => s + f.acres, 0) || 1;
  allFields.sort((a, b) => b.acres - a.acres || (a.id < b.id ? -1 : 1));
  const crops = [];
  for (const f of allFields) {
    let best = shares[0];
    let bestDef = -Infinity;
    for (const sh of shares) {
      const def = sh.target * totalAcres - sh.got;
      if (def > bestDef) {
        bestDef = def;
        best = sh;
      }
    }
    best.got += f.acres;
    crops.push([f.id, best.k]);
  }
  return crops;
}

function loadState(D, T, K) {
  const fresh = { moves: [], year: T.firstYear, case: 'mid', gov: 'city' };
  const endYear = T.firstYear + T.years;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fresh;
    const p = JSON.parse(raw);
    if (!p || typeof p !== 'object') return fresh;
    if (!VALID_CASES.has(p.case)) return fresh;
    if (!Number.isInteger(p.year) || p.year < T.firstYear || p.year > endYear) return fresh;
    if (!Array.isArray(p.moves)) return fresh;
    runBoth(D, T, K, p.moves, p.case);
    return {
      moves: p.moves,
      year: p.year,
      case: p.case,
      gov: p.gov === 'county' ? 'county' : 'city',
    };
  } catch {
    return fresh;
  }
}

function saveState(state) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ moves: state.moves, year: state.year, case: state.case, gov: state.gov })
    );
  } catch {
    // Ignore storage errors
  }
}

function useLabel(D, K, useKey, where) {
  if (where === 'out' && K.outsideUses[useKey]) return K.outsideUses[useKey].name;
  return D.uses[useKey]?.name || useKey;
}

function describeMove(D, T, K, m) {
  if (m.do === 'zone') {
    const where = m.where === 'out' ? 'out' : 'in';
    return `${num(m.acres)} acres for ${useLabel(D, K, m.use, where).toLowerCase()}`;
  }
  if (m.do === 'rate') return `City tax rate $${Number(m.value).toFixed(2)} per $100`;
  if (m.do === 'countyRate') return `County tax rate $${Number(m.value).toFixed(2)} per $100`;
  if (m.do === 'build') {
    if (m.what === 'countySchool') return `New ${K.school.name.toLowerCase()}`;
    return `New ${(T.steps[m.what]?.name || m.what).toLowerCase()}`;
  }
  if (m.do === 'tourism') return `Visitors spending ${exactMoney(m.value)}/yr`;
  return '';
}

function currentCountyRate(K, moves, year) {
  let rate = K.rate.uniform.v;
  for (const m of moves) {
    if (m.do === 'countyRate' && m.year <= year) {
      rate = Math.min(K.limits.rateHigh, Math.max(K.limits.rateLow, m.value));
    }
  }
  return rate;
}

function currentTourism(T, moves, year) {
  let tour = 0;
  for (const m of moves) {
    if (m.do === 'tourism' && m.year <= year) {
      tour = Math.min(T.limits.tourismMost, Math.max(0, m.value));
    }
  }
  return tour;
}

// ---------- Main init ----------
async function init() {
  const fetchJson = (f) => fetch(f).then((r) => r.json());
  const [D, T, K, MAP, LM, LOTS, BLD, PLACES, ZONES, MODELS_DATA, BRIDGES, LEARN] = await Promise.all([
    fetchJson('./land.json'),
    fetchJson('./town.json'),
    fetchJson('./county.json'),
    fetchJson('./map.json'),
    fetchJson('./landmarks.json'),
    fetchJson('./lots.json'),
    fetchJson('./buildings.json'),
    fetchJson('./places-now.json'),
    fetchJson('./zones.json'),
    fetchJson('./models.json'),
    fetchJson('./bridges.json'),
    fetchJson('./learn.json'),
  ]);
  const modelLib = makeModels(window.THREE, MODELS_DATA);

  const lastYear = T.firstYear + T.years - 1;
  const endYear = T.firstYear + T.years;
  const state = loadState(D, T, K);
  const crops = assignCrops(MAP, D);

  // DOM refs
  const townCanvas = document.getElementById('town');
  const signsEl = document.getElementById('signs');
  const yearEl = document.getElementById('year');
  const govCityBtn = document.getElementById('gov-city');
  const govCountyBtn = document.getElementById('gov-county');
  const pauseBtn = document.getElementById('pause');
  const playBtn = document.getElementById('play');
  const fastBtn = document.getElementById('fast');
  const nextBtn = document.getElementById('next');
  const menuBtn = document.getElementById('menu');
  const msgEl = document.getElementById('msg');
  const closerBtn = document.getElementById('closer');
  const fartherBtn = document.getElementById('farther');
  const zonesBtn = document.getElementById('zones');
  const zoneKeyEl = document.getElementById('zone-key');
  const northArrow = document.getElementById('north-arrow');
  const cardEl = document.getElementById('card');
  const barEl = document.getElementById('bar');
  const miniEl = document.getElementById('mini');
  const miniCanvas = document.getElementById('mini-canvas');
  const menuWrap = document.getElementById('menu-wrap');
  const menuCloseBtn = document.getElementById('menu-close');
  const undoBtn = document.getElementById('undo');
  const restartBtn = document.getElementById('restart');
  const caseRow = document.getElementById('case-row');
  const sourcesList = document.getElementById('sources-list');
  const endWrap = document.getElementById('end-wrap');
  const endEl = document.getElementById('end');

  // Populate sources in menu
  {
    const seen = new Set();
    const items = [];
    for (const srcObj of [D.sources, T.sources, K.sources]) {
      for (const txt of Object.values(srcObj || {})) {
        if (!seen.has(txt)) {
          seen.add(txt);
          items.push(`<li>${esc(txt)}</li>`);
        }
      }
    }
    const osmSrc = 'Buildings and business names: © OpenStreetMap contributors, Overture Maps. Names may be out of date.';
    if (!seen.has(osmSrc)) {
      seen.add(osmSrc);
      items.push(`<li>${esc(osmSrc)}</li>`);
    }
    sourcesList.innerHTML = items.join('');
  }

  // Populate zoning key (words beside each color + acres of each)
  if (zoneKeyEl && ZONES && ZONES.acres) {
    const keyRows = [
      ['#4caf50', 'Houses', ZONES.acres.h],
      ['#1f6b32', 'Mixed', ZONES.acres.m],
      ['#2d7dd2', 'Business', ZONES.acres.c],
      ['#e67e22', 'Industry', ZONES.acres.i],
      ['#d4b475', 'Farm', ZONES.acres.f],
    ];
    zoneKeyEl.innerHTML =
      '<ul>'
      + keyRows
        .map(
          ([col, lbl, ac]) =>
            `<li><span class="sw" style="background:${col}" aria-hidden="true"></span><span>${esc(lbl)}</span><span class="ac">${esc(num(ac || 0))} ac</span></li>`
        )
        .join('')
      + '</ul>';
  }

  // Build static county base for minimap
  const miniBase = document.createElement('canvas');
  miniBase.width = miniCanvas.width;
  miniBase.height = miniCanvas.height;
  {
    const g = miniBase.getContext('2d');
    const C = MAP.county;
    g.fillStyle = '#7d8a5a';
    g.fillRect(0, 0, miniBase.width, miniBase.height);
    C.g.forEach((q, j) => {
      for (let i = 0; i < q.length; i++) {
        const k = q[i];
        if (k !== ' ') {
          g.fillStyle = k === 'F' ? ((i * 7 + j * 3) % 5 ? '#b3a24e' : '#a3a04e') : '#75894a';
          g.fillRect(i, j, 1, 1);
        }
      }
    });
    for (const l of C.water || []) {
      g.fillStyle = '#4aa3b5';
      for (let k = 0; k < l.length; k += 2) g.fillRect(l[k] | 0, l[k + 1] | 0, 1, 1);
    }
    for (const [k, l] of C.roads || []) {
      g.strokeStyle = k === 3 ? '#2b2118' : '#6d5f42';
      g.lineWidth = k === 3 ? 1.6 : 0.7;
      g.beginPath();
      for (let q = 0; q < l.length; q += 2) g[q ? 'lineTo' : 'moveTo'](l[q], l[q + 1]);
      g.stroke();
    }
    for (const [i, j, h] of C.homes || []) {
      if (h > 9) {
        g.fillStyle = '#c4573c';
        g.fillRect(i, j, 1, 1);
      }
    }
  }

  // Runtime UI state
  let speed = 'pause'; // 'pause' | 'play' | 'fast'
  let clockTimer = 0;
  let activeTool = null;
  let pickedFieldId = null;
  let chosenAcres = 50;
  let sliderVal = null;
  let lastNote = '';
  let lastAdvisor = 'planning';
  let learnApi = null;
  let endDismissed = false;
  let zonesOn = false;
  let cachedRows = [];
  let cachedLand = [];
  let cachedSteps = [];

  const CITY_TOOLS = [
    ['homes', 'Homes'],
    ['dense', 'Small lots'],
    ['apartments', 'Apartments'],
    ['shops', 'Shops'],
    ['industry', 'Industry'],
    ['park', 'Park'],
    0,
    ['school', 'School'],
    ['station', 'Station'],
    ['visitors', 'Visitors'],
    0,
    ['taxes', 'Taxes'],
    ['remove', 'Remove'],
  ];

  const COUNTY_TOOLS = [
    ['homes', 'Homes'],
    ['shops', 'Shops'],
    ['industry', 'Industry'],
    0,
    ['countySchool', 'School'],
    0,
    ['taxes', 'Taxes'],
    ['remove', 'Remove'],
  ];

  function currentShownYear() {
    return Math.min(state.year, lastYear);
  }

  function currentIdx() {
    return currentShownYear() - T.firstYear;
  }

  // ---------- Clock ----------
  function setSpeed(nextSpeed) {
    if (clockTimer) {
      clearInterval(clockTimer);
      clockTimer = 0;
    }
    if (state.year > lastYear) nextSpeed = 'pause';
    speed = nextSpeed;
    pauseBtn.classList.toggle('on', speed === 'pause');
    playBtn.classList.toggle('on', speed === 'play');
    fastBtn.classList.toggle('on', speed === 'fast');
    pauseBtn.setAttribute('aria-pressed', String(speed === 'pause'));
    playBtn.setAttribute('aria-pressed', String(speed === 'play'));
    fastBtn.setAttribute('aria-pressed', String(speed === 'fast'));
    paintSpeedIcons(speed);
    if (speed === 'play') {
      clockTimer = setInterval(() => advanceYear(), 6000);
    } else if (speed === 'fast') {
      clockTimer = setInterval(() => advanceYear(), 2000);
    }
  }

  // ---------- Field availability helpers ----------
  function fieldRemainingAcres(fid) {
    const info = fieldInfo(MAP, fid);
    if (!info) return 0;
    let usedCells = 0;
    for (const e of cachedLand) {
      for (const c of e.cells) {
        if (c.field === fid) usedCells++;
      }
    }
    const leftCells = Math.max(0, info.cells.length - usedCells);
    const acrePerCell = info.map === 'town' ? MAP.city.acre : MAP.county.acre;
    return Math.round(leftCells * acrePerCell);
  }

  function eligibleFieldsForGov(gov) {
    const where = gov === 'county' ? 'out' : 'in';
    const ids = [];
    if (gov === 'city') {
      for (let i = 0; i < MAP.city.fields.length; i++) {
        const id = 't' + i;
        const info = fieldInfo(MAP, id);
        if (info && info.where === where && fieldRemainingAcres(id) > 0) ids.push(id);
      }
    } else {
      for (let i = 0; i < MAP.county.fields.length; i++) {
        const id = 'c' + i;
        if (fieldRemainingAcres(id) > 0) ids.push(id);
      }
    }
    return ids;
  }

  function acreChoicesFor(maxAcres) {
    const presets = [10, 25, 50, 100, 200];
    const list = presets.filter((v) => v <= maxAcres);
    if (!list.length && maxAcres > 0) list.push(Math.max(1, Math.floor(maxAcres)));
    else if (maxAcres > 0 && list.length < 4 && maxAcres < 200 && !list.includes(Math.floor(maxAcres))) {
      list.push(Math.floor(maxAcres));
    }
    return list.slice(0, 4);
  }

  // ---------- 3D Town setup ----------
  const town = createTown(townCanvas, {
    map: MAP,
    crops,
    landmarks: LM,
    lots: LOTS.lots,
    buildings: BLD.buildings,
    zones: ZONES,
    models: modelLib,
    bridges: BRIDGES,
    places: PLACES,
    onPick(fid, hit) {
      if (learnApi) learnApi.dismissWelcome();
      if (!activeTool) {
        if (hit && learnApi) learnApi.tapWorld(hit.x, hit.z, hit.view);
        return;
      }
      if (!fid) return;
      if (activeTool && LAND_TOOLS.has(activeTool)) {
        const info = fieldInfo(MAP, fid);
        const wantWhere = state.gov === 'county' ? 'out' : 'in';
        if (!info || info.where !== wantWhere) {
          lastAdvisor = 'planning';
          lastNote = state.gov === 'city'
            ? 'That field is outside Manchester. Tap a highlighted field inside the city.'
            : 'That field is inside Manchester. Tap a highlighted field in the county.';
          renderMessage();
          return;
        }
        const left = fieldRemainingAcres(fid);
        if (left <= 0) {
          lastAdvisor = 'planning';
          lastNote = 'That field has no farm land left.';
          renderMessage();
          return;
        }
        pickedFieldId = fid;
        const row = cachedRows[currentIdx()];
        const govLeft = state.gov === 'county' ? row.county.farmAcres : row.city.farmAcres;
        const maxAc = Math.min(left, Math.floor(govLeft));
        const opts = acreChoicesFor(maxAc);
        if (!opts.includes(chosenAcres)) {
          chosenAcres = opts.includes(50) ? 50 : opts[Math.min(1, opts.length - 1)] || opts[0];
        }
        town.select(fid);
        renderCard();
      }
    },
    onView(view) {
      updateSigns(view);
      updateMinimap(view);
      updateNorthArrow(view);
    },
  });

  // ---------- Named road points (real names only, from landmarks.json & bridges.json) ----------
  const TOWN_ROAD_LABELS = (() => {
    const out = [];
    const seen = new Set();
    const addPt = (name, x, z, rank = 2) => {
      const clean = String(name || '').replace(/^I\s+24$/i, 'I-24').trim();
      if (!clean) return;
      const key = `${clean}:${Math.round(x / 3)},${Math.round(z / 3)}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ name: clean, x, z, rank });
    };
    for (const r of LM.roads || []) addPt(r.name, r.x, r.z, r.rank || 1);
    const mainBridgeKinds = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary']);
    for (const br of BRIDGES?.bridges || []) {
      if (!mainBridgeKinds.has(br.kind) || !br.name || !Array.isArray(br.points) || br.points.length < 2) continue;
      const p0 = br.points[0];
      const p1 = br.points[br.points.length - 1];
      const mx = (p0[0] + p1[0]) * 0.5;
      const mz = (p0[1] + p1[1]) * 0.5;
      if (mx < 2 || mx > MAP.city.n - 2 || mz < 2 || mz > MAP.city.n - 2) continue;
      addPt(br.name, mx, mz, br.kind === 'motorway' || br.kind === 'trunk' || br.kind === 'primary' ? 1 : 2);
    }
    // Associate main-road polylines (k >= 1) with named seeds (2 passes to follow connected segments)
    const mainRoads = (MAP.city.roads || []).filter(([k, l]) => k >= 1 && l.length >= 4);
    const roadNames = new Array(mainRoads.length).fill(null);
    const seeds = [...out];
    for (let ri = 0; ri < mainRoads.length; ri++) {
      const [k, l] = mainRoads[ri];
      let bestName = null;
      let bestD = 3.5;
      for (const s of seeds) {
        if ((k === 3) !== (s.name === 'I-24')) continue;
        for (let i = 0; i < l.length; i += 2) {
          const d = Math.hypot(l[i] - s.x, l[i + 1] - s.z);
          if (d < bestD) {
            bestD = d;
            bestName = s.name;
          }
        }
      }
      if (bestName) roadNames[ri] = bestName;
    }
    // Second pass: propagate name to connected same-tier segments (within 1.5 units of an endpoint)
    for (let pass = 0; pass < 2; pass++) {
      for (let ri = 0; ri < mainRoads.length; ri++) {
        if (roadNames[ri]) continue;
        const [k, l] = mainRoads[ri];
        const e0x = l[0], e0z = l[1], e1x = l[l.length - 2], e1z = l[l.length - 1];
        for (let rj = 0; rj < mainRoads.length; rj++) {
          if (!roadNames[rj] || mainRoads[rj][0] !== k) continue;
          const lj = mainRoads[rj][1];
          for (let i = 0; i < lj.length; i += 2) {
            if (Math.hypot(lj[i] - e0x, lj[i + 1] - e0z) < 1.5 || Math.hypot(lj[i] - e1x, lj[i + 1] - e1z) < 1.5) {
              roadNames[ri] = roadNames[rj];
              break;
            }
          }
          if (roadNames[ri]) break;
        }
      }
    }
    for (let ri = 0; ri < mainRoads.length; ri++) {
      const bestName = roadNames[ri];
      if (!bestName) continue;
      const [k, l] = mainRoads[ri];
      let acc = 2.0;
      for (let i = 0; i + 3 < l.length; i += 2) {
        const ax = l[i], az = l[i + 1], bx = l[i + 2], bz = l[i + 3];
        const segL = Math.hypot(bx - ax, bz - az);
        if (segL < 0.1) continue;
        acc += segL;
        if (acc >= 4.2) {
          acc = 0;
          const mx = (ax + bx) * 0.5;
          const mz = (az + bz) * 0.5;
          if (mx >= 3 && mx <= MAP.city.n - 3 && mz >= 3 && mz <= MAP.city.n - 3) {
            addPt(bestName, mx, mz, k >= 2 ? 1 : 2);
          }
        }
      }
    }
    return out;
  })();

  // County I-24 label candidates (name strictly from landmarks.json, coordinates from map.county.roads k=3)
  const COUNTY_I24_PTS = (() => {
    const hasI24 = (LM.roads || []).some((r) => /^I-24$/i.test(r.name));
    if (!hasI24) return [];
    const pts = [];
    for (const [k, l] of MAP.county.roads || []) {
      if (k !== 3 || l.length < 6) continue;
      const n = l.length / 2;
      for (const frac of [0.28, 0.72, 0.44, 0.84]) {
        const idx = Math.min(n - 1, Math.max(0, Math.floor(n * frac))) * 2;
        pts.push({ name: 'I-24', x: l[idx], z: l[idx + 1], rank: 1 });
      }
      break;
    }
    return pts;
  })();

  // ---------- Signs ----------
  function updateSigns(view) {
    renderSignsNow(view || town.getView());
  }

  function renderSignsNow(view) {
    signsEl.textContent = '';
    const used = [];
    document.querySelectorAll('.p, #foot').forEach((el) => {
      if (el.hidden) return;
      const b = el.getBoundingClientRect();
      if (b.width > 0 && b.height > 0) used.push(b);
    });

    const isCounty = view.view === 'county';
    const maxRank = isCounty ? 2 : (view.zoom <= 1 ? 3 : view.zoom <= 3 ? 2 : 1);

    const townYOff = (o) => {
      if (o.kind === 'court') return 4.2;
      if (o.kind === 'city' && /City Hall/i.test(o.name)) return 3.5;
      if (o.kind === 'school' || o.kind === 'health') return 1.6;
      return 1.3;
    };

    const KIND_LABELS = {
      shop: 'Shop',
      food: 'Food',
      office: 'Office',
      hotel: 'Hotel',
      industry: 'Industry',
      public: 'Public',
      apartments: 'Apartments',
      house: 'House',
    };
    const bizKindLabel = (o) => {
      if (o.kind && String(o.kind).trim()) {
        const k = String(o.kind).trim();
        return KIND_LABELS[k] || k.charAt(0).toUpperCase() + k.slice(1);
      }
      let bestK = '';
      let bestD = 1.5;
      for (const b of BLD.buildings || []) {
        const d = Math.hypot(b[0] - o.x, b[1] - o.z);
        if (d < bestD && KIND_LABELS[b[5]]) {
          bestD = d;
          bestK = KIND_LABELS[b[5]];
        }
      }
      return bestK || 'Business';
    };

    const place = (o, cls, dy, clickable, yOff = 0.2, onTap = null, pad = 4, extraAvoid = null) => {
      if ((o.rank || 1) > maxRank) return false;
      const pt = town.at(o.x, o.z, yOff);
      if (!pt) return false;
      const [x, y] = pt;
      if (x < 10 || x > window.innerWidth - 10 || y < 50 || y > window.innerHeight - 60) return false;
      const el = document.createElement('div');
      el.className = cls;
      el.textContent = o.name;
      el.style.left = x.toFixed(1) + 'px';
      el.style.top = (y - dy).toFixed(1) + 'px';
      if (clickable || onTap) {
        el.setAttribute('role', 'button');
        el.setAttribute('tabindex', '0');
        const act = onTap || (() => town.go(view.view, [o.x, o.z]));
        el.addEventListener('click', act);
        el.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            act();
          }
        });
      }
      signsEl.append(el);
      const b = el.getBoundingClientRect();
      const hits =
        b.left < 4 ||
        b.right > window.innerWidth - 4 ||
        b.top < 4 ||
        b.bottom > window.innerHeight - 4 ||
        used.some((q) => b.left < q.right + pad && b.right > q.left - pad && b.top < q.bottom + pad && b.bottom > q.top - pad) ||
        (extraAvoid && extraAvoid.some((q) => b.left < q.right + pad && b.right > q.left - pad && b.top < q.bottom + pad && b.bottom > q.top - pad));
      if (hits) {
        el.remove();
        return false;
      }
      used.push(b);
      return true;
    };

    if (isCounty) {
      [...LM.county].sort((a, b) => a.rank - b.rank).forEach((o) => {
        place(o, 's county' + (o.rank === 1 ? ' big' : ''), 18, true, 1.2);
      });
      // Real I-24 road label on county view (once, from landmarks.json + map.county.roads)
      for (const o of COUNTY_I24_PTS) {
        if (place(o, 'r', 0, false, 0.4, null, 6)) break;
      }
      // "Coffee County" written once in the calm margin around the county
      const titleEl = document.createElement('div');
      titleEl.className = 'ctitle';
      titleEl.textContent = 'Coffee County';
      const topR = document.getElementById('top')?.getBoundingClientRect();
      const msgR = document.getElementById('msg')?.getBoundingClientRect();
      const barR = document.getElementById('bar')?.getBoundingClientRect();
      const isPhone = window.innerWidth < 700;
      const candidates = isPhone
        ? [
            [14, (barR ? barR.top : window.innerHeight - 96) - 34],
            [14, (msgR ? msgR.bottom : 155) + 12],
          ]
        : [
            [22, (msgR ? msgR.bottom : 124) + 16],
            [22, (barR ? barR.top : window.innerHeight - 120) - 42],
          ];
      for (const [tx, ty] of candidates) {
        titleEl.style.left = tx + 'px';
        titleEl.style.top = ty + 'px';
        signsEl.append(titleEl);
        const tb = titleEl.getBoundingClientRect();
        const topLim = (topR ? topR.bottom : 62) + 4;
        const botLim = (barR ? barR.top : window.innerHeight - 90) - 4;
        const hits =
          tb.top < topLim ||
          tb.bottom > botLim ||
          used.some((q) => tb.left < q.right + 6 && tb.right > q.left - 6 && tb.top < q.bottom + 6 && tb.bottom > q.top - 6);
        if (!hits) {
          used.push(tb);
          break;
        }
        titleEl.remove();
      }
    } else {
      [...LM.town].sort((a, b) => a.rank - b.rank).forEach((o) => {
        place(o, 's ' + o.kind + (o.rank === 1 ? ' big' : ''), 16, true, townYOff(o), () => {
          if (!activeTool && learnApi && learnApi.tapLandmark(o)) return;
          town.go(view.view, [o.x, o.z]);
        });
      });
      LM.water.forEach((o) => place(o, 'w', 0, false, 0.2));

      // Road names (class "r") on main roads: a few per screen, prioritized near screen center, one per road name
      {
        const [vcx, vcz] = view.center || [60.5, 62.2];
        const roadCands = [...TOWN_ROAD_LABELS].sort(
          (a, b) => (a.rank - b.rank) * 8 + (Math.hypot(a.x - vcx, a.z - vcz) - Math.hypot(b.x - vcx, b.z - vcz))
        );
        const usedRoadNames = new Set();
        let roadsShown = 0;
        const maxRoads = window.innerWidth < 700 ? 3 : 4;
        for (const o of roadCands) {
          if (roadsShown >= maxRoads) break;
          if (usedRoadNames.has(o.name)) continue;
          if (place({ ...o, rank: 1 }, 'r', 0, false, 0.2, null, 18)) {
            usedRoadNames.add(o.name);
            roadsShown++;
          }
        }
      }

      if (view.zoom <= 3 && Array.isArray(LOTS.neighborhoods)) {
        const court = LM.town.find((m) => m.kind === 'court');
        LOTS.neighborhoods.forEach((o) => {
          if (court && Math.hypot(o.x - court.x, o.z - court.z) < 2.4) return;
          place({ name: o.name, x: o.x, z: o.z, rank: 1 }, 's hood', 0, false, 0.4);
        });
      }
      if (view.zoom <= 1 && Array.isArray(PLACES?.places)) {
        const pubSpots = LM.town.filter((m) => m.kind !== 'park');
        const court = LM.town.find((m) => m.kind === 'court');
        const cityHall = LM.town.find((m) => m.kind === 'city' && /City Hall/i.test(m.name));
        // Build screen-space exclusion boxes around the Courthouse & City Hall 3D buildings so business signs never cover them
        const civicAvoid = [];
        for (const [lm, padX, padTop, padBot] of [
          [court, 64, 96, 36],
          [cityHall, 48, 68, 28],
        ]) {
          if (!lm) continue;
          const pBase = town.at(lm.x, lm.z, 0.4);
          if (pBase) {
            civicAvoid.push({
              left: pBase[0] - padX,
              right: pBase[0] + padX,
              top: pBase[1] - padTop,
              bottom: pBase[1] + padBot,
            });
          }
        }
        const [vcx, vcz] = view.center || [60.5, 62.2];
        const byCenter = [...PLACES.places].sort(
          (a, b) => Math.hypot(a.x - vcx, a.z - vcz) - Math.hypot(b.x - vcx, b.z - vcz)
        );
        let bizShown = 0;
        for (const o of byCenter) {
          if (bizShown >= 8) break;
          if (court && Math.hypot(o.x - court.x, o.z - court.z) < 2.8) continue;
          if (cityHall && Math.hypot(o.x - cityHall.x, o.z - cityHall.z) < 2.0) continue;
          if (pubSpots.some((m) => Math.hypot(o.x - m.x, o.z - m.z) < 1.35)) continue;
          const ok = place(o, 's biz', 8, false, 0.55, () => {
            if (!activeTool && learnApi) {
              learnApi.tapKind('business', o.name);
              return;
            }
            lastAdvisor = 'planning';
            lastNote = `${o.name} (${bizKindLabel(o)}).`;
            renderMessage();
          }, 12, civicAvoid);
          if (ok) bizShown++;
        }
      }
    }
  }

  // ---------- North arrow ----------
  function updateNorthArrow(view) {
    const cx = view.center[0];
    const cz = view.center[1];
    const p0 = town.at(cx, cz);
    const p1 = town.at(cx, Math.max(0.5, cz - 6));
    if (p0 && p1) {
      const dx = p1[0] - p0[0];
      const dy = p1[1] - p0[1];
      if (Math.hypot(dx, dy) > 1) {
        const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
        northArrow.setAttribute('transform', `rotate(${deg.toFixed(1)} 12 12)`);
      }
    }
  }

  // ---------- Minimap ----------
  function updateMinimap(view) {
    const g = miniCanvas.getContext('2d');
    g.drawImage(miniBase, 0, 0);
    const [tx, tz, ts] = MAP.county.town;
    let bx;
    let by;
    let bw;
    let bh;

    if (view.view === 'town') {
      const nx = view.center[0] / view.width;
      const nz = view.center[1] / view.height;
      const span = Math.max(0.18, Math.min(1, (view.vh * 2.2) / view.width));
      bw = Math.max(6, ts * span);
      bh = Math.max(6, ts * span * 0.8);
      bx = Math.max(2, Math.min(miniCanvas.width - bw - 2, tx + nx * ts - bw / 2));
      by = Math.max(2, Math.min(miniCanvas.height - bh - 2, tz + nz * ts - bh / 2));
    } else {
      const asp = window.innerWidth / Math.max(1, window.innerHeight);
      bw = Math.min(miniCanvas.width - 4, Math.max(12, view.vh * asp * 1.45));
      bh = Math.min(miniCanvas.height - 4, Math.max(12, view.vh * 1.65));
      bx = Math.max(2, Math.min(miniCanvas.width - bw - 2, view.center[0] - bw / 2));
      by = Math.max(2, Math.min(miniCanvas.height - bh - 2, view.center[1] - bh / 2));
    }
    g.lineJoin = 'miter';
    g.strokeStyle = '#1a120c';
    g.lineWidth = 4;
    g.strokeRect(bx, by, bw, bh);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2;
    g.strokeRect(bx, by, bw, bh);
  }

  miniEl.addEventListener('click', (e) => {
    const rect = miniCanvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * miniCanvas.width;
    const mz = ((e.clientY - rect.top) / rect.height) * miniCanvas.height;
    const [tx, tz, ts] = MAP.county.town;
    const view = town.getView();
    if (view.view === 'town' && mx >= tx && mx <= tx + ts && mz >= tz && mz <= tz + ts) {
      const fx = ((mx - tx) / ts) * MAP.city.n;
      const fz = ((mz - tz) / ts) * MAP.city.n;
      town.go('town', [fx, fz]);
    } else if (view.view === 'county') {
      town.go('county', [mx, mz]);
    } else {
      setGov('county', [mx, mz]);
    }
  });

  // ---------- Build bar ----------
  function renderBar() {
    const list = state.gov === 'county' ? COUNTY_TOOLS : CITY_TOOLS;
    barEl.innerHTML = '';
    for (const item of list) {
      if (!item) {
        const div = document.createElement('div');
        div.className = 'gap';
        barEl.append(div);
        continue;
      }
      const [key, label] = item;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 't' + (activeTool === key ? ' on' : '');
      btn.dataset.tool = key;
      btn.setAttribute('aria-pressed', String(activeTool === key));
      btn.append(makeToolIcon(key), label);
      barEl.append(btn);
    }
  }

  // ---------- Top bar ----------
  function renderTop() {
    const ended = state.year > lastYear;
    const y = currentShownYear();
    const idx = currentIdx();
    const r = cachedRows[idx];
    const c = r.city;
    const o = r.county;
    const totalCountyPeople =
      K.people.all.v + (c.people - D.town.people.v) + (o.people - K.people.outside.v);

    yearEl.innerHTML = `<b>${y}</b><span>${ended ? `After ${T.years} years` : `Year ${idx + 1} of ${T.years}`}</span>`;

    const ch = (v) => `<i class="${v >= 0 ? 'up' : ''}">${signedBig(v)}</i>`;
    const cell = (b, t, warn = false) =>
      `<span class="n${warn ? ' warn' : ''}"><span><b>${b}</b><small>${t}</small></span></span>`;

    const citySvcPct = Math.floor(c.service * 100);
    const cityWarn = citySvcPct < 100 ? cell(`Schools ${citySvcPct}%`, 'Too crowded', true) : '';
    govCityBtn.classList.toggle('on', state.gov === 'city');
    govCityBtn.setAttribute('aria-pressed', String(state.gov === 'city'));
    govCityBtn.innerHTML =
      `<h3>Manchester<small>You run the city</small></h3>`
      + cell(esc(bigMoney(c.savings)) + ch(c.balance), 'Savings', c.savings < 0)
      + cell(esc(num(c.people)), 'People')
      + cell(esc(exactMoney(r.billInCity)), 'Tax bill')
      + cityWarn;

    const countyRoomPct = Math.floor(o.room * 100);
    const countyWarn = countyRoomPct < 100 ? cell(`Schools ${countyRoomPct}%`, 'Too crowded', true) : '';
    govCountyBtn.classList.toggle('on', state.gov === 'county');
    govCountyBtn.setAttribute('aria-pressed', String(state.gov === 'county'));
    govCountyBtn.innerHTML =
      `<h3>Coffee County<small>You run the county</small></h3>`
      + cell(esc(bigMoney(o.savings)) + ch(o.balance), 'All funds', o.savings < 0)
      + cell(esc(num(totalCountyPeople)), 'People')
      + cell(esc(exactMoney(r.billOutside)), 'Tax bill')
      + countyWarn;

    nextBtn.disabled = ended;
    playBtn.disabled = ended;
    fastBtn.disabled = ended;
  }

  // ---------- Message bar ----------
  function renderMessage() {
    const y = currentShownYear();
    const r = cachedRows[currentIdx()];
    let adv = lastAdvisor || 'planning';
    let sentence = lastNote;
    if (!sentence) {
      const yrMoves = state.moves.filter((m) => m.year === y);
      if (yrMoves.length) {
        const lastM = yrMoves[yrMoves.length - 1];
        if (lastM.do === 'rate' || lastM.do === 'countyRate' || lastM.do === 'tourism') adv = 'money';
        else if (lastM.do === 'build' && (lastM.what === 'school' || lastM.what === 'countySchool')) adv = 'schools';
        else adv = 'planning';
        sentence = describeMove(D, T, K, lastM) + '.';
      } else if (y === T.firstYear) {
        adv = 'planning';
        sentence = 'Pick a tool or tap the map. Choices trade off money and services.';
      } else {
        const opened = cachedSteps.filter((s) => s.open && s.year === y - T.limits.waitYears);
        if (opened.length) {
          if (opened[0].what === 'station') {
            adv = 'planning';
            sentence = 'A new station opened this year, adding fire and police capacity while adding yearly running costs.';
          } else {
            adv = 'schools';
            sentence = 'A new school opened this year, adding student room while adding yearly running costs.';
          }
        } else if (r.city.service < 1 || r.county.room < 1) {
          adv = 'schools';
          const pct = Math.floor(Math.min(r.city.service, r.county.room) * 100);
          sentence = `Schools are at ${pct}% room. A new school eases crowding, while costing savings to build and run.`;
        } else {
          adv = 'money';
          const gapNote =
            r.city.balance < 0 || r.county.balance < 0
              ? 'Drawing on savings keeps tax rates where they are, while leaving less reserve.'
              : 'Surplus builds savings, while tax bills stay at the set rate.';
          sentence = `City ${signedBig(r.city.balance)} this year; county ${signedBig(r.county.balance)}. ${gapNote}`;
        }
      }
    }

    const warns = [];
    if (r.city.savings < 0) warns.push('Manchester has spent its savings.');
    else if (r.city.savings < 3e6) warns.push('Manchester savings are running low.');
    if (r.county.savings < 0) warns.push('Coffee County has spent its savings.');
    else if (r.county.savings < 8e6) warns.push('Coffee County savings are running low.');

    const advLabel = learnApi ? learnApi.advisorName(adv) : (LEARN.advisors?.[adv] || 'Planning');
    const warnHtml = warns.length ? `<span class="warn">${esc(warns.join(' '))}</span>` : '';
    msgEl.innerHTML = `<b>${y}</b> <span class="adv">${esc(advLabel)}</span> ${esc(sentence)}${warnHtml}`;
  }

  // ---------- Tool card ----------
  function closeTool() {
    activeTool = null;
    pickedFieldId = null;
    sliderVal = null;
    cardEl.hidden = true;
    cardEl.innerHTML = '';
    town.select(null);
    town.markFields(null);
    renderBar();
    updateSigns();
  }

  function tenYearDiff(candidateMove) {
    const idx10 = Math.min(T.years - 1, currentIdx() + 10);
    const base = cachedRows[idx10];
    const altRows = runBoth(D, T, K, [...state.moves, candidateMove], state.case);
    const alt = altRows[idx10];
    return {
      yearsOut: idx10 - currentIdx(),
      citySavings: alt.city.savings - base.city.savings,
      countySavings: alt.county.savings - base.county.savings,
      cityBalance: alt.city.balance - base.city.balance,
      countyBalance: alt.county.balance - base.county.balance,
      cityHomes: alt.city.homes - base.city.homes,
      countyHomes: alt.county.homes - base.county.homes,
      billInCity: alt.billInCity,
      billOutside: alt.billOutside,
    };
  }

  function renderCard() {
    if (!activeTool || state.year > lastYear) {
      cardEl.hidden = true;
      cardEl.innerHTML = '';
      return;
    }
    cardEl.hidden = false;
    const y = currentShownYear();
    const r = cachedRows[currentIdx()];
    const where = state.gov === 'county' ? 'out' : 'in';

    if (LAND_TOOLS.has(activeTool)) {
      const name = useLabel(D, K, activeTool, where);
      if (!pickedFieldId) {
        cardEl.innerHTML =
          `<h2>${esc(name)}</h2>`
          + `<p class="sub">Tap a highlighted field on the map to see what ${esc(name.toLowerCase())} would do there.</p>`
          + `<div class="acts"><button type="button" class="k" id="cancel">Cancel</button></div>`;
        updateSigns();
        return;
      }

      const leftOnField = fieldRemainingAcres(pickedFieldId);
      const govLeft = where === 'out' ? r.county.farmAcres : r.city.farmAcres;
      const maxAcres = Math.max(0, Math.min(leftOnField, Math.floor(govLeft)));
      if (maxAcres <= 0) {
        cardEl.innerHTML =
          `<h2>${esc(name)}</h2>`
          + `<p class="sub">No farm land is left on this field.</p>`
          + `<div class="acts"><button type="button" class="k" id="cancel">Cancel</button></div>`;
        updateSigns();
        return;
      }

      const choices = acreChoicesFor(maxAcres);
      if (!choices.includes(chosenAcres)) {
        chosenAcres = choices[choices.length - 1];
      }
      const cand = { year: y, do: 'zone', use: activeTool, acres: chosenAcres, where, at: pickedFieldId };
      const diff = tenYearDiff(cand);
      const yrsLabel = diff.yearsOut === 1 ? '1 year' : `${diff.yearsOut} years`;
      const newHomes = where === 'out' ? diff.countyHomes : diff.cityHomes;

      const szBtns = choices
        .map((ac) => `<button type="button" class="k${ac === chosenAcres ? ' on' : ''}" data-acres="${ac}">${ac}</button>`)
        .join('');

      const cls = (v) => (v > 500 ? 'up' : v < -500 ? 'bad' : '');
      cardEl.innerHTML =
        `<h2>${esc(name)}</h2>`
        + `<p class="sub">${esc(num(chosenAcres))} acres chosen (${esc(num(leftOnField))} acres left in this field)</p>`
        + `<div class="sz" aria-label="Acres">${szBtns}</div>`
        + `<dl>`
        + (newHomes >= 1 ? `<dt>New homes</dt><dd>${esc(num(newHomes))}</dd>` : '')
        + `<dt>Manchester in ${esc(yrsLabel)} (our estimate)</dt><dd class="${cls(diff.citySavings)}">${esc(signedBig(diff.citySavings))}</dd>`
        + `<dt>Coffee County in ${esc(yrsLabel)} (our estimate)</dt><dd class="${cls(diff.countySavings)}">${esc(signedBig(diff.countySavings))}</dd>`
        + `</dl>`
        + (where === 'out' ? `<p class="est">County savings are all funds. School money can't pay for roads or police.</p>` : `<p class="est">Ten-year numbers are our estimate.</p>`)
        + `<div class="acts">`
        + `<button type="button" class="k primary" id="allow">Allow it</button>`
        + `<button type="button" class="k" id="cancel">Cancel</button>`
        + `</div>`;
      updateSigns();
      return;
    }

    if (activeTool === 'school' || activeTool === 'station' || activeTool === 'countySchool') {
      const spec = activeTool === 'countySchool' ? K.school : T.steps[activeTool];
      const cand = { year: y, do: 'build', what: activeTool };
      const diff = tenYearDiff(cand);
      const yrsLabel = diff.yearsOut === 1 ? '1 year' : `${diff.yearsOut} years`;
      cardEl.innerHTML =
        `<h2>${esc(spec.name)}</h2>`
        + `<p class="sub">Takes ${T.limits.waitYears} years to open. Paid over ${T.loan.years} years.</p>`
        + `<dl>`
        + `<dt>Build cost (our estimate)</dt><dd>${esc(bigMoney(spec.cost.v))}</dd>`
        + `<dt>Yearly running (our estimate)</dt><dd>${esc(bigMoney(spec.running.v))}</dd>`
        + `<dt>Manchester in ${esc(yrsLabel)} (our estimate)</dt><dd class="${diff.citySavings < -500 ? 'bad' : ''}">${esc(signedBig(diff.citySavings))}</dd>`
        + `<dt>Coffee County in ${esc(yrsLabel)} (our estimate)</dt><dd class="${diff.countySavings < -500 ? 'bad' : ''}">${esc(signedBig(diff.countySavings))}</dd>`
        + `</dl>`
        + (activeTool === 'countySchool' ? `<p class="est">County savings are all funds. School money can't pay for roads or police.</p>` : '')
        + `<div class="acts">`
        + `<button type="button" class="k primary" id="allow">Build it</button>`
        + `<button type="button" class="k" id="cancel">Cancel</button>`
        + `</div>`;
      updateSigns();
      return;
    }

    if (activeTool === 'visitors') {
      const curVal = sliderVal !== null ? sliderVal : currentTourism(T, state.moves, y);
      sliderVal = curVal;
      const cand = { year: y, do: 'tourism', value: curVal };
      const diff = tenYearDiff(cand);
      const yrsLabel = diff.yearsOut === 1 ? '1 year' : `${diff.yearsOut} years`;
      cardEl.innerHTML =
        `<h2>Visitors</h2>`
        + `<p class="sub">Spend each year to bring visitors to Manchester.</p>`
        + `<div class="slider-row">`
        + `<label for="tool-slider"><span>Yearly spending</span><strong id="slider-read">${esc(exactMoney(curVal))}</strong></label>`
        + `<input id="tool-slider" type="range" min="0" max="${T.limits.tourismMost}" step="50000" value="${curVal}">`
        + `</div>`
        + `<dl>`
        + `<dt>Manchester in ${esc(yrsLabel)} (our estimate)</dt><dd class="${diff.citySavings < -500 ? 'bad' : diff.citySavings > 500 ? 'up' : ''}">${esc(signedBig(diff.citySavings))}</dd>`
        + `</dl>`
        + `<div class="acts">`
        + `<button type="button" class="k primary" id="allow">Set spending</button>`
        + `<button type="button" class="k" id="cancel">Cancel</button>`
        + `</div>`;
      updateSigns();
      return;
    }

    if (activeTool === 'taxes') {
      const isCounty = state.gov === 'county';
      const lo = isCounty ? K.limits.rateLow : T.limits.rateLow;
      const hi = isCounty ? K.limits.rateHigh : T.limits.rateHigh;
      const curRate = sliderVal !== null ? sliderVal : (isCounty ? currentCountyRate(K, state.moves, y) : r.city.rate);
      sliderVal = curRate;
      const cand = isCounty
        ? { year: y, do: 'countyRate', value: curRate }
        : { year: y, do: 'rate', value: curRate };
      const diff = tenYearDiff(cand);
      const yrsLabel = diff.yearsOut === 1 ? '1 year' : `${diff.yearsOut} years`;
      const newBill = isCounty ? diff.billOutside : diff.billInCity;
      const savDelta = isCounty ? diff.countySavings : diff.citySavings;
      cardEl.innerHTML =
        `<h2>${isCounty ? 'County tax rate' : 'City tax rate'}</h2>`
        + `<div class="slider-row">`
        + `<label for="tool-slider"><span>Rate per $100</span><strong id="slider-read">$${curRate.toFixed(2)}</strong></label>`
        + `<input id="tool-slider" type="range" min="${lo}" max="${hi}" step="0.01" value="${curRate.toFixed(2)}">`
        + `</div>`
        + `<dl>`
        + `<dt>Bill on a $250,000 home</dt><dd>${esc(exactMoney(newBill))}/yr</dd>`
        + `<dt>${isCounty ? 'County' : 'City'} in ${esc(yrsLabel)} (our estimate)</dt><dd class="${savDelta < -500 ? 'bad' : savDelta > 500 ? 'up' : ''}">${esc(signedBig(savDelta))}</dd>`
        + `</dl>`
        + (isCounty ? `<p class="est">${esc(K.rateNote)} School money can't pay for roads or police.</p>` : '')
        + `<div class="acts">`
        + `<button type="button" class="k primary" id="allow">Set rate</button>`
        + `<button type="button" class="k" id="cancel">Cancel</button>`
        + `</div>`;
      updateSigns();
      return;
    }

    if (activeTool === 'remove') {
      const thisYearMoves = [];
      state.moves.forEach((m, idx) => {
        if (m.year === y) thisYearMoves.push({ m, idx });
      });
      const listHtml = thisYearMoves.length
        ? `<ul class="rm-list">${thisYearMoves
            .map(
              ({ m, idx }) =>
                `<li><span>${esc(describeMove(D, T, K, m))}</span>`
                + `<button type="button" class="k" data-rm="${idx}">Take back</button></li>`
            )
            .join('')}</ul>`
        : `<p class="sub">No choices made in ${y} yet.</p>`;
      cardEl.innerHTML =
        `<h2>Remove (${y})</h2>`
        + listHtml
        + `<p class="est">Choices from earlier years stand. Use Undo in the menu to go back a year.</p>`
        + `<div class="acts"><button type="button" class="k primary" id="cancel">Done</button></div>`;
      updateSigns();
    }
  }

  // ---------- End of Year 20 ----------
  function renderEnd() {
    const ended = state.year > lastYear;
    if (!ended || endDismissed) {
      endWrap.hidden = true;
      return;
    }
    setSpeed('pause');
    closeTool();
    const first = cachedRows[0];
    const last = cachedRows[cachedRows.length - 1];
    const startCountyPpl = K.people.all.v;
    const endCountyPpl =
      K.people.all.v + (last.city.people - D.town.people.v) + (last.county.people - K.people.outside.v);

    endEl.innerHTML =
      `<h2 id="end-title">After ${T.years} years (${T.firstYear} to ${lastYear})</h2>`
      + `<p class="est">Here is where Manchester and Coffee County started and ended. A game, not a forecast.</p>`
      + `<div class="end-grid">`
      + `<div class="end-box"><h3>Manchester</h3><table><thead><tr><th>Measure</th><th class="r">Start</th><th class="r">End</th></tr></thead><tbody>`
      + `<tr><td>Savings</td><td class="r">${esc(bigMoney(first.city.savings))}</td><td class="r${last.city.savings < 0 ? ' bad' : ''}">${esc(bigMoney(last.city.savings))}</td></tr>`
      + `<tr><td>Tax bill ($250k home)</td><td class="r">${esc(exactMoney(first.billInCity))}</td><td class="r">${esc(exactMoney(last.billInCity))}</td></tr>`
      + `<tr><td>People</td><td class="r">${esc(num(first.city.people))}</td><td class="r">${esc(num(last.city.people))}</td></tr>`
      + `<tr><td>Farm land</td><td class="r">${esc(num(T.farmAcres.v))} ac</td><td class="r">${esc(num(last.city.farmAcres))} ac</td></tr>`
      + `</tbody></table></div>`
      + `<div class="end-box"><h3>Coffee County</h3><table><thead><tr><th>Measure</th><th class="r">Start</th><th class="r">End</th></tr></thead><tbody>`
      + `<tr><td>Savings (all funds)</td><td class="r">${esc(bigMoney(first.county.savings))}</td><td class="r${last.county.savings < 0 ? ' bad' : ''}">${esc(bigMoney(last.county.savings))}</td></tr>`
      + `<tr><td>Tax bill ($250k home)</td><td class="r">${esc(exactMoney(first.billOutside))}</td><td class="r">${esc(exactMoney(last.billOutside))}</td></tr>`
      + `<tr><td>People</td><td class="r">${esc(num(startCountyPpl))}</td><td class="r">${esc(num(endCountyPpl))}</td></tr>`
      + `<tr><td>Farm land</td><td class="r">${esc(num(K.farmAcres.outside.v))} ac</td><td class="r">${esc(num(last.county.farmAcres))} ac</td></tr>`
      + `</tbody></table></div>`
      + `</div>`
      + `<div class="row">`
      + `<button type="button" class="k primary" id="end-again">Start over</button>`
      + `<button type="button" class="k" id="end-close">Keep looking at the map</button>`
      + `</div>`;
    endWrap.hidden = false;
  }

  // ---------- Full render ----------
  function render(opts = {}) {
    saveState(state);
    cachedRows = runBoth(D, T, K, state.moves, state.case);
    const y = currentShownYear();
    const r = cachedRows[currentIdx()];
    cachedLand = landOn(MAP, state.moves, r.city.land, r.county.land, y);
    cachedSteps = placeSteps(MAP, state.moves, y);

    renderTop();
    renderBar();
    renderMessage();
    renderCard();
    renderEnd();

    caseRow.querySelectorAll('button[data-case]').forEach((b) => {
      const on = b.dataset.case === state.case;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    undoBtn.disabled = state.year <= T.firstYear;

    town.show({
      land: cachedLand,
      steps: cachedSteps,
      crowdedCity: r.city.service < 1,
      crowdedCounty: r.county.room < 1,
      tourism: currentTourism(T, state.moves, y),
      year: y,
      animate: !!opts.animate,
    });
    if (activeTool && LAND_TOOLS.has(activeTool)) {
      town.markFields(eligibleFieldsForGov(state.gov));
    }
    updateSigns();
  }

  function advanceYear() {
    if (state.year > lastYear) {
      setSpeed('pause');
      return;
    }
    if (learnApi) learnApi.dismissWelcome();
    closeTool();
    lastNote = '';
    state.year += 1;
    endDismissed = false;
    render({ animate: true });
    if (learnApi) learnApi.notify('year', currentShownYear());
    if (state.year > lastYear) setSpeed('pause');
  }

  function setGov(nextGov, focusAt) {
    if (learnApi) learnApi.dismissWelcome();
    state.gov = nextGov === 'county' ? 'county' : 'city';
    closeTool();
    saveState(state);
    renderTop();
    renderBar();
    if (zoneKeyEl) zoneKeyEl.hidden = !(zonesOn && state.gov === 'city');
    town.go(state.gov === 'county' ? 'county' : 'town', focusAt);
    updateSigns();
    if (learnApi && state.gov === 'county') learnApi.notify('gov:county');
  }

  function restartGame() {
    setSpeed('pause');
    state.moves = [];
    state.year = T.firstYear;
    state.case = 'mid';
    state.gov = 'city';
    lastNote = '';
    endDismissed = false;
    closeTool();
    menuWrap.hidden = true;
    menuBtn.setAttribute('aria-expanded', 'false');
    endWrap.hidden = true;
    town.go('town', [60.5, 62.2]);
    render({ animate: false });
  }

  // ---------- Event wiring ----------
  govCityBtn.addEventListener('click', () => setGov('city'));
  govCountyBtn.addEventListener('click', () => setGov('county'));

  pauseBtn.addEventListener('click', () => setSpeed('pause'));
  playBtn.addEventListener('click', () => {
    closeTool();
    setSpeed('play');
  });
  fastBtn.addEventListener('click', () => {
    closeTool();
    setSpeed('fast');
  });
  nextBtn.addEventListener('click', () => {
    setSpeed('pause');
    advanceYear();
  });

  closerBtn.addEventListener('click', () => town.zoomIn());
  fartherBtn.addEventListener('click', () => town.zoomOut());
  if (zonesBtn) {
    zonesBtn.addEventListener('click', () => {
      zonesOn = !zonesOn;
      zonesBtn.classList.toggle('on', zonesOn);
      zonesBtn.setAttribute('aria-pressed', String(zonesOn));
      if (zonesOn && state.gov === 'county') {
        setGov('city');
      }
      if (zoneKeyEl) zoneKeyEl.hidden = !(zonesOn && state.gov === 'city');
      town.setZones(zonesOn);
      updateSigns();
    });
  }

  barEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button.t');
    if (!btn) return;
    if (learnApi) {
      learnApi.dismissWelcome();
      learnApi.closeInfo();
    }
    const tool = btn.dataset.tool;
    if (activeTool === tool) {
      closeTool();
      return;
    }
    setSpeed('pause');
    activeTool = tool;
    pickedFieldId = null;
    sliderVal = null;
    town.select(null);
    if (LAND_TOOLS.has(tool)) {
      town.markFields(eligibleFieldsForGov(state.gov));
    } else {
      town.markFields(null);
    }
    renderBar();
    renderCard();
  });

  cardEl.addEventListener('click', (e) => {
    const acBtn = e.target.closest('button[data-acres]');
    if (acBtn) {
      chosenAcres = Number(acBtn.dataset.acres);
      renderCard();
      return;
    }
    const rmBtn = e.target.closest('button[data-rm]');
    if (rmBtn) {
      const idx = Number(rmBtn.dataset.rm);
      if (Number.isInteger(idx) && state.moves[idx] && state.moves[idx].year === currentShownYear()) {
        state.moves.splice(idx, 1);
        lastAdvisor = 'planning';
        lastNote = 'Choice taken back. Land and budget return to where they stood this year.';
        render({ animate: false });
      }
      return;
    }
    if (e.target.closest('#cancel')) {
      closeTool();
      return;
    }
    if (e.target.closest('#allow')) {
      const y = currentShownYear();
      if (LAND_TOOLS.has(activeTool) && pickedFieldId) {
        const toolKind = activeTool;
        const where = state.gov === 'county' ? 'out' : 'in';
        const mv = { year: y, do: 'zone', use: toolKind, acres: chosenAcres, where, at: pickedFieldId };
        state.moves.push(mv);
        lastAdvisor = 'planning';
        if (toolKind === 'park') {
          lastNote = `${num(chosenAcres)} acres set aside for a park. Keeps open land, while adding upkeep and no new tax revenue.`;
        } else if (toolKind === 'shops' || toolKind === 'industry') {
          lastNote = `${num(chosenAcres)} acres opened for ${useLabel(D, K, toolKind, where).toLowerCase()}. Brings business tax without school seats, while using farm land and adding road use.`;
        } else {
          lastNote = `${num(chosenAcres)} acres opened for ${useLabel(D, K, toolKind, where).toLowerCase()}. Brings property tax and new residents, while adding demand on roads, services, and schools.`;
        }
        closeTool();
        render({ animate: true });
        if (learnApi) learnApi.notify('place', toolKind);
      } else if (activeTool === 'school' || activeTool === 'station' || activeTool === 'countySchool') {
        const buildKind = activeTool;
        state.moves.push({ year: y, do: 'build', what: buildKind });
        const nm = buildKind === 'countySchool' ? K.school.name : T.steps[buildKind].name;
        if (buildKind === 'station') {
          lastAdvisor = 'planning';
          lastNote = `${nm} started (opens in ${T.limits.waitYears} years). Adds emergency room, while drawing on savings and adding yearly upkeep.`;
        } else {
          lastAdvisor = 'schools';
          lastNote = `${nm} started (opens in ${T.limits.waitYears} years). Adds room for students, while drawing on savings and adding yearly running costs.`;
        }
        closeTool();
        render({ animate: true });
        if (learnApi) learnApi.notify('place', buildKind);
      } else if (activeTool === 'visitors' && sliderVal !== null) {
        state.moves.push({ year: y, do: 'tourism', value: sliderVal });
        lastAdvisor = 'money';
        lastNote = `Visitors spending set to ${exactMoney(sliderVal)} a year. May bring visitor sales tax, while spending city money each year.`;
        closeTool();
        render({ animate: false });
      } else if (activeTool === 'taxes' && sliderVal !== null) {
        lastAdvisor = 'money';
        if (state.gov === 'county') {
          state.moves.push({ year: y, do: 'countyRate', value: sliderVal });
          lastNote = `County tax rate set to $${sliderVal.toFixed(2)} per $100. Changes county revenue each year, while changing every home's county bill.`;
          closeTool();
          render({ animate: false });
          if (learnApi) learnApi.notify('tax:county');
        } else {
          state.moves.push({ year: y, do: 'rate', value: sliderVal });
          lastNote = `City tax rate set to $${sliderVal.toFixed(2)} per $100. Changes city revenue each year, while changing every in-city home's bill.`;
          closeTool();
          render({ animate: false });
        }
      }
    }
  });

  cardEl.addEventListener('input', (e) => {
    if (e.target && e.target.id === 'tool-slider') {
      sliderVal = Number(e.target.value);
      const readEl = document.getElementById('slider-read');
      if (readEl) {
        readEl.textContent = activeTool === 'taxes' ? `$${sliderVal.toFixed(2)}` : exactMoney(sliderVal);
      }
    }
  });

  cardEl.addEventListener('change', (e) => {
    if (e.target && e.target.id === 'tool-slider') {
      sliderVal = Number(e.target.value);
      renderCard();
    }
  });

  // Menu
  function openMenu() {
    if (learnApi) learnApi.dismissWelcome();
    setSpeed('pause');
    menuWrap.hidden = false;
    menuBtn.setAttribute('aria-expanded', 'true');
    menuCloseBtn.focus();
  }
  function closeMenu() {
    menuWrap.hidden = true;
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.focus();
  }
  menuBtn.addEventListener('click', () => (menuWrap.hidden ? openMenu() : closeMenu()));
  menuCloseBtn.addEventListener('click', closeMenu);
  menuWrap.addEventListener('click', (e) => {
    if (e.target === menuWrap) closeMenu();
  });

  undoBtn.addEventListener('click', () => {
    if (state.year <= T.firstYear) return;
    state.year -= 1;
    state.moves = state.moves.filter((m) => m.year <= state.year);
    endDismissed = false;
    lastAdvisor = 'money';
    lastNote = `Went back to ${state.year}. Savings and bills return to where they stood that year.`;
    closeMenu();
    render({ animate: false });
  });

  restartBtn.addEventListener('click', restartGame);

  caseRow.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-case]');
    if (!b || !VALID_CASES.has(b.dataset.case)) return;
    state.case = b.dataset.case;
    render({ animate: false });
  });

  endEl.addEventListener('click', (e) => {
    if (e.target.closest('#end-again')) restartGame();
    else if (e.target.closest('#end-close')) {
      endDismissed = true;
      endWrap.hidden = true;
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (learnApi && learnApi.handleEscape()) return;
      if (!menuWrap.hidden) closeMenu();
      else if (!endWrap.hidden) {
        endDismissed = true;
        endWrap.hidden = true;
      } else if (activeTool) {
        closeTool();
      }
    }
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      town.resize();
      updateSigns();
    }, 80);
  });

  // Learning side init
  learnApi = initLearn({
    learn: LEARN,
    map: MAP,
    landmarks: LM,
    buildings: BLD,
    places: PLACES,
    roadLabels: TOWN_ROAD_LABELS,
    getSnapshot() {
      const r = cachedRows[currentIdx()];
      const totalCountyPeople =
        K.people.all.v + (r.city.people - D.town.people.v) + (r.county.people - K.people.outside.v);
      return {
        year: currentShownYear(),
        gov: state.gov,
        citySavings: r.city.savings,
        cityPeople: r.city.people,
        billInCity: r.billInCity,
        countySavings: r.county.savings,
        countyPeople: totalCountyPeople,
        billOutside: r.billOutside,
      };
    },
    onUiChange() {
      updateSigns();
    },
  });

  // Initial render
  paintSpeedIcons(speed);
  town.go(state.gov === 'county' ? 'county' : 'town', state.gov === 'county' ? undefined : [60.5, 62.2]);
  render({ animate: false });
}

init();
