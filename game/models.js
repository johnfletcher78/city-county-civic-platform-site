// Kenney source colours are sRGB bytes. Three's vertex colours are linear RGB.
function unpack(encoded, Type) {
  const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
  return new Type(bytes.buffer);
}

function readModel(T, entry, units, linear) {
  const geometry = new T.BufferGeometry();
  const position = Float32Array.from(unpack(entry.position, Int16Array), v => v / units);
  const normal = Float32Array.from(unpack(entry.normal, Int8Array), v => v / 127);
  const color = unpack(entry.color, Uint8Array);
  geometry.setAttribute('position', new T.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new T.BufferAttribute(normal, 3));
  geometry.normalizeNormals();
  geometry.setAttribute('color', new T.BufferAttribute(Float32Array.from(color, v => linear[v]), 3));
  geometry.setIndex(new T.BufferAttribute(unpack(entry.index, Uint16Array), 1));
  geometry.name = entry.name;
  geometry.userData.source = entry.source;
  return geometry;
}

// Collect coloured primitives into a single indexed mesh with no materials or UVs.
function parts(T) {
  const positions = [], normals = [], colors = [], indices = [];
  function add(shape, color) {
    const rgb = new T.Color(color);
    const {position, normal} = shape.attributes;
    const offset = positions.length / 3;
    for (let i = 0; i < position.count; i++) {
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      colors.push(rgb.r, rgb.g, rgb.b);
    }
    const count = shape.index ? shape.index.count : position.count;
    for (let i = 0; i < count; i++) indices.push(offset + (shape.index ? shape.index.getX(i) : i));
    shape.dispose();
  }
  function box(x, bottom, z, w, h, d, c, yaw = 0) {
    add(new T.BoxGeometry(w, h, d).rotateY(yaw).translate(x, bottom + h / 2, z), c);
  }
  function cylinder(x, bottom, z, top, base, h, sides, c) {
    add(new T.CylinderGeometry(top, base, h, sides).translate(x, bottom + h / 2, z), c);
  }
  // Ridge runs along local Z. The front gable is visible from +Z.
  function gable(x, bottom, z, w, h, d, c, yaw = 0) {
    const section = new T.Shape();
    section.moveTo(-w / 2, 0);
    section.lineTo(w / 2, 0);
    section.lineTo(0, h);
    section.closePath();
    const roof = new T.ExtrudeGeometry(section, {depth: d, bevelEnabled: false});
    add(roof.translate(0, 0, -d / 2).rotateY(yaw).translate(x, bottom, z), c);
  }
  function quad(a, b, c, d, color) {
    const face = new T.BufferGeometry();
    face.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
    face.setIndex([0, 1, 2, 0, 2, 3]);
    face.computeVertexNormals();
    add(face, color);
  }
  function finish() {
    const g = new T.BufferGeometry();
    for (const [key, values] of [['position', positions], ['normal', normals], ['color', colors]]) {
      g.setAttribute(key, new T.Float32BufferAttribute(values, 3));
    }
    g.setIndex(indices);
    return g;
  }
  return {add, box, cylinder, gable, quad, finish};
}

const brick = '#b5684d', stone = '#d2c3a5', ivory = '#f5ebd0';
const slate = '#515e60', glass = '#46677a', blue = '#386485', timber = '#74513c';

// Civic and small buildings are authored in metres, with their front toward +Z.
function handmade(T, kind) {
  const {add, box, cylinder, gable, finish} = parts(T);
  function windows(xs, bottom, front, w = 1.8, h = 2) {
    for (const x of xs) {
      box(x, bottom, front, w + 0.35, h + 0.35, 0.28, ivory);
      box(x, bottom + 0.20, front + 0.15, w, h, 0.12, glass);
    }
  }
  function flag(x, z, height) {
    cylinder(x, 0, z, 0.13, 0.18, height, 8, stone);
    for (let i = 0; i < 5; i++) {
      box(x + 1.8, height - 2 + i * 0.36, z, 3.6, 0.36, 0.12, i % 2 ? ivory : '#ad4f41');
    }
    box(x + 0.76, height - 1.28, z, 1.52, 1.08, 0.18, blue);
  }
  function clock(y, z, yaw, radius = 1.42, depthOff = 2.02) {
    function face(shape, color, x, dy, depth) {
      add(shape.translate(x, dy, depth).rotateY(yaw).translate(0, y, z), color);
    }
    const rIn = radius * 0.84;
    face(new T.CylinderGeometry(radius, radius, 0.28, 16).rotateX(Math.PI / 2), '#26211c', 0, 0, depthOff);
    face(new T.CylinderGeometry(rIn, rIn, 0.28, 16).rotateX(Math.PI / 2), '#faf6ea', 0, 0, depthOff + 0.16);
    face(new T.BoxGeometry(radius * 0.16, radius * 0.68, 0.16), '#26211c', 0, radius * 0.26, depthOff + 0.32);
    face(new T.BoxGeometry(radius * 0.54, radius * 0.16, 0.16), '#26211c', radius * 0.2, 0, depthOff + 0.32);
  }
  switch (kind) {
    case 'courthouse': {
      const chBrick = '#a83e30';
      const chWhite = '#f7f2e4';
      const chSlate = '#465054';
      // Wide stone plinth & steps
      box(0, 0, 0, 32, 1.4, 24, stone);
      // Tall two-storey red brick main body
      box(0, 1.4, 0, 30, 12.2, 22, chBrick);
      // Horizontal stone belt course between storeys
      box(0, 7.2, 0, 30.5, 0.5, 22.5, chWhite);
      // Two rows of windows on +Z front (flanking portico)
      for (const wy of [2.6, 8.4]) {
        windows([-11.6, -8.2, 8.2, 11.6], wy, 11, 2.0, 3.2);
      }
      // Two rows of windows on +X side facade (camera-facing)
      for (const wy of [2.6, 8.4]) {
        for (const wz of [-7.6, -4.4, 4.4, 7.6]) {
          box(15.0, wy, wz, 0.3, 3.55, 2.35, chWhite);
          box(15.16, wy + 0.2, wz, 0.14, 3.15, 1.95, glass);
        }
      }
      // Grand entry doors on +Z
      box(0, 1.4, 11, 4.2, 5.4, 0.6, timber);
      // Heavy white cornice & dark slate roof
      box(0, 13.6, 0, 31.6, 0.9, 23.6, chWhite);
      gable(0, 14.5, 0, 23.6, 4.4, 31.6, chSlate, Math.PI / 2);
      // Front (+Z) portico: steps, 6 tall white columns, entablature & pediment
      box(0, 0, 12.8, 15.2, 0.7, 5.4, stone);
      box(0, 0.7, 12.6, 14.4, 0.7, 4.4, chWhite);
      for (const x of [-6.0, -3.6, -1.2, 1.2, 3.6, 6.0]) {
        cylinder(x, 1.4, 14.1, 0.56, 0.68, 10.6, 10, chWhite);
        box(x, 12.0, 14.1, 1.5, 0.6, 1.5, stone);
      }
      box(0, 12.6, 12.7, 15.2, 1.1, 4.8, chWhite);
      gable(0, 13.7, 12.7, 15.6, 3.6, 5.0, chWhite);
      // Right (+X) portico: 4 tall white columns & pediment (facing isometric camera)
      box(16.6, 0, 0, 4.6, 1.4, 12.4, stone);
      for (const z of [-4.4, -1.5, 1.5, 4.4]) {
        cylinder(17.7, 1.4, z, 0.54, 0.66, 10.6, 10, chWhite);
        box(17.7, 12.0, z, 1.45, 0.6, 1.45, stone);
      }
      box(16.6, 12.6, 0, 4.4, 1.1, 12.4, chWhite);
      gable(16.6, 13.7, 0, 12.8, 3.2, 4.6, chWhite, Math.PI / 2);
      // High white clock tower rising proudly above the roof
      box(0, 16.5, 0, 7.6, 3.0, 7.6, chBrick);
      box(0, 19.5, 0, 8.2, 0.8, 8.2, chWhite);
      // Tall white belfry stage
      box(0, 20.3, 0, 6.8, 4.2, 6.8, chWhite);
      for (const s of [-1, 1]) {
        box(0, 21.1, s * 3.45, 2.4, 2.5, 0.25, chSlate);
        box(s * 3.45, 21.1, 0, 0.25, 2.5, 2.4, chSlate);
      }
      box(0, 24.5, 0, 7.4, 0.7, 7.4, chWhite);
      // Tall white clock stage with large high-contrast clocks on all 4 sides
      box(0, 25.2, 0, 6.2, 5.4, 6.2, chWhite);
      for (let i = 0; i < 4; i++) clock(27.9, 0, i * Math.PI / 2, 2.05, 3.12);
      box(0, 30.6, 0, 7.0, 0.8, 7.0, chWhite);
      // Steep dark slate cupola spire + gold finial
      add(new T.ConeGeometry(4.6, 6.8, 4).rotateY(Math.PI / 4).translate(0, 34.8, 0), chSlate);
      cylinder(0, 38.0, 0, 0, 0.24, 2.4, 6, '#d6ac52');
      break;
    }
    case 'city-hall':
      box(0, 0, 0, 29, 0.8, 15, stone);
      box(0, 0.8, 0, 28, 7.5, 14, '#c59973');
      box(0, 8.3, 0, 29.2, 0.65, 15.2, ivory);
      gable(0, 8.95, 0, 15, 3.1, 29, '#61736c', Math.PI / 2);
      windows([-11,-7,7,11], 2.1, 7, 2.5, 3.3);
      box(0, 0.8, 7.3, 8.5, 6, 2.2, ivory);
      box(0, 0.8, 8.45, 3.4, 4.4, 0.25, glass);
      gable(0, 6.8, 7.35, 9.6, 2.1, 3.4, '#61736c');
      flag(10, 10, 12);
      break;
    case 'school':
      box(0, 0, 0, 53, 5.4, 16, brick);
      box(0, 5.4, 0, 54.2, 0.75, 17.1, slate);
      windows([-23,-18,-13,-8,8,13,18,23], 1.6, 8, 3.9, 2.1);
      box(0, 0, 8.9, 10, 6.7, 5.4, '#d8b77e');
      box(0, 0, 11.65, 4.6, 3.3, 0.3, glass);
      box(0, 3.65, 12.2, 8.4, 0.55, 3.8, ivory);
      box(0, 6.7, 8.9, 10.8, 0.45, 6.2, slate);
      for (const x of [-16,15]) box(x, 6.15, -3.7, 3.7, 1.1, 2.5, stone);
      flag(-8, 12, 10);
      break;
    case 'fire-station':
      box(0, 0, 0, 24, 6.9, 14, brick);
      box(0, 6.9, 0, 25, 0.65, 15, slate);
      for (const x of [-7,0]) {
        box(x, 0, 7.05, 6, 5.5, 0.45, ivory);
        box(x, 0, 7.35, 5.25, 4.95, 0.32, '#ae3e32');
        for (const dx of [-1.5,0,1.5]) box(x+dx, 3.05, 7.54, 1.12, 0.85, 0.18, glass);
      }
      box(7.7, 0, 3.1, 6.5, 10.1, 8.4, '#b05840');
      box(7.7, 10.1, 3.1, 7.4, 0.65, 9.3, ivory);
      windows([7.7], 6.8, 7.4, 3.1, 1.6);
      box(7.7, 0, 7.37, 2, 3.4, 0.36, timber);
      break;
    case 'hospital':
      box(0, 0, -1, 33, 12, 18, ivory);
      box(0, 12, -1, 34, 0.7, 19, slate);
      for (const y of [2,6.2,9.3]) windows([-13,-9,-5,3,7,11], y, 8, 2.6, 1.65);
      box(7.3, 0, 8, 14.8, 4.7, 8, '#91a6a1');
      box(7.3, 4.7, 8, 16, 0.65, 9.2, ivory);
      box(7.3, 0, 12.1, 4.9, 3.4, 0.3, glass);
      box(-6, 11.6, 3, 6.4, 5.1, 4.6, ivory);
      box(-6, 12.35, 5.4, 1.25, 3.55, 0.32, blue);
      box(-6, 13.5, 5.45, 3.55, 1.25, 0.32, blue);
      break;
    case 'church':
      box(0, 0, 0, 12, 6, 22, ivory);
      gable(0, 6, 0, 13.1, 4.9, 23, '#66534e');
      for (const z of [-7,-2,3,8]) box(6.04, 1.85, z, 0.25, 2.8, 1.25, glass);
      box(0, 0, 10.3, 5.1, 12.1, 5.6, ivory);
      box(0, 0, 13.12, 2.5, 3.7, 0.3, timber);
      box(0, 9, 13.14, 2.1, 2.15, 0.3, slate);
      box(2.6, 9, 10.3, 0.28, 2.15, 2.1, slate);
      box(0, 12.1, 10.3, 5.7, 0.65, 6, stone);
      add(new T.ConeGeometry(4, 8.1, 4).rotateY(Math.PI/4).translate(0,16.8,10.3), slate);
      box(0, 20.7, 10.3, 0.28, 2.1, 0.28, timber);
      box(0, 21.7, 10.3, 1.45, 0.28, 0.28, timber);
      break;
    case 'mobile':
      box(0, 0, 0, 16, 0.7, 4.3, slate);
      box(0, 0.7, 0, 17.6, 2.7, 4.6, '#d2d1b7');
      box(0, 3.4, 0, 18, 0.38, 4.95, ivory);
      box(0, 1.27, 0, 17.68, 0.36, 4.67, '#698c84');
      windows([-5.8,-2.3,5.4], 1.78, 2.32, 1.95, 0.95);
      box(1.7, 0.7, 2.35, 1.2, 2.25, 0.18, timber);
      box(1.7, 0, 2.73, 1.9, 0.36, 1.7, stone);
      break;
    case 'food':
      box(0, 0, 0, 20, 4.3, 11, '#f0ce99');
      box(0, 4.3, 0, 20.8, 0.65, 11.8, '#a44f39');
      windows([-7.1,-2.9,5.9], 1.05, 5.5, 3.4, 2.1);
      box(1.6, 0, 5.58, 1.6, 3, 0.24, glass);
      for (let i = 0; i < 11; i++) {
        add(new T.BoxGeometry(1.72, 0.35, 2.8).rotateX(0.17)
          .translate((i-5)*1.72, 3.65, 6.4), i % 2 ? ivory : '#b96047');
      }
      box(-4, 4.95, 1.7, 0.4, 1.4, 0.4, slate);
      box(-4, 6.2, 1.7, 5.4, 2.1, 0.6, '#53887a');
      break;
    case 'shed':
      box(0, 0, 0, 6.8, 3.1, 5, '#bb8962');
      gable(0, 3.1, 0, 7.5, 1.6, 5.8, slate);
      box(0, 0, 2.56, 2.65, 2.5, 0.2, timber);
      box(0, 0, 2.71, 0.12, 2.46, 0.12, stone);
      break;
  }
  const g = finish();
  g.computeBoundingBox();
  const mid = g.boundingBox.getCenter(new T.Vector3());
  g.translate(-mid.x, -g.boundingBox.min.y, -mid.z);
  return g.scale(1/45, 1/45, 1/45);
}

// points are absolute [map X, map Z]. Y=0 is the local river datum.
// Width includes both kerbs. Shared cross-sections keep bends watertight.
// Optional heights array gives per-point deck Y (relative to Y=0) so bridges meet sloped roads flush.
export function bridge({points, width = 0.23, clearance = 0.16, heights = null}, T = globalThis.THREE) {
  if (!Number.isFinite(width) || width <= 0) throw new RangeError('Bridge width must be positive');
  const line = [];
  const lineH = [];
  const baseDeck = Math.max(0.12, clearance);
  for (let pi = 0; pi < points.length; pi++) {
    const [x, z] = points[pi];
    if (!Number.isFinite(x) || !Number.isFinite(z)) throw new TypeError('Invalid bridge point');
    const last = line[line.length - 1];
    if (!last || Math.hypot(x - last.x, z - last.z) > 1e-6) {
      line.push({x, z});
      const h = Array.isArray(heights) && Number.isFinite(heights[pi]) ? heights[pi] : baseDeck;
      lineH.push(h);
    }
  }
  if (line.length < 2) throw new RangeError('Bridge needs two distinct points');
  const {box, quad, finish} = parts(T);
  const spans = line.slice(1).map((end, i) => {
    const dx = end.x - line[i].x, dz = end.z - line[i].z;
    const length = Math.hypot(dx, dz);
    return {length, nx: -dz / length, nz: dx / length, yaw: -Math.atan2(dz, dx)};
  });
  const sections = line.map(({x, z}, i) => {
    const a = spans[Math.max(0, i-1)], b = spans[Math.min(i, spans.length-1)];
    const divisor = Math.max(0.5, 1 + a.nx*b.nx + a.nz*b.nz);
    const nx = (a.nx + b.nx) / divisor, nz = (a.nz + b.nz) / divisor;
    const dY = lineH[i];
    return (offset, dy) => [x + nx*offset, dY + dy, z + nz*offset];
  });
  const half = width / 2, kerb = Math.min(0.022, width * 0.08);
  function strip(lo, hi, bottomOff, topOff, color, topColor = color) {
    for (let i = 0; i < spans.length; i++) {
      const a = sections[i], b = sections[i + 1];
      quad(a(hi,topOff), b(hi,topOff), b(lo,topOff), a(lo,topOff), topColor);
      quad(a(lo,bottomOff), b(lo,bottomOff), b(hi,bottomOff), a(hi,bottomOff), color);
      quad(a(hi,bottomOff), b(hi,bottomOff), b(hi,topOff), a(hi,topOff), color);
      quad(b(lo,bottomOff), a(lo,bottomOff), a(lo,topOff), b(lo,topOff), color);
    }
    const a = sections[0], b = sections[sections.length - 1];
    quad(a(lo,bottomOff), a(hi,bottomOff), a(hi,topOff), a(lo,topOff), color);
    quad(b(hi,bottomOff), b(lo,bottomOff), b(lo,topOff), b(hi,topOff), color);
  }
  strip(-half, half, -0.032, 0, '#9a968c', '#64676b');
  for (const side of [-1,1]) {
    const edge = side * (half - kerb / 2);
    strip(edge - kerb/2, edge + kerb/2, 0, 0.010, '#c8c6bd');
    strip(edge - kerb/3, edge + kerb/3, 0.038, 0.048, '#d0cdc2');
  }
  spans.forEach(({length, yaw}, i) => {
    const a = sections[i], b = sections[i+1];
    function at(offset, t) {
      const from = a(offset, 0), to = b(offset, 0);
      return [
        from[0] + (to[0]-from[0])*t,
        from[1] + (to[1]-from[1])*t,
        from[2] + (to[2]-from[2])*t,
      ];
    }
    const posts = Math.ceil(length / 0.18);
    for (let j = i ? 1 : 0; j <= posts; j++) {
      for (const side of [-1,1]) {
        const [x,y,z] = at(side*(half - kerb/2), j/posts);
        box(x, y + 0.010, z, kerb, 0.028, kerb*0.75, '#7a7d80', yaw);
      }
    }
    const dashes = Math.max(1, Math.round(length/0.18));
    for (let j = 0; j < dashes; j++) {
      const [x,y,z] = at(0, (j+0.5)/dashes);
      box(x, y + 0.001, z, length/dashes*0.48, 0.002, width*0.024, '#e6c866', yaw);
    }
    const bays = Math.max(2, Math.ceil(length / 1.15));
    for (let j = 1; j < bays; j++) {
      const [x,y,z] = at(0, j/bays);
      if (y > 0.08) {
        box(x, 0, z, 0.045, y - 0.055, width*0.52, '#9b9687', yaw);
        box(x, y - 0.055, z, 0.067, 0.024, width*0.88, stone, yaw);
      }
    }
  });
  const g = finish();
  g.name = 'Road bridge';
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

/**
 * list() returns kind keys. list(kind) returns its cached BufferGeometry variants.
 * get(kind, i=0) wraps integer indices. Clone before changing a shared geometry.
 * bridge({points, width}) returns fresh world-XZ geometry, for placement at water Y.
 */
export function makeModels(THREE, data) {
  const catalog = new Map();
  const swatch = new THREE.Color();
  const linear = Float32Array.from({length: 256}, (_, v) =>
    swatch.setRGB(v / 255, 0, 0, THREE.SRGBColorSpace).r);
  function register(kind, geometry) {
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    if (!catalog.has(kind)) catalog.set(kind, []);
    catalog.get(kind).push(geometry);
  }
  for (const entry of data.models) register(entry.kind, readModel(THREE, entry, data.unitsPerSquare, linear));
  const names = {
    mobile: 'Single-wide home', food: 'Striped-awning diner', shed: 'Garden shed',
    courthouse: 'Courthouse', 'city-hall': 'City hall', school: 'School',
    'fire-station': 'Fire station', hospital: 'Hospital', church: 'Church'
  };
  for (const [kind, name] of Object.entries(names)) {
    const model = handmade(THREE, kind);
    model.name = name;
    register(kind, model);
  }
  return {
    list(kind) { return kind === undefined ? [...catalog.keys()] : (catalog.get(kind) || []).slice(); },
    get(kind, i = 0) {
      const variants = catalog.get(kind);
      if (variants) return variants[((i % variants.length) + variants.length) % variants.length];
    },
    bridge: spec => bridge(spec, THREE)
  };
}
