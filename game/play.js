import { scores, BOARDS } from './town.js';
import { runBoth } from './county.js';
import { landOn, fieldInfo, placeSteps } from './places.js';
import { createTown } from './town3d.js';

const STORAGE_KEY = 'mn-town';
const VALID_CASES = new Set(['low', 'mid', 'high']);

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function money(v) {
  const a = Math.abs(v);
  const g = v < 0 ? '-' : '';
  return a >= 999950
    ? g + '$' + (a / 1e6).toFixed(1) + ' million'
    : g + '$' + Math.round(a).toLocaleString('en-US');
}

function shortMoney(v) {
  const a = Math.abs(v);
  const g = v < 0 ? '-' : '';
  return a >= 999950
    ? g + '$' + (a / 1e6).toFixed(1) + 'M'
    : g + '$' + Math.round(a).toLocaleString('en-US');
}

function num(v) {
  return Math.round(v).toLocaleString('en-US');
}

function boardValue(board, value) {
  if (board.unit === '$/year') return `${money(value)} a year`;
  if (board.unit === '$/person') return `${money(value)} per person`;
  if (board.unit === 'points') return `${Math.round(value).toLocaleString('en-US')} points`;
  if (board.unit === 'acres') return `${num(value)} acres`;
  if (board.unit === 'people') return `${num(value)} people`;
  return String(value);
}

function collectGuesses(...objs) {
  const found = [];
  const walk = (obj, path) => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
    if (obj.real === false && typeof obj.why === 'string') {
      found.push({ label: obj.label || path.join('.'), why: obj.why });
      return;
    }
    for (const [k, v] of Object.entries(obj)) {
      if (v && typeof v === 'object') walk(v, [...path, k]);
    }
  };
  for (const obj of objs) walk(obj, []);
  return found;
}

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
  const byId = new Map();
  for (const f of allFields) {
    let best = shares[0];
    let bestDeficit = -Infinity;
    for (const sh of shares) {
      const deficit = sh.target * totalAcres - sh.got;
      if (deficit > bestDeficit) {
        bestDeficit = deficit;
        best = sh;
      }
    }
    best.got += f.acres;
    crops.push([f.id, best.k]);
    byId.set(f.id, best.k);
  }
  return { crops, byId };
}

function loadState(D, T, K) {
  const fresh = { moves: [], year: T.firstYear, case: 'mid' };
  const endYear = T.firstYear + T.years;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fresh;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return fresh;
    if (!VALID_CASES.has(parsed.case)) return fresh;
    if (!Number.isInteger(parsed.year) || parsed.year < T.firstYear || parsed.year > endYear) return fresh;
    if (!Array.isArray(parsed.moves)) return fresh;
    runBoth(D, T, K, parsed.moves, parsed.case);
    return { moves: parsed.moves, year: parsed.year, case: parsed.case };
  } catch {
    return fresh;
  }
}

function saveState(state) {
  window.TOWN_GAME = { moves: state.moves, year: state.year, case: state.case };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(window.TOWN_GAME));
  } catch {
    // Storage unavailable; keep playing in memory.
  }
}

function useLabel(D, K, useKey, where) {
  if (where === 'out' && K.outsideUses[useKey]) return K.outsideUses[useKey].name;
  return D.uses[useKey]?.name || useKey;
}

function describeMove(D, T, K, m) {
  if (m.do === 'zone') {
    const where = m.where === 'out' ? 'out' : 'in';
    const name = useLabel(D, K, m.use, where);
    const place = where === 'out' ? 'outside the city' : 'in the city';
    return `Allow ${num(m.acres)} acres of ${name.toLowerCase()} ${place}`;
  }
  if (m.do === 'rate') {
    return `Set city tax rate to $${Number(m.value).toFixed(2)} per $100`;
  }
  if (m.do === 'countyRate') {
    return `Set county tax rate to $${Number(m.value).toFixed(2)} per $100`;
  }
  if (m.do === 'build') {
    if (m.what === 'countySchool') return `Build a ${K.school.name.toLowerCase()}`;
    const name = T.steps[m.what]?.name || m.what;
    return `Build a ${name.toLowerCase()}`;
  }
  if (m.do === 'tourism') {
    return `Spend ${money(m.value)} a year on visitors`;
  }
  return '';
}

function chartWidth(el) {
  const cs = getComputedStyle(el);
  const pad = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
  const w = Math.floor(el.clientWidth - pad);
  return Math.max(240, w || 600);
}

function buildChart(T, visibleRows, width) {
  const W = Math.max(240, Math.round(width || 600));
  const H = W < 440 ? 220 : 240;
  const cityVals = visibleRows.map((r) => r.city.savings);
  const countyVals = visibleRows.map((r) => r.county.savings);
  let minY = Math.min(0, ...cityVals, ...countyVals);
  let maxY = Math.max(0, ...cityVals, ...countyVals);
  if (maxY - minY < 1000) {
    maxY += 1e6;
    minY -= 1e6;
  } else {
    const pad = (maxY - minY) * 0.1;
    maxY += pad;
    if (minY < 0) minY -= pad;
  }

  const botText = minY < 0 ? shortMoney(minY) : '$0';
  const padL = minY < 0 ? Math.max(66, botText.length * 9 + 12) : 34;
  const padR = 14;
  const padT = 28;
  const padB = 34;
  const plotW = Math.max(120, W - padL - padR);
  const plotH = H - padT - padB;
  const totalSpan = Math.max(1, T.years - 1);

  const xOf = (idx) => padL + (idx / totalSpan) * plotW;
  const yOf = (val) => padT + ((maxY - val) / (maxY - minY)) * plotH;

  const yZero = yOf(0);
  const cityPts = visibleRows.map((r, i) => `${xOf(i).toFixed(1)},${yOf(r.city.savings).toFixed(1)}`).join(' ');
  const countyPts = visibleRows.map((r, i) => `${xOf(i).toFixed(1)},${yOf(r.county.savings).toFixed(1)}`).join(' ');
  const lastIdx = visibleRows.length - 1;
  const curX = xOf(lastIdx);
  const cityLast = visibleRows[lastIdx].city.savings;
  const countyLast = visibleRows[lastIdx].county.savings;
  const cityY = yOf(cityLast);
  const countyY = yOf(countyLast);

  const lastYear = T.firstYear + T.years - 1;
  const tickYears = [];
  if (plotW < 360) {
    tickYears.push(T.firstYear, T.firstYear + Math.round(totalSpan / 2), lastYear);
  } else {
    for (let y = T.firstYear; y < lastYear; y += 5) tickYears.push(y);
    if (tickYears[tickYears.length - 1] !== lastYear) tickYears.push(lastYear);
  }

  const ticksSvg = tickYears
    .map((y, idx) => {
      const x = xOf(y - T.firstYear).toFixed(1);
      const anchor = idx === 0 ? 'start' : idx === tickYears.length - 1 ? 'end' : 'middle';
      return `<text x="${x}" y="${H - 8}" text-anchor="${anchor}">${y}</text>`;
    })
    .join('');

  const yBot = H - padB;
  const zeroLabel = `<text x="${padL - 8}" y="${(yZero + 5).toFixed(1)}" text-anchor="end">$0</text>`;
  const botLabel = minY < 0 && Math.abs(yBot - yZero) >= 22
    ? `<text x="${padL - 8}" y="${(yBot + 4).toFixed(1)}" text-anchor="end">${esc(botText)}</text>`
    : '';

  // Non-overlapping end labels for City and County
  const cityText = `City ${shortMoney(cityLast)}`;
  const countyText = `County ${shortMoney(countyLast)}`;
  const maxLabelW = Math.max(cityText.length, countyText.length) * 8.2 + 14;
  const roomRight = W - padR - (curX + 10);
  const putRight = roomRight >= maxLabelW || lastIdx === 0;
  const lblAnchor = putRight ? 'start' : 'end';
  const lblX = putRight ? curX + 10 : curX - 10;

  const minLblY = 16;
  const maxLblY = H - padB - 6;
  const minGap = 20;
  const labels = [
    { cls: 'chart-val', text: cityText, y: cityY + 4 },
    { cls: 'chart-val-co', text: countyText, y: countyY + 4 },
  ].sort((a, b) => a.y - b.y);

  labels[0].y = Math.max(minLblY, Math.min(maxLblY - minGap, labels[0].y));
  labels[1].y = Math.max(labels[0].y + minGap, Math.min(maxLblY, labels[1].y));
  if (labels[1].y > maxLblY) {
    labels[1].y = maxLblY;
    labels[0].y = Math.max(minLblY, labels[1].y - minGap);
  }

  const endLabelsSvg = labels
    .map((l) => `<text class="${l.cls}" x="${lblX.toFixed(1)}" y="${l.y.toFixed(1)}" text-anchor="${lblAnchor}">${esc(l.text)}</text>`)
    .join('');

  const countyLine = visibleRows.length > 1 ? `<polyline class="chart-line-co" points="${countyPts}" />` : '';
  const cityLine = visibleRows.length > 1 ? `<polyline class="chart-line" points="${cityPts}" />` : '';

  const srText = visibleRows
    .map((r) => `${r.year}: city ${money(r.city.savings)}, county ${money(r.county.savings)}.`)
    .join(' ');

  return `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">`
    + `<line class="chart-zero" x1="${padL}" y1="${yZero.toFixed(1)}" x2="${W - padR}" y2="${yZero.toFixed(1)}" />`
    + zeroLabel
    + botLabel
    + ticksSvg
    + countyLine
    + cityLine
    + `<circle class="chart-now-co" cx="${curX.toFixed(1)}" cy="${countyY.toFixed(1)}" r="4.5" />`
    + `<circle class="chart-now" cx="${curX.toFixed(1)}" cy="${cityY.toFixed(1)}" r="5.5" />`
    + endLabelsSvg
    + `</svg>`
    + `<p class="sr-only">City and county savings by year: ${esc(srText)}</p>`;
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

async function init() {
  const [landRes, townRes, countyRes, mapRes] = await Promise.all([
    fetch('./land.json'),
    fetch('./town.json'),
    fetch('./county.json'),
    fetch('./map.json'),
  ]);
  const D = await landRes.json();
  const T = await townRes.json();
  const K = await countyRes.json();
  const MAP = await mapRes.json();

  const lastYear = T.firstYear + T.years - 1;
  const endYear = T.firstYear + T.years;
  const state = loadState(D, T, K);
  const { crops, byId: cropById } = assignCrops(MAP, D);

  const mapBar = document.getElementById('map-bar');
  const mapStage = document.getElementById('map-stage');
  const townCanvas = document.getElementById('town');
  const no3dEl = document.getElementById('no3d');
  const viewNoteEl = document.getElementById('viewnote');
  const pickedEl = document.getElementById('picked');
  const vTownBtn = document.getElementById('v-town');
  const vCountyBtn = document.getElementById('v-county');

  const nowEl = document.getElementById('now');
  const brokeEl = document.getElementById('broke');
  const turnArea = document.getElementById('turn-area');
  const whereSelect = document.getElementById('where');
  const useSelect = document.getElementById('use');
  const acresInput = document.getElementById('acres');
  const zoneBtn = document.getElementById('zone');
  const rateInput = document.getElementById('rate');
  const setRateBtn = document.getElementById('setrate');
  const crateInput = document.getElementById('crate');
  const setCrateBtn = document.getElementById('setcrate');
  const schoolBtn = document.getElementById('school');
  const stationBtn = document.getElementById('station');
  const cschoolBtn = document.getElementById('cschool');
  const schoolCostEl = document.getElementById('school-cost');
  const stationCostEl = document.getElementById('station-cost');
  const cschoolCostEl = document.getElementById('cschool-cost');
  const tourInput = document.getElementById('tour');
  const setTourBtn = document.getElementById('settour');
  const msgEl = document.getElementById('msg');
  const planEl = document.getElementById('plan');
  const nextBtn = document.getElementById('next');
  const finishBtn = document.getElementById('finish');
  const endEl = document.getElementById('end');
  const chartEl = document.getElementById('chart');
  const caseEl = document.getElementById('case');
  const guessesListEl = document.getElementById('guesses-list');

  let currentView = 'town';
  let pickedId = null;
  let town3d = null;

  function populateUseOptions() {
    const prev = useSelect.value;
    const isOut = whereSelect.value === 'out';
    const list = isOut
      ? Object.entries(K.outsideUses).map(([k, u]) => [k, u.name])
      : Object.entries(D.uses)
          .filter(([k]) => k !== 'farm')
          .map(([k, u]) => [k, u.name]);
    useSelect.innerHTML = list.map(([k, name]) => `<option value="${esc(k)}">${esc(name)}</option>`).join('');
    if (list.some(([k]) => k === prev)) useSelect.value = prev;
  }

  populateUseOptions();

  rateInput.min = String(T.limits.rateLow);
  rateInput.max = String(T.limits.rateHigh);
  crateInput.min = String(K.limits.rateLow);
  crateInput.max = String(K.limits.rateHigh);
  tourInput.max = String(T.limits.tourismMost);

  schoolCostEl.textContent = `${money(T.steps.school.cost.v)} to build, ${money(T.steps.school.running.v)} a year to run`;
  stationCostEl.textContent = `${money(T.steps.station.cost.v)} to build, ${money(T.steps.station.running.v)} a year to run`;
  cschoolCostEl.textContent = `${money(K.school.cost.v)} to build, ${money(K.school.running.v)} a year to run`;

  guessesListEl.innerHTML = collectGuesses(T, K)
    .map((g) => `<li><b>${esc(g.label)}</b><span>${esc(g.why)}</span></li>`)
    .join('');

  const computerTowns = [
    { name: 'Do nothing', moves: [] },
    {
      name: 'Grow fast',
      moves: [
        { year: T.firstYear, do: 'zone', use: 'homes', acres: 600 },
        { year: T.firstYear, do: 'zone', use: 'shops', acres: 100 },
        { year: T.firstYear + 3, do: 'build', what: 'school' },
        { year: T.firstYear + 3, do: 'build', what: 'station' },
      ],
    },
    {
      name: 'Grow slowly',
      moves: [
        { year: T.firstYear, do: 'zone', use: 'homes', acres: 150 },
        { year: T.firstYear + 5, do: 'zone', use: 'shops', acres: 40 },
      ],
    },
  ];

  function showMsg(text) {
    if (!text) {
      msgEl.textContent = '';
      msgEl.hidden = true;
    } else {
      msgEl.textContent = text;
      msgEl.hidden = false;
    }
  }

  function currentRows() {
    return runBoth(D, T, K, state.moves, state.case);
  }

  function syncRateInputs(rows) {
    const shownYear = Math.min(state.year, lastYear);
    const idx = shownYear - T.firstYear;
    rateInput.value = rows[idx].city.rate.toFixed(2);
    crateInput.value = currentCountyRate(K, state.moves, shownYear).toFixed(2);
  }

  function setViewButtons(view) {
    currentView = view;
    vTownBtn.setAttribute('aria-pressed', String(view === 'town'));
    vCountyBtn.setAttribute('aria-pressed', String(view === 'county'));
  }

  function renderPicked(land) {
    if (!pickedId) {
      pickedEl.textContent = 'Tap a field to choose where the next choice goes.';
      return;
    }
    const info = fieldInfo(MAP, pickedId);
    if (!info) {
      pickedEl.textContent = 'Tap a field to choose where the next choice goes.';
      return;
    }
    let changedCount = 0;
    let lastEntry = null;
    for (const e of land) {
      for (const c of e.cells) {
        if (c.field === pickedId) {
          changedCount++;
          lastEntry = e;
        }
      }
    }
    if (changedCount >= info.cells.length && lastEntry) {
      const uname = useLabel(D, K, lastEntry.use, lastEntry.where);
      pickedEl.textContent = `${uname}, allowed in ${lastEntry.year}.`;
      return;
    }
    const leftCells = info.cells.length - changedCount;
    const acrePerCell = info.map === 'town' ? MAP.city.acre : MAP.county.acre;
    const leftAcres = leftCells * acrePerCell;
    const placeText = info.where === 'in' ? 'inside the city' : 'outside the city';
    const cropKey = cropById.get(pickedId) || 'corn';
    const cropName = (D.crops[cropKey]?.name || cropKey).toLowerCase();
    const extraChanged = changedCount > 0 && lastEntry
      ? ` Part of it became ${useLabel(D, K, lastEntry.use, lastEntry.where).toLowerCase()} in ${lastEntry.year}.`
      : '';
    pickedEl.innerHTML =
      `Farm land ${esc(placeText)}, ${esc(num(leftAcres))} acres. We drew it as ${esc(cropName)}.${esc(extraChanged)} `
      + `Where it goes inside or outside the city matters. The exact field doesn't change the numbers yet. `
      + `<a href="farm.html">Who eats it?</a>`;
  }

  function buildAriaLabel(r, shownYear, land, steps) {
    const parts = [
      `${currentView === 'county' ? 'Coffee County' : 'Manchester'} in ${shownYear}: ${num(r.city.farmAcres)} acres of farm land in the city, ${num(r.county.farmAcres)} outside`,
    ];
    const byUse = new Map();
    for (const e of land) {
      const uname = useLabel(D, K, e.use, e.where);
      byUse.set(uname, (byUse.get(uname) || 0) + e.acres);
    }
    for (const [uname, ac] of byUse) {
      parts.push(`${num(ac)} acres of ${uname}`);
    }
    const schCount = steps.filter((s) => s.what === 'school' || s.what === 'countySchool').length;
    const staCount = steps.filter((s) => s.what === 'station').length;
    if (schCount) parts.push(`${schCount} new ${schCount === 1 ? 'school' : 'schools'}`);
    if (staCount) parts.push(`${staCount} new ${staCount === 1 ? 'station' : 'stations'}`);
    return parts.join(', ');
  }

  function renderNow(q, shownYear, shownIdx, ended) {
    const c = q.city;
    const o = q.county;
    const svcPct = Math.floor(c.service * 100);
    const svcText = svcPct < 100 ? `${svcPct}%, too crowded` : `${svcPct}%`;
    const croomPct = Math.floor(o.room * 100);
    const croomText = croomPct < 100 ? `${croomPct}%, too crowded` : `${croomPct}%`;
    const savClass = c.savings < 0 ? 'fact-val prob' : 'fact-val';
    const svcClass = svcPct < 100 ? 'fact-val prob' : 'fact-val';
    const csavClass = o.savings < 0 ? 'fact-val prob' : 'fact-val';
    const croomClass = croomPct < 100 ? 'fact-val prob' : 'fact-val';
    const stepText = ended ? `After ${T.years} years` : `Year ${shownIdx + 1} of ${T.years}`;

    const linkParts = [];
    if (Math.round(c.fromCountry) > 0) {
      linkParts.push(`Country families bring the city ${money(c.fromCountry)} this year by shopping in town.`);
    } else if (Math.round(c.fromCountry) < 0) {
      linkParts.push(`Country families cost the city ${money(Math.abs(c.fromCountry))} this year.`);
    }
    if (Math.round(o.manchesterSchools) > 0) {
      linkParts.push(`New buildings send Manchester schools ${money(o.manchesterSchools)} this year.`);
    }
    const linkHtml = linkParts.length ? `<p id="link" class="link-line">${esc(linkParts.join(' '))}</p>` : '';

    nowEl.innerHTML =
      `<div class="now-head">`
      + `<p class="now-yr" tabindex="-1">${shownYear}</p>`
      + `<span class="now-step">${esc(stepText)}</span>`
      + `</div>`
      + `<div class="fact-group"><h3>The city</h3><div class="facts">`
      + `<div class="fact-card"><span class="fact-lbl">Tax bill in the city</span><span class="fact-val" id="bill">${esc(money(q.billInCity))}</span></div>`
      + `<div class="fact-card"><span class="fact-lbl">City savings</span><span class="${savClass}" id="savings">${esc(money(c.savings))}</span></div>`
      + `<div class="fact-card"><span class="fact-lbl">City this year</span><span class="fact-val" id="balance">${esc(money(c.balance))}</span></div>`
      + `<div class="fact-card"><span class="fact-lbl">People in the city</span><span class="fact-val" id="people">${esc(num(c.people))}</span></div>`
      + `<div class="fact-card"><span class="fact-lbl">Farm land in the city</span><span class="fact-val" id="farm">${esc(num(c.farmAcres))} acres</span></div>`
      + `<div class="fact-card"><span class="fact-lbl">City schools and stations</span><span class="${svcClass}" id="service">${esc(svcText)}</span></div>`
      + `</div></div>`
      + `<div class="fact-group"><h3>The county</h3><div class="facts">`
      + `<div class="fact-card"><span class="fact-lbl">Tax bill outside the city</span><span class="fact-val" id="cbill">${esc(money(q.billOutside))}</span></div>`
      + `<div class="fact-card"><span class="fact-lbl">County savings</span><span class="${csavClass}" id="csavings">${esc(money(o.savings))}</span></div>`
      + `<div class="fact-card"><span class="fact-lbl">County this year</span><span class="fact-val" id="cbalance">${esc(money(o.balance))}</span></div>`
      + `<div class="fact-card"><span class="fact-lbl">People outside the cities</span><span class="fact-val" id="cpeople">${esc(num(o.people))}</span></div>`
      + `<div class="fact-card"><span class="fact-lbl">Farm land outside</span><span class="fact-val" id="cfarm">${esc(num(o.farmAcres))} acres</span></div>`
      + `<div class="fact-card"><span class="fact-lbl">County schools</span><span class="${croomClass}" id="croom">${esc(croomText)}</span></div>`
      + `</div></div>`
      + `<p class="fact-note">Both bills are for a ${esc(money(T.homeValue.v))} home.</p>`
      + linkHtml;
  }

  function renderBroke(visibleRows) {
    const cityBroke = visibleRows.some((r) => r.city.savings < 0);
    const countyBroke = visibleRows.some((r) => r.county.savings < 0);
    if (!cityBroke && !countyBroke) {
      brokeEl.hidden = true;
      brokeEl.innerHTML = '';
      return;
    }
    const msgs = [];
    if (cityBroke) {
      msgs.push('<p>The city has spent its savings. A real city could not keep doing this.</p>');
    }
    if (countyBroke) {
      msgs.push(
        '<p>The county has spent its savings. A real county could not keep doing this. '
        + 'The county plans to spend $4.9 million more than it takes in this year. How much of that repeats is our guess.</p>'
      );
    }
    brokeEl.innerHTML = msgs.join('');
    brokeEl.hidden = false;
  }

  function renderPlan() {
    const items = [];
    state.moves.forEach((m, idx) => {
      if (m.year === state.year) items.push({ m, idx });
    });
    if (!items.length) {
      planEl.innerHTML = `<p class="m">Nothing yet. That's a choice too.</p>`;
      return;
    }
    planEl.innerHTML = `<ul class="plan-list">`
      + items
        .map(
          ({ m, idx }) =>
            `<li><span>${esc(describeMove(D, T, K, m))}</span>`
            + `<button type="button" class="btn-quiet" data-remove="${idx}">Take it back</button></li>`
        )
        .join('')
      + `</ul>`;
  }

  function renderEnd(rows) {
    const cityRows = rows.map((r) => r.city);
    const sc = scores(D, T, cityRows);
    const countyBroke = rows.some((r) => r.county.savings < 0);

    const boardsHtml = BOARDS.map((b) => {
      const s = sc[b.id];
      let status = 'You qualify';
      if (!s.qualifies && countyBroke) status = `${s.why} County savings also fell below zero.`;
      else if (!s.qualifies) status = s.why;
      else if (countyBroke) status = 'County savings fell below zero during the 20 years.';
      return `<div class="board-card">`
        + `<div class="board-name">${esc(b.name)}</div>`
        + `<div class="board-val">${esc(boardValue(b, s.value))}</div>`
        + `<p class="board-status">${esc(status)}</p>`
        + `</div>`;
    }).join('');

    const yourLast = rows[rows.length - 1];
    const compRows = [
      { name: 'Your town', q: yourLast },
      ...computerTowns.map((c) => {
        const sim = runBoth(D, T, K, c.moves, state.case);
        return { name: c.name, q: sim[sim.length - 1] };
      }),
    ];

    const tableRowsHtml = compRows
      .map(({ name, q }) => {
        const r = q.city;
        const o = q.county;
        const savCls = r.savings < 0 ? 'r prob' : 'r';
        const csavCls = o.savings < 0 ? 'r prob' : 'r';
        return `<tr>`
          + `<td><b>${esc(name)}</b></td>`
          + `<td class="r">${esc(money(q.billInCity))}</td>`
          + `<td class="${savCls}">${esc(shortMoney(r.savings))}</td>`
          + `<td class="${csavCls}">${esc(shortMoney(o.savings))}</td>`
          + `<td class="r">${esc(num(r.people))}</td>`
          + `<td class="r">${esc(num(r.farmAcres))}</td>`
          + `</tr>`;
      })
      .join('');

    endEl.innerHTML =
      `<h2 id="h-end">After ${T.years} years</h2>`
      + `<div class="boards">${boardsHtml}</div>`
      + `<h3>Compared with three other ways</h3>`
      + `<div class="tbl-wrap"><table class="cmp-tbl">`
      + `<thead><tr><th>Town</th><th class="r">Tax bill</th><th class="r">City savings</th><th class="r">County savings</th><th class="r">People</th><th class="r">Farm land (acres)</th></tr></thead>`
      + `<tbody>${tableRowsHtml}</tbody>`
      + `</table></div>`
      + `<p id="why3" class="m">Grow fast pays for a new school and station. With Grow slowly, you don't need them: the ones we have still have room.</p>`
      + `<button type="button" id="again" class="btn">Start over</button>`;
  }

  function renderCase() {
    caseEl.querySelectorAll('button[data-case]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.case === state.case));
    });
  }

  let lastVisibleRows = [];
  let lastChartW = 0;

  function drawChart(visibleRows) {
    lastVisibleRows = visibleRows;
    lastChartW = chartWidth(chartEl);
    chartEl.innerHTML = buildChart(T, visibleRows, lastChartW);
  }

  function scrollToNow() {
    nowEl.scrollIntoView({ behavior: 'auto', block: 'start' });
    const yrEl = nowEl.querySelector('.now-yr');
    if (yrEl) yrEl.focus({ preventScroll: true });
  }

  function render(opts = {}) {
    saveState(state);
    const rows = currentRows();
    const ended = state.year > lastYear;
    const shownYear = ended ? lastYear : state.year;
    const shownIdx = shownYear - T.firstYear;
    const visibleRows = rows.slice(0, shownIdx + 1);
    const q = rows[shownIdx];

    const land = landOn(MAP, state.moves, q.city.land, q.county.land, shownYear);
    const steps = placeSteps(MAP, state.moves, shownYear);

    renderNow(q, shownYear, shownIdx, ended);
    renderBroke(visibleRows);
    turnArea.hidden = ended;
    if (!ended) renderPlan();
    endEl.hidden = !ended;
    if (ended) renderEnd(rows);
    else endEl.innerHTML = '';
    drawChart(visibleRows);
    renderCase();
    renderPicked(land);

    if (townCanvas) {
      townCanvas.setAttribute('aria-label', buildAriaLabel(q, shownYear, land, steps));
    }

    if (town3d) {
      town3d.show({
        land,
        steps,
        crowdedCity: q.city.service < 1,
        crowdedCounty: q.county.room < 1,
        tourism: currentTourism(T, state.moves, shownYear),
        year: shownYear,
        animate: !!opts.animate,
      });
    }
    return { rows, land, steps };
  }

  // Initialize 3D town with graceful fallback
  try {
    town3d = createTown(townCanvas, {
      map: MAP,
      crops,
      onPick(fid) {
        pickedId = fid || null;
        if (pickedId) {
          const info = fieldInfo(MAP, pickedId);
          if (info) {
            whereSelect.value = info.where;
            populateUseOptions();
          }
        }
        town3d.select(pickedId);
        const rows = currentRows();
        const shownYear = Math.min(state.year, lastYear);
        const q = rows[shownYear - T.firstYear];
        const land = landOn(MAP, state.moves, q.city.land, q.county.land, shownYear);
        renderPicked(land);
      },
    });
  } catch {
    town3d = null;
    mapBar.hidden = true;
    mapStage.hidden = true;
    viewNoteEl.hidden = true;
    pickedEl.hidden = true;
    no3dEl.hidden = false;
  }

  // View toggle handlers
  vTownBtn.addEventListener('click', () => {
    setViewButtons('town');
    if (town3d) town3d.go('town');
    const rows = currentRows();
    const shownYear = Math.min(state.year, lastYear);
    const q = rows[shownYear - T.firstYear];
    const land = landOn(MAP, state.moves, q.city.land, q.county.land, shownYear);
    const steps = placeSteps(MAP, state.moves, shownYear);
    townCanvas.setAttribute('aria-label', buildAriaLabel(q, shownYear, land, steps));
  });

  vCountyBtn.addEventListener('click', () => {
    setViewButtons('county');
    if (town3d) town3d.go('county');
    const rows = currentRows();
    const shownYear = Math.min(state.year, lastYear);
    const q = rows[shownYear - T.firstYear];
    const land = landOn(MAP, state.moves, q.city.land, q.county.land, shownYear);
    const steps = placeSteps(MAP, state.moves, shownYear);
    townCanvas.setAttribute('aria-label', buildAriaLabel(q, shownYear, land, steps));
  });

  whereSelect.addEventListener('change', () => {
    populateUseOptions();
  });

  // Event handlers
  zoneBtn.addEventListener('click', () => {
    if (state.year > lastYear) return;
    const where = whereSelect.value === 'out' ? 'out' : 'in';
    const use = useSelect.value;
    const raw = acresInput.value.trim();
    const acres = Number(raw);
    if (!raw || !Number.isFinite(acres) || acres < 10 || acres > 500) {
      showMsg('Pick a number of acres between 10 and 500.');
      return;
    }
    const rows = currentRows();
    const q = rows[state.year - T.firstYear];
    const leftFarm = where === 'out' ? q.county.farmAcres : q.city.farmAcres;
    if (leftFarm <= 0) {
      showMsg('No farm land is left.');
      return;
    }
    if (acres > leftFarm) {
      showMsg(`Only ${num(leftFarm)} acres of farm land are left.`);
      return;
    }
    showMsg('');
    const move = { year: state.year, do: 'zone', use, acres, where };
    if (pickedId) {
      const info = fieldInfo(MAP, pickedId);
      if (info && info.where === where) move.at = pickedId;
    }
    const moveIdx = state.moves.length;
    state.moves.push(move);
    pickedId = null;
    if (town3d) town3d.select(null);

    const { land } = render({ animate: true });
    // Move map to the newly changed land and right view
    if (town3d) {
      const entry = land.find((e) => e.move === moveIdx);
      if (entry && entry.cells.length) {
        const targetMap = entry.cells[0].map;
        const cellsInMap = entry.cells.filter((c) => c.map === targetMap);
        const mx = cellsInMap.reduce((s, c) => s + c.x + 0.5, 0) / cellsInMap.length;
        const mz = cellsInMap.reduce((s, c) => s + c.z + 0.5, 0) / cellsInMap.length;
        setViewButtons(targetMap);
        town3d.go(targetMap, [mx, mz]);
      }
    }
  });

  setRateBtn.addEventListener('click', () => {
    if (state.year > lastYear) return;
    const raw = rateInput.value.trim();
    const val = Number(raw);
    if (!raw || !Number.isFinite(val) || val < T.limits.rateLow || val > T.limits.rateHigh) {
      showMsg(`Pick a city tax rate between $${T.limits.rateLow.toFixed(2)} and $${T.limits.rateHigh.toFixed(2)} per $100.`);
      return;
    }
    showMsg('');
    state.moves.push({ year: state.year, do: 'rate', value: val });
    render();
  });

  setCrateBtn.addEventListener('click', () => {
    if (state.year > lastYear) return;
    const raw = crateInput.value.trim();
    const val = Number(raw);
    if (!raw || !Number.isFinite(val) || val < K.limits.rateLow || val > K.limits.rateHigh) {
      showMsg(`Pick a county tax rate between $${K.limits.rateLow.toFixed(2)} and $${K.limits.rateHigh.toFixed(2)} per $100.`);
      return;
    }
    showMsg('');
    state.moves.push({ year: state.year, do: 'countyRate', value: val });
    render();
  });

  schoolBtn.addEventListener('click', () => {
    if (state.year > lastYear) return;
    showMsg('');
    state.moves.push({ year: state.year, do: 'build', what: 'school' });
    render({ animate: true });
  });

  stationBtn.addEventListener('click', () => {
    if (state.year > lastYear) return;
    showMsg('');
    state.moves.push({ year: state.year, do: 'build', what: 'station' });
    render({ animate: true });
  });

  cschoolBtn.addEventListener('click', () => {
    if (state.year > lastYear) return;
    showMsg('');
    state.moves.push({ year: state.year, do: 'build', what: 'countySchool' });
    render({ animate: true });
  });

  setTourBtn.addEventListener('click', () => {
    if (state.year > lastYear) return;
    const raw = tourInput.value.trim();
    const val = Number(raw);
    if (!raw || !Number.isFinite(val) || val < 0 || val > T.limits.tourismMost) {
      showMsg(`Pick an amount between $0 and ${money(T.limits.tourismMost)} a year.`);
      return;
    }
    showMsg('');
    state.moves.push({ year: state.year, do: 'tourism', value: val });
    render();
  });

  planEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-remove]');
    if (!btn) return;
    const idx = Number(btn.dataset.remove);
    if (Number.isInteger(idx) && state.moves[idx] && state.moves[idx].year === state.year) {
      state.moves.splice(idx, 1);
      showMsg('');
      render();
    }
  });

  nextBtn.addEventListener('click', () => {
    if (state.year > lastYear) return;
    showMsg('');
    state.year += 1;
    render({ animate: true });
    syncRateInputs(currentRows());
    scrollToNow();
  });

  finishBtn.addEventListener('click', () => {
    showMsg('');
    state.year = endYear;
    render({ animate: false });
    scrollToNow();
  });

  endEl.addEventListener('click', (e) => {
    if (!e.target.closest('#again')) return;
    state.moves = [];
    state.year = T.firstYear;
    state.case = 'mid';
    pickedId = null;
    whereSelect.value = 'in';
    populateUseOptions();
    acresInput.value = '100';
    tourInput.value = '0';
    showMsg('');
    setViewButtons('town');
    if (town3d) {
      town3d.select(null);
      town3d.go('town');
    }
    render();
    syncRateInputs(currentRows());
    scrollToNow();
  });

  caseEl.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-case]');
    if (!btn || !VALID_CASES.has(btn.dataset.case)) return;
    state.case = btn.dataset.case;
    render();
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    const w = chartWidth(chartEl);
    if (w !== lastChartW && lastVisibleRows.length) drawChart(lastVisibleRows);
    if (town3d) {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => town3d.resize(), 120);
    }
  });

  // Initial render
  render();
  syncRateInputs(currentRows());
}

init();
