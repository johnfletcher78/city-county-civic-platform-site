// Learning side for Manchester & Coffee County land game.
// All words, figures and links come from site/game/learn.json.

const DONE_KEY = 'mn-learn-done';
const WELCOME_KEY = 'mn-welcome-seen';

const KIND_TITLES = {
  courthouse: 'Courthouse',
  cityhall: 'City Hall',
  police: 'Police',
  fire: 'Fire station',
  cityschool: 'City school',
  countyschool: 'County school',
  park: 'Park',
  statepark: 'Old Stone Fort',
  library: 'Library',
  hospital: 'Hospital',
  ambulance: 'Ambulance',
  citystreet: 'City street',
  highway: 'State highway',
  countyroad: 'County road',
  river: 'River',
  house: 'Home',
  business: 'Business',
};

function dollars(n) {
  const a = Math.abs(n);
  const g = n < 0 ? '-' : '';
  return g + '$' + Math.round(a).toLocaleString('en-US');
}

function bigMoney(v) {
  const a = Math.abs(v);
  const g = v < 0 ? '-' : '';
  if (a >= 999500) return g + '$' + (a / 1e6).toFixed(1) + 'M';
  if (a >= 1000) return g + '$' + Math.round(a / 1e3) + 'K';
  return g + '$' + Math.round(a);
}

function num(v) {
  return Math.round(v).toLocaleString('en-US');
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, String(v));
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    node.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return node;
}

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 < 1e-8) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}

function polylineDist(px, pz, pts) {
  let best = Infinity;
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const d = segDist(px, pz, pts[i], pts[i + 1], pts[i + 2], pts[i + 3]);
    if (d < best) best = d;
  }
  return best;
}

function pointInPoly(px, pz, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
    const xi = poly[i];
    const zi = poly[i + 1];
    const xj = poly[j];
    const zj = poly[j + 1];
    if ((zi > pz) !== (zj > pz) && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function landmarkToKind(lm) {
  if (!lm) return null;
  const name = String(lm.name || '');
  const kind = String(lm.kind || '');
  if (kind === 'court' || /County Commission/i.test(name)) return 'courthouse';
  if (/City Hall/i.test(name)) return 'cityhall';
  if (/Police/i.test(name)) return 'police';
  if (/Fire/i.test(name)) return 'fire';
  if (/Old Stone Fort/i.test(name)) return 'statepark';
  if (kind === 'park') return 'park';
  if (/Library/i.test(name)) return 'library';
  if (kind === 'health' || /Hospital/i.test(name)) return 'hospital';
  if (/Ambulance/i.test(name)) return 'ambulance';
  if (/City Schools/i.test(name)) return 'cityschool';
  if (/County Schools/i.test(name)) return 'countyschool';
  if (kind === 'school') {
    if (/Westwood|College Street/i.test(name)) return 'cityschool';
    return 'countyschool';
  }
  if (/City streets/i.test(name)) return 'citystreet';
  if (/Water and sewer/i.test(name)) return 'river';
  return null;
}

function loadDone() {
  try {
    const raw = localStorage.getItem(DONE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function saveDone(set) {
  try {
    localStorage.setItem(DONE_KEY, JSON.stringify([...set]));
  } catch {
    // Ignore storage errors
  }
}

function isWelcomeSeen() {
  try {
    return localStorage.getItem(WELCOME_KEY) === '1';
  } catch {
    return false;
  }
}

function markWelcomeSeen() {
  try {
    localStorage.setItem(WELCOME_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

export function initLearn({
  learn,
  map,
  landmarks,
  buildings,
  places,
  roadLabels,
  getSnapshot,
  onUiChange,
}) {
  const taxbillBtn = document.getElementById('taxbill');
  const learnBtn = document.getElementById('learn');
  const infoEl = document.getElementById('info');
  const billWrap = document.getElementById('bill-wrap');
  const billEl = document.getElementById('bill');
  const lessonsWrap = document.getElementById('lessons-wrap');
  const lessonsEl = document.getElementById('lessons');
  const lessonEl = document.getElementById('lesson');
  const welcomeEl = document.getElementById('welcome');

  const doneLessons = loadDone();
  let lastFocusInfo = null;
  let lastFocusBill = null;
  let lastFocusLessons = null;

  // Tax bill state
  let homeVal = learn.bill.start;
  let liveOutside = false;

  // Active lesson state
  let activeLesson = null; // { lesson, stepIdx, startSnap, stepStartYear, finished }

  function notifyUi() {
    if (typeof onUiChange === 'function') onUiChange();
  }

  // ---------- Welcome ----------
  function dismissWelcome(restoreFocus = false) {
    if (!welcomeEl || welcomeEl.hidden) return;
    welcomeEl.hidden = true;
    markWelcomeSeen();
    notifyUi();
    if (restoreFocus && learnBtn) learnBtn.focus();
  }

  function renderWelcome() {
    if (!welcomeEl) return;
    if (isWelcomeSeen()) {
      welcomeEl.hidden = true;
      return;
    }
    welcomeEl.textContent = '';
    const title = el('h2', { id: 'welcome-title', text: 'Your town, your money' });
    const desc = el('p', {
      class: 'sub',
      text: 'Tap anything on the map to see who runs and pays for it, or try a short lesson.',
    });
    const startBtn = el('button', {
      type: 'button',
      class: 'k primary',
      id: 'welcome-start',
      text: 'Start a lesson',
      onclick: () => {
        dismissWelcome(false);
        openLessons();
      },
    });
    const playBtn = el('button', {
      type: 'button',
      class: 'k',
      id: 'welcome-play',
      text: 'Just play',
      onclick: () => dismissWelcome(false),
    });
    const acts = el('div', { class: 'acts' }, startBtn, playBtn);
    welcomeEl.append(title, desc, acts);
    welcomeEl.hidden = false;
    notifyUi();
  }

  // ---------- 1. Info card (Tap anything real) ----------
  function closeInfo(restoreFocus = true) {
    if (!infoEl || infoEl.hidden) return;
    infoEl.hidden = true;
    infoEl.textContent = '';
    notifyUi();
    if (restoreFocus && lastFocusInfo && document.contains(lastFocusInfo)) {
      lastFocusInfo.focus();
    }
    lastFocusInfo = null;
  }

  function openInfo(kind, name) {
    const card = learn.cards && learn.cards[kind];
    if (!card || !infoEl) return false;
    dismissWelcome(false);
    if (infoEl.hidden) lastFocusInfo = document.activeElement;

    infoEl.textContent = '';
    const titleText = name && String(name).trim() ? String(name).trim() : (KIND_TITLES[kind] || '');
    const head = el('div', { class: 'panel-head' });
    if (titleText) {
      head.append(el('h2', { id: 'info-title', text: titleText }));
    } else {
      head.append(el('h2', { id: 'info-title', text: card.who }));
    }
    const closeBtn = el('button', {
      type: 'button',
      class: 'k panel-close',
      id: 'info-close',
      'aria-label': 'Close',
      text: 'Close',
      onclick: () => closeInfo(true),
    });
    head.append(closeBtn);
    infoEl.append(head);

    const dl = el(
      'dl',
      { class: 'info-dl' },
      el('dt', { text: 'Who runs it' }),
      el('dd', { text: card.who }),
      el('dt', { text: 'Who pays' }),
      el('dd', { text: card.pays })
    );
    infoEl.append(dl);

    if (card.say) {
      infoEl.append(el('p', { class: 'info-say', text: card.say }));
    }

    if (Array.isArray(card.lines) && card.lines.length) {
      const ul = el('ul', { class: 'info-lines' });
      for (const line of card.lines) {
        const li = el('li');
        li.append(el('div', { class: 'info-line-amt', text: `${line.label}: ${dollars(line.amount)} a year` }));
        if (line.note) {
          li.append(el('p', { class: 'info-line-note', text: line.note }));
        }
        if (line.source) {
          li.append(
            el('a', {
              class: 'k info-src',
              href: line.source,
              target: '_blank',
              rel: 'noopener',
              text: 'See the budget',
            })
          );
        }
        ul.append(li);
      }
      infoEl.append(ul);
      if (learn.note) {
        infoEl.append(el('p', { class: 'est info-foot', text: learn.note }));
      }
    }

    infoEl.hidden = false;
    closeBtn.focus();
    notifyUi();
    notify('tap', kind);
    return true;
  }

  function tapWorld(x, z, view) {
    dismissWelcome(false);
    if (view === 'town') {
      // 1. Landmarks
      const townMarks = Array.isArray(landmarks?.town) ? landmarks.town : [];
      let bestLm = null;
      let bestLmD = Infinity;
      for (const lm of townMarks) {
        const rad =
          lm.kind === 'park' ? 2.6
            : lm.kind === 'court' ? 2.1
              : lm.kind === 'health' ? 2.0
                : lm.kind === 'school' ? 1.8
                  : 1.4;
        const d = Math.hypot(x - lm.x, z - lm.z);
        if (d <= rad && d < bestLmD) {
          bestLmD = d;
          bestLm = lm;
        }
      }
      if (bestLm) {
        const k = landmarkToKind(bestLm);
        if (k) return openInfo(k, bestLm.name);
      }

      // 2. Buildings (houses & businesses)
      const bldList = Array.isArray(buildings?.buildings) ? buildings.buildings : [];
      let bestB = null;
      let bestBD = Infinity;
      for (let i = 0; i < bldList.length; i++) {
        const b = bldList[i];
        const rad = Math.max(b[2] || 0.4, b[3] || 0.4) * 0.9 + 0.4;
        const d = Math.hypot(x - b[0], z - b[1]);
        if (d <= rad && d < bestBD) {
          bestBD = d;
          bestB = b;
        }
      }
      if (bestB) {
        const bkind = bestB[5] || '';
        if (bkind === 'house' || bkind === 'mobile' || bkind === 'apartments' || bkind === 'shed') {
          return openInfo('house', '');
        }
        // Business: optionally look up public business name from places-now.json (textContent only)
        let bizName = '';
        const placeList = Array.isArray(places?.places) ? places.places : [];
        let bestPD = 1.25;
        for (const p of placeList) {
          const d = Math.hypot(p.x - bestB[0], p.z - bestB[1]);
          if (d < bestPD) {
            bestPD = d;
            bizName = p.name || '';
          }
        }
        if (/church|baptist|methodist|presbyterian|chapel|ministr|fellowship|tabernacle|worship/i.test(bizName)) return openInfo('church', bizName);
        if (bkind === 'public' || (bkind === 'other' && !bizName) || /county|city of|department|post office|library|school|academy|university|college|foundation|association|senior center|chamber of/i.test(bizName)) return openInfo('publicplace', bizName);
        return openInfo('business', bizName);
      }

      // 3. River / water
      let hitWater = false;
      for (const l of map.city.river || []) {
        if (polylineDist(x, z, l) <= 1.25) {
          hitWater = true;
          break;
        }
      }
      if (!hitWater) {
        for (const poly of map.city.water || []) {
          if (pointInPoly(x, z, poly) || polylineDist(x, z, poly) <= 0.6) {
            hitWater = true;
            break;
          }
        }
      }
      if (hitWater) {
        let waterName = '';
        let bestWD = 18;
        for (const w of landmarks?.water || []) {
          const d = Math.hypot(x - w.x, z - w.z);
          if (d < bestWD) {
            bestWD = d;
            waterName = w.name;
          }
        }
        return openInfo('river', waterName);
      }

      // 4. Roads (I-24 and named highways vs town streets)
      let bestRoadTier = -1;
      let bestRoadD = Infinity;
      for (const [k, l] of map.city.roads || []) {
        const rad = [0.6, 0.78, 0.92, 1.15][k] || 0.7;
        const d = polylineDist(x, z, l);
        if (d <= rad && d < bestRoadD) {
          bestRoadD = d;
          bestRoadTier = k;
        }
      }
      if (bestRoadTier >= 0) {
        let roadName = '';
        if (bestRoadTier === 3) {
          roadName = 'I-24';
        } else {
          let bestND = 4.5;
          for (const r of roadLabels || []) {
            if ((bestRoadTier === 3) !== (r.name === 'I-24')) continue;
            const d = Math.hypot(x - r.x, z - r.z);
            if (d < bestND) {
              bestND = d;
              roadName = r.name;
            }
          }
        }
        const isHighway =
          bestRoadTier >= 2 || /I-24|Highway|Hwy|Hillsboro Boulevard/i.test(roadName);
        return openInfo(isHighway ? 'highway' : 'citystreet', roadName);
      }
      return false;
    }

    // County view
    for (const l of map.county.river || []) {
      if (polylineDist(x, z, l) <= 1.5) return openInfo('river', '');
    }
    for (const poly of map.county.water || []) {
      if (pointInPoly(x, z, poly) || polylineDist(x, z, poly) <= 0.8) return openInfo('river', '');
    }
    let bestCTier = -1;
    let bestCD = Infinity;
    for (const [k, l] of map.county.roads || []) {
      const rad = [0.9, 1.1, 1.3, 1.8][k] || 1.1;
      const d = polylineDist(x, z, l);
      if (d <= rad && d < bestCD) {
        bestCD = d;
        bestCTier = k;
      }
    }
    if (bestCTier >= 0) {
      if (bestCTier === 3) return openInfo('highway', 'I-24');
      return openInfo('countyroad', '');
    }
    return false;
  }

  // Expose window.TOWN_TAP(kind, name) for tests and keyboard use
  window.TOWN_TAP = (kind, name) => openInfo(kind, name);

  // ---------- 2. My tax bill ----------
  function closeBill(restoreFocus = true) {
    if (!billWrap || billWrap.hidden) return;
    billWrap.hidden = true;
    if (taxbillBtn) taxbillBtn.setAttribute('aria-expanded', 'false');
    notifyUi();
    if (restoreFocus && lastFocusBill && document.contains(lastFocusBill)) {
      lastFocusBill.focus();
    }
    lastFocusBill = null;
  }

  function renderBillBody() {
    if (!billEl) return;
    const B = learn.bill;
    const assessed = homeVal * B.assessed;
    const per100 = assessed / 100;
    const cityAmt = liveOutside ? 0 : per100 * B.city.rate;
    const countyRate = liveOutside ? B.county.outside : B.county.rate;
    const countyAmt = per100 * countyRate;
    const totalAmt = cityAmt + countyAmt;

    const readEl = billEl.querySelector('#homevalue-read');
    if (readEl) readEl.textContent = dollars(homeVal);

    const outBtn = billEl.querySelector('#bill-outside');
    if (outBtn) {
      outBtn.setAttribute('aria-checked', String(liveOutside));
      outBtn.classList.toggle('on', liveOutside);
    }

    const body = billEl.querySelector('#bill-body');
    if (!body) return;
    body.textContent = '';

    body.append(
      el(
        'div',
        { class: 'bill-total' },
        el('span', { text: 'Total for the year' }),
        el('strong', { text: dollars(totalAmt) })
      )
    );

    if (!liveOutside) {
      const cityBox = el(
        'div',
        { class: 'bill-box' },
        el(
          'div',
          { class: 'bill-row' },
          el('strong', { text: 'City of Manchester' }),
          el('strong', { text: dollars(cityAmt) })
        ),
        el('p', { class: 'est', text: B.city.note }),
        el('a', {
          class: 'k bill-src',
          href: B.city.source,
          target: '_blank',
          rel: 'noopener',
          text: 'City tax ordinance',
        })
      );

      const countyBox = el(
        'div',
        { class: 'bill-box' },
        el(
          'div',
          { class: 'bill-row' },
          el('strong', { text: 'Coffee County' }),
          el('strong', { text: dollars(countyAmt) })
        )
      );

      const partsList = el('ul', { class: 'bill-parts' });
      for (const [label, rate] of B.county.parts) {
        const amt = per100 * rate;
        const pct = Math.max(2, Math.min(100, (rate / B.county.rate) * 100));
        const barFill = el('span', { class: 'bill-bar-fill' });
        barFill.style.width = pct.toFixed(1) + '%';
        partsList.append(
          el(
            'li',
            {},
            el(
              'div',
              { class: 'bill-part-row' },
              el('span', { text: label }),
              el('strong', { text: dollars(amt) })
            ),
            el('div', { class: 'bill-bar', 'aria-hidden': 'true' }, barFill)
          )
        );
      }
      countyBox.append(
        partsList,
        el('a', {
          class: 'k bill-src',
          href: B.county.source,
          target: '_blank',
          rel: 'noopener',
          text: 'County budget',
        })
      );
      body.append(cityBox, countyBox);
    } else {
      const outsideBox = el(
        'div',
        { class: 'bill-box' },
        el(
          'div',
          { class: 'bill-row' },
          el('strong', { text: 'Coffee County (outside the city)' }),
          el('strong', { text: dollars(countyAmt) })
        ),
        el('p', { class: 'est', text: B.county.outsideNote }),
        el('a', {
          class: 'k bill-src',
          href: B.county.source,
          target: '_blank',
          rel: 'noopener',
          text: 'County budget',
        })
      );
      body.append(outsideBox);
    }

    body.append(el('p', { class: 'est bill-note', text: B.note }));
  }

  function openBill() {
    if (!billWrap || !billEl) return;
    dismissWelcome(false);
    closeInfo(false);
    closeLessons(false);
    lastFocusBill = document.activeElement;

    const B = learn.bill;
    billEl.textContent = '';

    const closeBtn = el('button', {
      type: 'button',
      class: 'k panel-close',
      id: 'bill-close',
      'aria-label': 'Close',
      text: 'Close',
      onclick: () => closeBill(true),
    });
    const head = el(
      'div',
      { class: 'panel-head' },
      el('h2', { id: 'bill-title', text: 'My tax bill' }),
      closeBtn
    );

    const slider = el('input', {
      id: 'homevalue',
      type: 'range',
      min: B.low,
      max: B.high,
      step: 5000,
      value: homeVal,
    });
    slider.addEventListener('input', () => {
      homeVal = Number(slider.value);
      renderBillBody();
      notify('bill:change');
    });

    const sliderRow = el(
      'div',
      { class: 'slider-row' },
      el(
        'label',
        { for: 'homevalue' },
        el('span', { text: 'Home value' }),
        el('strong', { id: 'homevalue-read', text: dollars(homeVal) })
      ),
      slider
    );

    const outBtn = el('button', {
      type: 'button',
      class: 'k bill-switch' + (liveOutside ? ' on' : ''),
      id: 'bill-outside',
      role: 'switch',
      'aria-checked': String(liveOutside),
      text: 'I live outside the city',
      onclick: () => {
        liveOutside = !liveOutside;
        renderBillBody();
        notify('bill:change');
      },
    });

    const body = el('div', { id: 'bill-body' });
    billEl.append(head, sliderRow, outBtn, body);
    renderBillBody();

    billWrap.hidden = false;
    if (taxbillBtn) taxbillBtn.setAttribute('aria-expanded', 'true');
    slider.focus();
    notifyUi();
    notify('open:bill');
  }

  if (taxbillBtn) {
    taxbillBtn.addEventListener('click', () => {
      if (billWrap && !billWrap.hidden) closeBill(true);
      else openBill();
    });
  }
  if (billWrap) {
    billWrap.addEventListener('click', (e) => {
      if (e.target === billWrap) closeBill(true);
    });
  }

  // ---------- 3. Lessons ----------
  function closeLessons(restoreFocus = true) {
    if (!lessonsWrap || lessonsWrap.hidden) return;
    lessonsWrap.hidden = true;
    if (learnBtn) learnBtn.setAttribute('aria-expanded', 'false');
    notifyUi();
    if (restoreFocus && lastFocusLessons && document.contains(lastFocusLessons)) {
      lastFocusLessons.focus();
    }
    lastFocusLessons = null;
  }

  function openLessons() {
    if (!lessonsWrap || !lessonsEl) return;
    dismissWelcome(false);
    closeInfo(false);
    closeBill(false);
    lastFocusLessons = document.activeElement;

    lessonsEl.textContent = '';
    const closeBtn = el('button', {
      type: 'button',
      class: 'k panel-close',
      id: 'lessons-close',
      'aria-label': 'Close',
      text: 'Close',
      onclick: () => closeLessons(true),
    });
    lessonsEl.append(
      el('div', { class: 'panel-head' }, el('h2', { id: 'lessons-title', text: 'Lessons' }), closeBtn)
    );

    const list = el('div', { class: 'lessons-list' });
    for (const lesson of learn.lessons || []) {
      const isDone = doneLessons.has(lesson.id);
      const titleRow = el(
        'span',
        { class: 'lesson-item-title' },
        el('strong', { text: lesson.title }),
        isDone ? el('span', { class: 'lesson-done', text: 'Done' }) : null
      );
      const btn = el(
        'button',
        {
          type: 'button',
          class: 'k lesson-item',
          'data-lesson': lesson.id,
          onclick: () => startLesson(lesson),
        },
        titleRow,
        el('span', { class: 'lesson-item-idea', text: lesson.idea })
      );
      list.append(btn);
    }
    lessonsEl.append(list);

    lessonsWrap.hidden = false;
    if (learnBtn) learnBtn.setAttribute('aria-expanded', 'true');
    const firstBtn = lessonsEl.querySelector('.lesson-item') || closeBtn;
    firstBtn.focus();
    notifyUi();
  }

  function quitLesson() {
    activeLesson = null;
    if (lessonEl) {
      lessonEl.hidden = true;
      lessonEl.textContent = '';
    }
    document.body.classList.remove('lesson-on');
    notifyUi();
  }

  function startLesson(lesson) {
    closeLessons(false);
    const snap = getSnapshot();
    activeLesson = {
      lesson,
      stepIdx: 0,
      startSnap: snap,
      stepStartYear: snap.year,
      finished: false,
    };
    document.body.classList.add('lesson-on');
    renderLesson();
  }

  function advanceLessonStep() {
    if (!activeLesson || activeLesson.finished) return;
    activeLesson.stepIdx += 1;
    const snap = getSnapshot();
    activeLesson.stepStartYear = snap.year;
    if (activeLesson.stepIdx >= activeLesson.lesson.steps.length) {
      activeLesson.finished = true;
      doneLessons.add(activeLesson.lesson.id);
      saveDone(doneLessons);
    }
    renderLesson();
  }

  function renderLesson() {
    if (!lessonEl) return;
    if (!activeLesson) {
      lessonEl.hidden = true;
      lessonEl.textContent = '';
      document.body.classList.remove('lesson-on');
      notifyUi();
      return;
    }

    const { lesson, stepIdx, startSnap, finished } = activeLesson;
    lessonEl.textContent = '';

    if (!finished) {
      const step = lesson.steps[stepIdx];
      lessonEl.append(
        el(
          'div',
          { class: 'lesson-head' },
          el('strong', { text: lesson.title }),
          el('span', { class: 'lesson-step', text: `Step ${stepIdx + 1} of ${lesson.steps.length}` })
        ),
        el('p', { class: 'lesson-say', text: step.say })
      );

      const acts = el('div', { class: 'acts' });
      if (step.wait === 'next') {
        acts.append(
          el('button', {
            type: 'button',
            class: 'k primary',
            id: 'lesson-next',
            text: 'Next',
            onclick: () => advanceLessonStep(),
          })
        );
      }
      acts.append(
        el('button', {
          type: 'button',
          class: 'k',
          id: 'lesson-skip',
          text: 'Skip',
          onclick: () => advanceLessonStep(),
        }),
        el('button', {
          type: 'button',
          class: 'k',
          id: 'lesson-quit',
          text: 'Quit',
          onclick: () => quitLesson(),
        })
      );
      lessonEl.append(acts);
    } else {
      const endSnap = getSnapshot();
      const useCounty = lesson.id === 'gap';
      const sav0 = useCounty ? startSnap.countySavings : startSnap.citySavings;
      const sav1 = useCounty ? endSnap.countySavings : endSnap.citySavings;
      const ppl0 = useCounty ? startSnap.countyPeople : startSnap.cityPeople;
      const ppl1 = useCounty ? endSnap.countyPeople : endSnap.cityPeople;
      const bill0 = useCounty ? startSnap.billOutside : startSnap.billInCity;
      const bill1 = useCounty ? endSnap.billOutside : endSnap.billInCity;

      lessonEl.append(
        el(
          'div',
          { class: 'lesson-head' },
          el('strong', { text: lesson.title }),
          el('span', { class: 'lesson-step', text: 'Done' })
        ),
        el(
          'dl',
          { class: 'lesson-nums' },
          el('dt', { text: 'Savings' }),
          el('dd', { text: `${bigMoney(sav0)} → ${bigMoney(sav1)}` }),
          el('dt', { text: 'People' }),
          el('dd', { text: `${num(ppl0)} → ${num(ppl1)}` }),
          el('dt', { text: 'Tax bill' }),
          el('dd', { text: `${dollars(bill0)} → ${dollars(bill1)}` })
        ),
        el('h3', { class: 'lesson-unk-h', text: "What we don't know" }),
        el('p', { class: 'lesson-unk', text: lesson.unknown })
      );

      const acts = el('div', { class: 'acts lesson-end-acts' });
      if (lesson.link) {
        acts.append(
          el('a', {
            class: 'k',
            href: lesson.link,
            target: '_blank',
            rel: 'noopener',
            text: lesson.linkLabel || 'See the record',
          })
        );
      }
      acts.append(
        el('button', {
          type: 'button',
          class: 'k primary',
          id: 'lesson-more',
          text: 'More lessons',
          onclick: () => {
            quitLesson();
            openLessons();
          },
        }),
        el('button', {
          type: 'button',
          class: 'k',
          id: 'lesson-quit',
          text: 'Close',
          onclick: () => quitLesson(),
        })
      );
      lessonEl.append(acts);
    }

    lessonEl.hidden = false;
    notifyUi();
  }

  function notify(event, payload) {
    if (!activeLesson || activeLesson.finished) return;
    const step = activeLesson.lesson.steps[activeLesson.stepIdx];
    if (!step || !step.wait) return;
    const w = step.wait;

    if (w === 'open:bill' && event === 'open:bill') {
      advanceLessonStep();
    } else if (w === 'bill:change' && event === 'bill:change') {
      advanceLessonStep();
    } else if (w.startsWith('tap:') && event === 'tap') {
      const want = w.slice(4);
      const match =
        payload === want ||
        (want === 'school' && (payload === 'cityschool' || payload === 'countyschool')) ||
        (want === 'park' && (payload === 'park' || payload === 'statepark'));
      if (match) advanceLessonStep();
    } else if (w.startsWith('place:') && event === 'place') {
      const want = w.slice(6);
      const match =
        payload === want ||
        (want === 'school' && (payload === 'school' || payload === 'countySchool'));
      if (match) advanceLessonStep();
    } else if (w.startsWith('years:') && event === 'year') {
      const need = Number(w.slice(6)) || 1;
      const curYear = Number(payload);
      if (Number.isFinite(curYear) && curYear - activeLesson.stepStartYear >= need) {
        advanceLessonStep();
      }
    } else if (w === 'gov:county' && event === 'gov:county') {
      advanceLessonStep();
    } else if (w === 'tax:county' && event === 'tax:county') {
      advanceLessonStep();
    }
  }

  if (learnBtn) {
    learnBtn.addEventListener('click', () => {
      if (lessonsWrap && !lessonsWrap.hidden) closeLessons(true);
      else openLessons();
    });
  }
  if (lessonsWrap) {
    lessonsWrap.addEventListener('click', (e) => {
      if (e.target === lessonsWrap) closeLessons(true);
    });
  }

  function handleEscape() {
    if (infoEl && !infoEl.hidden) {
      closeInfo(true);
      return true;
    }
    if (billWrap && !billWrap.hidden) {
      closeBill(true);
      return true;
    }
    if (lessonsWrap && !lessonsWrap.hidden) {
      closeLessons(true);
      return true;
    }
    if (welcomeEl && !welcomeEl.hidden) {
      dismissWelcome(false);
      return true;
    }
    return false;
  }

  function advisorName(key) {
    return (learn.advisors && learn.advisors[key]) || 'Planning';
  }

  renderWelcome();

  return {
    tapKind: openInfo,
    tapLandmark(lm) {
      const k = landmarkToKind(lm);
      if (k) return openInfo(k, lm.name);
      return false;
    },
    tapWorld,
    dismissWelcome,
    notify,
    handleEscape,
    advisorName,
    closeInfo: () => closeInfo(false),
  };
}
