import { compare, rollback, pilot, breakEven, farmSales } from './land.js';

function esc(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function money(v) {
  const a = Math.abs(v);
  const r = a >= 1000 ? Math.round(a / 1000) * 1000 : Math.round(a / 10) * 10;
  return '$' + r.toLocaleString('en-US');
}

function signedMoney(v) {
  const a = Math.abs(v);
  const r = a >= 1000 ? Math.round(a / 1000) * 1000 : Math.round(a / 10) * 10;
  if (r === 0) return '$0';
  return (v < 0 ? '-' : '+') + '$' + r.toLocaleString('en-US');
}

function rangeText(low, high) {
  const a = money(low);
  const b = money(high);
  return a === b ? a : `${a} to ${b}`;
}

function signedRange(low, high) {
  const a = signedMoney(low);
  const b = signedMoney(high);
  return a === b ? a : `${a} to ${b}`;
}

function collectGuesses(D) {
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
  walk(D, []);
  return found;
}

function answerText(D, use, acres, r) {
  const name = D.uses[use].name.toLowerCase();
  if (use === 'farm') {
    return `${acres} acres of ${name}. The city gets ${money(r.cityProperty)} a year. Farm land needs few city services.`;
  }
  const head = r.homes > 0
    ? `${acres} acres of ${name}: ${Math.round(r.homes).toLocaleString('en-US')} homes and ${Math.round(r.people).toLocaleString('en-US')} people. `
    : `${acres} acres of ${name}. `;
  const { low, high } = r.net;
  if (low < 0 && high > 0) {
    return `${head}The city ends up somewhere between ${money(low)} a year behind and ${money(high)} a year ahead.`;
  }
  if (high <= 0 && low < 0) {
    if (money(low) === money(high)) return `${head}The city ends up about ${money(low)} a year behind.`;
    return `${head}The city ends up somewhere between ${money(high)} and ${money(low)} a year behind.`;
  }
  if (low >= 0 && high > 0) {
    if (money(low) === money(high)) return `${head}The city ends up about ${money(high)} a year ahead.`;
    return `${head}The city ends up somewhere between ${money(low)} and ${money(high)} a year ahead.`;
  }
  return `${head}The city breaks about even.`;
}

async function init() {
  const res = await fetch('./land.json');
  const D = await res.json();

  const state = {
    use: 'homes',
    acres: 100,
  };

  const acresInput = document.getElementById('acres');
  const acresOut = document.getElementById('acres-out');
  const usesEl = document.getElementById('uses');
  const answerEl = document.getElementById('answer');
  const giveupEl = document.getElementById('giveup');
  const spareEl = document.getElementById('spare');
  const farmEl = document.getElementById('farm-extra');
  const industryEl = document.getElementById('industry-extra');
  const barsEl = document.getElementById('bars');
  const linesEl = document.getElementById('lines');
  const unknownEl = document.getElementById('unknown');

  const useEntries = Object.entries(D.uses);

  usesEl.innerHTML = useEntries
    .map(([key, u]) => `<button type="button" data-use="${esc(key)}" aria-pressed="${key === state.use}">${esc(u.name)}</button>`)
    .join('');

  usesEl.addEventListener('click', e => {
    const btn = e.target.closest('button[data-use]');
    if (!btn) return;
    state.use = btn.dataset.use;
    render();
  });

  acresInput.addEventListener('input', () => {
    state.acres = Number(acresInput.value);
    render();
  });

  unknownEl.innerHTML = collectGuesses(D)
    .map(g => `<li><b>${esc(g.label)}</b><span>${esc(g.why)}</span></li>`)
    .join('');

  function renderUses() {
    usesEl.querySelectorAll('button[data-use]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.use === state.use));
    });
  }

  const barRows = new Map();
  let axisZeroEl = null;

  function initBars() {
    const rowsHtml = useEntries.map(([key, u]) =>
      `<button type="button" class="cmp-row" data-use="${esc(key)}" aria-pressed="false">`
      + `<span class="cmp-name">${esc(u.name)}</span>`
      + `<span class="cmp-track" aria-hidden="true">`
      + `<span class="cmp-zero"></span>`
      + `<span class="cmp-bar"></span>`
      + `</span>`
      + `<span class="cmp-val"></span>`
      + `</button>`
    ).join('');

    const axisHtml = `<div class="cmp-axis" aria-hidden="true">`
      + `<span class="cmp-axis-pad"></span>`
      + `<span class="cmp-axis-track"><span class="cmp-axis-zero">$0</span></span>`
      + `<span class="cmp-axis-pad"></span>`
      + `</div>`;

    barsEl.innerHTML = rowsHtml + axisHtml;
    barsEl.querySelectorAll('.cmp-row').forEach(btn => {
      barRows.set(btn.dataset.use, {
        btn,
        zero: btn.querySelector('.cmp-zero'),
        bar: btn.querySelector('.cmp-bar'),
        val: btn.querySelector('.cmp-val'),
      });
    });
    axisZeroEl = barsEl.querySelector('.cmp-axis-zero');
  }

  function renderBars(allResults) {
    const minVal = Math.min(0, ...allResults.map(x => x.r.net.low));
    const maxVal = Math.max(0, ...allResults.map(x => x.r.net.high));
    const span = maxVal - minVal || 1;
    const zeroPct = ((0 - minVal) / span) * 100;

    for (const { key, r } of allResults) {
      const row = barRows.get(key);
      if (!row) continue;
      const leftPct = ((r.net.low - minVal) / span) * 100;
      const widthPct = ((r.net.high - r.net.low) / span) * 100;
      row.btn.setAttribute('aria-pressed', String(key === state.use));
      row.zero.style.left = `${zeroPct.toFixed(3)}%`;
      row.bar.style.left = `${leftPct.toFixed(3)}%`;
      row.bar.style.width = `${widthPct.toFixed(3)}%`;
      row.val.textContent = signedRange(r.net.low, r.net.high);
    }
    if (axisZeroEl) axisZeroEl.style.left = `${zeroPct.toFixed(3)}%`;
  }

  initBars();

  barsEl.addEventListener('click', e => {
    const row = e.target.closest('button[data-use]');
    if (!row) return;
    state.use = row.dataset.use;
    render();
  });

  function renderLines(r) {
    const inLines = r.lines.filter(l => l.kind === 'in');
    const outLines = r.lines.filter(l => l.kind === 'out');

    const rowHtml = l => `<tr>`
      + `<td><details><summary>${esc(l.label)}</summary><p>${esc(D.sources[l.source] || '')}</p></details></td>`
      + `<td class="r">${esc(rangeText(l.low, l.high))}</td>`
      + `<td class="r"><span class="tag">${l.real ? 'From a record' : 'Has a guess in it'}</span></td>`
      + `</tr>`;

    let body = '';
    if (inLines.length) {
      body += `<tr class="grp"><th colspan="3">Money in</th></tr>` + inLines.map(rowHtml).join('');
    }
    if (outLines.length) {
      body += `<tr class="grp"><th colspan="3">Costs</th></tr>` + outLines.map(rowHtml).join('');
    }

    linesEl.innerHTML = `<table class="lines-tbl">`
      + `<thead><tr><th>Item</th><th class="r">Per year</th><th class="r">Basis</th></tr></thead>`
      + `<tbody>${body}</tbody></table>`;
  }

  function renderExtras(r) {
    const be = breakEven(D, state.use, state.acres);
    if (be !== null) {
      const pct = Math.round(be * 100);
      spareEl.textContent = `This pays for itself as long as each new person costs the city less than ${pct}% of what a person costs today. More than that, and everyone else pays.`;
      spareEl.hidden = false;
    } else {
      spareEl.textContent = '';
      spareEl.hidden = true;
    }

    if (state.use === 'farm') {
      const inCityBill = rollback(D, state.acres, { inCity: true });
      const outsideBill = rollback(D, state.acres, { inCity: false });
      const sc = D.servedCost;
      const head = sc.cols.map((c, i) => `<th${i > 0 ? ' class="r"' : ''}>${esc(c)}</th>`).join('');
      const rows = sc.rows.map(row => `<tr>`
        + row.map((cell, i) => i === 0
          ? `<td>${esc(cell)}</td>`
          : `<td class="r">$${Number(cell).toFixed(2)}</td>`).join('')
        + `</tr>`).join('');

      farmEl.innerHTML = `<h3>If farm land is converted</h3>`
        + `<p>Turning ${state.acres} acres of taxed farm land into another use brings a one-time ${D.rollback.years}-year catch-up tax bill of about ${money(inCityBill)} in the city (or ${money(outsideBill)} outside the city).</p>`
        + `<p><a href="farm.html">What grows here, and who eats it?</a></p>`
        + `<h3>What three Tennessee counties found</h3>`
        + `<table class="county-tbl"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`
        + `<p class="m">${esc(sc.why)} ${esc(D.sources[sc.s])}.</p>`;
      farmEl.hidden = false;
    } else {
      farmEl.innerHTML = '';
      farmEl.hidden = true;
    }

    if (state.use === 'industry') {
      const sched = pilot(D, r.cityProperty);
      const yrs = sched.length;
      const withBreak = sched.reduce((a, b) => a + b, 0);
      const withoutBreak = r.cityProperty * yrs;
      industryEl.innerHTML = `<h3>Tax break example</h3>`
        + `<p>On September 16, 2026, the Industrial Board approved an offer for one project the minutes call Project Starbright. This example uses that same tax break on the land picked. Over ${yrs} years on ${state.acres} acres, the city property tax comes to about ${money(withBreak)} with the tax break, compared with ${money(withoutBreak)} without it. Equipment tax and jobs are not counted yet.</p>`;
      industryEl.hidden = false;
    } else {
      industryEl.innerHTML = '';
      industryEl.hidden = true;
    }
  }

  function renderGiveup() {
    const nc = D.uses[state.use].notCounted;
    const ncHtml = nc ? `<p class="m" id="notcounted">${esc(nc)}</p>` : '';
    if (state.use === 'farm') {
      giveupEl.innerHTML = `<p>What you give up: the homes, shops or jobs that could go here.</p>`
        + ncHtml;
    } else {
      giveupEl.innerHTML = `<p>What you give up: about ${esc(money(farmSales(D, state.acres)))} a year in farm sales on this land, at the county average.</p>`
        + `<p class="m">That money goes to the farmer, not the city.</p>`
        + ncHtml;
    }
  }

  function render() {
    acresOut.textContent = `${state.acres} acres`;
    renderUses();
    const allResults = useEntries.map(([key, u]) => ({ key, u, r: compare(D, key, state.acres) }));
    const current = allResults.find(x => x.key === state.use).r;
    answerEl.textContent = answerText(D, state.use, state.acres, current);
    renderGiveup();
    renderExtras(current);
    renderBars(allResults);
    renderLines(current);
  }

  render();
}

init();
