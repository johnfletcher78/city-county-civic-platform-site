export const BOARDS = [
  { id: 'tax', name: 'Lowest tax bill', best: 'low', unit: '$/year' },
  { id: 'money', name: 'Most money in', best: 'high', unit: '$/person' },
  { id: 'quality', name: 'Best quality of life', best: 'high', unit: 'points' },
  { id: 'rural', name: 'Quiet and rural', best: 'high', unit: 'acres' },
  { id: 'growth', name: 'Biggest growth', best: 'high', unit: 'people' },
  { id: 'tourism', name: 'Tourism town', best: 'high', unit: '$/year' },
];

export const CASE_WEIGHT = { low: 0, mid: 0.5, high: 1 };
export const pick = (r, w, good = r.good || 'high') => r.low + (r.high - r.low) * (good === 'high' ? w : 1 - w);
export const isNonNegative = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
export const loanFactor = (loan) => (loan.rate.v ? loan.rate.v / (1 - Math.pow(1 + loan.rate.v, -loan.years)) : 1 / loan.years);
export const landSnapshot = (queue) => queue.map(({ use, acres, left }) => ({ use, acres, built: acres - left }));

function validateMoves(D, T, moves) {
  if (!Array.isArray(moves)) throw new Error('Moves must be a list.');
  const lastYear = T.firstYear + T.years - 1;
  for (const m of moves) {
    if (!m || typeof m !== 'object') throw new Error('Each move must be an object.');
    if (!Number.isInteger(m.year) || m.year < T.firstYear || m.year > lastYear) {
      throw new Error(`Year ${m.year} is outside ${T.firstYear}-${lastYear}.`);
    }
    if (m.do === 'zone') {
      if (m.use === 'farm') throw new Error('Cannot zone land as farm; open land starts as farm.');
      if (!Object.hasOwn(D.uses, m.use)) throw new Error(`Unknown land use: ${m.use}.`);
      if (!isNonNegative(m.acres)) throw new Error(`Acres must be a non-negative number, got ${m.acres}.`);
    } else if (m.do === 'rate' || m.do === 'tourism') {
      if (!isNonNegative(m.value)) throw new Error(`Value must be a non-negative number, got ${m.value}.`);
    } else if (m.do === 'build') {
      if (!Object.hasOwn(T.steps, m.what)) throw new Error(`Unknown building step: ${m.what}.`);
    } else throw new Error(`Unknown move action: ${m.do}.`);
  }
}

function advanceBuildout(D, T, queue, built) {
  let homesLeft = T.homesPerYear.v;
  for (const parcel of queue) {
    const use = D.uses[parcel.use];
    const homesPerAcre = (use.homes ? use.homes.v : 0) * use.lotShare;
    let added = Math.min(parcel.left, parcel.acres / T.buildYears.v);
    if (homesPerAcre > 0) {
      added = Math.min(added, homesLeft / homesPerAcre);
      homesLeft -= added * homesPerAcre;
    }
    parcel.left -= added;
    built[parcel.use] += added;
  }
}

function applyYearMoves(T, moves, year, state) {
  const { limits } = T;
  for (const m of moves) {
    if (m.year !== year) continue;
    if (m.do === 'zone') {
      const acres = Math.min(m.acres, state.farm);
      state.farm -= acres;
      state.queue.push({ use: m.use, acres, left: acres });
    } else if (m.do === 'rate') state.rate = Math.min(limits.rateHigh, Math.max(limits.rateLow, m.value));
    else if (m.do === 'build') state.projects.push({ what: m.what, year });
    else if (m.do === 'tourism') state.tour = Math.min(limits.tourismMost, Math.max(0, m.value));
  }
}

function addBuiltLand(D, T, built, rate, weight, rates, shopRoom, totals) {
  const town = D.town;
  let rawShopSales = 0;
  for (const [useName, acres] of Object.entries(built)) {
    const use = D.uses[useName];
    if (use.salesTaxPerAcre) rawShopSales += pick(use.salesTaxPerAcre, weight, 'high') * use.lotShare * acres;
  }
  const shopFit = rawShopSales ? Math.min(1, shopRoom / rawShopSales) : 1;

  for (const [useName, acres] of Object.entries(built)) {
    const use = D.uses[useName];
    const lots = acres * use.lotShare;
    const homes = (use.homes ? use.homes.v : 0) * lots;
    const addedPeople = homes * town.peoplePerHome.v;
    const propTax = (use.value.v * use.taxed * lots * rate) / 100;
    const shopSales = use.salesTaxPerAcre ? pick(use.salesTaxPerAcre, weight, 'high') * lots * shopFit : 0;
    const salesTax = addedPeople * rates.salesPerPerson * pick(town.residentSalesShare, weight, 'high') + shopSales;

    totals.homes += homes;
    totals.people += addedPeople;
    totals.prop += propTax;
    totals.sales += salesTax;
    totals.other += addedPeople * rates.otherPerPerson;
    totals.spend += addedPeople * rates.personCost * pick(T.newPersonCostShare, weight);
    if (useName !== 'farm' && useName !== 'park') totals.spend += rates.streetPerLot * lots;
    if (use.upkeepPerAcre) totals.spend += pick(use.upkeepPerAcre, weight, 'low') * acres;
    if (useName === 'shops' || useName === 'industry') totals.spend += pick(D.businessCostShare, weight, 'low') * (propTax + salesTax);
  }
}

function applySteps(T, projects, year, people) {
  const loanYears = T.loan.years;
  const factor = loanFactor(T.loan);
  let spend = 0;
  let service = 1;
  for (const [stepName, step] of Object.entries(T.steps)) {
    let capacity = step.roomNow.v;
    for (const p of projects) {
      if (p.what !== stepName) continue;
      const age = year - p.year;
      if (age >= 1 && age <= loanYears) spend += step.cost.v * factor;
      if (age >= T.limits.waitYears) { spend += step.running.v; capacity += step.adds; }
    }
    service = Math.min(service, Math.min(1, capacity / people));
  }
  return { spend, service };
}

export function run(D, T, moves, caseName = 'mid') {
  if (!Object.hasOwn(CASE_WEIGHT, caseName)) throw new Error(`Unknown case: ${caseName}.`);
  validateMoves(D, T, moves);

  const weight = CASE_WEIGHT[caseName];
  const town = D.town;
  const rates = {
    personCost: (town.generalFund.v - town.streets.v) / town.people.v,
    streetPerLot: town.streets.v / town.builtAcres.v,
    otherPerPerson: (T.income.other.v / town.people.v) * pick(T.otherIncomeShare, weight),
    salesPerPerson: town.salesTax.v / town.people.v,
  };
  const startRate = town.cityRate.v;
  const farmTaxable = D.uses.farm.value.v * D.uses.farm.taxed;
  const shopRoom = pick(T.shopRoom, weight) * T.income.salesTax.v;
  const otherLocal = T.income.localTaxes.v - T.income.propertyTax.v - T.income.salesTax.v;
  const built = Object.fromEntries(Object.keys(D.uses).map((k) => [k, 0]));
  const state = { rate: startRate, farm: T.farmAcres.v, queue: [], projects: [], tour: 0 };
  let lastTour = 0;
  let savings = T.savings.v;
  const rows = [];

  for (let i = 0; i < T.years; i++) {
    const year = T.firstYear + i;
    if (i > 0) advanceBuildout(D, T, state.queue, built);
    applyYearMoves(T, moves, year, state);

    const drift = Math.pow(1 + pick(T.costDrift, weight), i);
    const totalBuilt = Object.values(built).reduce((sum, a) => sum + a, 0);
    const totals = {
      prop: (T.income.propertyTax.v * state.rate) / startRate - (totalBuilt * farmTaxable * state.rate) / 100,
      sales: T.income.salesTax.v * Math.pow(1 + pick(T.salesGrowth, weight), i),
      other: otherLocal + T.income.other.v * drift,
      spend: T.spending.v * drift,
      people: town.people.v, homes: 0,
    };
    addBuiltLand(D, T, built, state.rate, weight, rates, shopRoom, totals);

    const back = pick(T.tourismBack, weight);
    const visitorTax = back * Math.min(lastTour, 5e5) + (back / 2) * Math.max(0, lastTour - 5e5);
    lastTour = state.tour;
    const stepsResult = applySteps(T, state.projects, year, totals.people);
    totals.spend += state.tour + stepsResult.spend;

    const income = totals.prop + totals.sales + totals.other + visitorTax;
    const balance = income - totals.spend;
    savings += balance;
    const row = {
      year, people: totals.people, homes: totals.homes, rate: state.rate,
      homeBill: (T.homeValue.v * 0.25 * state.rate) / 100, propertyTax: totals.prop,
      income, spending: totals.spend, balance, savings,
      farmAcres: state.farm, parkAcres: built.park || 0, visitorTax, service: stepsResult.service,
    };
    Object.defineProperty(row, 'land', { value: landSnapshot(state.queue), enumerable: false, configurable: true });
    rows.push(row);
  }
  return rows;
}

const makeScore = (value, qualifies, why) => ({ value, qualifies, why: qualifies ? '' : why });

function failWhy(books, extraOk, bothMsg, extraMsg) {
  if (!books && !extraOk) return bothMsg;
  return !books ? 'Savings fell below zero during the 20 years.' : extraMsg;
}

export function scores(D, T, rows) {
  const first = rows[0];
  const last = rows[rows.length - 1];
  const startRate = D.town.cityRate.v;
  const startBill = (T.homeValue.v * 0.25 * startRate) / 100;
  const books = rows.every((r) => r.savings >= 0);
  const services = last.service >= 1;
  const billOk = last.homeBill <= startBill;
  const booksWhy = 'Savings fell below zero during the 20 years.';
  const serviceWhy = failWhy(books, services, 'Savings fell below zero and city services fell short.', 'City services fell short in the last year.');
  const tourismWhy = failWhy(books, billOk, 'Savings fell below zero and the home tax bill rose.', 'The home tax bill ended higher than it started.');

  const rateLift = last.rate > startRate ? last.propertyTax * (1 - startRate / last.rate) : 0;
  const avgService = rows.reduce((sum, r) => sum + r.service, 0) / rows.length;
  const parkPoints = Math.min(20, (last.parkAcres / last.people) * 1000);

  return {
    tax: makeScore(last.homeBill, services && books, serviceWhy),
    money: makeScore((last.income - rateLift) / last.people, books, booksWhy),
    quality: makeScore(100 * avgService + parkPoints, books, booksWhy),
    rural: makeScore(last.farmAcres, services && books, serviceWhy),
    growth: makeScore(last.people - first.people, services && books, serviceWhy),
    tourism: makeScore(last.visitorTax, billOk && books, tourismWhy),
  };
}
