import { CASE_WEIGHT, pick, isNonNegative, loanFactor, landSnapshot, run } from './town.js';

function splitMoves(T, K, moves) {
  if (!Array.isArray(moves)) throw new Error('Moves must be a list.');
  const lastYear = T.firstYear + T.years - 1;
  const cityMoves = [];
  const countyMoves = [];

  for (const m of moves) {
    if (!m || typeof m !== 'object') throw new Error('Each move must be an object.');
    if (!Number.isInteger(m.year) || m.year < T.firstYear || m.year > lastYear) {
      const msg = Number.isInteger(m.year)
        ? `Year ${m.year} is outside ${T.firstYear}-${lastYear}.`
        : `Year must be a whole number from ${T.firstYear} to ${lastYear}.`;
      throw new Error(msg);
    }
    if (m.do === 'zone') {
      if (m.where !== undefined && m.where !== 'in' && m.where !== 'out') {
        throw new Error(`Zone place must be "in" or "out", not "${String(m.where)}".`);
      }
      if (m.where === 'out') {
        if (!Object.hasOwn(K.outsideUses, m.use)) {
          throw new Error(`Land outside the city cannot be zoned as "${String(m.use)}".`);
        }
        if (!isNonNegative(m.acres)) throw new Error('Acres must be a number of 0 or more.');
        countyMoves.push(m);
      } else {
        cityMoves.push(m);
      }
    } else if (m.do === 'countyRate') {
      if (!isNonNegative(m.value)) throw new Error('County tax rate must be a number of 0 or more.');
      countyMoves.push(m);
    } else if (m.do === 'build' && m.what === 'countySchool') {
      countyMoves.push(m);
    } else {
      cityMoves.push(m);
    }
  }
  return { cityMoves, countyMoves };
}

function cityUseSpec(D, useName) {
  const u = D.uses[useName];
  return {
    homesPerAcre: (u.homes ? u.homes.v : 0) * u.lotShare,
    taxablePerAcre: u.value.v * u.taxed * u.lotShare,
  };
}

function outsideUseSpec(D, K, useName) {
  const u = D.uses[useName];
  const o = K.outsideUses[useName];
  if (o.homes) {
    return { homesPerAcre: o.homes.v, taxablePerAcre: o.value.v * u.taxed };
  }
  return { homesPerAcre: 0, taxablePerAcre: u.value.v * u.taxed * u.lotShare };
}

function shopSalesPerAcre(D, useName, weight) {
  const u = D.uses[useName];
  return u.salesTaxPerAcre ? pick(u.salesTaxPerAcre, weight, 'high') * u.lotShare : 0;
}

function advanceOutsideBuildout(D, T, K, queue, built) {
  let homesLeft = K.homesPerYear.v;
  for (const parcel of queue) {
    const { homesPerAcre } = outsideUseSpec(D, K, parcel.use);
    let added = Math.min(parcel.left, parcel.acres / T.buildYears.v);
    if (homesPerAcre > 0) {
      added = Math.min(added, homesLeft / homesPerAcre);
      homesLeft -= added * homesPerAcre;
    }
    parcel.left -= added;
    built[parcel.use] = (built[parcel.use] || 0) + added;
  }
}

function applyCountyYearMoves(K, moves, year, state) {
  const { limits, rate } = K;
  for (const m of moves) {
    if (m.year !== year) continue;
    if (m.do === 'zone') {
      const acres = Math.min(m.acres, state.farm);
      state.farm -= acres;
      state.queue.push({ use: m.use, acres, left: acres });
    } else if (m.do === 'countyRate') {
      const clamped = Math.min(limits.rateHigh, Math.max(limits.rateLow, m.value));
      state.rateDelta = clamped - rate.uniform.v;
    } else if (m.do === 'build' && m.what === 'countySchool') {
      state.schools.push(year);
    }
  }
}

function builtByUse(land) {
  const totals = {};
  for (const parcel of land) {
    totals[parcel.use] = (totals[parcel.use] || 0) + parcel.built;
  }
  return totals;
}

function sumBuilt(built, specFn, shopFn, farmTaxable) {
  let homes = 0;
  let taxable = 0;
  let shopSales = 0;
  for (const [useName, acres] of Object.entries(built)) {
    const spec = specFn(useName);
    homes += spec.homesPerAcre * acres;
    taxable += (spec.taxablePerAcre - farmTaxable) * acres;
    shopSales += shopFn(useName) * acres;
  }
  return { homes, taxable, shopSales };
}

function businessServiceCost(built, specFn, shopFn, keptRate, collected, bizCostShare) {
  let spend = 0;
  for (const useName of ['shops', 'industry']) {
    const acres = built[useName] || 0;
    if (!acres) continue;
    const propTax = (specFn(useName).taxablePerAcre * keptRate * collected) / 100;
    spend += bizCostShare * acres * (propTax + shopFn(useName));
  }
  return spend;
}

function applyCountySchools(T, K, schoolYears, year, students) {
  const loanYears = T.loan.years;
  const factor = loanFactor(T.loan);
  const school = K.school;
  let spend = 0;
  let capacity = school.roomNow.v;

  for (const startYear of schoolYears) {
    const age = year - startYear;
    if (age >= 1 && age <= loanYears) spend += school.cost.v * factor;
    if (age >= T.limits.waitYears) {
      spend += school.running.v;
      capacity += school.adds;
    }
  }
  return { spend, room: Math.min(1, capacity / students) };
}

export function runBoth(D, T, K, moves, caseName = 'mid') {
  if (!Object.hasOwn(CASE_WEIGHT, caseName)) throw new Error(`Unknown case: ${caseName}.`);
  const { cityMoves, countyMoves } = splitMoves(T, K, moves);
  const cityRows = run(D, T, cityMoves, caseName);

  const weight = CASE_WEIGHT[caseName];
  const town = D.town;
  const ppl = K.people;
  const S = K.schools;
  const R = K.rate;

  const rates = {
    highPerPerson: S.high.v / (ppl.outside.v + ppl.city.v),
    youngPerOutside: S.youngOutside.v / ppl.outside.v,
    citySalesPerPerson: town.salesTax.v / town.people.v,
    countySalesPerPerson: K.salesTax.v / ppl.all.v,
    cityPersonCost: (town.generalFund.v - town.streets.v) / town.people.v,
    countyServicePerPerson: K.services.all.v / ppl.all.v,
    trashPerOutside: K.services.trash.v / ppl.outside.v,
    otherIncomePerPerson: K.otherIncome.v / ppl.all.v,
  };

  const picked = {
    resSalesShare: pick(town.residentSalesShare, weight, 'high'),
    newPersonShare: pick(T.newPersonCostShare, weight),
    shopInTown: pick(K.shopInTown, weight),
    cityCostOutside: pick(K.cityCostOutside, weight),
    otherIncomeShare: pick(K.otherIncomeShare, weight),
    salesGrowth: pick(T.salesGrowth, weight),
    costDrift: pick(T.costDrift, weight),
    gapRepeats: pick(K.gapRepeats, weight),
    bizCostShare: pick(D.businessCostShare, weight, 'low'),
    parkUpkeep: pick(D.uses.park.upkeepPerAcre, weight, 'low'),
  };

  const schoolRate = R.schools.v;
  const countySchoolShare = K.schoolShare.county.v;
  const manchesterSchoolShare = K.schoolShare.manchester.v;
  const keptSchoolShift = -schoolRate + schoolRate * countySchoolShare;
  const gap = K.spending.v - K.income.v;
  const homeTaxable = (T.homeValue.v * 0.25) / 100;
  const farmTaxable = D.uses.farm.value.v * D.uses.farm.taxed;
  const shopRoom = pick(T.shopRoom, weight) * T.income.salesTax.v;
  const bonds = K.bonds.v;
  const startStudents = S.high.v + S.youngOutside.v;

  const citySpec = (k) => cityUseSpec(D, k);
  const outSpec = (k) => outsideUseSpec(D, K, k);
  const shop = (k) => shopSalesPerAcre(D, k, weight);

  const outsideBuilt = {};
  const state = { farm: K.farmAcres.outside.v, queue: [], rateDelta: 0, schools: [] };
  let cityExtra = 0;
  let countySavings = K.savings.v;
  let prevKids = 0;
  const rows = [];

  for (let i = 0; i < T.years; i++) {
    const c = cityRows[i];
    const year = c.year;
    if (i > 0) advanceOutsideBuildout(D, T, K, state.queue, outsideBuilt);
    applyCountyYearMoves(K, countyMoves, year, state);

    const cityBuilt = builtByUse(c.land);
    const inTotals = sumBuilt(cityBuilt, citySpec, shop, farmTaxable);
    const outTotals = sumBuilt(outsideBuilt, outSpec, shop, farmTaxable);

    const inShopSales = Math.min(inTotals.shopSales, shopRoom);
    const outShopSales = Math.min(outTotals.shopSales, shopRoom - inShopSales);
    const inShopFit = inTotals.shopSales ? inShopSales / inTotals.shopSales : 1;
    const outShopFit = outTotals.shopSales ? outShopSales / outTotals.shopSales : 1;

    const addedCityPeople = c.people - town.people.v;
    const addedOutsidePeople = outTotals.homes * town.peoplePerHome.v;
    const addedAllPeople = addedCityPeople + addedOutsidePeople;
    const peopleOutside = ppl.outside.v + addedOutsidePeople;

    const cityIn = addedOutsidePeople * rates.citySalesPerPerson * picked.resSalesShare * picked.shopInTown;
    const cityOut = addedOutsidePeople * rates.cityPersonCost * picked.cityCostOutside;
    const fromCountry = cityIn - cityOut;
    cityExtra += fromCountry;

    const propTax = (K.collected / 100) * (
      inTotals.taxable * (R.inCity.v + keptSchoolShift)
      + outTotals.taxable * (R.outside.v + keptSchoolShift)
      + (K.taxable.v + inTotals.taxable + outTotals.taxable) * state.rateDelta
    );
    const kids = addedCityPeople * rates.highPerPerson
      + addedOutsidePeople * (rates.highPerPerson + rates.youngPerOutside);
    const salesTax = addedAllPeople * rates.countySalesPerPerson * picked.resSalesShare
      + inShopSales * countySchoolShare
      + outShopSales * (1 + countySchoolShare);
    const newIncome = propTax + salesTax
      + prevKids * S.each.v * S.statePart.v
      + addedAllPeople * rates.otherIncomePerPerson * picked.otherIncomeShare;

    const salesLift = K.salesTax.v * (Math.pow(1 + picked.salesGrowth, i) - 1);
    const drift = Math.pow(1 + picked.costDrift, i);
    const countyIncome = K.income.v + newIncome + salesLift
      + (K.stateSchoolMoney.v + K.otherIncome.v) * (drift - 1);

    const baseSpending = K.spending.v - bonds[0] - (i === 0 ? 0 : gap * (1 - picked.gapRepeats));
    let countySpend = baseSpending * drift + bonds[i]
      + kids * S.each.v
      + addedAllPeople * rates.countyServicePerPerson * picked.newPersonShare
      + addedOutsidePeople * rates.trashPerOutside * picked.newPersonShare;

    countySpend += businessServiceCost(
      cityBuilt, citySpec, (k) => shop(k) * inShopFit * countySchoolShare,
      R.inCity.v + state.rateDelta + keptSchoolShift, K.collected, picked.bizCostShare,
    );
    countySpend += businessServiceCost(
      outsideBuilt, outSpec, (k) => shop(k) * outShopFit * (1 + countySchoolShare),
      R.outside.v + state.rateDelta + keptSchoolShift, K.collected, picked.bizCostShare,
    );
    countySpend += picked.parkUpkeep * (outsideBuilt.park || 0);

    const schoolStep = applyCountySchools(T, K, state.schools, year, startStudents + kids);
    countySpend += schoolStep.spend;

    const countyBalance = countyIncome - countySpend;
    countySavings += countyBalance;
    prevKids = kids;
    const manchesterSchools = (K.collected / 100) * schoolRate * manchesterSchoolShare
      * (inTotals.taxable + outTotals.taxable)
      + (inShopSales + outShopSales) * manchesterSchoolShare;

    rows.push({
      year,
      city: {
        ...c,
        income: c.income + cityIn,
        spending: c.spending + cityOut,
        balance: c.balance + fromCountry,
        savings: c.savings + cityExtra,
        fromCountry,
        land: c.land,
      },
      county: {
        income: countyIncome,
        spending: countySpend,
        balance: countyBalance,
        savings: countySavings,
        people: peopleOutside,
        homes: outTotals.homes,
        farmAcres: state.farm,
        room: schoolStep.room,
        manchesterSchools,
        land: landSnapshot(state.queue),
      },
      billInCity: c.homeBill + homeTaxable * (R.inCity.v + state.rateDelta),
      billOutside: homeTaxable * (R.outside.v + state.rateDelta),
    });
  }
  return rows;
}
