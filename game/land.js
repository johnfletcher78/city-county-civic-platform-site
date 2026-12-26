function checkUse(D, use) {
  if (!D?.uses || !Object.hasOwn(D.uses, use)) throw new Error(`Unknown use: ${use}`);
  return D.uses[use];
}

function checkAcres(acres) {
  if (typeof acres !== 'number' || !Number.isFinite(acres) || acres < 0) {
    throw new Error(`Invalid acres: ${acres}`);
  }
}

function streetsCostFor(T, use, U, acres) {
  return use !== 'farm' && use !== 'park' ? (T.streets.v / T.builtAcres.v) * (acres * U.lotShare) : 0;
}

export function compare(D, use, acres, { inCity = true } = {}) {
  const U = checkUse(D, use);
  checkAcres(acres);
  const T = D.town;
  const lots = acres * U.lotShare;
  const taxable = U.value.v * U.taxed * lots;
  const homeInfo = U.homes && typeof U.homes === 'object' ? U.homes : null;
  const homes = homeInfo ? homeInfo.v * lots : 0;
  const homesReal = homeInfo ? homeInfo.real : true;
  const people = homes * T.peoplePerHome.v;
  const peopleReal = homesReal && T.peoplePerHome.real;
  const countyRate = inCity ? T.countyRateInCity : T.countyRateOutside;
  const countyProperty = (taxable * countyRate.v) / 100;

  if (!inCity) {
    return {
      homes, people, cityProperty: 0, countyProperty,
      salesTax: { low: 0, high: 0 }, otherIncome: 0, cost: { low: 0, high: 0 }, net: null,
      lines: [{
        kind: 'in', label: 'County property tax', low: countyProperty, high: countyProperty,
        real: U.lotShare === 1 && U.value.real && countyRate.real,
        source: U.lotShare !== 1 ? 'guess' : (U.value.real ? countyRate.s : U.value.s),
      }],
    };
  }

  const cityProperty = (taxable * T.cityRate.v) / 100;
  const salesPerPerson = T.salesTax.v / T.people.v;
  const resSalesLow = people * salesPerPerson * T.residentSalesShare.low;
  const resSalesHigh = people * salesPerPerson * T.residentSalesShare.high;
  const bizSalesLow = U.salesTaxPerAcre ? U.salesTaxPerAcre.low * lots : 0;
  const bizSalesHigh = U.salesTaxPerAcre ? U.salesTaxPerAcre.high * lots : 0;
  const salesTax = { low: resSalesLow + bizSalesLow, high: resSalesHigh + bizSalesHigh };
  const otherIncome = (people * (T.generalFund.v - T.localTaxes.v)) / T.people.v;

  const perPersonCost = (T.generalFund.v - T.streets.v) / T.people.v;
  const personCostLow = perPersonCost * T.newPersonCostShare.low * people;
  const personCostHigh = perPersonCost * T.newPersonCostShare.high * people;
  const streetsCost = streetsCostFor(T, use, U, acres);
  const upkeepLow = U.upkeepPerAcre ? U.upkeepPerAcre.low * acres : 0;
  const upkeepHigh = U.upkeepPerAcre ? U.upkeepPerAcre.high * acres : 0;
  const isBiz = use === 'shops' || use === 'industry';
  const bizCostLow = isBiz ? D.businessCostShare.low * (cityProperty + salesTax.low) : 0;
  const bizCostHigh = isBiz ? D.businessCostShare.high * (cityProperty + salesTax.high) : 0;

  const cost = {
    low: personCostLow + streetsCost + upkeepLow + bizCostLow,
    high: personCostHigh + streetsCost + upkeepHigh + bizCostHigh,
  };
  const net = {
    low: cityProperty + salesTax.low + otherIncome - cost.high,
    high: cityProperty + salesTax.high + otherIncome - cost.low,
  };

  const lines = [{
    kind: 'in', label: 'City property tax', low: cityProperty, high: cityProperty,
    real: U.lotShare === 1 && U.value.real && T.cityRate.real,
    source: U.lotShare !== 1 ? 'guess' : (U.value.real ? T.cityRate.s : U.value.s),
  }];
  const push = (kind, label, low, high, real, source) => {
    if (low !== 0 || high !== 0) lines.push({ kind, label, low, high, real, source });
  };
  push('in', 'Sales tax from residents', resSalesLow, resSalesHigh,
    peopleReal && T.salesTax.real && T.people.real && T.residentSalesShare.real, T.residentSalesShare.s);
  push('in', 'Sales tax from shops', bizSalesLow, bizSalesHigh,
    Boolean(U.salesTaxPerAcre?.real), U.salesTaxPerAcre?.s ?? 'guess');
  push('in', 'Other city income', otherIncome, otherIncome,
    peopleReal && T.generalFund.real && T.localTaxes.real && T.people.real, peopleReal ? T.generalFund.s : 'guess');
  push('out', 'City services for new residents', personCostLow, personCostHigh,
    peopleReal && T.generalFund.real && T.streets.real && T.people.real && T.newPersonCostShare.real, T.newPersonCostShare.s);
  push('out', 'Street upkeep', streetsCost, streetsCost,
    U.lotShare === 1 && T.streets.real && T.builtAcres.real,
    U.lotShare !== 1 ? 'guess' : T.streets.s);
  push('out', 'Park upkeep', upkeepLow, upkeepHigh, Boolean(U.upkeepPerAcre?.real), U.upkeepPerAcre?.s ?? 'guess');
  push('out', 'City services for businesses', bizCostLow, bizCostHigh,
    U.lotShare === 1 && D.businessCostShare.real && U.value.real && T.cityRate.real && (!U.salesTaxPerAcre || U.salesTaxPerAcre.real),
    D.businessCostShare.s);

  return { homes, people, cityProperty, countyProperty, salesTax, otherIncome, cost, net, lines };
}

export function farmSales(D, acres) {
  checkAcres(acres);
  return (D.farms.sales / D.farms.acres) * acres;
}

export function rollback(D, acres, { inCity = true } = {}) {
  checkAcres(acres);
  const { marketValue, farmValue, years } = D.rollback;
  const rate = inCity ? D.town.cityRate.v + D.town.countyRateInCity.v : D.town.countyRateOutside.v;
  return (((marketValue.v - farmValue.v) * 0.25 * rate) / 100) * years * acres;
}

export function pilot(D, yearlyTax) {
  const out = [];
  for (const [years, forgiven] of D.pilotExample.years) {
    for (let i = 0; i < years; i++) out.push(yearlyTax * (1 - forgiven));
  }
  return out;
}

export function cropSplit(D, crop) {
  const c = D?.crops && Object.hasOwn(D.crops, crop) ? D.crops[crop] : null;
  if (!c?.us) return null;
  return c.us.map(([label, amount]) => ({ label, amount, pct: (amount / c.total) * 100 }));
}

export function breakEven(D, use, acres) {
  const U = checkUse(D, use);
  checkAcres(acres);
  if (!U.homes || typeof U.homes !== 'object' || U.homes.v === 0) return null;
  const T = D.town;
  const r = compare(D, use, acres, { inCity: true });
  if (r.people === 0) return null;
  const resMid = (T.residentSalesShare.low + T.residentSalesShare.high) / 2;
  const salesMid = r.people * (T.salesTax.v / T.people.v) * resMid;
  const streetsCost = streetsCostFor(T, use, U, acres);
  const perPersonCost = (T.generalFund.v - T.streets.v) / T.people.v;
  return (r.cityProperty + salesMid + r.otherIncome - streetsCost) / (perPersonCost * r.people);
}
