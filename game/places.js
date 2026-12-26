function parseFieldId(id) {
  if (typeof id !== 'string') return null;
  const m = /^([tc])(0|[1-9]\d*)$/.exec(id);
  if (!m) return null;
  return { prefix: m[1], index: Number(m[2]) };
}

function buildField(map, prefix, index) {
  const isCity = prefix === 't';
  const group = isCity ? map.city : map.county;
  if (!group || !Array.isArray(group.fields) || index < 0 || index >= group.fields.length) {
    return null;
  }
  const raw = group.fields[index];
  const cells = [];
  let sx = 0;
  let sz = 0;
  for (let i = 0; i < raw.c.length; i += 2) {
    const x = raw.c[i];
    const z = raw.c[i + 1];
    cells.push([x, z]);
    sx += x;
    sz += z;
  }
  const n = cells.length;
  return {
    id: prefix + index,
    map: isCity ? 'town' : 'county',
    where: isCity && raw.city ? 'in' : 'out',
    acre: group.acre,
    acres: n * group.acre,
    cells,
    mid: n > 0 ? [sx / n, sz / n] : [0, 0],
  };
}

export function fieldInfo(map, id) {
  const parsed = parseFieldId(id);
  if (!parsed) return null;
  const f = buildField(map, parsed.prefix, parsed.index);
  if (!f) return null;
  return {
    id: f.id,
    map: f.map,
    where: f.where,
    acres: f.acres,
    cells: f.cells,
    mid: f.mid,
  };
}

function makePools(map) {
  const inPool = [];
  const outPool = [];
  const byId = new Map();

  for (let i = 0; i < map.city.fields.length; i++) {
    const f = buildField(map, 't', i);
    f.next = 0;
    byId.set(f.id, f);
    if (f.where === 'in') inPool.push(f);
    else outPool.push(f);
  }
  for (let i = 0; i < map.county.fields.length; i++) {
    const f = buildField(map, 'c', i);
    f.next = 0;
    byId.set(f.id, f);
    outPool.push(f);
  }
  return { in: inPool, out: outPool, byId };
}

function firstFree(pool, mapName) {
  for (const f of pool) {
    if (f.next < f.cells.length && (!mapName || f.map === mapName)) return f;
  }
  return null;
}

function nextField(pool, current) {
  let best = null;
  let bestD2 = Infinity;
  const [mx, mz] = current.mid;
  for (const f of pool) {
    if (f.map !== current.map || f.next >= f.cells.length) continue;
    const dx = f.mid[0] - mx;
    const dz = f.mid[1] - mz;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      best = f;
    }
  }
  if (best) return best;
  const otherMap = current.map === 'town' ? 'county' : 'town';
  return firstFree(pool, otherMap);
}

export function landOn(map, moves, landIn, landOut, year) {
  const pools = makePools(map);
  const zoned = [];
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    if (m && m.do === 'zone' && m.year <= year) {
      zoned.push({ m, move: i });
    }
  }
  zoned.sort((a, b) => (a.m.year - b.m.year) || (a.move - b.move));

  let inIdx = 0;
  let outIdx = 0;
  const result = [];

  for (const { m, move } of zoned) {
    const where = m.where === 'out' ? 'out' : 'in';
    const land = where === 'out' ? landOut[outIdx++] : landIn[inIdx++];
    if (!land || !(land.acres > 0)) continue;

    const pool = pools[where];
    const picked = typeof m.at === 'string' ? pools.byId.get(m.at) : null;
    let field = (picked && picked.where === where && picked.next < picked.cells.length)
      ? picked
      : firstFree(pool, null);

    if (!field) continue;

    const target = land.acres;
    const taken = [];
    let acres = 0;

    while (field) {
      if (taken.length > 0 && target - acres <= field.acre / 2) break;
      const [x, z] = field.cells[field.next++];
      taken.push({ map: field.map, field: field.id, x, z, built: false });
      acres += field.acre;
      if (field.next >= field.cells.length) {
        field = nextField(pool, field);
      }
    }

    if (taken.length === 0) continue;

    const builtCount = Math.round(taken.length * land.built / target);
    for (let i = 0; i < builtCount && i < taken.length; i++) {
      taken[i].built = true;
    }

    result.push({
      move,
      use: m.use,
      where,
      year: m.year,
      acres: target,
      cells: taken,
    });
  }

  return result;
}

export function placeSteps(map, moves, year) {
  const byKind = new Map();
  const pub = map.city && Array.isArray(map.city.public) ? map.city.public : [];
  for (let i = 0; i < pub.length; i++) {
    const k = pub[i].k;
    if (!byKind.has(k)) byKind.set(k, []);
    byKind.get(k).push(i);
  }

  const counts = new Map();
  const steps = [];
  for (const m of moves) {
    if (!m || m.do !== 'build' || m.year > year) continue;
    const slot = counts.get(m.what) || 0;
    counts.set(m.what, slot + 1);
    const list = m.what === 'countySchool' ? null : byKind.get(m.what);
    const near = list && list.length > 0 ? list[slot % list.length] : null;
    steps.push({
      what: m.what,
      year: m.year,
      open: year - m.year >= 2,
      near,
      slot,
    });
  }
  return steps;
}
