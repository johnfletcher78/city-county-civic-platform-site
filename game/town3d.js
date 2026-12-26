// 3D Manchester & Coffee County view — pixel-locked isometric toon style
// Matches mockup/game/index.html look: toon ramp, bands, warm sun, 2-pass outline + 22-step color shader, pixel sprites.

const rnd = (i, j) => {
  const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const sm = (x, z) => {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const f = x - i;
  const g = z - j;
  const u = f * f * (3 - 2 * f);
  const v = g * g * (3 - 2 * g);
  return (rnd(i, j) * (1 - u) + rnd(i + 1, j) * u) * (1 - v)
    + (rnd(i, j + 1) * (1 - u) + rnd(i + 1, j + 1) * u) * v;
};

const pickc = (L, q) => L[Math.min(L.length - 1, Math.max(0, (q * L.length) | 0))];
const hexRgb = (c) => [1, 3, 5].map((k) => parseInt(c.substr(k, 2), 16));

const WALLS = ['#efe2c4', '#e2cfa6', '#d9d6c6', '#c9b48e', '#b9694c', '#dcd3b8'];
const ROOFS = ['#7b4636', '#5b5552', '#8a5a3c', '#4e5a5e', '#94503b'];
const BK = ['#5a3d2e', '#7f5a40'];
const PAL_G1 = ['#26382a', '#3c5732', '#567639', '#7a9843', '#a6bb58', ...BK];
const PAL_G2 = ['#2a3a26', '#455f30', '#648039', '#8ba247', '#b9c465', ...BK];
const PAL_G3 = ['#22342c', '#35503a', '#4c6d42', '#6b8b4b', '#93a95a', ...BK];
const PAL_AU = ['#4a2a20', '#7c4426', '#a9622f', '#cd8a3f', '#e6b45e', ...BK];
const PAL_CD = ['#1d2f2c', '#2c4839', '#3f6145', '#587b4e', '#7f9a5a', ...BK];
const PAL_GR = ['#4f6a30', '#64803a', '#86a047', '#b3bd62', '#f1e6b0', ...BK];
const PAL_RK = ['#4b4038', '#6d5e50', '#8d7c68', '#ad9b80', '#cdbd9d', ...BK];

const CE = 128;
const AC = 8;
const AR = 6;

const TOWN_ZOOMS = [2.7, 4.2, 6.4, 9.2, 15.0, 32.0];
const COUNTY_ZOOM_MULTS = [0.36, 0.62, 1.0];

function buildSpriteAtlas(pu, scaleMul = 1) {
  const at2 = document.createElement('canvas');
  at2.width = CE * AC;
  at2.height = CE * AR;
  const ag = at2.getContext('2d');
  const SP = [];

  function sprite(kind, w, h, seed, pal) {
    w = Math.max(3, Math.min(CE - 2, Math.round(w * scaleMul)));
    h = Math.max(2, Math.min(CE - 2, Math.round(h * scaleMul)));
    const n = SP.length;
    const P = pal.map(hexRgb);
    const px = new Int8Array(w * h).fill(-1);
    const f = (a, b) => rnd(a + seed * 13.7, b + seed * 5.3);
    const put = (x, y, c) => {
      x |= 0;
      y |= 0;
      if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = c;
    };
    const blob = (X, Y0, rx, ry, k) => {
      for (let y = Math.floor(Y0 - ry - 1); y <= Y0 + ry + 1; y++) {
        for (let x = Math.floor(X - rx - 1); x <= X + rx + 1; x++) {
          const u = (x + 0.5 - X) / rx;
          const v = (y + 0.5 - Y0) / ry;
          const a = Math.atan2(v, u);
          const e = 0.84 + 0.2 * f(Math.round(a * 3.2) + k * 9, k);
          const d = Math.hypot(u, v);
          if (d > e) continue;
          const l = -0.55 * u - 0.8 * v + (f(x >> 1, (y >> 1) + k) - 0.5) * 0.75;
          put(x, y, d > e - 0.17 && l < 0.1 ? 0 : l > 0.72 ? 4 : l > 0.3 ? 3 : l > -0.28 ? 2 : 1);
        }
      }
    };

    if (kind === 'oak') {
      const tw = Math.max(2, (w * 0.09) | 0);
      for (let y = (h * 0.62) | 0; y < h; y++) {
        for (let x = 0; x < tw + (y > h - 3 ? 2 : 0); x++) {
          put(w / 2 - tw / 2 + x - (y > h - 3 ? 1 : 0), y, x < tw * 0.4 ? 6 : 5);
        }
      }
      const C = [];
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * 6.28 + f(k, 1) * 0.7;
        C.push([
          w * 0.5 + Math.cos(a) * w * 0.25,
          h * 0.42 + Math.sin(a) * h * 0.17,
          w * (0.2 + 0.07 * f(k, 2)),
          h * (0.15 + 0.05 * f(k, 3)),
          k,
        ]);
      }
      C.push([w * 0.46, h * 0.36, w * 0.27, h * 0.2, 8], [w * 0.4, h * 0.24, w * 0.2, h * 0.14, 9]);
      C.sort((a, b) => b[1] - a[1]).reverse();
      for (const c of C) blob(...c);
    } else if (kind === 'cedar') {
      for (let y = h - 3; y < h; y++) {
        put(w / 2 - 1, y, 6);
        put(w / 2, y, 5);
      }
      const L = 5;
      for (let k = L - 1; k >= 0; k--) {
        const y0 = h * (0.02 + k * 0.17);
        const y1 = Math.min(h - 3, y0 + h * 0.3);
        const mw = w * (0.2 + (0.3 * (k + 1)) / L);
        for (let y = y0 | 0; y <= y1; y++) {
          const q = (y - y0) / (y1 - y0 || 1);
          const ww = mw * q * (0.85 + 0.3 * f(y, k));
          for (let x = -ww; x <= ww; x++) {
            const l = (-x / (ww + 1)) * 0.8 + 0.35 - q * 0.8 + (f(x | 0, y) - 0.5) * 0.7;
            put(w / 2 + x, y, q > 0.86 ? 0 : l > 0.55 ? 4 : l > 0.15 ? 3 : l > -0.3 ? 2 : 1);
          }
        }
      }
    } else if (kind === 'bush') {
      blob(w * 0.32, h * 0.6, w * 0.3, h * 0.38, 1);
      blob(w * 0.7, h * 0.62, w * 0.29, h * 0.36, 2);
      blob(w * 0.5, h * 0.42, w * 0.32, h * 0.4, 3);
    } else if (kind === 'rock') {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const u = ((x + 0.5) / w) * 2 - 1;
          const t = y / h;
          if (Math.abs(u) < 0.55 + 0.45 * Math.min(1, t * 2.2) - 0.12 * f(x, 2) && t > 0.12 * f(x >> 1, 1)) {
            put(x, y, t < 0.32 ? 4 : u < -0.1 ? 3 : f(x >> 1, y >> 1) > 0.7 ? 1 : 2);
          }
        }
      }
    } else {
      for (let k = 0; k < Math.max(3, w * 0.6); k++) {
        const x = f(k, 1) * w;
        const l = h * (0.5 + 0.5 * f(k, 2));
        for (let y = 0; y < l; y++) {
          put(x + (y > l * 0.6 ? (f(k, 3) > 0.5 ? 1 : -1) : 0), h - 1 - y, y < l * 0.35 ? 1 : y < l * 0.75 ? 2 : 3);
        }
        if (kind === 'flower' && k % 2) put(x, h - l - 1, 4);
      }
    }

    if (kind !== 'grass' && kind !== 'flower') {
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (px[y * w + x] > 0 && px[y * w + x] < 5) {
            const o = (a, b) => a < 0 || b < 0 || a >= w || b >= h || px[b * w + a] < 0;
            if (o(x + 1, y) || o(x, y + 1)) px[y * w + x] = 0;
            else if ((o(x - 1, y) || o(x, y - 1)) && px[y * w + x] < 3) px[y * w + x] = 1;
          }
        }
      }
    }

    const I = ag.createImageData(CE, CE);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const c = px[y * w + x];
        if (c < 0) continue;
        const o = (y * CE + x) * 4;
        I.data.set([...P[c], 255], o);
      }
    }
    ag.putImageData(I, (n % AC) * CE, ((n / AC) | 0) * CE);
    SP.push([n % AC, (n / AC) | 0, w, h]);
    return n;
  }

  const OAK = [];
  const CED = [];
  const BSH = [];
  const ROK = [];
  const GRS = [];
  for (let k = 0; k < 12; k++) {
    const z = [1.75, 2.1, 2.5][k % 3];
    OAK.push(sprite('oak', pu * z * 0.86, pu * z, k + 1, [PAL_G1, PAL_G2, PAL_G3, PAL_G1][k % 4]));
  }
  OAK.push(sprite('oak', pu * 1.7, pu * 2, 40, PAL_AU));
  for (let k = 0; k < 4; k++) CED.push(sprite('cedar', pu * (0.8 + 0.1 * k), pu * (1.8 + 0.25 * k), k + 20, PAL_CD));
  for (let k = 0; k < 4; k++) BSH.push(sprite('bush', pu * (0.6 + 0.12 * k), pu * (0.42 + 0.07 * k), k + 30, k % 2 ? PAL_G1 : PAL_G2));
  for (let k = 0; k < 3; k++) ROK.push(sprite('rock', pu * (0.3 + 0.14 * k), pu * (0.2 + 0.1 * k), k + 50, PAL_RK));
  for (let k = 0; k < 6; k++) GRS.push(sprite(k === 5 ? 'flower' : 'grass', pu * (0.22 + 0.05 * k), pu * (0.16 + 0.03 * k), k + 60, PAL_GR));

  return { canvas: at2, SP, OAK, CED, BSH, ROK, GRS };
}

export function createTown(canvas, { map, crops, onPick, onView, landmarks, lots, buildings, zones, models, bridges, places } = {}) {
  const THREE = window.THREE;
  if (!THREE) throw new Error('Three.js is not loaded.');
  if (!canvas) throw new Error('Canvas is required.');

  const wrap = canvas.parentElement;
  const placesEl = wrap ? wrap.querySelector('#places') : null;
  const viewCbs = [];
  if (typeof onView === 'function') viewCbs.push(onView);
  const COUNTY_BG = new THREE.Color('#8e9a78');

  // Test WebGL availability before creating renderer
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  R.setPixelRatio(1);
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFShadowMap;
  R.shadowMap.autoUpdate = false;

  const cropMap = new Map(Array.isArray(crops) ? crops : []);

  // Shared geometries
  const boxGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const ballGeo = new THREE.IcosahedronGeometry(0.5, 1);
  const coneGeo = new THREE.ConeGeometry(0.5, 1, 7).translate(0, 0.5, 0);
  const gabGeo = (() => {
    const s = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]);
    const q = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
    return q.translate(0, 0, -0.5);
  })();
  const cylGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
  cylGeo.rotateZ(Math.PI / 2);
  cylGeo.translate(0, 0.5, 0);

  const ramp = new THREE.DataTexture(new Uint8Array([142, 182, 224, 255]), 4, 1, THREE.RedFormat);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;

  const TM = { value: 0 };
  const toon = (c) => new THREE.MeshToonMaterial({ gradientMap: ramp, ...c });
  const bands = (m, f) => {
    m.onBeforeCompile = (h) => {
      h.uniforms.tm = TM;
      h.vertexShader = h.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 wp;varying vec3 wn;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
mat4 imx=mat4(1.);
#ifdef USE_INSTANCING
imx=instanceMatrix;
#endif
wp=(modelMatrix*imx*vec4(position,1.)).xyz;wn=normalize(mat3(imx)*(normal/vec3(dot(imx[0],imx[0]),dot(imx[1],imx[1]),dot(imx[2],imx[2]))));`
        );
      h.fragmentShader = h.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 wp;varying vec3 wn;uniform float tm;')
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + f);
    };
    m.customProgramCacheKey = () => f;
    return m;
  };

  const matBox = bands(toon({}), 'if(abs(wn.y)<.2){float q=fract(wp.y*9.);diffuseColor.rgb*=q<.3?.88:1.03;}');
  const matGab = bands(toon({}), 'float q=fract(wp.y*11.);if(abs(wn.y)>.05)diffuseColor.rgb*=q<.34?.78:1.06;');
  const matPlain = toon({});
  const matModel = toon({ vertexColors: true });
  const matCast = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const matNorm = new THREE.MeshNormalMaterial();
  const BG_COLOR = new THREE.Color('#9fc3cf');

  // Pixel-locked sizing state
  const M2 = 2;
  let DP = window.devicePixelRatio || 1;
  let PX = 2;
  let W = 320;
  let H = 200;
  let cw = 640;
  let ch = 400;
  let phone = false;

  // Post-processing targets
  let rtA = null;
  let rtB = null;
  const fsScene = new THREE.Scene();
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fsMat = new THREE.ShaderMaterial({
    uniforms: {
      c: { value: null },
      d: { value: null },
      n: { value: null },
      s: { value: new THREE.Vector2(1 / W, 1 / H) },
      eThr: { value: 0.42 },
      iThr: { value: 0.55 },
      cMode: { value: 0.0 },
    },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D c,d,n;uniform vec2 s;uniform float eThr,iThr,cMode;
float D(vec2 o){return texture2D(d,u+o*s).r*399.;}
vec3 G(vec2 o){return texture2D(n,u+o*s).rgb*2.-1.;}
void main(){
  vec4 kk=texture2D(c,u);vec3 k=kk.rgb;float sp=step(kk.a,.75);
  float z=D(vec2(0.)),e=0.,i=0.;vec3 m=G(vec2(0.));
  vec2 q[4];q[0]=vec2(1.,0.);q[1]=vec2(-1.,0.);q[2]=vec2(0.,1.);q[3]=vec2(0.,-1.);
  for(int j=0;j<4;j++){e=max(e,D(q[j])-z);if(j==0||j==3)i=max(i,1.-dot(m,G(q[j])));}
  float a=step(eThr,e)*(1.-sp),b=step(iThr,i)*(1.-a)*(1.-sp);
  if(cMode>.5){a=max(a,b);b=0.;k=mix(k,k*vec3(.44,.38,.36),a);}else{k=mix(k,k*vec3(.26,.2,.24),a);k=mix(k,k*1.22+.01,b);}
  k=pow(max(k,0.),vec3(1./2.2));k=floor(k*22.+.5)/22.;
  gl_FragColor=vec4(k,1.);
}`,
  });
  fsScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fsMat));

  function makeRT(w, h) {
    const r = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      type: THREE.HalfFloatType,
    });
    r.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
    return r;
  }

  // Shared outline overlay uniforms (screen-space constant pixel width)
  const outlineRes = { value: new THREE.Vector2(W, H) };
  const uStrongCoreHalf = { value: 1.0 };
  const uStrongEdgeHalf = { value: 2.0 };
  const uMarkCoreHalf = { value: 0.5 };
  const uMarkEdgeHalf = { value: 1.5 };

  function updateOutlineUniforms() {
    outlineRes.value.set(W, H);
    const strongCorePx = Math.max(3.5, 6 / PX);
    const strongEdgePx = Math.max(1.25, 2.5 / PX);
    uStrongCoreHalf.value = strongCorePx * 0.5;
    uStrongEdgeHalf.value = (strongCorePx + strongEdgePx * 2) * 0.5;
    const markCorePx = Math.max(1, Math.round(2 / PX));
    const markEdgePx = 1;
    uMarkCoreHalf.value = markCorePx * 0.5;
    uMarkEdgeHalf.value = (markCorePx + markEdgePx * 2) * 0.5;
  }

  function updateSize() {
    const hasWrap = wrap && wrap !== document.body && wrap !== document.documentElement;
    const rawW = (hasWrap && wrap.clientWidth) || canvas.clientWidth || window.innerWidth || 640;
    const rawH = (hasWrap && wrap.clientHeight) || canvas.clientHeight || window.innerHeight || 460;
    cw = Math.max(160, Math.min(2560, Math.round(rawW)));
    ch = Math.max(160, Math.min(1440, Math.round(rawH)));
    DP = window.devicePixelRatio || 1;
    phone = window.innerWidth < 700 || cw < 560;
    const basePx = phone ? 1.5 : ch > 900 ? 3 : 2;
    PX = Math.max(2, Math.round(DP * basePx)) / DP;
    W = Math.ceil(cw / PX) + M2 * 2;
    H = Math.ceil(ch / PX) + M2 * 2;
    R.setSize(W, H, false);
    Object.assign(canvas.style, {
      position: 'absolute',
      inset: 'auto',
      left: -M2 * PX + 'px',
      top: -M2 * PX + 'px',
      width: W * PX + 'px',
      height: H * PX + 'px',
    });
    if (rtA) rtA.dispose();
    if (rtB) rtB.dispose();
    rtA = makeRT(W, H);
    rtB = makeRT(W, H);
    fsMat.uniforms.c.value = rtA.texture;
    fsMat.uniforms.d.value = rtA.depthTexture;
    fsMat.uniforms.n.value = rtB.texture;
    fsMat.uniforms.s.value.set(1 / W, 1 / H);
    updateOutlineUniforms();
  }

  updateSize();

  // Helper to build instanced meshes from a batch dictionary
  const mt = new THREE.Matrix4();
  const qu = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const posV = new THREE.Vector3();
  const sclV = new THREE.Vector3();
  const cc = new THREE.Color();

  function makeBatch() {
    return { box: [], gab: [], cone: [], ball: [], cyl: [] };
  }

  function addInst(B, k, x, y, z, w, h, d, c, r = 0, animKey = null) {
    B[k].push([x, y, z, w, h, d, c, r, animKey]);
  }

  function addHouse(B, Yfn, x, z, t, q, scale = 1, animKey = null) {
    const y = Yfn(x, z) - 0.05 * scale;
    const s = (0.6 + 0.12 * t) * scale;
    const r = q > 0.5 ? 0 : Math.PI / 2;
    const c = pickc(WALLS, rnd(q * 99 + x * 0.1, 3 + z * 0.1));
    const f = pickc(ROOFS, rnd(q * 77 + z * 0.1, 5 + x * 0.1));
    const d = (a, b) => (r ? [x + b, z - a] : [x + a, z + b]);
    const bh = (0.4 + 0.08 * t) * scale;
    addInst(B, 'box', x, y, z, s, bh, s * 1.35, c, r, animKey);
    addInst(B, 'gab', x, y + bh, z, s + 0.16 * scale, 0.34 * scale, s * 1.35 + 0.14 * scale, f, r, animKey);
    if (scale >= 0.7) {
      let p = d(s * 0.5 + 0.1 * scale, 0.12 * scale);
      addInst(B, 'box', p[0], y, p[1], 0.2 * scale, 0.22 * scale, 0.42 * scale, '#8a7a62', r, animKey);
      p = d(-s * 0.22, -s * 0.3);
      addInst(B, 'box', p[0], y + 0.4 * scale, p[1], 0.1 * scale, 0.42 * scale, 0.1 * scale, '#8b4a39', r, animKey);
      p = d(s * 0.5 + 0.005, -0.2 * scale);
      addInst(B, 'box', p[0], y + 0.18 * scale, p[1], 0.03 * scale, 0.14 * scale, 0.14 * scale, '#4c6b78', r, animKey);
    }
  }

  function addBig(B, Yfn, x, z, k, t, scale = 1, animKey = null) {
    const y = Yfn(x, z) - 0.1 * scale;
    const h = ({ A: 1.35, S: 0.55, I: 0.75 }[k] + 0.25 * t) * scale;
    const w = (k === 'I' ? 1.45 : 1) * scale;
    const d = (k === 'I' ? 0.95 : 1) * scale;
    const c = k === 'A'
      ? pickc(['#b9694c', '#d8c49a', '#a85c45'], rnd(x, z))
      : k === 'I'
        ? '#b7bcb6'
        : pickc(['#e3dcc6', '#c98f63', '#d8d2bd'], rnd(x, z));
    const f = k === 'I' ? '#6c7a7e' : k === 'A' ? '#5b5552' : '#8a8478';
    addInst(B, 'box', x, y, z, w, h, d, c, 0, animKey);
    addInst(B, 'box', x, y + h, z, w + 0.05 * scale, 0.12 * scale, d + 0.05 * scale, f, 0, animKey);
    if (scale >= 0.7) {
      const n = k === 'A' ? 3 : 1;
      for (let q = 0; q < n; q++) {
        for (const a of [-0.28, 0, 0.28]) {
          addInst(B, 'box', x + w * 0.5 + 0.005, y + (0.22 + q * 0.42) * scale, z + a * scale, 0.03, 0.2 * scale, 0.15 * scale, '#40616f', 0, animKey);
          addInst(B, 'box', x + a * scale, y + (0.22 + q * 0.42) * scale, z + d * 0.5 + 0.005, 0.15 * scale, 0.2 * scale, 0.03, '#40616f', 0, animKey);
        }
      }
      if (k !== 'A' && rnd(z, x) > 0.6) {
        addInst(B, 'box', x + 0.1 * scale, y + h + 0.12 * scale, z - 0.1 * scale, 0.3 * scale, 0.18 * scale, 0.3 * scale, '#77736f', 0, animKey);
      }
    }
  }

  const WALLS_OLD = ['#e6dfd0', '#dbd5c7', '#cfc9bc', '#d8d4c8', '#c7c1b4'];
  const ROOFS_OLD = ['#56524e', '#665c54', '#4c5254', '#6e5144'];
  const WALLS_MID = ['#c98362', '#dfc99f', '#d6ba8a', '#b9694c', '#e2d5b7'];
  const ROOFS_MID = ['#7b4636', '#5b5552', '#8a5a3c', '#6b5344'];
  const WALLS_NEW = ['#efe2c4', '#c8d2bf', '#b8c6cc', '#e4c89e', '#d89d7c', '#f0eadc'];
  const ROOFS_NEW = ['#4e5a5e', '#7b4636', '#5b5552', '#8a5a3c', '#94503b'];

  function addLotBuilding(B, Yfn, x, z, kind, decade, acres, w, d, seed) {
    const y = Yfn(x, z) - 0.04;
    const ac = Math.max(0.05, Number(acres) || 0.3);
    const sz = Math.min(w, d);
    const big = Math.max(w, d);

    if (kind === 'house') {
      const dec = Number(decade) || 1970;
      const wPal = dec <= 1950 ? WALLS_OLD : dec <= 1980 ? WALLS_MID : WALLS_NEW;
      const rPal = dec <= 1950 ? ROOFS_OLD : dec <= 1980 ? ROOFS_MID : ROOFS_NEW;
      const c = pickc(wPal, rnd(seed * 99 + x * 0.3, 3 + z * 0.3));
      const f = pickc(rPal, rnd(seed * 77 + z * 0.3, 5 + x * 0.3));
      const rot = w >= d ? Math.PI / 2 : 0;
      const bw = rot ? d : w;
      const bd = rot ? w : d;
      const bh = Math.max(0.22, Math.min(0.44, 0.24 + sz * 0.28));
      const rh = Math.max(0.15, Math.min(0.32, bh * 0.7));
      addInst(B, 'box', x, y, z, bw, bh, bd, c, rot);
      addInst(B, 'gab', x, y + bh, z, bw + 0.06, rh, bd + 0.05, f, rot);
      if (sz >= 0.44) {
        addInst(B, 'box', x + w * 0.5 + 0.008, y + bh * 0.46, z, 0.02, bh * 0.34, Math.min(0.11, d * 0.24), '#486673', 0);
        addInst(B, 'box', x, y + bh * 0.46, z + d * 0.5 + 0.008, Math.min(0.11, w * 0.24), bh * 0.34, 0.02, '#486673', 0);
      }
      return;
    }

    if (kind === 'mobile') {
      const bh = Math.min(0.24, Math.max(0.16, sz * 0.72));
      const c = pickc(['#eceae2', '#dfe4df', '#e4dfd2', '#d7e0e2'], rnd(x * 3, z * 5));
      addInst(B, 'box', x, y, z, w, bh, d, c, 0);
      addInst(B, 'box', x, y + bh, z, w + 0.03, 0.04, d + 0.03, '#98a09c', 0);
      if (big >= 0.45) {
        if (w >= d) {
          for (const a of [-0.26, 0.26]) {
            addInst(B, 'box', x + w * a, y + bh * 0.38, z + d * 0.5 + 0.006, Math.min(0.1, w * 0.15), bh * 0.34, 0.02, '#4b6875', 0);
          }
        } else {
          for (const a of [-0.26, 0.26]) {
            addInst(B, 'box', x + w * 0.5 + 0.006, y + bh * 0.38, z + d * a, 0.02, bh * 0.34, Math.min(0.1, d * 0.15), '#4b6875', 0);
          }
        }
      }
      return;
    }

    if (kind === 'apartments') {
      const wantFloors = ac >= 1.2 || seed > 0.55 ? 3 : 2;
      const floors = sz < 0.36 ? 2 : wantFloors;
      const maxH = Math.max(0.46, big * 1.45);
      const bh = Math.min(maxH, floors === 3 ? 0.98 : 0.68);
      const c = pickc(['#b9694c', '#c9a679', '#a85c45', '#d5c19a'], rnd(x * 5, z * 3));
      addInst(B, 'box', x, y, z, w, bh, d, c, 0);
      addInst(B, 'box', x, y + bh, z, w + 0.04, 0.07, d + 0.04, '#56504d', 0);
      const colsX = w >= 0.68 ? [-0.3, 0, 0.3] : w >= 0.38 ? [-0.22, 0.22] : [0];
      const colsZ = d >= 0.68 ? [-0.3, 0, 0.3] : d >= 0.38 ? [-0.22, 0.22] : [0];
      const winW = Math.min(0.11, w * 0.2);
      const winD = Math.min(0.11, d * 0.2);
      const winH = Math.min(0.12, (bh / floors) * 0.44);
      for (let fl = 0; fl < floors; fl++) {
        const wy = y + bh * 0.14 + fl * ((bh * 0.8) / floors);
        for (const a of colsX) {
          addInst(B, 'box', x + w * a, wy, z + d * 0.5 + 0.008, winW, winH, 0.02, '#3d5e6c', 0);
        }
        for (const a of colsZ) {
          addInst(B, 'box', x + w * 0.5 + 0.008, wy, z + d * a, 0.02, winH, winD, '#3d5e6c', 0);
        }
      }
      return;
    }

    if (kind === 'shop' || kind === 'food') {
      const bh = Math.min(kind === 'food' ? 0.36 : 0.4, Math.max(0.24, big * 0.72));
      const c = kind === 'food'
        ? pickc(['#f0e8d6', '#e8dec6'], rnd(x, z))
        : pickc(['#e3dcc6', '#d8ceb6', '#cfc4a8', '#d2a278'], rnd(x * 3, z * 7));
      addInst(B, 'box', x, y, z, w, bh, d, c, 0);
      if (kind === 'food') {
        // Bold red roof (mansard / pitched cap)
        addInst(B, 'box', x, y + bh, z, w + 0.06, 0.1, d + 0.06, '#c43428', 0);
        addInst(B, 'box', x, y + bh + 0.1, z, w * 0.84, 0.09, d * 0.84, '#b02a20', 0);
      } else {
        addInst(B, 'box', x, y + bh, z, w + 0.04, 0.06, d + 0.04, '#7c766c', 0);
      }
      // Striped awning along the longer camera-facing front (proportional to building size)
      const awCol = kind === 'food' ? '#c43428' : pickc(['#b83b2e', '#3d6e47', '#355d7a', '#b56a2c'], rnd(x * 7, z * 11));
      const awDepth = Math.min(0.11, Math.max(0.05, sz * 0.2));
      const stripes = big >= 0.52 ? 4 : 2;
      if (w >= d) {
        const sw = (w * 0.84) / stripes;
        for (let k = 0; k < stripes; k++) {
          const sx = x - w * 0.42 + sw * (k + 0.5);
          addInst(B, 'box', sx, y + bh * 0.56, z + d * 0.5 + awDepth * 0.5, sw, 0.05, awDepth, k % 2 ? '#f4efe2' : awCol, 0);
        }
        addInst(B, 'box', x, y + 0.05, z + d * 0.5 + 0.008, w * 0.7, bh * 0.42, 0.02, '#3d5e6c', 0);
      } else {
        const sd = (d * 0.84) / stripes;
        for (let k = 0; k < stripes; k++) {
          const sz0 = z - d * 0.42 + sd * (k + 0.5);
          addInst(B, 'box', x + w * 0.5 + awDepth * 0.5, y + bh * 0.56, sz0, awDepth, 0.05, sd, k % 2 ? '#f4efe2' : awCol, 0);
        }
        addInst(B, 'box', x + w * 0.5 + 0.008, y + 0.05, z, 0.02, bh * 0.42, d * 0.7, '#3d5e6c', 0);
      }
      return;
    }

    if (kind === 'office') {
      const bh = Math.min(0.46 + Math.min(0.16, ac * 0.05), Math.max(0.28, big * 0.95));
      const c = pickc(['#9e4b3a', '#8f4435', '#ad5742'], rnd(x * 5, z * 9));
      addInst(B, 'box', x, y, z, w, bh, d, c, 0);
      addInst(B, 'box', x, y + bh, z, w + 0.04, 0.05, d + 0.04, '#dfd6c3', 0);
      addInst(B, 'box', x, y + bh + 0.05, z, Math.max(0.12, w - 0.02), 0.04, Math.max(0.12, d - 0.02), '#5b5552', 0);
      if (sz >= 0.32) {
        for (const a of [-0.24, 0.24]) {
          addInst(B, 'box', x + w * a, y + bh * 0.4, z + d * 0.5 + 0.008, Math.min(0.11, w * 0.22), Math.min(0.14, bh * 0.34), 0.02, '#395764', 0);
          addInst(B, 'box', x + w * 0.5 + 0.008, y + bh * 0.4, z + d * a, 0.02, Math.min(0.14, bh * 0.34), Math.min(0.11, d * 0.22), '#395764', 0);
        }
      }
      return;
    }

    if (kind === 'industry') {
      const bh = Math.min(0.56 + Math.min(0.24, Math.log2(ac + 1) * 0.07), Math.max(0.36, big * 0.75));
      const c = pickc(['#b4bcbe', '#a5aeb0', '#bfc4c2'], rnd(x * 3, z * 11));
      const rot = w >= d ? Math.PI / 2 : 0;
      const bw = rot ? d : w;
      const bd = rot ? w : d;
      addInst(B, 'box', x, y, z, bw, bh, bd, c, rot);
      addInst(B, 'gab', x, y + bh, z, bw + 0.05, 0.16, bd + 0.04, '#788488', rot);
      // Loading bay doors
      addInst(B, 'box', x, y + 0.02, z + d * 0.5 + 0.01, Math.min(0.32, w * 0.28), Math.min(0.26, bh * 0.48), 0.02, '#4f575a', 0);
      addInst(B, 'box', x + w * 0.5 + 0.01, y + 0.02, z, 0.02, Math.min(0.26, bh * 0.48), Math.min(0.32, d * 0.28), '#4f575a', 0);
      return;
    }

    if (kind === 'hotel') {
      const floors = 3;
      const bh = Math.min(1.04 + Math.min(0.2, Math.log2(ac + 1) * 0.07), Math.max(0.62, big * 1.15));
      const c = pickc(['#e6dcc4', '#dcd0b4', '#e0d5be'], rnd(x * 7, z * 3));
      addInst(B, 'box', x, y, z, w, bh, d, c, 0);
      addInst(B, 'box', x, y + bh, z, w + 0.05, 0.07, d + 0.05, '#645c55', 0);
      const nX = w >= 0.9 ? 5 : w >= 0.55 ? 3 : 2;
      const nZ = d >= 0.9 ? 5 : d >= 0.55 ? 3 : 2;
      const winW = Math.min(0.11, (w * 0.62) / nX);
      const winD = Math.min(0.11, (d * 0.62) / nZ);
      const winH = Math.min(0.13, (bh / floors) * 0.44);
      for (let fl = 0; fl < floors; fl++) {
        const wy = y + bh * 0.13 + fl * ((bh * 0.8) / floors);
        for (let k = 0; k < nX; k++) {
          const u = nX === 1 ? 0 : -0.36 + (0.72 * k) / (nX - 1);
          addInst(B, 'box', x + w * u, wy, z + d * 0.5 + 0.008, winW, winH, 0.02, '#3b5d6c', 0);
        }
        for (let k = 0; k < nZ; k++) {
          const u = nZ === 1 ? 0 : -0.32 + (0.64 * k) / (nZ - 1);
          addInst(B, 'box', x + w * 0.5 + 0.008, wy, z + d * u, 0.02, winH, winD, '#3b5d6c', 0);
        }
      }
      return;
    }

    // public and other: civic, pale
    const bh = Math.min(0.5 + Math.min(0.22, Math.log2(ac + 1) * 0.08), Math.max(0.28, big * 0.92));
    const c = pickc(['#ebe6d8', '#e2ddd0', '#ded9cb'], rnd(x * 11, z * 5));
    addInst(B, 'box', x, y, z, w, bh, d, c, 0);
    addInst(B, 'box', x, y + bh, z, w + 0.04, 0.05, d + 0.04, '#f4f0e4', 0);
    addInst(B, 'box', x, y + bh + 0.05, z, Math.max(0.12, w - 0.02), 0.04, Math.max(0.12, d - 0.02), '#8c8a82', 0);
    if (sz >= 0.34) {
      for (const a of [-0.25, 0, 0.25]) {
        addInst(B, 'box', x + w * a, y + bh * 0.36, z + d * 0.5 + 0.008, Math.min(0.1, w * 0.15), Math.min(0.16, bh * 0.36), 0.02, '#425d68', 0);
      }
    }
  }

  function addRealBuilding(B, Yfn, x, z, w, d, angle, kind, heightM, seed) {
    const y = Yfn(x, z) - 0.04;
    const sz = Math.min(w, d);
    const big = Math.max(w, d);
    const rotY = -angle;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const toW = (lx, lz) => [x + lx * cosA - lz * sinA, z + lx * sinA + lz * cosA];
    const hasH = Number(heightM) > 0;
    const hm = hasH ? Math.min(16, Math.max(2.0, Number(heightM))) : 0;
    const hScale = hm * 0.085;

    if (kind === 'shed') {
      const bh = hasH ? Math.min(0.22, Math.max(0.11, Number(heightM) * 0.045)) : 0.14;
      const c = pickc(['#9d9689', '#8c8376', '#a59c8d', '#7f827e', '#92897c'], rnd(x * 7 + seed, z * 11));
      addInst(B, 'box', x, y, z, w, bh, d, c, rotY);
      return;
    }

    if (kind === 'house') {
      const palPick = rnd(x * 0.4 + 3, z * 0.4 + 7);
      const wPal = palPick < 0.33 ? WALLS_OLD : palPick < 0.68 ? WALLS_MID : WALLS_NEW;
      const rPal = palPick < 0.33 ? ROOFS_OLD : palPick < 0.68 ? ROOFS_MID : ROOFS_NEW;
      const c = pickc(wPal, rnd(seed * 99 + x * 0.3, 3 + z * 0.3));
      const f = pickc(rPal, rnd(seed * 77 + z * 0.3, 5 + x * 0.3));
      const bh = hasH ? Math.max(0.2, Math.min(0.72, hScale * 0.72)) : Math.max(0.22, Math.min(0.42, 0.22 + sz * 0.3));
      const rh = Math.max(0.12, Math.min(0.32, sz * 0.55));
      addInst(B, 'box', x, y, z, w, bh, d, c, rotY);
      if (w > d) {
        addInst(B, 'gab', x, y + bh, z, d + 0.05, rh, w + 0.04, f, rotY + Math.PI / 2);
      } else {
        addInst(B, 'gab', x, y + bh, z, w + 0.05, rh, d + 0.04, f, rotY);
      }
      if (sz >= 0.36) {
        let p = toW(w * 0.5 + 0.008, 0);
        addInst(B, 'box', p[0], y + bh * 0.46, p[1], 0.02, bh * 0.34, Math.min(0.11, d * 0.24), '#486673', rotY);
        p = toW(0, d * 0.5 + 0.008);
        addInst(B, 'box', p[0], y + bh * 0.46, p[1], Math.min(0.11, w * 0.24), bh * 0.34, 0.02, '#486673', rotY);
      }
      return;
    }

    if (kind === 'mobile') {
      const bh = hasH ? Math.min(0.26, Math.max(0.15, hScale * 0.6)) : Math.min(0.22, Math.max(0.15, sz * 0.65));
      const c = pickc(['#eceae2', '#dfe4df', '#e4dfd2', '#d7e0e2'], rnd(x * 3, z * 5));
      addInst(B, 'box', x, y, z, w, bh, d, c, rotY);
      addInst(B, 'box', x, y + bh, z, w + 0.03, 0.035, d + 0.03, '#98a09c', rotY);
      return;
    }

    if (kind === 'apartments') {
      const bh = hasH ? Math.max(0.42, Math.min(1.25, hScale * 1.15)) : Math.min(Math.max(0.48, big * 1.1), 0.78);
      const floors = bh >= 0.8 ? 3 : 2;
      const c = pickc(['#b9694c', '#c9a679', '#a85c45', '#d5c19a'], rnd(x * 5, z * 3));
      addInst(B, 'box', x, y, z, w, bh, d, c, rotY);
      addInst(B, 'box', x, y + bh, z, w + 0.04, 0.06, d + 0.04, '#56504d', rotY);
      if (big >= 0.36) {
        const colsX = w >= 0.68 ? [-0.3, 0, 0.3] : w >= 0.36 ? [-0.22, 0.22] : [0];
        const colsZ = d >= 0.68 ? [-0.3, 0, 0.3] : d >= 0.36 ? [-0.22, 0.22] : [0];
        const winW = Math.min(0.11, w * 0.2);
        const winD = Math.min(0.11, d * 0.2);
        const winH = Math.min(0.12, (bh / floors) * 0.44);
        for (let fl = 0; fl < floors; fl++) {
          const wy = y + bh * 0.14 + fl * ((bh * 0.8) / floors);
          for (const a of colsX) {
            const p = toW(w * a, d * 0.5 + 0.008);
            addInst(B, 'box', p[0], wy, p[1], winW, winH, 0.02, '#3d5e6c', rotY);
          }
          for (const a of colsZ) {
            const p = toW(w * 0.5 + 0.008, d * a);
            addInst(B, 'box', p[0], wy, p[1], 0.02, winH, winD, '#3d5e6c', rotY);
          }
        }
      }
      return;
    }

    if (kind === 'shop' || kind === 'food') {
      const bh = hasH
        ? Math.max(0.24, Math.min(0.85, hScale))
        : Math.min(kind === 'food' ? 0.36 : 0.42, Math.max(0.24, big * 0.65));
      const c = kind === 'food'
        ? pickc(['#f0e8d6', '#e8dec6'], rnd(x, z))
        : pickc(['#e3dcc6', '#d8ceb6', '#cfc4a8', '#d2a278'], rnd(x * 3, z * 7));
      addInst(B, 'box', x, y, z, w, bh, d, c, rotY);
      if (kind === 'food') {
        addInst(B, 'box', x, y + bh, z, w + 0.05, 0.09, d + 0.05, '#c43428', rotY);
        addInst(B, 'box', x, y + bh + 0.09, z, w * 0.84, 0.08, d * 0.84, '#b02a20', rotY);
      } else {
        addInst(B, 'box', x, y + bh, z, w + 0.04, 0.055, d + 0.04, '#7c766c', rotY);
      }
      if (big >= 0.32) {
        const awCol = kind === 'food' ? '#c43428' : pickc(['#b83b2e', '#3d6e47', '#355d7a', '#b56a2c'], rnd(x * 7, z * 11));
        const awDepth = Math.min(0.11, Math.max(0.05, sz * 0.2));
        const stripes = big >= 0.56 ? 4 : 2;
        if (w >= d) {
          const sw = (w * 0.84) / stripes;
          for (let k = 0; k < stripes; k++) {
            const p = toW(-w * 0.42 + sw * (k + 0.5), d * 0.5 + awDepth * 0.5);
            addInst(B, 'box', p[0], y + bh * 0.56, p[1], sw, 0.05, awDepth, k % 2 ? '#f4efe2' : awCol, rotY);
          }
          const wp0 = toW(0, d * 0.5 + 0.008);
          addInst(B, 'box', wp0[0], y + 0.05, wp0[1], w * 0.7, bh * 0.42, 0.02, '#3d5e6c', rotY);
        } else {
          const sd = (d * 0.84) / stripes;
          for (let k = 0; k < stripes; k++) {
            const p = toW(w * 0.5 + awDepth * 0.5, -d * 0.42 + sd * (k + 0.5));
            addInst(B, 'box', p[0], y + bh * 0.56, p[1], awDepth, 0.05, sd, k % 2 ? '#f4efe2' : awCol, rotY);
          }
          const wp0 = toW(w * 0.5 + 0.008, 0);
          addInst(B, 'box', wp0[0], y + 0.05, wp0[1], 0.02, bh * 0.42, d * 0.7, '#3d5e6c', rotY);
        }
      }
      return;
    }

    if (kind === 'office') {
      const bh = hasH ? Math.max(0.28, Math.min(0.95, hScale)) : Math.min(0.54, Math.max(0.28, big * 0.8));
      const c = pickc(['#9e4b3a', '#8f4435', '#ad5742'], rnd(x * 5, z * 9));
      addInst(B, 'box', x, y, z, w, bh, d, c, rotY);
      addInst(B, 'box', x, y + bh, z, w + 0.04, 0.05, d + 0.04, '#dfd6c3', rotY);
      addInst(B, 'box', x, y + bh + 0.05, z, Math.max(0.1, w - 0.02), 0.04, Math.max(0.1, d - 0.02), '#5b5552', rotY);
      if (sz >= 0.32) {
        for (const a of [-0.24, 0.24]) {
          let p = toW(w * a, d * 0.5 + 0.008);
          addInst(B, 'box', p[0], y + bh * 0.4, p[1], Math.min(0.11, w * 0.22), Math.min(0.14, bh * 0.34), 0.02, '#395764', rotY);
          p = toW(w * 0.5 + 0.008, d * a);
          addInst(B, 'box', p[0], y + bh * 0.4, p[1], 0.02, Math.min(0.14, bh * 0.34), Math.min(0.11, d * 0.22), '#395764', rotY);
        }
      }
      return;
    }

    if (kind === 'industry') {
      const bh = hasH ? Math.max(0.32, Math.min(1.05, hScale)) : Math.min(0.65, Math.max(0.34, big * 0.55));
      const c = pickc(['#b4bcbe', '#a5aeb0', '#bfc4c2'], rnd(x * 3, z * 11));
      addInst(B, 'box', x, y, z, w, bh, d, c, rotY);
      if (w > d) {
        addInst(B, 'gab', x, y + bh, z, d + 0.05, 0.14, w + 0.04, '#788488', rotY + Math.PI / 2);
      } else {
        addInst(B, 'gab', x, y + bh, z, w + 0.05, 0.14, d + 0.04, '#788488', rotY);
      }
      let p = toW(0, d * 0.5 + 0.01);
      addInst(B, 'box', p[0], y + 0.02, p[1], Math.min(0.32, w * 0.28), Math.min(0.26, bh * 0.48), 0.02, '#4f575a', rotY);
      p = toW(w * 0.5 + 0.01, 0);
      addInst(B, 'box', p[0], y + 0.02, p[1], 0.02, Math.min(0.26, bh * 0.48), Math.min(0.32, d * 0.28), '#4f575a', rotY);
      return;
    }

    if (kind === 'hotel') {
      const bh = hasH ? Math.max(0.55, Math.min(1.25, hScale * 1.35)) : Math.min(1.0, Math.max(0.58, big * 0.9));
      const floors = bh >= 0.82 ? 3 : 2;
      const c = pickc(['#e6dcc4', '#dcd0b4', '#e0d5be'], rnd(x * 7, z * 3));
      addInst(B, 'box', x, y, z, w, bh, d, c, rotY);
      addInst(B, 'box', x, y + bh, z, w + 0.05, 0.07, d + 0.05, '#645c55', rotY);
      const nX = w >= 0.9 ? 5 : w >= 0.55 ? 3 : 2;
      const nZ = d >= 0.9 ? 5 : d >= 0.55 ? 3 : 2;
      const winW = Math.min(0.11, (w * 0.62) / nX);
      const winD = Math.min(0.11, (d * 0.62) / nZ);
      const winH = Math.min(0.13, (bh / floors) * 0.44);
      for (let fl = 0; fl < floors; fl++) {
        const wy = y + bh * 0.13 + fl * ((bh * 0.8) / floors);
        for (let k = 0; k < nX; k++) {
          const u = nX === 1 ? 0 : -0.36 + (0.72 * k) / (nX - 1);
          const p = toW(w * u, d * 0.5 + 0.008);
          addInst(B, 'box', p[0], wy, p[1], winW, winH, 0.02, '#3b5d6c', rotY);
        }
        for (let k = 0; k < nZ; k++) {
          const u = nZ === 1 ? 0 : -0.32 + (0.64 * k) / (nZ - 1);
          const p = toW(w * 0.5 + 0.008, d * u);
          addInst(B, 'box', p[0], wy, p[1], 0.02, winH, winD, '#3b5d6c', rotY);
        }
      }
      return;
    }

    // public and other: civic, pale
    const bh = hasH ? Math.max(0.24, Math.min(0.95, hScale)) : Math.min(0.52, Math.max(0.24, big * 0.7));
    const c = pickc(['#ebe6d8', '#e2ddd0', '#ded9cb'], rnd(x * 11, z * 5));
    addInst(B, 'box', x, y, z, w, bh, d, c, rotY);
    addInst(B, 'box', x, y + bh, z, w + 0.04, 0.05, d + 0.04, '#f4f0e4', rotY);
    addInst(B, 'box', x, y + bh + 0.05, z, Math.max(0.1, w - 0.02), 0.04, Math.max(0.1, d - 0.02), '#8c8a82', rotY);
    if (sz >= 0.34) {
      for (const a of [-0.25, 0, 0.25]) {
        const p = toW(w * a, d * 0.5 + 0.008);
        addInst(B, 'box', p[0], y + bh * 0.36, p[1], Math.min(0.1, w * 0.15), Math.min(0.16, bh * 0.36), 0.02, '#425d68', rotY);
      }
    }
  }

  function addSchool(B, Yfn, x, z, scale = 1, animKey = null) {
    const y = Yfn(x, z) - 0.08 * scale;
    // Long, flat-roofed brick school + wing + blue flag
    addInst(B, 'box', x, y, z, 2.2 * scale, 0.68 * scale, 0.9 * scale, '#b45340', 0, animKey);
    addInst(B, 'box', x, y + 0.68 * scale, z, 2.28 * scale, 0.09 * scale, 0.98 * scale, '#5b5552', 0, animKey);
    addInst(B, 'box', x - 0.55 * scale, y, z + 0.54 * scale, 0.72 * scale, 0.54 * scale, 0.42 * scale, '#c2614d', 0, animKey);
    addInst(B, 'box', x - 0.55 * scale, y + 0.54 * scale, z + 0.54 * scale, 0.78 * scale, 0.08 * scale, 0.48 * scale, '#5b5552', 0, animKey);
    for (const a of [-0.78, -0.42, -0.06, 0.3, 0.66]) {
      addInst(B, 'box', x + a * scale, y + 0.32 * scale, z + 0.46 * scale, 0.18 * scale, 0.22 * scale, 0.03, '#40616f', 0, animKey);
    }
    // Flagpole & blue flag
    addInst(B, 'box', x + 0.85 * scale, y, z + 0.68 * scale, 0.06 * scale, 1.35 * scale, 0.06 * scale, '#e6e4dc', 0, animKey);
    addInst(B, 'box', x + 1.04 * scale, y + 1.08 * scale, z + 0.68 * scale, 0.36 * scale, 0.24 * scale, 0.04 * scale, '#1a56c4', 0, animKey);
  }

  function addStation(B, Yfn, x, z, scale = 1, animKey = null) {
    const y = Yfn(x, z) - 0.08 * scale;
    // Red fire station with two bay doors
    addInst(B, 'box', x, y, z, 1.48 * scale, 0.68 * scale, 1.0 * scale, '#b83a2d', 0, animKey);
    addInst(B, 'box', x, y + 0.68 * scale, z, 1.56 * scale, 0.1 * scale, 1.08 * scale, '#5b5552', 0, animKey);
    // Two bay doors (cream frames + dark interior)
    addInst(B, 'box', x - 0.32 * scale, y + 0.02 * scale, z + 0.51 * scale, 0.44 * scale, 0.46 * scale, 0.05, '#f4e7c8', 0, animKey);
    addInst(B, 'box', x + 0.32 * scale, y + 0.02 * scale, z + 0.51 * scale, 0.44 * scale, 0.46 * scale, 0.05, '#f4e7c8', 0, animKey);
    addInst(B, 'box', x - 0.32 * scale, y + 0.04 * scale, z + 0.54 * scale, 0.34 * scale, 0.38 * scale, 0.04, '#4c5b63', 0, animKey);
    addInst(B, 'box', x + 0.32 * scale, y + 0.04 * scale, z + 0.54 * scale, 0.34 * scale, 0.38 * scale, 0.04, '#4c5b63', 0, animKey);
    // Trim band
    addInst(B, 'box', x, y + 0.56 * scale, z + 0.51 * scale, 1.5 * scale, 0.07 * scale, 0.04, '#f4e7c8', 0, animKey);
  }

  function addCourthouse(B, Yfn, x, z, scale = 1) {
    const y = Yfn(x, z) - 0.06 * scale;
    // Stone base steps
    addInst(B, 'box', x, y, z, 2.25 * scale, 0.14 * scale, 2.05 * scale, '#d9d0bc', 0);
    // Main brick body (larger & taller than neighbors)
    addInst(B, 'box', x, y + 0.14 * scale, z, 1.95 * scale, 1.18 * scale, 1.75 * scale, '#a64636', 0);
    // Cornice & hipped/flat roof
    addInst(B, 'box', x, y + 1.32 * scale, z, 2.08 * scale, 0.12 * scale, 1.88 * scale, '#efe6d2', 0);
    addInst(B, 'box', x, y + 1.44 * scale, z, 1.88 * scale, 0.14 * scale, 1.68 * scale, '#5b5552', 0);
    // White entrance portico columns on front (+Z) and right (+X)
    for (const a of [-0.45, -0.15, 0.15, 0.45]) {
      addInst(B, 'box', x + a * scale, y + 0.14 * scale, z + 0.94 * scale, 0.11 * scale, 1.05 * scale, 0.11 * scale, '#f4efe2', 0);
      addInst(B, 'box', x + 1.04 * scale, y + 0.14 * scale, z + a * scale, 0.11 * scale, 1.05 * scale, 0.11 * scale, '#f4efe2', 0);
    }
    // Windows
    for (const rowY of [0.42, 0.88]) {
      for (const a of [-0.62, 0, 0.62]) {
        addInst(B, 'box', x + a * scale, y + rowY * scale, z + 0.89 * scale, 0.2 * scale, 0.28 * scale, 0.04, '#36505c', 0);
        addInst(B, 'box', x + 0.99 * scale, y + rowY * scale, z + a * scale, 0.04, 0.28 * scale, 0.2 * scale, '#36505c', 0);
      }
    }
    // White clock tower
    addInst(B, 'box', x, y + 1.56 * scale, z, 0.72 * scale, 0.95 * scale, 0.72 * scale, '#f4efe2', 0);
    // Clock faces on +Z and +X sides
    addInst(B, 'box', x, y + 2.02 * scale, z + 0.37 * scale, 0.32 * scale, 0.32 * scale, 0.04, '#2b241d', 0);
    addInst(B, 'box', x + 0.37 * scale, y + 2.02 * scale, z, 0.04, 0.32 * scale, 0.32 * scale, '#2b241d', 0);
    addInst(B, 'box', x, y + 2.05 * scale, z + 0.39 * scale, 0.22 * scale, 0.22 * scale, 0.03, '#f7f3e8', 0);
    addInst(B, 'box', x + 0.39 * scale, y + 2.05 * scale, z, 0.03, 0.22 * scale, 0.22 * scale, '#f7f3e8', 0);
    // Cupola & spire
    addInst(B, 'box', x, y + 2.51 * scale, z, 0.78 * scale, 0.08 * scale, 0.78 * scale, '#d9d0bc', 0);
    addInst(B, 'cone', x, y + 2.59 * scale, z, 0.72 * scale, 0.65 * scale, 0.72 * scale, '#4f595c', 0);
  }

  function addCityHall(B, Yfn, x, z, scale = 1) {
    const y = Yfn(x, z) - 0.06 * scale;
    addInst(B, 'box', x, y, z, 1.45 * scale, 0.78 * scale, 1.05 * scale, '#dfd5be', 0);
    addInst(B, 'box', x, y + 0.78 * scale, z, 1.52 * scale, 0.1 * scale, 1.12 * scale, '#6b625a', 0);
    for (const a of [-0.4, 0, 0.4]) {
      addInst(B, 'box', x + a * scale, y + 0.32 * scale, z + 0.54 * scale, 0.18 * scale, 0.26 * scale, 0.03, '#40616f', 0);
    }
    // Tall flagpole with flag
    addInst(B, 'box', x + 0.62 * scale, y, z + 0.68 * scale, 0.06 * scale, 1.55 * scale, 0.06 * scale, '#e6e4dc', 0);
    addInst(B, 'box', x + 0.84 * scale, y + 1.24 * scale, z + 0.68 * scale, 0.42 * scale, 0.26 * scale, 0.04 * scale, '#c94132', 0);
    addInst(B, 'box', x + 0.73 * scale, y + 1.36 * scale, z + 0.7 * scale, 0.18 * scale, 0.14 * scale, 0.03 * scale, '#1a56c4', 0);
  }

  function addHospital(B, Yfn, x, z, scale = 1) {
    const y = Yfn(x, z) - 0.08 * scale;
    // Large white hospital building + wing
    addInst(B, 'box', x, y, z, 2.15 * scale, 1.15 * scale, 1.25 * scale, '#f2f0ea', 0);
    addInst(B, 'box', x, y + 1.15 * scale, z, 2.22 * scale, 0.1 * scale, 1.32 * scale, '#b8bec2', 0);
    addInst(B, 'box', x - 0.5 * scale, y, z + 0.72 * scale, 0.95 * scale, 0.75 * scale, 0.55 * scale, '#e8e6df', 0);
    addInst(B, 'box', x - 0.5 * scale, y + 0.75 * scale, z + 0.72 * scale, 1.0 * scale, 0.08 * scale, 0.6 * scale, '#b8bec2', 0);
    // Windows
    for (const rowY of [0.32, 0.74]) {
      for (const a of [-0.72, -0.32, 0.32, 0.72]) {
        addInst(B, 'box', x + a * scale, y + rowY * scale, z + 0.64 * scale, 0.2 * scale, 0.22 * scale, 0.03, '#4c758a', 0);
      }
    }
    // Bold red cross on front facade and on roof
    addInst(B, 'box', x + 0.35 * scale, y + 0.56 * scale, z + 0.65 * scale, 0.16 * scale, 0.46 * scale, 0.05, '#c92a2a', 0);
    addInst(B, 'box', x + 0.35 * scale, y + 0.71 * scale, z + 0.65 * scale, 0.46 * scale, 0.16 * scale, 0.05, '#c92a2a', 0);
    addInst(B, 'box', x, y + 1.26 * scale, z, 0.28 * scale, 0.05 * scale, 0.78 * scale, '#c92a2a', 0);
    addInst(B, 'box', x, y + 1.26 * scale, z, 0.78 * scale, 0.05 * scale, 0.28 * scale, '#c92a2a', 0);
  }

  function addSite(B, Yfn, x, z, scale = 1, animKey = null) {
    const y = Yfn(x, z) - 0.04 * scale;
    // Bare dirt pad
    addInst(B, 'box', x, y, z, 1.5 * scale, 0.06 * scale, 1.2 * scale, '#b3946a', 0, animKey);
    // Frame posts & beams
    for (const dx of [-0.48, 0.48]) {
      for (const dz of [-0.36, 0.36]) {
        addInst(B, 'box', x + dx * scale, y + 0.05 * scale, z + dz * scale, 0.08 * scale, 0.62 * scale, 0.08 * scale, '#a67b4b', 0, animKey);
      }
    }
    addInst(B, 'box', x, y + 0.62 * scale, z - 0.36 * scale, 1.02 * scale, 0.07 * scale, 0.07 * scale, '#a67b4b', 0, animKey);
    addInst(B, 'box', x, y + 0.62 * scale, z + 0.36 * scale, 1.02 * scale, 0.07 * scale, 0.07 * scale, '#a67b4b', 0, animKey);
    // Yellow crane
    addInst(B, 'box', x + 0.62 * scale, y + 0.05 * scale, z - 0.42 * scale, 0.14 * scale, 1.65 * scale, 0.14 * scale, '#f2a900', 0, animKey);
    addInst(B, 'box', x + 0.25 * scale, y + 1.55 * scale, z - 0.42 * scale, 1.3 * scale, 0.1 * scale, 0.1 * scale, '#f2a900', 0, animKey);
    addInst(B, 'box', x - 0.22 * scale, y + 0.95 * scale, z - 0.42 * scale, 0.04 * scale, 0.6 * scale, 0.04 * scale, '#57605a', 0, animKey);
  }

  function addTrailer(B, Yfn, x, z, scale = 1) {
    const y = Yfn(x, z) - 0.03 * scale;
    addInst(B, 'box', x, y, z, 0.92 * scale, 0.36 * scale, 0.44 * scale, '#f0eee6', 0);
    addInst(B, 'box', x, y + 0.36 * scale, z, 0.96 * scale, 0.05 * scale, 0.48 * scale, '#8f9490', 0);
    addInst(B, 'box', x - 0.2 * scale, y + 0.15 * scale, z + 0.23 * scale, 0.16 * scale, 0.12 * scale, 0.03, '#4c6b78', 0);
    addInst(B, 'box', x + 0.2 * scale, y + 0.15 * scale, z + 0.23 * scale, 0.16 * scale, 0.12 * scale, 0.03, '#4c6b78', 0);
  }

  function addTent(B, Yfn, x, z, q) {
    const y = Yfn(x, z) - 0.02;
    const col = pickc(['#f4f1e6', '#e6cf86', '#d8654e', '#f4f1e6'], q);
    addInst(B, 'box', x, y, z, 0.56, 0.26, 0.56, '#efe9d8', 0);
    addInst(B, 'cone', x, y + 0.26, z, 0.72, 0.34, 0.72, col, Math.PI / 4);
  }

  function addBale(B, Yfn, x, z, r) {
    const y = Yfn(x, z) - 0.02;
    addInst(B, 'cyl', x, y, z, 0.24, 0.22, 0.22, '#ccb05a', r);
  }

  function addCow(B, Yfn, x, z, q) {
    const y = Yfn(x, z);
    const r = q * Math.PI * 2;
    const col = q < 0.5 ? '#2c2926' : q < 0.8 ? '#6e4730' : '#dcd6c8';
    addInst(B, 'box', x, y + 0.05, z, 0.12, 0.11, 0.22, col, r);
    addInst(B, 'box', x + Math.sin(r) * 0.11, y + 0.09, z + Math.cos(r) * 0.11, 0.08, 0.08, 0.08, col, r);
  }

  function makeModelBatch() {
    return new Map();
  }

  function getGeoSize(geo) {
    if (!geo.userData._sz) {
      if (!geo.boundingBox) geo.computeBoundingBox();
      const b = geo.boundingBox;
      geo.userData._sz = [
        Math.max(0.01, b.max.x - b.min.x),
        Math.max(0.01, b.max.y - b.min.y),
        Math.max(0.01, b.max.z - b.min.z),
      ];
    }
    return geo.userData._sz;
  }

  function addModelInst(MB, geo, x, y, z, sx, sy, sz, rotY = 0, animKey = null) {
    if (!geo) return;
    let list = MB.get(geo);
    if (!list) {
      list = [];
      MB.set(geo, list);
    }
    list.push([x, y, z, sx, sy, sz, rotY, animKey]);
  }

  function pickVariant(kind, x, z) {
    if (!models) return null;
    const list = models.list(kind);
    if (!list.length) return null;
    if (list.length === 1) return list[0];
    const h = rnd(Math.round(x * 100) * 0.13 + 1.7, Math.round(z * 100) * 0.17 + 3.1);
    return list[Math.min(list.length - 1, (h * list.length) | 0)];
  }

  function addModelFootprint(MB, Yfn, geo, x, z, w, d, angle, kind, heightM = 0, animKey = null, hMul = 1.0) {
    if (!geo) return;
    const y = Yfn(x, z) - 0.03;
    const [gx, gy, gz] = getGeoSize(geo);
    const swap = (w > d * 1.1 && gz > gx * 1.1) || (d > w * 1.1 && gx > gz * 1.1);
    const fw = swap ? d : w;
    const fd = swap ? w : d;
    const flip180 = kind === 'church' ? 0 : rnd(Math.round(x * 50) + 2.3, Math.round(z * 50) + 4.7) > 0.5 ? Math.PI : 0;
    const rotY = -angle + (swap ? Math.PI / 2 : 0) + flip180;
    const sx = fw / gx;
    const sz = fd / gz;
    const avgXZ = Math.sqrt(sx * sz);
    const trueXZ = avgXZ / Math.max(1, hMul);
    let sy;
    if (kind === 'shed') {
      sy = Math.max(0.75, Math.min(1.65, trueXZ * 1.45));
    } else if (kind === 'house') {
      sy = Math.max(1.25, Math.min(3.2, trueXZ * 2.0));
    } else if (kind === 'mobile') {
      sy = Math.max(1.3, Math.min(2.6, trueXZ * 2.0));
    } else if (kind === 'church') {
      sy = Math.max(1.4, Math.min(2.6, trueXZ * 1.6));
    } else {
      const baseSy = trueXZ * 1.6;
      if (Number(heightM) > 6) {
        const hm = Math.min(22, Number(heightM));
        const targetH = (hm / 45) * 1.6;
        sy = Math.max(baseSy * 0.9, Math.min(baseSy * 1.65, targetH / gy));
      } else {
        sy = baseSy;
      }
      sy = Math.max(0.95, Math.min(2.8, sy));
    }
    addModelInst(MB, geo, x, y, z, sx, sy, sz, rotY, animKey);
  }

  function buildModelMeshes(MB, group, animItems) {
    for (const [geo, L] of MB) {
      if (!L.length) continue;
      const M = new THREE.InstancedMesh(geo, matModel, L.length);
      M.castShadow = true;
      M.receiveShadow = true;
      M.frustumCulled = false;
      for (let i = 0; i < L.length; i++) {
        const l = L[i];
        posV.set(l[0], l[1], l[2]);
        qu.setFromAxisAngle(up, l[6]);
        sclV.set(l[3], l[4], l[5]);
        mt.compose(posV, qu, sclV);
        M.setMatrixAt(i, mt);
        if (animItems && l[7] !== null) {
          animItems.push({
            mesh: M,
            idx: i,
            item: [l[0], l[1], l[2], l[3], l[4], l[5], null, l[6], l[7]],
            key: l[7],
          });
        }
      }
      M.instanceMatrix.needsUpdate = true;
      group.add(M);
    }
  }

  function buildMeshesFromBatch(B, group, animItems) {
    const geoMap = { box: boxGeo, gab: gabGeo, cone: coneGeo, ball: ballGeo, cyl: cylGeo };
    const matMap = { box: matBox, gab: matGab, cone: matPlain, ball: matPlain, cyl: matPlain };
    for (const k of Object.keys(B)) {
      const L = B[k];
      if (!L.length) continue;
      const M = new THREE.InstancedMesh(geoMap[k], matMap[k], L.length);
      M.castShadow = true;
      M.receiveShadow = true;
      M.frustumCulled = false;
      for (let i = 0; i < L.length; i++) {
        const l = L[i];
        posV.set(l[0], l[1], l[2]);
        qu.setFromAxisAngle(up, l[7]);
        sclV.set(l[3], l[4], l[5]);
        mt.compose(posV, qu, sclV);
        M.setMatrixAt(i, mt);
        M.setColorAt(i, cc.set(l[6]));
        if (animItems && l[8] !== null) {
          animItems.push({ mesh: M, idx: i, item: l, key: l[8] });
        }
      }
      M.instanceMatrix.needsUpdate = true;
      if (M.instanceColor) M.instanceColor.needsUpdate = true;
      group.add(M);
    }
  }

  function disposeGroup(group) {
    const geos = new Set();
    while (group.children.length) {
      const ch = group.children.pop();
      if (ch.isInstancedMesh) {
        ch.dispose();
      } else if (
        ch.geometry &&
        ch.geometry !== boxGeo &&
        ch.geometry !== gabGeo &&
        ch.geometry !== coneGeo &&
        ch.geometry !== ballGeo &&
        ch.geometry !== cylGeo
      ) {
        geos.add(ch.geometry);
      }
      if (ch.material && ch.material.userData && ch.material.userData.owned) {
        ch.material.dispose();
      }
    }
    for (const g of geos) g.dispose();
  }

  function createSpriteLayer(items, atlasTex, atlasSP, Wcur, Hcur) {
    const sg = new THREE.InstancedBufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3));
    sg.setIndex([0, 1, 2, 0, 2, 3]);
    const ip = new Float32Array(items.length * 3);
    const ia = new Float32Array(items.length * 4);
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      ip[i * 3] = it[0];
      ip[i * 3 + 1] = it[1];
      ip[i * 3 + 2] = it[2];
      const sp = atlasSP[it[3]];
      ia[i * 4] = sp[0];
      ia[i * 4 + 1] = sp[1];
      ia[i * 4 + 2] = sp[2];
      ia[i * 4 + 3] = sp[3];
    }
    sg.setAttribute('ip', new THREE.InstancedBufferAttribute(ip, 3));
    sg.setAttribute('ia', new THREE.InstancedBufferAttribute(ia, 4));
    sg.instanceCount = items.length;
    const mat = new THREE.ShaderMaterial({
      blending: THREE.NoBlending,
      side: THREE.DoubleSide,
      uniforms: {
        a: { value: atlasTex },
        rs: { value: new THREE.Vector2(Wcur, Hcur) },
      },
      vertexShader: `attribute vec3 ip;attribute vec4 ia;uniform vec2 rs;varying vec2 u;
void main(){
  vec4 p=projectionMatrix*viewMatrix*vec4(ip,1.);
  vec2 s=floor((p.xy*.5+.5)*rs+.5);
  s+=vec2(position.x*ia.z-floor(ia.z*.5),position.y*ia.w-1.);
  u=(ia.xy*${CE}.+vec2(position.x*ia.z,(1.-position.y)*ia.w))/vec2(${CE * AC}.,${CE * AR}.);
  gl_Position=vec4(s/rs*2.-1.,p.z-.0022,1.);
}`,
      fragmentShader: `varying vec2 u;uniform sampler2D a;
void main(){
  vec4 c=texture2D(a,u);
  if(c.a<.5)discard;
  gl_FragColor=vec4(pow(c.rgb,vec3(2.2)),.5);
}`,
    });
    const mesh = new THREE.Mesh(sg, mat);
    mesh.frustumCulled = false;
    return { mesh, items, sg, mat };
  }

  function updateSpriteLayer(layer, atlasTex, atlasSP, Wcur, Hcur) {
    if (!layer) return;
    layer.mat.uniforms.a.value = atlasTex;
    layer.mat.uniforms.rs.value.set(Wcur, Hcur);
    const ia = layer.sg.attributes.ia.array;
    for (let i = 0; i < layer.items.length; i++) {
      const sp = atlasSP[layer.items[i][3]];
      ia[i * 4] = sp[0];
      ia[i * 4 + 1] = sp[1];
      ia[i * 4 + 2] = sp[2];
      ia[i * 4 + 3] = sp[3];
    }
    layer.sg.attributes.ia.needsUpdate = true;
  }

  function paintCropCell(g, x, z, E, crop, seed) {
    // Brown soil base
    if (crop === 'hay') {
      g.fillStyle = '#9aa74e';
      g.fillRect(x * E, z * E, E, E);
      g.fillStyle = '#8b9944';
      for (let k = 0; k < 4; k++) {
        g.fillRect(x * E, z * E + k * (E / 4), E, Math.max(1, E / 8));
      }
      return;
    }
    g.fillStyle = '#755b3c';
    g.fillRect(x * E, z * E, E, E);
    const col = crop === 'wheat' ? '#cfa94c' : crop === 'corn' ? '#61883a' : '#4f8239';
    const col2 = crop === 'wheat' ? '#dec067' : crop === 'corn' ? '#799c46' : '#659644';
    const horiz = seed > 0.5;
    const rows = 4;
    const step = E / rows;
    for (let k = 0; k < rows; k++) {
      g.fillStyle = k % 2 ? col : col2;
      if (horiz) g.fillRect(x * E, z * E + k * step + 1, E, Math.max(1, step * 0.55));
      else g.fillRect(x * E + k * step + 1, z * E, Math.max(1, step * 0.55), E);
    }
  }

  function paintChangedCell(g, x, z, E, use, built) {
    if (!built) {
      g.fillStyle = '#b3946a';
      g.fillRect(x * E, z * E, E, E);
      for (let k = 0; k < 6; k++) {
        g.fillStyle = k % 2 ? '#9c7d56' : '#c6aa80';
        g.fillRect((x + rnd(x * 7 + k, z)) * E, (z + rnd(z * 5, x + k)) * E, Math.max(2, E * 0.25), Math.max(1, E * 0.14));
      }
      return;
    }
    if (use === 'shops' || use === 'industry') {
      g.fillStyle = '#8b8882';
      g.fillRect(x * E, z * E, E, E);
      g.fillStyle = '#a5a198';
      g.fillRect(x * E + 1, z * E + 1, E - 2, Math.max(1, E * 0.15));
    } else if (use === 'park') {
      g.fillStyle = '#7f9d48';
      g.fillRect(x * E, z * E, E, E);
      g.fillStyle = '#c8be96';
      g.fillRect(x * E + E * 0.42, z * E, Math.max(2, E * 0.18), E);
    } else {
      g.fillStyle = '#96a856';
      g.fillRect(x * E, z * E, E, E);
      g.fillStyle = '#8c857a';
      g.fillRect(x * E, z * E + E * 0.82, E, Math.max(2, E * 0.18));
    }
  }

  const COUNTY_CROP_COLORS = {
    soybeans: ['#899f57', '#7f944f'],
    corn: ['#839952', '#798e4b'],
    hay: ['#a8ae68', '#9ba15f'],
    wheat: ['#b2b26e', '#a4a464'],
  };

  function traceStraightLoops(cellSet, outerOnly = false) {
    // Build directed boundary edges clockwise around interior (in +X right, +Z down)
    const outEdges = new Map();
    const addEdge = (x0, z0, x1, z1) => {
      const k = x0 + ',' + z0;
      let arr = outEdges.get(k);
      if (!arr) {
        arr = [];
        outEdges.set(k, arr);
      }
      arr.push({ x0, z0, x1, z1, used: false });
    };
    for (const key of cellSet) {
      const [xs, zs] = key.split(',');
      const x = Number(xs);
      const z = Number(zs);
      if (!cellSet.has(x + ',' + (z - 1))) addEdge(x, z, x + 1, z);
      if (!cellSet.has((x + 1) + ',' + z)) addEdge(x + 1, z, x + 1, z + 1);
      if (!cellSet.has(x + ',' + (z + 1))) addEdge(x + 1, z + 1, x, z + 1);
      if (!cellSet.has((x - 1) + ',' + z)) addEdge(x, z + 1, x, z);
    }

    const loops = [];
    for (const list of outEdges.values()) {
      for (const startEdge of list) {
        if (startEdge.used) continue;
        const pts = [[startEdge.x0, startEdge.z0]];
        let cur = startEdge;
        let guard = 0;
        while (cur && !cur.used && guard++ < 20000) {
          cur.used = true;
          pts.push([cur.x1, cur.z1]);
          if (cur.x1 === startEdge.x0 && cur.z1 === startEdge.z0) break;
          const nexts = outEdges.get(cur.x1 + ',' + cur.z1);
          if (!nexts) break;
          const avail = nexts.filter((e) => !e.used);
          if (!avail.length) break;
          if (avail.length === 1) {
            cur = avail[0];
          } else {
            // At a pinch vertex, prefer right turn (keeps outer boundary separated cleanly)
            const dx0 = cur.x1 - cur.x0;
            const dz0 = cur.z1 - cur.z0;
            avail.sort((a, b) => {
              const ca = dx0 * (a.z1 - a.z0) - dz0 * (a.x1 - a.x0);
              const cb = dx0 * (b.z1 - b.z0) - dz0 * (b.x1 - b.x0);
              return cb - ca;
            });
            cur = avail[0];
          }
        }
        if (pts.length >= 4) {
          pts.pop(); // remove duplicate closing vertex
          loops.push(pts);
        }
      }
    }

    // Simplify each loop: collapse collinear points, then drop inner stair-step corners to join outer corners
    const simplified = [];
    for (let pts of loops) {
      if (outerOnly) {
        let area2 = 0;
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i];
          const b = pts[(i + 1) % pts.length];
          area2 += a[0] * b[1] - b[0] * a[1];
        }
        if (area2 <= 0) continue;
      }
      // 1. Remove collinear vertices
      const clean = [];
      const n0 = pts.length;
      for (let i = 0; i < n0; i++) {
        const a = pts[(i - 1 + n0) % n0];
        const b = pts[i];
        const c = pts[(i + 1) % n0];
        const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
        if (cross !== 0) clean.push(b);
      }
      pts = clean.length >= 3 ? clean : pts;

      // 2. Drop concave (inner) stair-step corners so outer corners connect directly in a straight line
      if (pts.length >= 5) {
        const outer = [];
        const n = pts.length;
        for (let i = 0; i < n; i++) {
          const a = pts[(i - 1 + n) % n];
          const b = pts[i];
          const c = pts[(i + 1) % n];
          const dx1 = b[0] - a[0];
          const dz1 = b[1] - a[1];
          const dx2 = c[0] - b[0];
          const dz2 = c[1] - b[1];
          const cross = dx1 * dz2 - dz1 * dx2; // > 0 is outer (convex), < 0 is inner (concave)
          const l1 = Math.hypot(dx1, dz1);
          const l2 = Math.hypot(dx2, dz2);
          if (cross < 0 && Math.min(l1, l2) <= 1.5 && Math.max(l1, l2) <= 3.1) {
            continue; // skip inner stair-step corner
          }
          outer.push(b);
        }
        if (outer.length >= 3) pts = outer;
      }

      // 3. Merge nearly-collinear outer corners along diagonal stair-step runs
      if (pts.length >= 4) {
        for (let pass = 0; pass < 2; pass++) {
          const next = [];
          const n = pts.length;
          for (let i = 0; i < n; i++) {
            const a = pts[(i - 1 + n) % n];
            const b = pts[i];
            const c = pts[(i + 1) % n];
            const abx = b[0] - a[0];
            const abz = b[1] - a[1];
            const acx = c[0] - a[0];
            const acz = c[1] - a[1];
            const acLen = Math.hypot(acx, acz) || 1;
            const dist = Math.abs(abx * acz - abz * acx) / acLen;
            const dot = abx * acx + abz * acz;
            if (dist < 0.48 && dot > 0 && dot < acLen * acLen) continue;
            next.push(b);
          }
          if (next.length >= 3 && next.length < pts.length) pts = next;
          else break;
        }
      }

      simplified.push(pts);
    }
    return simplified;
  }

  function makeRibbonMat(hex, halfUniform) {
    const [r, g, b] = hexRgb(hex);
    return new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
      uniforms: {
        uRes: outlineRes,
        uHalfWidth: halfUniform,
        uColor: { value: new THREE.Vector3(r / 255, g / 255, b / 255) },
      },
      vertexShader: `attribute vec3 aPosB;
attribute vec3 aParam;
uniform vec2 uRes;
uniform float uHalfWidth;
void main() {
  vec4 cA = projectionMatrix * viewMatrix * vec4(position, 1.0);
  vec2 sA = (cA.xy / cA.w * 0.5 + 0.5) * uRes;
  vec2 posPx;
  if (aParam.z > 0.5) {
    posPx = sA + aParam.xy * uHalfWidth;
  } else {
    vec4 cB = projectionMatrix * viewMatrix * vec4(aPosB, 1.0);
    vec2 sB = (cB.xy / cB.w * 0.5 + 0.5) * uRes;
    vec2 diff = sB - sA;
    float len = length(diff);
    vec2 dir = len > 1e-4 ? diff / len : vec2(1.0, 0.0);
    vec2 perp = vec2(-dir.y, dir.x);
    posPx = mix(sA, sB, aParam.x) + perp * aParam.y * uHalfWidth;
  }
  vec2 ndc = (posPx / uRes) * 2.0 - 1.0;
  gl_Position = vec4(ndc, 0.0, 1.0);
}`,
      fragmentShader: `uniform vec3 uColor;
void main() {
  gl_FragColor = vec4(uColor, 1.0);
}`,
    });
  }

  const matStrongEdge = makeRibbonMat('#1a120c', uStrongEdgeHalf);
  const matStrongCore = makeRibbonMat('#ffffff', uStrongCoreHalf);
  const matMarkEdge = makeRibbonMat('#1a120c', uMarkEdgeHalf);
  const matMarkCore = makeRibbonMat('#e2dcc8', uMarkCoreHalf);

  const CAP_SIDES = 8;
  const CAP_XY = Array.from({ length: CAP_SIDES + 1 }, (_, i) => {
    const a = (i / CAP_SIDES) * Math.PI * 2;
    return [Math.cos(a), Math.sin(a)];
  });

  function addLoopOutline(group, cellSets, Yfn, maxStep, strong, orderBase) {
    const posA = [];
    const posB = [];
    const param = [];
    let segCount = 0;

    const pushV = (a, b, p0, p1, p2) => {
      posA.push(a[0], a[1], a[2]);
      posB.push(b[0], b[1], b[2]);
      param.push(p0, p1, p2);
    };

    for (const cellSet of cellSets) {
      const loops = traceStraightLoops(cellSet, true);
      for (const pts of loops) {
        const ring = [];
        const n = pts.length;
        for (let i = 0; i < n; i++) {
          const a = pts[i];
          const b = pts[(i + 1) % n];
          const dx = b[0] - a[0];
          const dz = b[1] - a[1];
          const len = Math.hypot(dx, dz);
          if (len < 0.02) continue;
          const steps = Math.max(1, Math.ceil(len / maxStep));
          for (let s = 0; s < steps; s++) {
            const t = s / steps;
            const x = a[0] + dx * t;
            const z = a[1] + dz * t;
            ring.push([x, Yfn(x, z) + 0.12, z]);
          }
        }
        const m = ring.length;
        if (m < 3) continue;
        for (let i = 0; i < m; i++) {
          const A = ring[i];
          const B = ring[(i + 1) % m];
          // Segment quad (2 triangles)
          pushV(A, B, 0, -1, 0);
          pushV(A, B, 1, -1, 0);
          pushV(A, B, 1, 1, 0);
          pushV(A, B, 0, -1, 0);
          pushV(A, B, 1, 1, 0);
          pushV(A, B, 0, 1, 0);
          // Round corner cap at vertex A so joins are always closed and smooth
          for (let k = 0; k < CAP_SIDES; k++) {
            const c0 = CAP_XY[k];
            const c1 = CAP_XY[k + 1];
            pushV(A, A, 0, 0, 1);
            pushV(A, A, c0[0], c0[1], 1);
            pushV(A, A, c1[0], c1[1], 1);
          }
          segCount++;
        }
      }
    }

    if (!posA.length) return 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(posA, 3));
    geo.setAttribute('aPosB', new THREE.Float32BufferAttribute(posB, 3));
    geo.setAttribute('aParam', new THREE.Float32BufferAttribute(param, 3));

    const edgeMesh = new THREE.Mesh(geo, strong ? matStrongEdge : matMarkEdge);
    edgeMesh.frustumCulled = false;
    edgeMesh.renderOrder = orderBase;

    const coreMesh = new THREE.Mesh(geo, strong ? matStrongCore : matMarkCore);
    coreMesh.frustumCulled = false;
    coreMesh.renderOrder = orderBase + 1;

    group.add(edgeMesh, coreMesh);
    return segCount;
  }

  // =========================================================
  // BUILD TOWN WORLD (real Manchester from map.city)
  // =========================================================
  function buildTownWorld() {
    const T = map.city;
    const N = T.n;
    const F = 2;
    const NN = N * F;
    const scene = new THREE.Scene();
    scene.background = BG_COLOR;

    // Fast creek distance map
    const DR = new Float32Array((NN + 1) * (NN + 1)).fill(99);
    for (const l of T.river) {
      for (let k = 0; k + 3 < l.length; k += 2) {
        const a = l[k];
        const b = l[k + 1];
        const c = l[k + 2];
        const d = l[k + 3];
        const u = c - a;
        const v = d - b;
        const len2 = u * u + v * v || 1;
        const i0 = Math.max(0, Math.floor((Math.min(a, c) - 2) * F));
        const i1 = Math.min(NN, Math.ceil((Math.max(a, c) + 2) * F));
        const j0 = Math.max(0, Math.floor((Math.min(b, d) - 2) * F));
        const j1 = Math.min(NN, Math.ceil((Math.max(b, d) + 2) * F));
        for (let j = j0; j <= j1; j++) {
          const z = j / F;
          for (let i = i0; i <= i1; i++) {
            const x = i / F;
            const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / len2));
            const q = Math.hypot(x - a - t * u, z - b - t * v);
            const idx = j * (NN + 1) + i;
            if (q < DR[idx]) DR[idx] = q;
          }
        }
      }
    }

    // Gentle, smooth hills: 2-pass box smooth on T.h and about a third of original height (0.05 vs 0.15)
    let lo = Infinity;
    for (let k = 0; k < T.h.length; k++) if (T.h[k] < lo) lo = T.h[k];
    const smoothH = new Float32Array(T.h.length);
    for (let k = 0; k < T.h.length; k++) smoothH[k] = T.h[k] - lo;
    const tmpH = new Float32Array(T.h.length);
    for (let pass = 0; pass < 2; pass++) {
      const src = pass % 2 === 0 ? smoothH : tmpH;
      const dst = pass % 2 === 0 ? tmpH : smoothH;
      for (let j = 0; j <= N; j++) {
        for (let i = 0; i <= N; i++) {
          let sum = 0;
          let wt = 0;
          for (let dj = -1; dj <= 1; dj++) {
            const jj = Math.max(0, Math.min(N, j + dj));
            for (let di = -1; di <= 1; di++) {
              const ii = Math.max(0, Math.min(N, i + di));
              const w = di === 0 && dj === 0 ? 4 : di === 0 || dj === 0 ? 2 : 1;
              sum += src[jj * (N + 1) + ii] * w;
              wt += w;
            }
          }
          dst[j * (N + 1) + i] = sum / wt;
        }
      }
    }
    const raw = (x, z) => {
      x = Math.max(0, Math.min(N - 0.001, x));
      z = Math.max(0, Math.min(N - 0.001, z));
      const i = x | 0;
      const j = z | 0;
      const f = x - i;
      const g = z - j;
      const h = (a, b) => smoothH[b * (N + 1) + a];
      return ((h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g) * 0.05;
    };

    const HT = new Float32Array((NN + 1) * (NN + 1));
    for (let j = 0; j <= NN; j++) {
      for (let i = 0; i <= NN; i++) {
        const x = i / F;
        const z = j / F;
        const idx = j * (NN + 1) + i;
        const d = DR[idx];
        // Smooth, shallow river bank depression (no cliff or terrace)
        let dip = 0;
        if (d < 0.65) {
          dip = 0.36;
        } else if (d < 1.35) {
          const t = (d - 0.65) / 0.7;
          const s = t * t * (3 - 2 * t);
          dip = 0.36 * (1 - s);
        }
        HT[idx] = raw(x, z) - dip;
      }
    }

    const Y = (x, z) => {
      x = Math.max(0, Math.min(N - 0.01, x)) * F;
      z = Math.max(0, Math.min(N - 0.01, z)) * F;
      const i = x | 0;
      const j = z | 0;
      const f = x - i;
      const g = z - j;
      const h = (a, b) => HT[b * (NN + 1) + a];
      return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g;
    };

    // Blocked grid (river, lakes, roads) so dirt, stakes, fences, crops and buildings never sit on them
    const blockedGrid = new Uint8Array((NN + 1) * (NN + 1));
    for (let idx = 0; idx < DR.length; idx++) {
      if (DR[idx] < 1.35) blockedGrid[idx] = 1;
    }
    const pip = (px, pz, poly) => {
      let inside = false;
      for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
        const xi = poly[i];
        const zi = poly[i + 1];
        const xj = poly[j];
        const zj = poly[j + 1];
        if ((zi > pz) !== (zj > pz) && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi) inside = !inside;
      }
      return inside;
    };
    const markSegment = (a, b, c, d, rad) => {
      const u = c - a;
      const v = d - b;
      const len2 = u * u + v * v || 1;
      const i0 = Math.max(0, Math.floor((Math.min(a, c) - rad) * F));
      const i1 = Math.min(NN, Math.ceil((Math.max(a, c) + rad) * F));
      const j0 = Math.max(0, Math.floor((Math.min(b, d) - rad) * F));
      const j1 = Math.min(NN, Math.ceil((Math.max(b, d) + rad) * F));
      for (let j = j0; j <= j1; j++) {
        const z = j / F;
        for (let i = i0; i <= i1; i++) {
          const x = i / F;
          const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / len2));
          if (Math.hypot(x - a - t * u, z - b - t * v) <= rad) {
            blockedGrid[j * (NN + 1) + i] = 1;
          }
        }
      }
    };
    for (const l of T.water) {
      let minX = N;
      let maxX = 0;
      let minZ = N;
      let maxZ = 0;
      for (let k = 0; k < l.length; k += 2) {
        if (l[k] < minX) minX = l[k];
        if (l[k] > maxX) maxX = l[k];
        if (l[k + 1] < minZ) minZ = l[k + 1];
        if (l[k + 1] > maxZ) maxZ = l[k + 1];
      }
      const i0 = Math.max(0, Math.floor((minX - 0.6) * F));
      const i1 = Math.min(NN, Math.ceil((maxX + 0.6) * F));
      const j0 = Math.max(0, Math.floor((minZ - 0.6) * F));
      const j1 = Math.min(NN, Math.ceil((maxZ + 0.6) * F));
      for (let j = j0; j <= j1; j++) {
        const z = j / F;
        for (let i = i0; i <= i1; i++) {
          if (pip(i / F, z, l)) blockedGrid[j * (NN + 1) + i] = 1;
        }
      }
      for (let k = 0; k + 3 < l.length; k += 2) markSegment(l[k], l[k + 1], l[k + 2], l[k + 3], 0.45);
    }
    for (const [k, l] of T.roads) {
      const rad = ([0.25, 0.36, 0.43, 0.75][k] || 0.35) + 0.22;
      for (let q = 0; q + 3 < l.length; q += 2) markSegment(l[q], l[q + 1], l[q + 2], l[q + 3], rad);
    }
    const isBlocked = (x, z) => {
      const ix = Math.max(0, Math.min(NN, Math.round(x * F)));
      const iz = Math.max(0, Math.min(NN, Math.round(z * F)));
      return blockedGrid[iz * (NN + 1) + ix] === 1;
    };
    const nudgeFree = (x, z) => {
      if (!isBlocked(x, z)) return [x, z];
      for (const rad of [0.45, 0.85, 1.3, 1.85, 2.5, 3.2]) {
        for (let a = 0; a < 12; a++) {
          const ang = (a / 12) * Math.PI * 2;
          const nx = Math.max(1.5, Math.min(N - 1.5, x + Math.cos(ang) * rad));
          const nz = Math.max(1.5, Math.min(N - 1.5, z + Math.sin(ang) * rad));
          if (!isBlocked(nx, nz)) return [nx, nz];
        }
      }
      return [x, z];
    };

    // Field cell ownership
    const fieldOfCell = new Map();
    const fieldCells = new Map();
    const fieldMids = new Map();
    for (let idx = 0; idx < T.fields.length; idx++) {
      const id = 't' + idx;
      const rawC = T.fields[idx].c;
      const list = [];
      let sx = 0;
      let sz = 0;
      for (let k = 0; k < rawC.length; k += 2) {
        const x = rawC[k];
        const z = rawC[k + 1];
        fieldOfCell.set(x + ',' + z, id);
        list.push([x, z]);
        sx += x + 0.5;
        sz += z + 0.5;
      }
      fieldCells.set(id, list);
      fieldMids.set(id, list.length ? [sx / list.length, sz / list.length] : [N / 2, N / 2]);
    }

    // Painted ground canvas (2048x2048, E=16)
    const E = 16;
    const baseC = document.createElement('canvas');
    baseC.width = baseC.height = N * E;
    const bg = baseC.getContext('2d');
    bg.fillStyle = '#92a858';
    bg.fillRect(0, 0, N * E, N * E);

    // Calm grass with soft patches (no dark stripes or harsh contrast)
    {
      const I = bg.getImageData(0, 0, N * E, N * E);
      const D = I.data;
      const C = ['#889f50', '#90a656', '#97ad5c', '#9fb463'].map(hexRgb);
      for (let z = 0; z < N * E; z += 2) {
        const v = z / E;
        for (let x = 0; x < N * E; x += 2) {
          const u = x / E;
          const n = sm(u * 0.16 + 4, v * 0.16) * 0.72 + sm(u * 0.52, v * 0.52 + 7) * 0.28;
          const t = Math.max(0, Math.min(0.999, (n - 0.2) / 0.6)) * (C.length - 1);
          const k0 = t | 0;
          const k1 = Math.min(C.length - 1, k0 + 1);
          const f = t - k0;
          const r = (C[k0][0] + (C[k1][0] - C[k0][0]) * f) | 0;
          const g = (C[k0][1] + (C[k1][1] - C[k0][1]) * f) | 0;
          const b = (C[k0][2] + (C[k1][2] - C[k0][2]) * f) | 0;
          const o0 = (z * N * E + x) * 4;
          const o1 = o0 + 4;
          const o2 = o0 + N * E * 4;
          const o3 = o2 + 4;
          D[o0] = D[o1] = D[o2] = D[o3] = r;
          D[o0 + 1] = D[o1 + 1] = D[o2 + 1] = D[o3 + 1] = g;
          D[o0 + 2] = D[o1 + 2] = D[o2 + 2] = D[o3 + 2] = b;
        }
      }
      bg.putImageData(I, 0, 0);
    }

    const stroke = (ctx, l, w, c, d) => {
      ctx.beginPath();
      for (let k = 0; k < l.length; k += 2) ctx[k ? 'lineTo' : 'moveTo'](l[k] * E, l[k + 1] * E);
      ctx.strokeStyle = c;
      ctx.lineWidth = w * E;
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.setLineDash(d || []);
      ctx.stroke();
      ctx.setLineDash([]);
    };

    const paintWaterAndRoads = (ctx) => {
      // Smooth grassy-sand river banks (no harsh muddy brown stripes)
      for (const l of T.river) {
        stroke(ctx, l, 2.15, '#869d52');
        stroke(ctx, l, 1.55, '#99a86d');
      }
      for (const l of T.water) {
        ctx.beginPath();
        for (let k = 0; k < l.length; k += 2) ctx[k ? 'lineTo' : 'moveTo'](l[k] * E, l[k + 1] * E);
        ctx.closePath();
        ctx.fillStyle = '#4c9eb0';
        ctx.fill();
        ctx.strokeStyle = '#9aa872';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      // Asphalt grey streets with light curb/sidewalk edge and NO black outline.
      // Pass 1: all curbs (clean joins at crossings).
      // Pass 2: all asphalt fills.
      // Pass 3: markings (yellow center line on main roads, white dashed lane lines on I-24 dual carriageways).
      const curbW = [0.44, 0.66, 0.86, 0.50];
      const curbC = ['#cbc8bf', '#c8c6bd', '#c6c4bb', '#c4c2b9'];
      const fillW = [0.32, 0.52, 0.70, 0.40];
      const fillC = ['#7e8185', '#6b6e72', '#616468', '#585c60'];
      for (const tier of [0, 1, 2, 3]) {
        for (const [k, l] of T.roads) {
          if (k === tier) stroke(ctx, l, curbW[k], curbC[k]);
        }
      }
      for (const tier of [0, 1, 2, 3]) {
        for (const [k, l] of T.roads) {
          if (k === tier) stroke(ctx, l, fillW[k], fillC[k]);
        }
      }
      // Road markings on top of clean asphalt joins
      for (const [k, l] of T.roads) {
        if (k === 1) stroke(ctx, l, 0.055, '#e8cd6b');
        else if (k === 2) stroke(ctx, l, 0.07, '#edd26e');
        else if (k === 3) stroke(ctx, l, 0.055, '#edf0f2', [6, 6]);
      }
    };

    const townMarks = Array.isArray(landmarks?.town) ? landmarks.town : [];
    const lmClearZones = [];
    const lmBldZones = [];
    for (const lm of townMarks) {
      if (lm.kind === 'court') {
        lmClearZones.push({ x: lm.x, z: lm.z, r: 2.1, kind: 'court', lm });
        lmBldZones.push({ x: lm.x, z: lm.z, r: 1.95, kind: 'court' });
      } else if (lm.kind === 'city' && /City Hall/i.test(lm.name)) {
        lmClearZones.push({ x: lm.x, z: lm.z, r: 1.2, kind: 'cityHall', lm });
        lmBldZones.push({ x: lm.x, z: lm.z, r: 0.95, kind: 'cityHall' });
      } else if (lm.kind === 'school') {
        lmClearZones.push({ x: lm.x, z: lm.z, r: 1.8, kind: 'school', lm });
        lmBldZones.push({ x: lm.x, z: lm.z, r: 1.25, kind: 'school' });
      } else if (lm.kind === 'station' && /fire/i.test(lm.name)) {
        lmClearZones.push({ x: lm.x, z: lm.z, r: 1.3, kind: 'fire', lm });
        lmBldZones.push({ x: lm.x, z: lm.z, r: 0.95, kind: 'fire' });
      } else if (lm.kind === 'health') {
        lmClearZones.push({ x: lm.x, z: lm.z, r: 2.0, kind: 'hospital', lm });
        lmBldZones.push({ x: lm.x, z: lm.z, r: 1.35, kind: 'hospital' });
      } else if (lm.kind === 'park') {
        lmClearZones.push({ x: lm.x, z: lm.z, r: 2.6, kind: 'park', lm });
      }
    }
    const inLandmarkZone = (x, z) => lmClearZones.some((z0) => Math.hypot(x - z0.x, z - z0.z) < z0.r);
    const inLandmarkBld = (x, z, pad = 0) => lmBldZones.some((z0) => Math.hypot(x - z0.x, z - z0.z) < z0.r + pad);

    const paintLandmarkGround = (ctx) => {
      for (const z0 of lmClearZones) {
        const px = z0.x * E;
        const pz = z0.z * E;
        if (z0.kind === 'court') {
          // Open courthouse lawn inside and around the square
          const sq = 1.85 * E;
          ctx.fillStyle = '#89a352';
          ctx.fillRect(px - sq, pz - sq, sq * 2, sq * 2);
          // Crosswalk paths to the courthouse
          ctx.fillStyle = '#d8d2bc';
          ctx.fillRect(px - 0.16 * E, pz - sq, 0.32 * E, sq * 2);
          ctx.fillRect(px - sq, pz - 0.16 * E, sq * 2, 0.32 * E);
        } else if (z0.kind === 'park') {
          // Open park grass and winding stone path + branch
          const rx = 2.55 * E;
          const ry = 2.15 * E;
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(px, pz, rx, ry, 0.2, 0, Math.PI * 2);
          ctx.fillStyle = '#86a54f';
          ctx.fill();
          ctx.strokeStyle = '#c4be9f';
          ctx.lineWidth = 0.40 * E;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(px - rx * 0.72, pz + ry * 0.32);
          ctx.quadraticCurveTo(px, pz - ry * 0.42, px + rx * 0.72, pz + ry * 0.18);
          ctx.stroke();
          ctx.strokeStyle = '#dcd6bc';
          ctx.lineWidth = 0.28 * E;
          ctx.stroke();
          // Secondary spur path
          ctx.beginPath();
          ctx.moveTo(px - rx * 0.08, pz - ry * 0.06);
          ctx.quadraticCurveTo(px - rx * 0.22, pz + ry * 0.38, px + rx * 0.12, pz + ry * 0.65);
          ctx.strokeStyle = '#dcd6bc';
          ctx.lineWidth = 0.22 * E;
          ctx.stroke();
          ctx.restore();
        } else if (z0.kind === 'school') {
          // School athletic field beside the school building
          const fx = (z0.x + 1.55) * E;
          const fz = (z0.z + 0.15) * E;
          const fw = 1.65 * E;
          const fh = 1.15 * E;
          ctx.save();
          ctx.fillStyle = '#7da149';
          ctx.fillRect(fx - fw * 0.5, fz - fh * 0.5, fw, fh);
          // Mow stripes
          ctx.fillStyle = '#87ab52';
          for (let s = 0; s < 5; s += 2) {
            ctx.fillRect(fx - fw * 0.5 + (fw / 5) * s, fz - fh * 0.5, fw / 5, fh);
          }
          // Crisp white field markings
          ctx.strokeStyle = '#eef0e6';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(fx - fw * 0.44, fz - fh * 0.42, fw * 0.88, fh * 0.84);
          ctx.beginPath();
          ctx.moveTo(fx, fz - fh * 0.42);
          ctx.lineTo(fx, fz + fh * 0.42);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(fx, fz, fh * 0.18, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    };

    paintLandmarkGround(bg);
    paintWaterAndRoads(bg);

    // Transparent overlay of rivers, lakes and roads so dirt/crops never cover them
    const overlayC = document.createElement('canvas');
    overlayC.width = overlayC.height = N * E;
    paintLandmarkGround(overlayC.getContext('2d'));
    paintWaterAndRoads(overlayC.getContext('2d'));

    // Zones overlay canvas (from zones.json: h houses green, m mixed darker green, c business blue, i industry orange, f farm tan)
    let zoneC = null;
    if (zones && Array.isArray(zones.rows) && zones.rows.length) {
      zoneC = document.createElement('canvas');
      zoneC.width = zoneC.height = N * E;
      const zg = zoneC.getContext('2d');
      const ZONE_COLS = {
        h: '#4caf50',
        m: '#1f6b32',
        c: '#2d7dd2',
        i: '#e67e22',
        f: '#d4b475',
      };
      for (let j = 0; j < Math.min(N, zones.rows.length); j++) {
        const row = zones.rows[j];
        for (let i = 0; i < Math.min(N, row.length); i++) {
          const col = ZONE_COLS[row[i]];
          if (col) {
            zg.fillStyle = col;
            zg.fillRect(i * E, j * E, E, E);
          }
        }
      }
    }

    // Working ground canvas
    const c2 = document.createElement('canvas');
    c2.width = c2.height = N * E;
    const g2 = c2.getContext('2d');
    g2.drawImage(baseC, 0, 0);

    const tx = new THREE.CanvasTexture(c2);
    tx.magFilter = THREE.NearestFilter;
    tx.minFilter = THREE.LinearMipmapLinearFilter;
    tx.anisotropy = 4;
    tx.colorSpace = THREE.SRGBColorSpace;

    const pg = new THREE.PlaneGeometry(N, N, NN, NN);
    pg.rotateX(-Math.PI / 2);
    pg.translate(N / 2, 0, N / 2);
    for (let k = 0; k < HT.length; k++) pg.attributes.position.setY(k, HT[k]);
    pg.computeVertexNormals();
    const gr = new THREE.Mesh(pg, toon({ map: tx }));
    gr.receiveShadow = true;
    gr.castShadow = false;
    scene.add(gr);

    // Grass skirt past the map edge so no sky or cutoff ever shows
    {
      const EXT = 64;
      const tileC = document.createElement('canvas');
      tileC.width = tileC.height = 128;
      const tg = tileC.getContext('2d');
      const I = tg.createImageData(128, 128);
      const D = I.data;
      const COL = ['#889f50', '#90a656', '#97ad5c', '#9fb463'].map(hexRgb);
      for (let z = 0; z < 128; z += 2) {
        const v = (z / 128) * 8;
        for (let x = 0; x < 128; x += 2) {
          const u = (x / 128) * 8;
          const n = sm(u * 0.4 + 4, v * 0.4) * 0.7 + sm(u * 1.1, v * 1.1 + 7) * 0.3;
          const t = Math.max(0, Math.min(0.999, (n - 0.2) / 0.6)) * (COL.length - 1);
          const k0 = t | 0;
          const k1 = Math.min(COL.length - 1, k0 + 1);
          const f = t - k0;
          const r = (COL[k0][0] + (COL[k1][0] - COL[k0][0]) * f) | 0;
          const g = (COL[k0][1] + (COL[k1][1] - COL[k0][1]) * f) | 0;
          const b = (COL[k0][2] + (COL[k1][2] - COL[k0][2]) * f) | 0;
          const o0 = (z * 128 + x) * 4;
          const o1 = o0 + 4;
          const o2 = o0 + 128 * 4;
          const o3 = o2 + 4;
          D[o0] = D[o1] = D[o2] = D[o3] = r;
          D[o0 + 1] = D[o1 + 1] = D[o2 + 1] = D[o3 + 1] = g;
          D[o0 + 2] = D[o1 + 2] = D[o2 + 2] = D[o3 + 2] = b;
          D[o0 + 3] = D[o1 + 3] = D[o2 + 3] = D[o3 + 3] = 255;
        }
      }
      tg.putImageData(I, 0, 0);
      const skirtTx = new THREE.CanvasTexture(tileC);
      skirtTx.wrapS = skirtTx.wrapT = THREE.RepeatWrapping;
      skirtTx.magFilter = THREE.NearestFilter;
      skirtTx.minFilter = THREE.LinearMipmapLinearFilter;
      skirtTx.colorSpace = THREE.SRGBColorSpace;
      const skirtMat = toon({ map: skirtTx });

      // Build seamless skirt strips around all 4 sides + 4 corners, matching edge HT
      const addSkirtPlane = (x0, z0, x1, z1, sx, sz) => {
        const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, sx, sz);
        g.rotateX(-Math.PI / 2);
        g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
        const posA = g.attributes.position;
        const uvA = g.attributes.uv;
        for (let k = 0; k < posA.count; k++) {
          const px = posA.getX(k);
          const pz = posA.getZ(k);
          posA.setY(k, Y(px, pz) - 0.02);
          uvA.setXY(k, px / 16, pz / 16);
        }
        g.computeVertexNormals();
        const m = new THREE.Mesh(g, skirtMat);
        m.receiveShadow = true;
        scene.add(m);
      };
      addSkirtPlane(-EXT, 0, 0, N, 4, N);
      addSkirtPlane(N, 0, N + EXT, N, 4, N);
      addSkirtPlane(-EXT, -EXT, N + EXT, 0, N + 8, 4);
      addSkirtPlane(-EXT, N, N + EXT, N + EXT, N + 8, 4);
    }

    // Creek water ribbon — smooth banks, one calm water color with light ripples
    const wp = [];
    const wi = [];
    for (const l of T.river) {
      const D = [];
      for (let k = 0; k + 3 < l.length; k += 2) {
        const n = Math.max(1, Math.ceil(Math.hypot(l[k + 2] - l[k], l[k + 3] - l[k + 1]) / 0.3));
        for (let q = 0; q < n; q++) D.push([l[k] + ((l[k + 2] - l[k]) * q) / n, l[k + 1] + ((l[k + 3] - l[k + 1]) * q) / n]);
      }
      if (l.length >= 2) D.push([l[l.length - 2], l[l.length - 1]]);
      D.forEach(([x, z], k) => {
        const a = D[Math.max(0, k - 1)];
        const b = D[Math.min(D.length - 1, k + 1)];
        const u = b[0] - a[0];
        const v = b[1] - a[1];
        const m = Math.hypot(u, v) || 1;
        const y = raw(x, z) - 0.18;
        const o = wp.length / 3;
        wp.push(x - (v / m) * 0.96, y, z + (u / m) * 0.96, x + (v / m) * 0.96, y, z - (u / m) * 0.96);
        if (k) wi.push(o - 2, o - 1, o, o - 1, o + 1, o);
      });
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
    wg.setIndex(wi);
    wg.computeVertexNormals();
    const wm = new THREE.Mesh(
      wg,
      bands(
        toon({ color: '#4c9eb0', side: THREE.DoubleSide }),
        'float q=sin(wp.x*2.4+wp.z*5.8+tm*1.2)*sin(wp.z*1.9-wp.x*4.2+tm*.8);if(q>.72)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.95,.97),.38);'
      )
    );
    wm.receiveShadow = true;
    scene.add(wm);

    // Static buildings & cars
    const staticBatch = makeBatch();
    const taken = new Set();
    const bldHash = new Map();
    const BCELL = 2;
    const placedBlds = [];
    const COMMERCIAL_KINDS = new Set(['shop', 'food', 'office', 'hotel', 'industry']);

    const addToBldHash = (b) => {
      placedBlds.push(b);
      const ahw = b.aabbHW !== undefined ? b.aabbHW : b.hw;
      const ahd = b.aabbHD !== undefined ? b.aabbHD : b.hd;
      const x0 = Math.floor((b.x - ahw - 0.5) / BCELL);
      const x1 = Math.floor((b.x + ahw + 0.5) / BCELL);
      const z0 = Math.floor((b.z - ahd - 0.5) / BCELL);
      const z1 = Math.floor((b.z + ahd + 0.5) / BCELL);
      for (let gz = z0; gz <= z1; gz++) {
        for (let gx = x0; gx <= x1; gx++) {
          const k = gx + ',' + gz;
          let arr = bldHash.get(k);
          if (!arr) {
            arr = [];
            bldHash.set(k, arr);
          }
          arr.push(b);
        }
      }
    };

    const hitsBuilding = (x, z, pad = 0.25) => {
      if (inLandmarkBld(x, z, pad)) return true;
      const gx = Math.floor(x / BCELL);
      const gz = Math.floor(z / BCELL);
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const arr = bldHash.get((gx + dx) + ',' + (gz + dz));
          if (!arr) continue;
          for (const b of arr) {
            if (b.cosA !== undefined) {
              const rx = x - b.x;
              const rz = z - b.z;
              const lx = rx * b.cosA + rz * b.sinA;
              const lz = -rx * b.sinA + rz * b.cosA;
              if (Math.abs(lx) < b.hw + pad && Math.abs(lz) < b.hd + pad) return true;
            } else if (Math.abs(x - b.x) < b.hw + pad && Math.abs(z - b.z) < b.hd + pad) {
              return true;
            }
          }
        }
      }
      return false;
    };

    const nearBuildingStats = (x, z, rad = 2.1) => {
      let count = 0;
      let commercial = false;
      const gx = Math.floor(x / BCELL);
      const gz = Math.floor(z / BCELL);
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const arr = bldHash.get((gx + dx) + ',' + (gz + dz));
          if (!arr) continue;
          for (const b of arr) {
            const dist = Math.hypot(x - b.x, z - b.z);
            if (dist < rad) {
              count++;
              if (COMMERCIAL_KINDS.has(b.kind)) commercial = true;
            }
          }
        }
      }
      return { count, commercial };
    };

    const bldList = Array.isArray(buildings) ? buildings : Array.isArray(buildings?.buildings) ? buildings.buildings : null;
    const lotList = Array.isArray(lots) ? lots : Array.isArray(lots?.lots) ? lots.lots : null;
    const staticModelBatch = makeModelBatch();
    let modelBuildingsDrawn = 0;

    // Identify real Manchester church locations from places-now.json
    const placeList = Array.isArray(places?.places) ? places.places : Array.isArray(places) ? places : [];
    const churchPlaces = placeList.filter(
      (p) =>
        p &&
        typeof p.name === 'string' &&
        /\b(church|chapel|baptist|methodist|presbyterian|nazarene|catholic|lutheran|apostolic|pentecostal)\b/i.test(p.name) &&
        !/funeral/i.test(p.name)
    );
    const churchBldIdx = new Set();
    const unmatchedChurches = [];
    if (bldList && bldList.length && churchPlaces.length) {
      for (const cp of churchPlaces) {
        let bestI = -1;
        let bestD = 1.4;
        for (let bi = 0; bi < bldList.length; bi++) {
          const b = bldList[bi];
          const d = Math.hypot(b[0] - cp.x, b[1] - cp.z);
          if (d < bestD && !inLandmarkBld(b[0], b[1], 0)) {
            bestD = d;
            bestI = bi;
          }
        }
        if (bestI >= 0) churchBldIdx.add(bestI);
        else if (cp.x >= 1 && cp.x <= N - 1 && cp.z >= 1 && cp.z <= N - 1) unmatchedChurches.push(cp);
      }
    }

    if (bldList && bldList.length) {
      // SimCity scale: houses & mobile homes 1.7x wide, other buildings 1.3x wide.
      // Shrink only where neighbors would overlap.
      const cands = [];
      const candHash = new Map();
      const CCELL = 3;
      for (let bi = 0; bi < bldList.length; bi++) {
        const [bx, bz, rawW, rawD, angle, rawKind, heightM] = bldList[bi];
        if (!Number.isFinite(bx) || !Number.isFinite(bz) || bx < 0 || bx > N || bz < 0 || bz > N) continue;
        if (inLandmarkBld(bx, bz, 0)) continue;
        const rw = Math.max(0.08, Number(rawW) || 0.2);
        const rd = Math.max(0.08, Number(rawD) || 0.2);
        const ang = Number(angle) || 0;
        const kind = churchBldIdx.has(bi) ? 'church' : rawKind || 'other';
        const hMul = kind === 'house' || kind === 'mobile' ? 1.7 : 1.3;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        const tHW = rw * hMul * 0.5;
        const tHD = rd * hMul * 0.5;
        const aabbHW = Math.abs(tHW * cosA) + Math.abs(tHD * sinA);
        const aabbHD = Math.abs(tHW * sinA) + Math.abs(tHD * cosA);
        const c = { bi, x: bx, z: bz, rawW: rw, rawD: rd, ang, kind, heightM, hMul, cosA, sinA, tHW, tHD, aabbHW, aabbHD };
        cands.push(c);
        const x0 = Math.floor((bx - aabbHW - 0.5) / CCELL);
        const x1 = Math.floor((bx + aabbHW + 0.5) / CCELL);
        const z0 = Math.floor((bz - aabbHD - 0.5) / CCELL);
        const z1 = Math.floor((bz + aabbHD + 0.5) / CCELL);
        for (let gz = z0; gz <= z1; gz++) {
          for (let gx = x0; gx <= x1; gx++) {
            const k = gx + ',' + gz;
            let arr = candHash.get(k);
            if (!arr) {
              arr = [];
              candHash.set(k, arr);
            }
            arr.push(c);
          }
        }
      }

      let drawn = 0;
      const parkingLots = [];
      for (let ci = 0; ci < cands.length; ci++) {
        const a = cands[ci];
        let minFactor = 1.0;
        const x0 = Math.floor((a.x - a.aabbHW - 0.5) / CCELL);
        const x1 = Math.floor((a.x + a.aabbHW + 0.5) / CCELL);
        const z0 = Math.floor((a.z - a.aabbHD - 0.5) / CCELL);
        const z1 = Math.floor((a.z + a.aabbHD + 0.5) / CCELL);
        const gap = 0.035;
        for (let gz = z0; gz <= z1; gz++) {
          for (let gx = x0; gx <= x1; gx++) {
            const arr = candHash.get(gx + ',' + gz);
            if (!arr) continue;
            for (let k = 0; k < arr.length; k++) {
              const b = arr[k];
              if (b === a) continue;
              if (a.kind !== 'shed' && b.kind === 'shed') continue;
              const dx = b.x - a.x;
              const dz = b.z - a.z;
              const dist = Math.hypot(dx, dz);
              if (dist < 1e-4 || dist > a.aabbHW + a.aabbHD + b.aabbHW + b.aabbHD + gap) continue;
              const ux = dx / dist;
              const uz = dz / dist;
              const extA = a.tHW * Math.abs(ux * a.cosA + uz * a.sinA) + a.tHD * Math.abs(-ux * a.sinA + uz * a.cosA);
              const extB = b.tHW * Math.abs(ux * b.cosA + uz * b.sinA) + b.tHD * Math.abs(-ux * b.sinA + uz * b.cosA);
              if (extA + extB + gap > dist) {
                const allow = Math.max(0, (dist - gap) / (extA + extB));
                if (allow < minFactor) minFactor = allow;
              }
            }
          }
        }
        const effMul = Math.max(0.92, a.hMul * minFactor);
        const w = a.rawW * effMul;
        const d = a.rawD * effMul;
        if (models) {
          const geo = pickVariant(a.kind, a.x, a.z) || pickVariant('other', a.x, a.z);
          addModelFootprint(staticModelBatch, Y, geo, a.x, a.z, w, d, a.ang, a.kind, a.heightM, null, effMul);
          modelBuildingsDrawn++;
        } else {
          const seed = rnd(a.x * 13.1 + a.bi * 0.37, a.z * 17.7 + a.bi * 0.19);
          addRealBuilding(staticBatch, Y, a.x, a.z, w, d, a.ang, a.kind, a.heightM, seed);
        }
        const aabbHW = (Math.abs(w * a.cosA) + Math.abs(d * a.sinA)) * 0.5;
        const aabbHD = (Math.abs(w * a.sinA) + Math.abs(d * a.cosA)) * 0.5;
        addToBldHash({ x: a.x, z: a.z, hw: w * 0.5, hd: d * 0.5, cosA: a.cosA, sinA: a.sinA, aabbHW, aabbHD, kind: a.kind });
        taken.add(Math.floor(a.x) + ',' + Math.floor(a.z));
        if (a.kind === 'shop' || a.kind === 'food') {
          parkingLots.push([a.x, a.z, w, d, a.ang]);
        }
        drawn++;
      }

      // Paint rotated asphalt parking pavement for shops & food on baseC, then re-composite roads/water/landmarks on top
      const shopParkingLots = parkingLots;
      if (parkingLots.length) {
        for (const [px, pz, w, d, ang] of parkingLots) {
          const pw = (w + 0.56) * E;
          const pd = (d + 0.56) * E;
          bg.save();
          bg.translate(px * E, pz * E);
          bg.rotate(ang);
          bg.fillStyle = '#c4c2b9';
          bg.fillRect(-pw * 0.5 - 1.5, -pd * 0.5 - 1.5, pw + 3, pd + 3);
          bg.fillStyle = '#75797d';
          bg.fillRect(-pw * 0.5, -pd * 0.5, pw, pd);
          // Subtle white parking stall lines along the front edge
          bg.strokeStyle = 'rgba(235,237,232,0.55)';
          bg.lineWidth = 1;
          const step = Math.max(4, E * 0.28);
          for (let sx = -pw * 0.42; sx <= pw * 0.42; sx += step) {
            bg.beginPath();
            bg.moveTo(sx, pd * 0.5 - 1);
            bg.lineTo(sx, pd * 0.5 - Math.min(6, pd * 0.2));
            bg.stroke();
          }
          bg.restore();
        }
        bg.drawImage(overlayC, 0, 0);
        g2.drawImage(baseC, 0, 0);
        tx.needsUpdate = true;
      }

      // Parked cars beside shops (cheap instanced car models)
      if (models && shopParkingLots.length) {
        const carList = models.list('car');
        if (carList.length) {
          const parked = [];
          for (let pi = 0; pi < shopParkingLots.length; pi++) {
            const [px, pz, w, d, ang] = shopParkingLots[pi];
            if (rnd(px * 3.7, pz * 5.1) > 0.55) continue;
            const cosA = Math.cos(ang);
            const sinA = Math.sin(ang);
            const slots = w >= d
              ? [[0, d * 0.5 + 0.22], [Math.min(0.45, w * 0.3), d * 0.5 + 0.22]]
              : [[w * 0.5 + 0.22, 0], [w * 0.5 + 0.22, Math.min(0.45, d * 0.3)]];
            for (let si = 0; si < slots.length; si++) {
              if (si === 1 && rnd(px * 9.1, pz * 2.3) > 0.45) continue;
              const [lx, lz] = slots[si];
              const cx = px + lx * cosA - lz * sinA;
              const cz = pz + lx * sinA + lz * cosA;
              if (cx < 1.5 || cx > N - 1.5 || cz < 1.5 || cz > N - 1.5) continue;
              if (isBlocked(cx, cz) || hitsBuilding(cx, cz, 0.08)) continue;
              if (parked.some((p) => Math.hypot(p[0] - cx, p[1] - cz) < 0.42)) continue;
              const geo = pickVariant('car', cx, cz);
              const rotY = -ang + (w >= d ? 0 : Math.PI / 2);
              addModelInst(staticModelBatch, geo, cx, Y(cx, cz) + 0.015, cz, 2.55, 2.55, 2.55, rotY);
              parked.push([cx, cz]);
            }
          }
        }
      }

      window.TOWN_BUILT = { given: bldList.length, drawn };
      window.TOWN_LOTS = window.TOWN_BUILT;
    } else if (lotList && lotList.length) {
      const wantFootprint = (kind, acres, seed) => {
        const ac = Math.max(0.05, Number(acres) || 0.3);
        const f = Math.max(0.76, Math.min(1.85, 0.8 + 0.28 * Math.log2(ac / 0.35 + 1)));
        const flip = seed > 0.5;
        let w = 0.48;
        let d = 0.58;
        if (kind === 'house') {
          const s = Math.min(1.42, 0.78 + 0.24 * Math.log2(ac / 0.3 + 1));
          w = (0.44 + 0.06 * seed) * s;
          d = (0.56 + 0.08 * (1 - seed)) * s;
        } else if (kind === 'mobile') {
          const s = Math.min(1.25, 0.85 + 0.16 * Math.log2(ac / 0.3 + 1));
          w = 0.7 * s;
          d = 0.28 * s;
        } else if (kind === 'apartments') {
          w = 0.66 * Math.min(1.55, f);
          d = 0.48 * Math.min(1.55, f);
        } else if (kind === 'shop') {
          w = 0.74 * Math.min(1.65, f);
          d = 0.5 * Math.min(1.65, f);
        } else if (kind === 'food') {
          w = 0.64 * Math.min(1.4, f);
          d = 0.46 * Math.min(1.4, f);
        } else if (kind === 'office') {
          w = 0.52 * Math.min(1.4, f);
          d = 0.42 * Math.min(1.4, f);
        } else if (kind === 'industry') {
          w = 1.35 * Math.min(1.75, f);
          d = 0.82 * Math.min(1.75, f);
        } else if (kind === 'hotel') {
          w = 1.18 * Math.min(1.5, f);
          d = 0.54 * Math.min(1.5, f);
        } else {
          // public / other
          w = 0.64 * Math.min(1.55, f);
          d = 0.5 * Math.min(1.55, f);
        }
        return flip ? [d, w] : [w, d];
      };

      const isSpotBad = (x, z) => {
        if (x < 0.6 || x > N - 0.6 || z < 0.6 || z > N - 0.6) return true;
        if (isBlocked(x, z) || inLandmarkBld(x, z, 0.18)) return true;
        const dr = DR[Math.max(0, Math.min(NN, Math.round(z * F))) * (NN + 1) + Math.max(0, Math.min(NN, Math.round(x * F)))];
        return dr < 1.65;
      };

      const nudgeLotFree = (x, z, checkOverlap = false, minClear = 0.24) => {
        const okSpot = (nx, nz) => !isSpotBad(nx, nz) && (!checkOverlap || !hitsBuilding(nx, nz, minClear));
        if (okSpot(x, z)) return [x, z];
        for (const rad of [0.28, 0.55, 0.85, 1.2, 1.65, 2.2, 2.9, 3.8]) {
          for (let a = 0; a < 16; a++) {
            const ang = (a / 16) * Math.PI * 2;
            const nx = x + Math.cos(ang) * rad;
            const nz = z + Math.sin(ang) * rad;
            if (okSpot(nx, nz)) return [nx, nz];
          }
        }
        return null;
      };

      const fitScale = (x, z, w, d) => {
        let s = 1;
        const pad = 0.04;
        const gx = Math.floor(x / BCELL);
        const gz = Math.floor(z / BCELL);
        for (let dz = -1; dz <= 1; dz++) {
          for (let dx = -1; dx <= 1; dx++) {
            const arr = bldHash.get((gx + dx) + ',' + (gz + dz));
            if (!arr) continue;
            for (const b of arr) {
              const adx = Math.abs(x - b.x);
              const adz = Math.abs(z - b.z);
              const hw = (w * s) / 2;
              const hd = (d * s) / 2;
              if (adx < hw + b.hw + pad && adz < hd + b.hd + pad) {
                const sx = adx > b.hw + pad ? (adx - b.hw - pad) / (w * 0.5) : 0;
                const sz = adz > b.hd + pad ? (adz - b.hd - pad) / (d * 0.5) : 0;
                const allow = Math.max(sx, sz);
                if (allow < s) s = allow;
              }
            }
          }
        }
        // Also shrink if corners poke onto a road, river, lake, or landmark building
        for (let step = 0; step < 5 && s > 0.34; step++) {
          const hw = (w * s) * 0.45;
          const hd = (d * s) * 0.45;
          if (
            !isSpotBad(x - hw, z - hd) &&
            !isSpotBad(x + hw, z - hd) &&
            !isSpotBad(x - hw, z + hd) &&
            !isSpotBad(x + hw, z + hd)
          ) {
            break;
          }
          s *= 0.8;
        }
        return s;
      };

      let drawn = 0;
      const parkingLots = [];
      for (let li = 0; li < lotList.length; li++) {
        const [rawX, rawZ, kind, decade, acres] = lotList[li];
        const seed = rnd(rawX * 13.1 + li * 0.37, rawZ * 17.7 + li * 0.19);
        const [wantW, wantD] = wantFootprint(kind, acres, seed);

        let pt = nudgeLotFree(rawX, rawZ, false);
        if (!pt) continue;
        let [px, pz] = pt;
        let s = fitScale(px, pz, wantW, wantD);
        if (s < 0.36) {
          const alt = nudgeLotFree(rawX, rawZ, true, 0.22);
          if (alt) {
            px = alt[0];
            pz = alt[1];
            s = fitScale(px, pz, wantW, wantD);
          }
        }
        if (s < 0.22) continue;

        const w = Math.max(0.2, wantW * Math.min(1, s));
        const d = Math.max(0.2, wantD * Math.min(1, s));
        addLotBuilding(staticBatch, Y, px, pz, kind, decade, acres, w, d, seed);
        addToBldHash({ x: px, z: pz, hw: w * 0.5, hd: d * 0.5, kind });
        taken.add(Math.floor(px) + ',' + Math.floor(pz));
        if (kind === 'shop' || kind === 'food') {
          parkingLots.push([px, pz, w, d]);
        }
        drawn++;
      }

      // Paint parking pavement for shops & food on baseC, then re-composite roads/water/landmarks on top
      if (parkingLots.length) {
        for (const [px, pz, w, d] of parkingLots) {
          const pw = (w + 0.45) * E;
          const pd = (d + 0.45) * E;
          bg.fillStyle = '#8b8882';
          bg.fillRect(px * E - pw * 0.5, pz * E - pd * 0.5, pw, pd);
          bg.strokeStyle = '#a8a399';
          bg.lineWidth = 1;
          bg.strokeRect(px * E - pw * 0.5 + 1, pz * E - pd * 0.5 + 1, pw - 2, pd - 2);
        }
        bg.drawImage(overlayC, 0, 0);
        g2.drawImage(baseC, 0, 0);
        tx.needsUpdate = true;
      }

      window.TOWN_LOTS = { given: lotList.length, drawn };
    } else {
      for (const [i, j, k, t] of T.b) {
        if (inLandmarkZone(i + 0.5, j + 0.5)) continue;
        taken.add(i + ',' + j);
        if (k === 'H') addHouse(staticBatch, Y, i + 0.5, j + 0.5, t, rnd(i, j));
        else addBig(staticBatch, Y, i + 0.5, j + 0.5, k, t);
      }
      window.TOWN_LOTS = { given: 0, drawn: 0 };
    }

    // Recognizable civic landmarks from landmarks.json (using models.js civic models)
    const addCivicModel = (kind, x, z, sx, sy, sz, rotY = 0) => {
      const geo = models && models.get(kind);
      if (!geo) return false;
      addModelInst(staticModelBatch, geo, x, Y(x, z) - 0.04, z, sx, sy, sz, rotY);
      modelBuildingsDrawn++;
      return true;
    };

    for (const z0 of lmClearZones) {
      if (z0.kind === 'court') {
        if (!addCivicModel('courthouse', z0.x, z0.z, 2.85, 2.85, 2.85)) addCourthouse(staticBatch, Y, z0.x, z0.z, 1.15);
      } else if (z0.kind === 'cityHall') {
        if (!addCivicModel('city-hall', z0.x, z0.z, 2.0, 2.1, 2.0)) addCityHall(staticBatch, Y, z0.x, z0.z, 0.9);
      } else if (z0.kind === 'school') {
        if (!addCivicModel('school', z0.x, z0.z, 1.7, 2.1, 1.7)) addSchool(staticBatch, Y, z0.x, z0.z, 1);
      } else if (z0.kind === 'fire') {
        if (!addCivicModel('fire-station', z0.x, z0.z, 1.95, 2.05, 1.95)) addStation(staticBatch, Y, z0.x, z0.z, 0.92);
      } else if (z0.kind === 'hospital') {
        if (!addCivicModel('hospital', z0.x, z0.z, 2.15, 2.15, 2.15)) addHospital(staticBatch, Y, z0.x, z0.z, 1);
      }
    }
    for (const cp of unmatchedChurches) {
      addCivicModel('church', cp.x, cp.z, 1.6, 1.6, 1.6);
    }

    // Cars from kits/car-kit: a few on main roads, police car at Police, fire truck at each fire station
    const carVariants = models ? models.list('car') : [];
    const policeGeo = models ? models.get('police') : null;
    const fireGeo = models ? models.get('firetruck') : null;
    if (carVariants.length) {
      const placedCars = [];
      for (const [k, l] of T.roads) {
        if (!k) continue; // main roads only (k = 1, 2, 3)
        for (let q = 0; q + 3 < l.length; q += 2) {
          const dx = l[q + 2] - l[q];
          const dz = l[q + 3] - l[q + 1];
          const len = Math.hypot(dx, dz);
          if (len < 0.55) continue;
          const x = (l[q] + l[q + 2]) * 0.5;
          const z = (l[q + 1] + l[q + 3]) * 0.5;
          if (x < 2 || x > N - 2 || z < 2 || z > N - 2) continue;
          const dr = DR[Math.round(z * F) * (NN + 1) + Math.round(x * F)];
          if (dr < 1.8) continue; // keep off river crossings
          const thr = k === 3 ? 0.5 : k === 2 ? 0.55 : 0.66;
          if (rnd(q * 3.1 + l[0], l[1] * 2.7 + k) < thr) continue;
          if (placedCars.some((p) => Math.hypot(p[0] - x, p[1] - z) < 1.5)) continue;
          const dir = rnd(x * 7, z * 11) > 0.5 ? 1 : -1;
          const nx = (-dz / len) * dir;
          const nz = (dx / len) * dir;
          const laneOff = k === 3 ? 0.28 : 0.12;
          const cx = x + nx * laneOff;
          const cz = z + nz * laneOff;
          const rotY = Math.atan2(dx * dir, dz * dir);
          const geo = pickVariant('car', cx, cz);
          addModelInst(staticModelBatch, geo, cx, Y(cx, cz) + 0.015, cz, 2.85, 2.85, 2.85, rotY);
          placedCars.push([cx, cz]);
        }
      }
    } else {
      for (const [k, l] of T.roads) {
        if (!k) continue;
        for (let q = 0; q + 3 < l.length; q += 2) {
          const x = (l[q] + l[q + 2]) / 2;
          const z = (l[q + 1] + l[q + 3]) / 2;
          if (rnd(q, l[0]) > 0.65) {
            const a = Math.atan2(l[q + 2] - l[q], l[q + 3] - l[q + 1]);
            const c = pickc(['#b23b2e', '#e9e4d4', '#3e5f7a', '#c9a23c'], rnd(x, z));
            addInst(staticBatch, 'box', x, Y(x, z) + 0.03, z, 0.16, 0.1, 0.32, c, a);
            addInst(staticBatch, 'box', x, Y(x, z) + 0.12, z, 0.14, 0.08, 0.17, '#4b5557', a);
          }
        }
      }
    }
    if (policeGeo) {
      for (const lm of townMarks) {
        if (lm.kind === 'station' && /police/i.test(lm.name)) {
          const px = lm.x + 0.35;
          const pz = lm.z + 0.55;
          addModelInst(staticModelBatch, policeGeo, px, Y(px, pz) + 0.015, pz, 2.9, 2.9, 2.9, 0.35);
        }
      }
    }
    if (fireGeo) {
      for (const z0 of lmClearZones) {
        if (z0.kind === 'fire') {
          const fx = z0.x - 0.15;
          const fz = z0.z + 0.72;
          addModelInst(staticModelBatch, fireGeo, fx, Y(fx, fz) + 0.015, fz, 2.5, 2.5, 2.5, 0.15);
        }
      }
    }

    // Park & courthouse lawn benches (cheap instanced boxes)
    const addBench = (bx, bz, rotY = 0) => {
      if (bx < 1 || bx > N - 1 || bz < 1 || bz > N - 1) return;
      if (isBlocked(bx, bz) || hitsBuilding(bx, bz, 0.14)) return;
      const by = Y(bx, bz);
      addInst(staticBatch, 'box', bx, by + 0.03, bz, 0.28, 0.04, 0.10, '#8c633e', rotY);
      const nx = Math.sin(rotY) * 0.04;
      const nz = Math.cos(rotY) * 0.04;
      addInst(staticBatch, 'box', bx - nx, by + 0.07, bz - nz, 0.28, 0.06, 0.025, '#735032', rotY);
    };
    for (const z0 of lmClearZones) {
      if (z0.kind === 'park') {
        addBench(z0.x - 0.75, z0.z + 0.22, 0.25);
        addBench(z0.x + 0.65, z0.z - 0.25, -0.35);
        addBench(z0.x + 0.08, z0.z + 0.85, 1.45);
      } else if (z0.kind === 'court') {
        addBench(z0.x - 1.05, z0.z + 1.25, 0);
        addBench(z0.x + 1.05, z0.z + 1.25, 0);
      }
    }

    const staticGroup = new THREE.Group();
    buildMeshesFromBatch(staticBatch, staticGroup, null);

    // Bridges from bridges.json wherever a road crosses water — flush approaches with no step or gap
    const bridgeList = Array.isArray(bridges?.bridges) ? bridges.bridges : Array.isArray(bridges) ? bridges : [];
    if (models && bridgeList.length) {
      const BRIDGE_W = {
        motorway: 0.48,
        trunk: 0.76,
        primary: 0.64,
        secondary: 0.56,
        tertiary: 0.48,
        residential: 0.40,
        unclassified: 0.40,
      };
      for (const br of bridgeList) {
        const pts = br.points;
        if (!Array.isArray(pts) || pts.length < 2) continue;
        let sx = 0;
        let sz = 0;
        let inBounds = false;
        for (const [px, pz] of pts) {
          sx += px;
          sz += pz;
          if (px >= -1 && px <= N + 1 && pz >= -1 && pz <= N + 1) inBounds = true;
        }
        if (!inBounds) continue;
        const mx = sx / pts.length;
        const mz = sz / pts.length;
        const waterY = raw(mx, mz) - 0.18;
        const bw = BRIDGE_W[br.kind] || 0.42;

        // Extend both ends onto level road approaches and sample smooth per-vertex heights
        const ext = 0.58;
        const pStart = pts[0];
        const pNext = pts[1];
        const d0x = pStart[0] - pNext[0];
        const d0z = pStart[1] - pNext[1];
        const l0 = Math.hypot(d0x, d0z) || 1;
        const a0 = [pStart[0] + (d0x / l0) * ext, pStart[1] + (d0z / l0) * ext];

        const pEnd = pts[pts.length - 1];
        const pPrev = pts[pts.length - 2];
        const d1x = pEnd[0] - pPrev[0];
        const d1z = pEnd[1] - pPrev[1];
        const l1 = Math.hypot(d1x, d1z) || 1;
        const a1 = [pEnd[0] + (d1x / l1) * ext, pEnd[1] + (d1z / l1) * ext];

        const fullPts = [a0, ...pts, a1];
        const y0 = Y(a0[0], a0[1]) + 0.008;
        const y1 = Y(a1[0], a1[1]) + 0.008;
        const spanMinY = waterY + 0.16;
        // Total cumulative length for smooth height interpolation from flush ends over the river
        const cum = [0];
        for (let i = 1; i < fullPts.length; i++) {
          cum.push(cum[i - 1] + Math.hypot(fullPts[i][0] - fullPts[i - 1][0], fullPts[i][1] - fullPts[i - 1][1]));
        }
        const totL = cum[cum.length - 1] || 1;
        const heights = fullPts.map(([px, pz], i) => {
          const t = cum[i] / totL;
          const linY = y0 + (y1 - y0) * t;
          if (i === 0 || i === fullPts.length - 1) return linY - waterY;
          const deckY = Math.max(linY, Y(px, pz) + 0.014, spanMinY);
          return deckY - waterY;
        });

        try {
          const brGeo = models.bridge({ points: fullPts, width: bw, clearance: 0.18, heights });
          const brMesh = new THREE.Mesh(brGeo, matModel);
          brMesh.position.y = waterY;
          brMesh.castShadow = true;
          brMesh.receiveShadow = true;
          staticGroup.add(brMesh);
        } catch {
          // skip degenerate bridge
        }
      }
    }

    // Static trees from kits/nature-kit (instanced per variant), plus subtle ground bushes/rocks/grass
    const staticSprites = [];
    const castBall = [];
    const castCone = [];
    const pushSprite = (idx, x, z) => staticSprites.push([x, Y(x, z), z, idx]);
    const treeVariants = models ? models.list('tree') : [];
    // Sprite index conventions: OAK 0..12, CED 13..16, BSH 17..20, ROK 21..23, GRS 24..29
    const addTree = (x, z, q, scaleMul = 1) => {
      const y = Y(x, z);
      const u = rnd(x * 13.7, z * 7.3);
      if (treeVariants.length) {
        let vi;
        if (q < 0.28 && treeVariants.length >= 5) {
          vi = u < 0.55 ? 3 : 4; // pine / cedar
        } else if (u > 0.93 && treeVariants.length >= 6) {
          vi = 5; // autumn oak accent
        } else {
          vi = Math.min(2, (rnd(x * 3.1, z * 17.3) * Math.min(3, treeVariants.length)) | 0);
        }
        const s = (2.95 + 1.2 * rnd(x * 5.7, z * 11.1)) * scaleMul;
        const rotY = rnd(x * 19.3, z * 23.1) * Math.PI * 2;
        addModelInst(staticModelBatch, treeVariants[vi], x, y - 0.03, z, s, s * (0.9 + 0.25 * u), s, rotY);
        return;
      }
      if (q < 0.24) {
        pushSprite(13 + ((u * 3.999) | 0), x, z);
        castCone.push([x, y, z, 0.7, 1.9, 0.7]);
        return;
      }
      const oakIdx = u > 0.985 ? 12 : (rnd(x * 3, z * 17) * 11.999) | 0;
      pushSprite(oakIdx, x, z);
      castBall.push([x, y + 1.05, z, 1.45, 1.25, 1.45]);
    };

    const courtLm = lmClearZones.find((z0) => z0.kind === 'court');
    const dtX = courtLm ? courtLm.x : 60.5;
    const dtZ = courtLm ? courtLm.z : 62.2;

    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const key = i + ',' + j;
        if (fieldOfCell.has(key)) continue;
        if (inLandmarkZone(i + 0.5, j + 0.5)) continue;
        const ch = T.g[j][i];
        const r = rnd(i * 3 + 1, j * 7 + 2);
        const w = sm(i * 0.16 + 3, j * 0.16 + 8);
        const tx0 = i + 0.22 + 0.56 * rnd(i, j + 9);
        const tz0 = j + 0.22 + 0.56 * rnd(i + 9, j);
        const dr = DR[Math.round(tz0 * F) * (NN + 1) + Math.round(tx0 * F)];

        const inDowntown = Math.hypot(tx0 - dtX, tz0 - dtZ) < 5.0;
        const nb = nearBuildingStats(tx0, tz0, 2.3);
        const lowTreeZone = inDowntown || nb.commercial;
        const nearRiver = dr >= 1.25 && dr <= 4.4;

        // Try up to 2 spots in the cell so yard & riverbank trees tuck cleanly into open space without hiding buildings/roads
        let ptX = tx0;
        let ptZ = tz0;
        let ptDr = dr;
        const treePad = 0.28;
        let spotOk = !isBlocked(ptX, ptZ) && !hitsBuilding(ptX, ptZ, treePad) && ptDr >= 1.25;
        if (!spotOk && (nearRiver || (nb.count > 0 && !lowTreeZone))) {
          const ax = i + 0.15 + 0.7 * rnd(i * 5 + 3, j * 11 + 1);
          const az = j + 0.15 + 0.7 * rnd(j * 7 + 2, i * 13 + 4);
          const adr = DR[Math.round(az * F) * (NN + 1) + Math.round(ax * F)];
          if (!isBlocked(ax, az) && !hitsBuilding(ax, az, treePad) && adr >= 1.25) {
            ptX = ax;
            ptZ = az;
            ptDr = adr;
            spotOk = true;
          }
        }

        if (spotOk) {
          let den;
          if (nearRiver && !inDowntown) {
            den = w > 0.28 ? 0.86 : 0.68; // lush groves along the river
          } else if (lowTreeZone) {
            den = 0.03;
          } else if (nb.count > 0) {
            den = 0.58; // generous yard trees
          } else if (ch === '.') {
            den = w > 0.48 ? 0.56 : w > 0.34 ? 0.28 : 0.11;
          } else {
            den = 0.07;
          }
          if (r < den) {
            addTree(ptX, ptZ, rnd(i * 5, j * 11));
            // Small cluster partner along riverbanks, yards & woods
            const clusChance = nearRiver ? 0.8 : nb.count > 0 ? 0.45 : 0.65;
            if ((nearRiver || nb.count > 0 || w > 0.5) && !lowTreeZone && rnd(i * 11, j * 5) < clusChance) {
              const tx1 = ptX + (rnd(i + 2, j * 3) - 0.5) * 0.85;
              const tz1 = ptZ + (rnd(j + 2, i * 3) - 0.5) * 0.85;
              if (tx1 > 0.5 && tx1 < N - 0.5 && tz1 > 0.5 && tz1 < N - 0.5) {
                const dr1 = DR[Math.round(tz1 * F) * (NN + 1) + Math.round(tx1 * F)];
                if (dr1 >= 1.25 && !isBlocked(tx1, tz1) && !hitsBuilding(tx1, tz1, treePad)) {
                  addTree(tx1, tz1, rnd(i * 7 + 1, j * 13), 0.88);
                }
              }
            }
          } else if (!treeVariants.length && ch === '.' && !lowTreeZone && r > 0.94 && !hitsBuilding(i + r, j + 0.4, 0.28) && !isBlocked(i + r, j + 0.4)) {
            pushSprite(17 + ((rnd(i, j * 3) * 3.999) | 0), i + r, j + 0.4);
          } else if (ch === '.' && !lowTreeZone && r > 0.91 && !hitsBuilding(i + 0.5, j + 0.5, 0.28) && !isBlocked(i + 0.5, j + 0.5)) {
            pushSprite(21 + ((rnd(i * 3, j) * 2.999) | 0), i + 0.5, j + 0.5);
          }
        }
        if (ch === '.' && !lowTreeZone && dr > 1.1) {
          for (let e = 0; e < 2; e++) {
            const x = i + rnd(i * 7 + e, j);
            const z = j + rnd(j * 5, i + e * 3);
            if (sm(x * 0.8, z * 0.8) > 0.52 && !isBlocked(x, z) && !hitsBuilding(x, z, 0.2)) {
              pushSprite(24 + ((rnd(x * 9, z * 9) * 5.999) | 0), x, z);
            }
          }
        }
      }
    }

    // Trees around courthouse lawn (behind only so front facade stays clear) and inside parks
    for (const z0 of lmClearZones) {
      if (z0.kind === 'court') {
        for (const [dx, dz] of [[-1.55, -1.4], [1.45, -1.4], [-1.55, 0.35], [0.15, -1.55]]) {
          if (!isBlocked(z0.x + dx, z0.z + dz)) {
            addTree(z0.x + dx, z0.z + dz, 0.5, 0.95);
          }
        }
      } else if (z0.kind === 'park') {
        for (const [dx, dz] of [
          [-1.6, -1.1], [-1.1, -0.8], [1.4, -0.9], [1.8, -0.4],
          [-1.2, 1.2], [-0.7, 1.5], [1.6, 1.0], [0.1, -1.5],
          [-0.4, -1.2], [0.9, 0.4], [0.5, 1.3], [-1.9, 0.2], [1.1, -1.5],
        ]) {
          if (!hitsBuilding(z0.x + dx, z0.z + dz, 0.38) && !isBlocked(z0.x + dx, z0.z + dz)) {
            addTree(z0.x + dx, z0.z + dz, rnd(z0.x + dx * 3, z0.z + dz * 5));
          }
        }
      }
    }

    // Extra woods past the edge of Manchester so no bare border ever shows
    {
      const PAD = 28;
      for (let j = -PAD; j < N + PAD; j += 2) {
        for (let i = -PAD; i < N + PAD; i += 2) {
          if (i >= 0 && i < N && j >= 0 && j < N) continue;
          const r = rnd(i * 5 + 3, j * 7 + 11);
          const w = sm(i * 0.14 + 3, j * 0.14 + 8);
          if (r < (w > 0.5 ? 0.52 : 0.2)) {
            const x = i + 0.3 + 1.4 * rnd(i, j + 5);
            const z = j + 0.3 + 1.4 * rnd(i + 5, j);
            const q = rnd(x * 7, z * 13);
            if (treeVariants.length) {
              addTree(x, z, q, 1.05);
            } else {
              const idx = q < 0.24 ? 13 + ((rnd(x * 13, z * 7) * 3.999) | 0) : ((rnd(x * 3, z * 17) * 11.999) | 0);
              pushSprite(idx, x, z);
            }
          }
        }
      }
    }

    // Finalize all instanced artist models and report stats
    buildModelMeshes(staticModelBatch, staticGroup, null);
    scene.add(staticGroup);
    if (models) {
      window.TOWN_MODELS = { used: staticModelBatch.size, buildings: modelBuildingsDrawn };
    }

    const casters = [];
    for (const [geo, list] of [[ballGeo, castBall], [coneGeo, castCone]]) {
      if (!list.length) continue;
      const M = new THREE.InstancedMesh(geo, matCast, list.length);
      for (let i = 0; i < list.length; i++) {
        const l = list[i];
        mt.compose(posV.set(l[0], l[1], l[2]), qu.identity(), sclV.set(l[3], l[4], l[5]));
        M.setMatrixAt(i, mt);
      }
      M.castShadow = true;
      M.frustumCulled = false;
      scene.add(M);
      casters.push(M);
    }

    // Lighting (softer, lighter shadows)
    scene.add(new THREE.HemisphereLight('#fff8eb', '#a7b8c6', 1.85));
    const sun = new THREE.DirectionalLight('#ffecbf', 1.85);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0012;
    sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);

    // Dynamic groups & always-on-top outline scene
    const dynGroup = new THREE.Group();
    scene.add(dynGroup);
    const outlineScene = new THREE.Scene();
    const markGroup = new THREE.Group();
    const fenceGroup = new THREE.Group();
    const pickGroup = new THREE.Group();
    outlineScene.add(markGroup, fenceGroup, pickGroup);

    // Courthouse mark
    const chMark = (T.marks || []).find((m) => /Court House/i.test(m[0]));
    const startCenter = chMark ? [chMark[1], chMark[2]] : [N / 2, N / 2];

    // Helper: find free ground near a public place for step slot
    function spotNear(bx, bz, slot) {
      let found = 0;
      for (let rad = 2; rad <= 16; rad++) {
        for (let a = 0; a < rad * 8; a++) {
          const ang = (a / (rad * 8)) * Math.PI * 2 + 0.4;
          const x = Math.round(bx + Math.cos(ang) * rad);
          const z = Math.round(bz + Math.sin(ang) * rad);
          if (x < 3 || x >= N - 3 || z < 3 || z >= N - 3) continue;
          const key = x + ',' + z;
          if (taken.has(key) || fieldOfCell.has(key)) continue;
          if (T.g[z][x] !== '.') continue;
          if (isBlocked(x + 0.5, z + 0.5) || hitsBuilding(x + 0.5, z + 0.5, 0.7)) continue;
          if (DR[Math.round((z + 0.5) * F) * (NN + 1) + Math.round((x + 0.5) * F)] < 2.0) continue;
          if (found === slot) return [x + 0.5, z + 0.5];
          found++;
          break;
        }
      }
      return nudgeFree(Math.max(4, Math.min(N - 4, bx + 2 + slot * 2)), Math.max(4, Math.min(N - 4, bz + 2)));
    }

    return {
      name: 'town',
      W_world: N,
      H_world: N,
      E,
      scene,
      sun,
      Y,
      baseC,
      overlayC,
      zoneC,
      isBlocked,
      nudgeFree,
      c2,
      g2,
      tx,
      fieldOfCell,
      fieldCells,
      fieldMids,
      fieldsRaw: T.fields,
      prefix: 't',
      staticSprites,
      spriteLayer: null,
      dynSpriteLayer: null,
      casters,
      dynGroup,
      outlineScene,
      fenceGroup,
      pickGroup,
      markGroup,
      center: [...startCenter],
      zoomIdx: 2,
      zooms: TOWN_ZOOMS,
      atlas: null,
      atlasTex: null,
      lastGroundSig: '',
      spotNear,
      courtHouse: startCenter,
      firstSchool: (T.public || []).find((p) => p.k === 'school') || { x: startCenter[0], z: startCenter[1] },
      publicPlaces: T.public || [],
    };
  }

  // =========================================================
  // BUILD COUNTY WORLD (all of Coffee County from map.county, lazy)
  // =========================================================
  function buildCountyWorld() {
    const C = map.county;
    const Wc = C.w;
    const Hc = C.g.length;
    const [hnx, hnz] = C.hn;
    const scene = new THREE.Scene();
    scene.background = COUNTY_BG;

    let lo = Infinity;
    for (let k = 0; k < C.h.length; k++) if (C.h[k] < lo) lo = C.h[k];

    // Hills about a third of the original height so fields aren't hidden
    const Y = (x, z) => {
      const gx = Math.max(0, Math.min(hnx - 0.001, (x / Wc) * hnx));
      const gz = Math.max(0, Math.min(hnz - 0.001, (z / Hc) * hnz));
      const i = gx | 0;
      const j = gz | 0;
      const f = gx - i;
      const g = gz - j;
      const h = (a, b) => C.h[b * (hnx + 1) + a];
      const v = (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g;
      return (v - lo) * 0.0073 + 0.2;
    };

    const fieldOfCell = new Map();
    const fieldCells = new Map();
    const fieldMids = new Map();
    for (let idx = 0; idx < C.fields.length; idx++) {
      const id = 'c' + idx;
      const rawC = C.fields[idx].c;
      const list = [];
      let sx = 0;
      let sz = 0;
      for (let k = 0; k < rawC.length; k += 2) {
        const x = rawC[k];
        const z = rawC[k + 1];
        fieldOfCell.set(x + ',' + z, id);
        list.push([x, z]);
        sx += x + 0.5;
        sz += z + 0.5;
      }
      fieldCells.set(id, list);
      fieldMids.set(id, list.length ? [sx / list.length, sz / list.length] : [Wc / 2, Hc / 2]);
    }

    // Track water & major roads on county grid so trees/houses don't spawn on them
    const waterOrRoad = new Uint8Array(Wc * Hc);
    const pipC = (px, pz, poly) => {
      let inside = false;
      for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
        const xi = poly[i];
        const zi = poly[i + 1];
        const xj = poly[j];
        const zj = poly[j + 1];
        if ((zi > pz) !== (zj > pz) && px < ((xj - xi) * (pz - zi)) / (zj - zi) + xi) inside = !inside;
      }
      return inside;
    };
    for (const l of C.water || []) {
      let minX = Wc;
      let maxX = 0;
      let minZ = Hc;
      let maxZ = 0;
      for (let k = 0; k < l.length; k += 2) {
        if (l[k] < minX) minX = l[k];
        if (l[k] > maxX) maxX = l[k];
        if (l[k + 1] < minZ) minZ = l[k + 1];
        if (l[k + 1] > maxZ) maxZ = l[k + 1];
      }
      for (let j = Math.max(0, Math.floor(minZ - 1)); j <= Math.min(Hc - 1, Math.ceil(maxZ + 1)); j++) {
        for (let i = Math.max(0, Math.floor(minX - 1)); i <= Math.min(Wc - 1, Math.ceil(maxX + 1)); i++) {
          if (pipC(i + 0.5, j + 0.5, l)) waterOrRoad[j * Wc + i] = 1;
        }
      }
    }
    for (const [k, l] of C.roads || []) {
      const rad = [0.55, 0.8, 1.0, 1.35][k] || 0.7;
      for (let q = 0; q + 3 < l.length; q += 2) {
        const a = l[q];
        const b = l[q + 1];
        const c = l[q + 2];
        const d = l[q + 3];
        const u = c - a;
        const v = d - b;
        const len2 = u * u + v * v || 1;
        const i0 = Math.max(0, Math.floor(Math.min(a, c) - rad));
        const i1 = Math.min(Wc - 1, Math.ceil(Math.max(a, c) + rad));
        const j0 = Math.max(0, Math.floor(Math.min(b, d) - rad));
        const j1 = Math.min(Hc - 1, Math.ceil(Math.max(b, d) + rad));
        for (let j = j0; j <= j1; j++) {
          for (let i = i0; i <= i1; i++) {
            const t = Math.max(0, Math.min(1, ((i + 0.5 - a) * u + (j + 0.5 - b) * v) / len2));
            if (Math.hypot(i + 0.5 - a - t * u, j + 0.5 - b - t * v) <= rad) waterOrRoad[j * Wc + i] = 1;
          }
        }
      }
    }

    const majorPlaces = (C.places || []).filter((p) => p[3] === 1);
    const minorPlaces = (C.places || []).filter((p) => p[3] !== 1);
    const inMajorTown = (x, z, pad = 0) =>
      majorPlaces.some(([nm, px, pz]) => Math.hypot(x - px, z - pz) < (/Manchester/i.test(nm) ? 7.6 : 6.6) + pad);
    const inAnyCommunity = (x, z, pad = 0) =>
      minorPlaces.some(([, px, pz]) => Math.hypot(x - px, z - pz) < 2.2 + pad);

    const countyLine = Array.isArray(C.line) && C.line.length >= 6 ? C.line : null;
    const traceCountyPoly = (ctx) => {
      if (!countyLine) return false;
      ctx.beginPath();
      for (let i = 0; i < countyLine.length; i += 2) {
        ctx[i ? 'lineTo' : 'moveTo'](countyLine[i] * E, countyLine[i + 1] * E);
      }
      ctx.closePath();
      return true;
    };

    const E = 12;
    const baseC = document.createElement('canvas');
    baseC.width = Wc * E;
    baseC.height = Hc * E;
    const bg = baseC.getContext('2d');
    bg.fillStyle = '#8e9a78';
    bg.fillRect(0, 0, Wc * E, Hc * E);

    // Calm open-land color inside smooth county polygon, plus soft forest-floor patches for woods
    bg.save();
    if (traceCountyPoly(bg)) {
      bg.clip();
      bg.fillStyle = '#97aa5d';
      bg.fillRect(0, 0, Wc * E, Hc * E);
    } else {
      bg.fillStyle = '#97aa5d';
      for (let j = 0; j < Hc; j++) {
        const row = C.g[j];
        for (let i = 0; i < Wc; i++) {
          if (row[i] !== ' ') bg.fillRect(i * E, j * E, E, E);
        }
      }
    }
    // Soft forest-floor tint under woods groups
    bg.fillStyle = '#829750';
    for (let j = 0; j < Hc; j++) {
      const row = C.g[j];
      for (let i = 0; i < Wc; i++) {
        if (row[i] !== '.' || fieldOfCell.has(i + ',' + j) || waterOrRoad[j * Wc + i]) continue;
        if (inMajorTown(i + 0.5, j + 0.5, 0.5) || inAnyCommunity(i + 0.5, j + 0.5, 0.4)) continue;
        if (sm(i * 0.14 + 2, j * 0.14 + 5) > 0.61) {
          bg.fillRect(i * E, j * E, E, E);
        }
      }
    }
    bg.restore();

    const stroke = (ctx, l, w, c, d) => {
      ctx.beginPath();
      for (let k = 0; k < l.length; k += 2) ctx[k ? 'lineTo' : 'moveTo'](l[k] * E, l[k + 1] * E);
      ctx.strokeStyle = c;
      ctx.lineWidth = w * E;
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.setLineDash(d || []);
      ctx.stroke();
      ctx.setLineDash([]);
    };

    // Pre-build overlay canvas clipped cleanly to Coffee County's real border:
    // larger town pads with visible local streets, community pads, clear lakes/rivers, thinner calmer roads, crisp edge.
    const overlayC = document.createElement('canvas');
    overlayC.width = Wc * E;
    overlayC.height = Hc * E;
    const og = overlayC.getContext('2d');

    og.save();
    if (traceCountyPoly(og)) og.clip();

    // Lighter ground pads & visible street grids for Manchester and Tullahoma
    for (const [pname, px, pz] of majorPlaces) {
      const isMan = /Manchester/i.test(pname);
      const rad = isMan ? 7.6 : 6.6;
      og.beginPath();
      og.arc(px * E, pz * E, rad * E, 0, Math.PI * 2);
      og.fillStyle = '#d8d4bc';
      og.fill();
      og.strokeStyle = '#bec19c';
      og.lineWidth = 0.55 * E;
      og.stroke();

      // Visible local street grid clipped to the town pad
      og.save();
      og.beginPath();
      og.arc(px * E, pz * E, (rad - 0.5) * E, 0, Math.PI * 2);
      og.clip();
      og.strokeStyle = '#8b8f91';
      og.lineWidth = 0.24 * E;
      const step = 1.65;
      for (let u = -rad; u <= rad; u += step) {
        og.beginPath();
        og.moveTo((px - rad) * E, (pz + u) * E);
        og.lineTo((px + rad) * E, (pz + u) * E);
        og.stroke();
        og.beginPath();
        og.moveTo((px + u) * E, (pz - rad) * E);
        og.lineTo((px + u) * E, (pz + rad) * E);
        og.stroke();
      }
      og.restore();
    }

    // Small lighter ground pads under rural communities
    for (const [, px, pz] of minorPlaces) {
      og.beginPath();
      og.arc(px * E, pz * E, 2.2 * E, 0, Math.PI * 2);
      og.fillStyle = '#c8c8a6';
      og.fill();
    }

    // Clear lakes and rivers in unified water blue
    for (const l of C.river || []) {
      stroke(og, l, 0.72, '#357d96');
      stroke(og, l, 0.46, '#4fa4be');
    }
    for (const l of C.water || []) {
      og.beginPath();
      for (let k = 0; k < l.length; k += 2) og[k ? 'lineTo' : 'moveTo'](l[k] * E, l[k + 1] * E);
      og.closePath();
      og.fillStyle = '#4fa4be';
      og.fill();
      og.strokeStyle = '#367c95';
      og.lineWidth = 1.8;
      og.stroke();
    }

    // Thinner, calmer roads with I-24 (tier 3) clearly the biggest; clean joins at crossings
    const roadOrder = [0, 1, 2, 3];
    const roadEdgeW = [0.30, 0.48, 0.68, 1.26];
    const roadFillW = [0.20, 0.34, 0.50, 0.94];
    const roadEdgeC = ['#8b8f7f', '#7f7f73', '#6c6b60', '#4f5256'];
    const roadFillC = ['#b0b2a2', '#c7c5b6', '#d6d1bc', '#797d82'];
    for (const tier of roadOrder) {
      for (const [k, l] of C.roads || []) {
        if (k === tier) stroke(og, l, roadEdgeW[k], roadEdgeC[k]);
      }
    }
    for (const tier of roadOrder) {
      for (const [k, l] of C.roads || []) {
        if (k === tier) stroke(og, l, roadFillW[k], roadFillC[k]);
      }
    }
    for (const [k, l] of C.roads || []) {
      if (k === 3) stroke(og, l, 0.15, '#e8c45a');
    }
    og.restore();

    // Clean, smooth county edge using C.line
    if (traceCountyPoly(og)) {
      og.strokeStyle = '#34332a';
      og.lineWidth = 4.4;
      og.lineJoin = 'round';
      og.stroke();
    }

    const c2 = document.createElement('canvas');
    c2.width = Wc * E;
    c2.height = Hc * E;
    const g2 = c2.getContext('2d');
    g2.drawImage(baseC, 0, 0);
    g2.drawImage(overlayC, 0, 0);

    const tx = new THREE.CanvasTexture(c2);
    tx.magFilter = THREE.LinearFilter;
    tx.minFilter = THREE.LinearMipmapLinearFilter;
    tx.anisotropy = 4;
    tx.colorSpace = THREE.SRGBColorSpace;

    // Seamless flat surrounding plane in the exact same flat tone as outside C.line
    const bgPlaneGeo = new THREE.PlaneGeometry(460, 460, 1, 1);
    bgPlaneGeo.rotateX(-Math.PI / 2);
    bgPlaneGeo.translate(Wc / 2, -0.02, Hc / 2);
    const bgPlane = new THREE.Mesh(bgPlaneGeo, toon({ color: '#8e9a78' }));
    bgPlane.castShadow = false;
    bgPlane.receiveShadow = false;
    scene.add(bgPlane);

    const pg = new THREE.PlaneGeometry(Wc, Hc, Wc, Hc);
    pg.rotateX(-Math.PI / 2);
    pg.translate(Wc / 2, 0, Hc / 2);
    const pos = pg.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const px = pos.getX(k);
      const pz = pos.getZ(k);
      const inside = countyLine ? pipC(px, pz, countyLine) : C.g[Math.max(0, Math.min(Hc - 1, Math.floor(pz)))][Math.max(0, Math.min(Wc - 1, Math.floor(px)))] !== ' ';
      pos.setY(k, inside ? Math.max(0, (Y(px, pz) - 0.2) * 0.55) : 0);
    }
    pg.computeVertexNormals();
    const gr = new THREE.Mesh(pg, toon({ map: tx }));
    gr.castShadow = false;
    gr.receiveShadow = true;
    scene.add(gr);

    // Static county homes: outside towns/communities ~1 house per 28 homes
    const staticBatch = makeBatch();
    for (const [x, z, cnt] of C.homes || []) {
      if (inMajorTown(x + 0.5, z + 0.5, 0.3) || inAnyCommunity(x + 0.5, z + 0.5, 0.3)) continue;
      if (x >= 0 && x < Wc && z >= 0 && z < Hc && waterOrRoad[z * Wc + x]) continue;
      if (countyLine && !pipC(x + 0.5, z + 0.5, countyLine)) continue;
      const n = Math.floor(cnt / 28) + (rnd(x * 3, z * 5) < (cnt % 28) / 28 ? 1 : 0);
      for (let k = 0; k < Math.min(n, 2); k++) {
        const ox = 0.25 + 0.5 * rnd(x * 7 + k, z * 3);
        const oz = 0.25 + 0.5 * rnd(z * 11, x * 5 + k);
        addHouse(staticBatch, Y, x + ox, z + oz, 0.5, rnd(x + k, z), 0.72);
      }
    }

    // Manchester and Tullahoma: clear clusters of bigger roofs on lighter ground with breathing room
    for (const [pname, px, pz] of majorPlaces) {
      const isMan = /Manchester/i.test(pname);
      const coreN = isMan ? 11 : 9;
      const ringN = isMan ? 26 : 22;
      for (let k = 0; k < coreN; k++) {
        const ang = (k / coreN) * Math.PI * 2 + rnd(k, px) * 0.28;
        const rad = k === 0 ? 0.2 : 1.15 + (k % 2) * 1.15 + rnd(k * 5, pz) * 0.65;
        const bx = px + Math.cos(ang) * rad;
        const bz = pz + Math.sin(ang) * rad;
        if (countyLine && !pipC(bx, bz, countyLine)) continue;
        addBig(staticBatch, Y, bx, bz, k % 3 === 0 ? 'A' : 'S', 0.65, 1.42);
      }
      for (let k = 0; k < ringN; k++) {
        const ang = (k / ringN) * Math.PI * 2 + rnd(k * 7, px) * 0.24;
        const rad = (isMan ? 3.1 : 2.7) + (k % 3) * 1.15 + rnd(k * 3, pz) * 0.65;
        const bx = px + Math.cos(ang) * rad;
        const bz = pz + Math.sin(ang) * rad;
        if (countyLine && !pipC(bx, bz, countyLine)) continue;
        addHouse(staticBatch, Y, bx, bz, 0.75, rnd(bx, bz), 1.24);
      }
    }

    // Rural communities: neat small clusters of roofs
    for (const [, px, pz] of minorPlaces) {
      if (!countyLine || pipC(px, pz, countyLine)) {
        addBig(staticBatch, Y, px, pz, 'S', 0.4, 0.95);
      }
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2 + rnd(k, px) * 0.35;
        const rad = 1.05 + rnd(k * 3, pz) * 0.95;
        const bx = px + Math.cos(ang) * rad;
        const bz = pz + Math.sin(ang) * rad;
        if (countyLine && !pipC(bx, bz, countyLine)) continue;
        addHouse(staticBatch, Y, bx, bz, 0.6, rnd(bx, bz), 1.05);
      }
    }

    const staticGroup = new THREE.Group();
    buildMeshesFromBatch(staticBatch, staticGroup, null);
    scene.add(staticGroup);

    // Woods as cohesive groups on open land only
    const staticSprites = [];
    for (let j = 0; j < Hc; j++) {
      const row = C.g[j];
      for (let i = 0; i < Wc; i++) {
        if (row[i] !== '.') continue;
        if (fieldOfCell.has(i + ',' + j)) continue;
        if (waterOrRoad[j * Wc + i]) continue;
        if (inMajorTown(i + 0.5, j + 0.5, 0.7) || inAnyCommunity(i + 0.5, j + 0.5, 0.5)) continue;
        if (countyLine && !pipC(i + 0.5, j + 0.5, countyLine)) continue;
        const w = sm(i * 0.14 + 2, j * 0.14 + 5);
        if (w <= 0.61) continue;
        const r = rnd(i * 5 + 2, j * 9 + 1);
        if (r < 0.52) {
          const x = i + 0.2 + 0.6 * rnd(i, j + 4);
          const z = j + 0.2 + 0.6 * rnd(i + 4, j);
          const q = rnd(x * 7, z * 11);
          const idx = q < 0.25 ? 13 + (((q * 16) | 0) % 4) : ((rnd(x * 3, z * 17) * 11.999) | 0);
          staticSprites.push([x, Y(x, z), z, idx]);
        }
      }
    }

    scene.add(new THREE.HemisphereLight('#fff8eb', '#a7b8c6', 1.85));
    const sun = new THREE.DirectionalLight('#ffecbf', 1.85);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0015;
    sun.shadow.normalBias = 0.04;
    scene.add(sun, sun.target);

    const dynGroup = new THREE.Group();
    scene.add(dynGroup);
    const outlineScene = new THREE.Scene();
    const markGroup = new THREE.Group();
    const fenceGroup = new THREE.Group();
    const pickGroup = new THREE.Group();
    outlineScene.add(markGroup, fenceGroup, pickGroup);

    // Exact isometric projected extents of Coffee County from C.line so it fits whole county on any screen
    const tmpCam = new THREE.OrthographicCamera(-10, 10, 10, -10, 1, 400);
    tmpCam.position.set(50 + 80, 82, 65 + 80);
    tmpCam.lookAt(50, 0, 65);
    tmpCam.updateMatrixWorld();
    const tr = new THREE.Vector3();
    const tu = new THREE.Vector3();
    const td = new THREE.Vector3();
    tmpCam.matrixWorld.extractBasis(tr, tu, td);
    let minR = Infinity;
    let maxR = -Infinity;
    let minU = Infinity;
    let maxU = -Infinity;
    const ptsForBounds = countyLine || [];
    for (let i = 0; i < ptsForBounds.length; i += 2) {
      const px = ptsForBounds[i];
      const pz = ptsForBounds[i + 1];
      const rv = px * tr.x + pz * tr.z;
      const uv = px * tu.x + pz * tu.z;
      if (rv < minR) minR = rv;
      if (rv > maxR) maxR = rv;
      if (uv < minU) minU = uv;
      if (uv > maxU) maxU = uv;
    }
    const midR = (minR + maxR) * 0.5;
    const midU = (minU + maxU) * 0.5;
    // Solve [tr.x, tr.z; tu.x, tu.z] * [cx; cz] = [midR; midU]
    const det = tr.x * tu.z - tr.z * tu.x || 1;
    const fitCenter = countyLine
      ? [(midR * tu.z - tr.z * midU) / det, (tr.x * midU - midR * tu.x) / det]
      : [46.5, 71.5];
    const halfR = countyLine ? (maxR - minR) * 0.5 : 59.4;
    const halfU = countyLine ? (maxU - minU) * 0.5 : 42.6;

    return {
      name: 'county',
      W_world: Wc,
      H_world: Hc,
      E,
      scene,
      sun,
      Y,
      baseC,
      overlayC,
      countyLine,
      c2,
      g2,
      tx,
      fieldOfCell,
      fieldCells,
      fieldMids,
      fieldsRaw: C.fields,
      prefix: 'c',
      staticSprites,
      spriteLayer: null,
      dynSpriteLayer: null,
      casters: [],
      dynGroup,
      outlineScene,
      fenceGroup,
      pickGroup,
      markGroup,
      center: [...fitCenter],
      fitCenter,
      halfR,
      halfU,
      zoomIdx: 2,
      zooms: COUNTY_ZOOM_MULTS,
      atlas: null,
      atlasTex: null,
      lastGroundSig: '',
      places: C.places || [],
    };
  }

  // Camera & basis
  const cam = new THREE.OrthographicCamera(-10, 10, 10, -10, 1, 400);
  const r3 = new THREE.Vector3();
  const u3 = new THREE.Vector3();
  const d3 = new THREE.Vector3();
  const baseCamPos = new THREE.Vector3();

  let townWorld = buildTownWorld();
  let countyWorld = null;
  let cur = townWorld;

  let curState = {
    land: [],
    steps: [],
    crowdedCity: false,
    crowdedCounty: false,
    tourism: 0,
    year: 2027,
    animate: false,
  };
  let pickedId = null;
  let zonesOn = false;

  // Pixel pan offset (in low-res pixels)
  let panSX = 0;
  let panSY = 0;
  let unit = 1;
  let vh = 6.4;

  // Counters for window.TOWN_VIEW
  let viewStats = {
    view: 'town',
    fields: map.city.fields.length,
    houses: 0,
    fences: 0,
    tents: 0,
    trailers: 0,
    sites: 0,
    schools: 0,
    stations: 0,
    picked: null,
    zoom: 2,
    frames: 0,
    ms: 0,
  };

  // Animation state
  let prevAnimKeys = new Set();
  let activeAnimItems = [];
  let animStart = 0;
  let animRaf = 0;
  const ANIM_MS = 900;

  function getCountySafeBox() {
    const topEl = document.getElementById('top');
    const barEl = document.getElementById('bar');
    const footEl = document.getElementById('foot');
    const msgEl = document.getElementById('msg');
    const topR = topEl ? topEl.getBoundingClientRect() : { bottom: phone ? 104 : 62 };
    const barR = barEl ? barEl.getBoundingClientRect() : { top: ch - (phone ? 92 : 112) };
    const footR = footEl && getComputedStyle(footEl).display !== 'none' ? footEl.getBoundingClientRect() : null;
    const msgR = phone && msgEl ? msgEl.getBoundingClientRect() : null;
    const safeTop = Math.max(topR.bottom + 14, msgR ? msgR.bottom + 10 : 0);
    const safeBot = Math.min(barR.top, footR && footR.height > 0 ? footR.top : barR.top) - 14;
    const safeLeft = phone ? 10 : 18;
    const safeRight = cw - (phone ? 10 : 18);
    return {
      top: safeTop,
      bot: Math.max(safeTop + 120, safeBot),
      left: safeLeft,
      right: Math.max(safeLeft + 120, safeRight),
    };
  }

  function getWorldVh(world) {
    if (world.name === 'county') {
      const asp = W / H;
      const box = getCountySafeBox();
      const fracH = Math.max(0.42, (box.bot - box.top) / Math.max(1, ch));
      const fracW = Math.max(0.55, (box.right - box.left) / Math.max(1, cw));
      const vhByH = (world.halfU * 1.07) / fracH;
      const vhByW = (world.halfR * 1.06) / (asp * fracW);
      const vhFit = Math.max(vhByH, vhByW);
      return vhFit * world.zooms[world.zoomIdx];
    }
    const baseVh = world.zooms[world.zoomIdx];
    return phone ? baseVh * 1.12 : baseVh;
  }

  function syncCamera(updateShadows = true) {
    const asp = W / H;
    vh = getWorldVh(cur);
    cam.left = -vh * asp;
    cam.right = vh * asp;
    cam.top = vh;
    cam.bottom = -vh;
    cam.updateProjectionMatrix();

    const cx = cur.center[0];
    const cz = cur.center[1];
    const cy = cur.Y(cx, cz);
    cam.position.set(cx + 80, cy + 82, cz + 80);
    cam.lookAt(cx, cy, cz);
    cam.updateMatrixWorld();
    cam.matrixWorld.extractBasis(r3, u3, d3);
    // In county full-fit view, shift camera vertically so the county centers cleanly between top bar and build bar
    if (cur.name === 'county' && cur.zoomIdx === 2) {
      const box = getCountySafeBox();
      const midY = (box.top + box.bot) * 0.5;
      const offsetFracY = (midY - ch * 0.5) / Math.max(1, ch); // positive = safe center is below screen center
      const shiftU = offsetFracY * 2 * vh;
      cam.position.addScaledVector(u3, shiftU);
      cam.updateMatrixWorld();
    }
    baseCamPos.copy(cam.position);
    unit = (2 * vh) / H;

    if (cur.name === 'county') {
      fsMat.uniforms.eThr.value = Math.max(3.2, unit * 2.8 + 1.8);
      fsMat.uniforms.iThr.value = 0.62;
      fsMat.uniforms.cMode.value = 1.0;
    } else {
      fsMat.uniforms.eThr.value = 0.42;
      fsMat.uniforms.iThr.value = 0.55;
      fsMat.uniforms.cMode.value = 0.0;
    }

    if (updateShadows) {
      const q = vh * asp + (cur.name === 'county' ? 28 : 16);
      cur.sun.position.set(cx - 46, cy + 48, cz + 22);
      cur.sun.target.position.set(cx, cy, cz);
      Object.assign(cur.sun.shadow.camera, { left: -q, right: q, top: q, bottom: -q, near: 1, far: 220 });
      cur.sun.shadow.camera.updateProjectionMatrix();
      R.shadowMap.needsUpdate = true;
    }
  }

  function rebuildSpritesForWorld(world) {
    const effVh = getWorldVh(world);
    const pu = H / (2 * effVh);
    const scaleMul = world.name === 'county' ? 1.25 : 1;
    const atlas = buildSpriteAtlas(pu, scaleMul);
    if (world.atlasTex) world.atlasTex.dispose();
    const atx = new THREE.CanvasTexture(atlas.canvas);
    atx.magFilter = atx.minFilter = THREE.NearestFilter;
    atx.generateMipmaps = false;
    atx.flipY = false;
    world.atlas = atlas;
    world.atlasTex = atx;

    if (!world.spriteLayer) {
      world.spriteLayer = createSpriteLayer(world.staticSprites, atx, atlas.SP, W, H);
      world.scene.add(world.spriteLayer.mesh);
    } else {
      updateSpriteLayer(world.spriteLayer, atx, atlas.SP, W, H);
    }
    if (world.dynSpriteLayer) {
      updateSpriteLayer(world.dynSpriteLayer, atx, atlas.SP, W, H);
    }
  }

  function updatePlaceLabels() {
    if (!placesEl) return;
    if (cur.name !== 'county') {
      placesEl.innerHTML = '';
      placesEl.hidden = true;
      return;
    }
    placesEl.hidden = false;
    const rect = canvas.getBoundingClientRect();
    const wrect = wrap.getBoundingClientRect();
    const padX = 8;
    const padY = 6;
    const sorted = [...cur.places].sort((a, b) => a[3] - b[3]);
    const placed = [];
    const html = [];

    for (const [name, px, pz, tier] of sorted) {
      const p = new THREE.Vector3(px, cur.Y(px, pz) + 0.6, pz).project(cam);
      const sx = rect.left + ((p.x + 1) / 2) * rect.width - wrect.left;
      const sy = rect.top + ((1 - p.y) / 2) * rect.height - wrect.top;
      const estW = name.length * (tier === 1 ? 8.5 : 7.6) + 14;
      const estH = tier === 1 ? 24 : 22;
      const box = {
        l: sx - estW / 2,
        r: sx + estW / 2,
        t: sy - estH / 2,
        b: sy + estH / 2,
      };
      if (box.l < padX || box.r > wrect.width - padX || box.t < padY || box.b > wrect.height - padY) {
        if (tier === 1) {
          // Clamp tier 1 inside edge if barely outside? Only show if projected reasonably near view
          if (sx < -40 || sx > wrect.width + 40 || sy < -30 || sy > wrect.height + 30) continue;
          box.l = Math.max(padX, Math.min(wrect.width - padX - estW, box.l));
          box.r = box.l + estW;
          box.t = Math.max(padY, Math.min(wrect.height - padY - estH, box.t));
          box.b = box.t + estH;
        } else {
          continue;
        }
      }
      const hits = placed.some((o) => box.l < o.r + 4 && o.l < box.r + 4 && box.t < o.b + 4 && o.t < box.b + 4);
      if (hits && tier !== 1) continue;
      placed.push(box);
      const cx = (box.l + box.r) / 2;
      const cy = (box.t + box.b) / 2;
      html.push(
        `<span class="place-lbl${tier === 1 ? ' major' : ''}" style="left:${cx.toFixed(1)}px;top:${cy.toFixed(1)}px">${name}</span>`
      );
    }
    placesEl.innerHTML = html.join('');
  }

  function renderFrame() {
    const ix = Math.round(panSX);
    const iy = Math.round(panSY);
    cam.position.copy(baseCamPos).addScaledVector(r3, ix * unit).addScaledVector(u3, -iy * unit);
    cam.updateMatrixWorld();
    canvas.style.transform = `translate(${(ix - panSX) * PX}px,${(iy - panSY) * PX}px)`;

    // Pass 1: color + depth
    R.setRenderTarget(rtA);
    R.render(cur.scene, cam);

    // Pass 2: normals (without shadow casters or sprites)
    for (const c of cur.casters) c.visible = false;
    if (cur.spriteLayer) cur.spriteLayer.mesh.visible = false;
    if (cur.dynSpriteLayer) cur.dynSpriteLayer.mesh.visible = false;
    cur.scene.overrideMaterial = matNorm;
    cur.scene.background = null;
    R.setRenderTarget(rtB);
    R.render(cur.scene, cam);

    // Restore & Pass 3: outline + 22-step color quantization
    cur.scene.overrideMaterial = null;
    cur.scene.background = cur.name === 'county' ? COUNTY_BG : BG_COLOR;
    for (const c of cur.casters) c.visible = true;
    if (cur.spriteLayer) cur.spriteLayer.mesh.visible = true;
    if (cur.dynSpriteLayer) cur.dynSpriteLayer.mesh.visible = true;
    R.setRenderTarget(null);
    R.render(fsScene, fsCam);

    // Pass 4: always-on-top closed white-with-dark-edge area outlines
    if (cur.outlineScene.children.some((g) => g.children.length > 0)) {
      R.autoClear = false;
      R.render(cur.outlineScene, cam);
      R.autoClear = true;
    }

    viewStats.frames += 1;
    syncWindowStats();
    updatePlaceLabels();
    emitView();
  }

  let markedIds = null;
  let lastViewKey = '';

  function emitView(force = false) {
    if (!viewCbs.length) return;
    const key = `${cur.name}:${cur.center[0].toFixed(3)},${cur.center[1].toFixed(3)}:${cur.zoomIdx}:${W}x${H}:${panSX.toFixed(1)},${panSY.toFixed(1)}`;
    if (!force && key === lastViewKey) return;
    lastViewKey = key;
    const info = {
      view: cur.name,
      center: [cur.center[0], cur.center[1]],
      zoom: cur.zoomIdx,
      maxZoom: cur.zooms.length - 1,
      vh,
      width: cur.W_world,
      height: cur.H_world,
    };
    for (const cb of viewCbs) {
      try {
        cb(info);
      } catch {
        // ignore listener error
      }
    }
  }

  function buildMarkOutline() {
    disposeGroup(cur.markGroup);
    if (!markedIds || !markedIds.size) return;
    const isTown = cur.name === 'town';
    const sets = [];
    for (const fid of markedIds) {
      const cells = cur.fieldCells.get(fid);
      if (!cells || !cells.length) continue;
      sets.push(new Set(cells.map(([x, z]) => x + ',' + z)));
    }
    addLoopOutline(cur.markGroup, sets, cur.Y, isTown ? 1.5 : 2.0, false, 10);
  }

  function syncWindowStats() {
    window.TOWN_VIEW = { ...viewStats };
  }

  function buildPickOutline() {
    disposeGroup(cur.pickGroup);
    if (!pickedId) return;
    const cells = cur.fieldCells.get(pickedId);
    if (!cells || !cells.length) return;
    const set = new Set(cells.map(([x, z]) => x + ',' + z));
    const isTown = cur.name === 'town';
    addLoopOutline(cur.pickGroup, [set], cur.Y, isTown ? 1.5 : 2.0, true, 30);
  }

  function rebuildDynamic(state) {
    const t0 = performance.now();
    if (animRaf) {
      cancelAnimationFrame(animRaf);
      animRaf = 0;
    }

    const viewName = cur.name;
    const isTown = viewName === 'town';
    const scale = isTown ? 1 : 0.58;

    // Collect changed cells in current view
    const changedCells = new Map(); // "x,z" -> { use, year, built, field, entryIdx, cellIdx }
    const gonePerField = new Map();
    const fenceSets = [];
    const landList = Array.isArray(state.land) ? state.land : [];

    for (let ei = 0; ei < landList.length; ei++) {
      const e = landList[ei];
      const fset = e.year === state.year ? new Set() : null;
      let builtIdx = 0;
      for (const c of e.cells || []) {
        if (c.map !== viewName) continue;
        const key = c.x + ',' + c.z;
        changedCells.set(key, {
          use: e.use,
          year: e.year,
          built: !!c.built,
          field: c.field,
          builtIdx: c.built ? builtIdx++ : -1,
        });
        gonePerField.set(c.field, (gonePerField.get(c.field) || 0) + 1);
        if (fset) fset.add(key);
      }
      if (fset && fset.size > 0) fenceSets.push(fset);
    }

    // Count fields with farm land left
    let fieldsLeft = 0;
    for (let i = 0; i < cur.fieldsRaw.length; i++) {
      const id = cur.prefix + i;
      const total = cur.fieldsRaw[i].c.length / 2;
      if ((gonePerField.get(id) || 0) < total) fieldsLeft++;
    }

    // Update ground texture if changed
    const yrFenceSig = landList.filter((e) => e.year === state.year).map((e) => e.move).join(',');
    const groundSig =
      viewName +
      ':' +
      (zonesOn ? 'Z1' : 'Z0') +
      ':' +
      yrFenceSig +
      ':' +
      landList.map((e) => `${e.move}:${e.use}:${e.cells.filter((c) => c.map === viewName && c.built).length}/${e.cells.length}`).join('|');
    if (cur.lastGroundSig !== groundSig) {
      cur.lastGroundSig = groundSig;
      const g2 = cur.g2;
      const E = cur.E;
      g2.drawImage(cur.baseC, 0, 0);

      if (isTown) {
        for (const [fid, cells] of cur.fieldCells) {
          const crop = cropMap.get(fid) || 'corn';
          const seed = rnd(fid.charCodeAt(0) * 13 + Number(fid.slice(1)), 7);
          for (const [x, z] of cells) {
            if (cur.isBlocked(x + 0.5, z + 0.5)) continue;
            const ch = changedCells.get(x + ',' + z);
            if (ch) paintChangedCell(g2, x, z, E, ch.use, ch.built);
            else paintCropCell(g2, x, z, E, crop, seed);
          }
        }
        if (zonesOn && cur.zoneC) {
          g2.save();
          g2.globalAlpha = 0.72;
          g2.drawImage(cur.zoneC, 0, 0);
          g2.restore();
        }
        // Re-composite river banks, lakes, and roads on top so dirt/crops/zones never spill onto them
        g2.drawImage(cur.overlayC, 0, 0);
      } else {
        // County view: flat field color per block clipped cleanly to county polygon, with subtle edge against open land
        const edgePx = Math.max(1, Math.round(E * 0.12));
        g2.save();
        if (cur.countyLine && cur.countyLine.length >= 6) {
          g2.beginPath();
          for (let i = 0; i < cur.countyLine.length; i += 2) {
            g2[i ? 'lineTo' : 'moveTo'](cur.countyLine[i] * E, cur.countyLine[i + 1] * E);
          }
          g2.closePath();
          g2.clip();
        }
        for (const [fid, cells] of cur.fieldCells) {
          const crop = cropMap.get(fid) || 'corn';
          const [fillCol, edgeCol] = COUNTY_CROP_COLORS[crop] || COUNTY_CROP_COLORS.corn;
          for (const [x, z] of cells) {
            const ch = changedCells.get(x + ',' + z);
            if (ch) {
              if (!ch.built) {
                g2.fillStyle = '#d4b882';
                g2.fillRect(x * E, z * E, E, E);
              } else if (ch.use === 'park') {
                g2.fillStyle = '#7ba84c';
                g2.fillRect(x * E, z * E, E, E);
              } else {
                g2.fillStyle = '#d4ceb8';
                g2.fillRect(x * E, z * E, E, E);
              }
            } else {
              g2.fillStyle = fillCol;
              g2.fillRect(x * E, z * E, E, E);
              g2.fillStyle = edgeCol;
              if (!cur.fieldOfCell.has(x + ',' + (z - 1))) g2.fillRect(x * E, z * E, E, edgePx);
              if (!cur.fieldOfCell.has(x + ',' + (z + 1))) g2.fillRect(x * E, (z + 1) * E - edgePx, E, edgePx);
              if (!cur.fieldOfCell.has((x - 1) + ',' + z)) g2.fillRect(x * E, z * E, edgePx, E);
              if (!cur.fieldOfCell.has((x + 1) + ',' + z)) g2.fillRect((x + 1) * E - edgePx, z * E, edgePx, E);
            }
          }
        }
        g2.restore();
        // Paint town pads, lakes/rivers, roads, and clean county edge ON TOP of fields
        g2.drawImage(cur.overlayC, 0, 0);
      }
      cur.tx.needsUpdate = true;
    }

    // Rebuild dynamic 3D batch
    disposeGroup(cur.dynGroup);
    if (cur.dynSpriteLayer) {
      cur.scene.remove(cur.dynSpriteLayer.mesh);
      cur.dynSpriteLayer.sg.dispose();
      cur.dynSpriteLayer.mat.dispose();
      cur.dynSpriteLayer = null;
    }

    const B = makeBatch();
    const dynMB = makeModelBatch();
    const dynSprites = [];
    const animItems = [];
    const curAnimKeys = new Set();

    // 1. Farm crops (3D rows, hay bales, cattle) & split-rail fences on farm edges — town view only
    if (isTown) {
      for (const [fid, cells] of cur.fieldCells) {
        const crop = cropMap.get(fid) || 'corn';
        const fnum = Number(fid.slice(1)) || 0;
        const hasCattle = crop === 'hay' && rnd(fnum * 7, 19) < 0.35;
        const fSet = new Set();
        for (let ci = 0; ci < cells.length; ci++) {
          const [cx0, cz0] = cells[ci];
          if (!changedCells.has(cx0 + ',' + cz0)) fSet.add(cx0 + ',' + cz0);
        }
        for (let ci = 0; ci < cells.length; ci++) {
          const [x, z] = cells[ci];
          if (changedCells.has(x + ',' + z)) continue;
          if (cur.isBlocked(x + 0.5, z + 0.5)) continue;
          const q = rnd(x * 11, z * 17);
          const y = cur.Y(x + 0.5, z + 0.5);
          if (crop === 'corn') {
            addInst(B, 'box', x + 0.5, y, z + 0.25, 0.86, 0.36 * scale, 0.16, '#5c8537', 0);
            addInst(B, 'box', x + 0.5, y, z + 0.72, 0.86, 0.38 * scale, 0.16, '#6d9440', 0);
          } else if (crop === 'wheat') {
            addInst(B, 'box', x + 0.5, y, z + 0.32, 0.86, 0.22 * scale, 0.22, '#d6b458', 0);
            addInst(B, 'box', x + 0.5, y, z + 0.72, 0.86, 0.2 * scale, 0.22, '#c8a346', 0);
          } else if (crop === 'soybeans') {
            addInst(B, 'box', x + 0.5, y, z + 0.3, 0.84, 0.14 * scale, 0.2, '#4d8038', 0);
            addInst(B, 'box', x + 0.5, y, z + 0.7, 0.84, 0.14 * scale, 0.2, '#5e9243', 0);
          } else if (crop === 'hay') {
            if (q > 0.76) {
              addBale(B, cur.Y, x + 0.3 + q * 0.4, z + 0.3 + rnd(z, x) * 0.4, q * 3);
            }
            if (hasCattle && q < 0.22) {
              addCow(B, cur.Y, x + 0.35, z + 0.55, rnd(x + 3, z + 5));
              if (q < 0.11) addCow(B, cur.Y, x + 0.7, z + 0.35, rnd(x + 9, z + 2));
            }
          }
          // Cheap split-rail fences on outer farm edges (north & west exposed sides)
          if (!fSet.has(x + ',' + (z - 1)) && !cur.isBlocked(x + 0.5, z + 0.06)) {
            const fy = cur.Y(x + 0.5, z + 0.06);
            addInst(B, 'box', x + 0.5, fy + 0.09, z + 0.06, 0.94, 0.03, 0.03, '#9a7e5c', 0);
            addInst(B, 'box', x + 0.06, fy, z + 0.06, 0.045, 0.14, 0.045, '#7e6346', 0);
          }
          if (!fSet.has((x - 1) + ',' + z) && !cur.isBlocked(x + 0.06, z + 0.5)) {
            const fy = cur.Y(x + 0.06, z + 0.5);
            addInst(B, 'box', x + 0.06, fy + 0.09, z + 0.5, 0.03, 0.03, 0.94, '#9a7e5c', 0);
            addInst(B, 'box', x + 0.06, fy, z + 0.06, 0.045, 0.14, 0.045, '#7e6346', 0);
          }
          if (!fSet.has(x + ',' + (z + 1)) && !cur.isBlocked(x + 0.5, z + 0.94)) {
            const fy = cur.Y(x + 0.5, z + 0.94);
            addInst(B, 'box', x + 0.5, fy + 0.09, z + 0.94, 0.94, 0.03, 0.03, '#9a7e5c', 0);
            addInst(B, 'box', x + 0.94, fy, z + 0.94, 0.045, 0.14, 0.045, '#7e6346', 0);
          }
          if (!fSet.has((x + 1) + ',' + z) && !cur.isBlocked(x + 0.94, z + 0.5)) {
            const fy = cur.Y(x + 0.94, z + 0.5);
            addInst(B, 'box', x + 0.94, fy + 0.09, z + 0.5, 0.03, 0.03, 0.94, '#9a7e5c', 0);
            addInst(B, 'box', x + 0.94, fy, z + 0.94, 0.045, 0.14, 0.045, '#7e6346', 0);
          }
        }
      }
    }

    // 2. Changed land cells
    let housesDrawn = 0;
    for (const [key, ch] of changedCells) {
      const [xs, zs] = key.split(',');
      const x = Number(xs);
      const z = Number(zs);
      const q = rnd(x * 13, z * 7);
      const aKey = `cell:${viewName}:${x},${z}:${ch.use}:${ch.built ? 1 : 0}`;
      curAnimKeys.add(aKey);
      const isNew = !prevAnimKeys.has(aKey);
      const ak = isNew ? aKey : null;

      if (!ch.built) {
        // Bare dirt with stakes (never on river, lake, or road)
        if (isTown) {
          if (!cur.isBlocked(x + 0.2, z + 0.2)) {
            addInst(B, 'box', x + 0.2, cur.Y(x + 0.2, z + 0.2), z + 0.2, 0.08, 0.35 * scale, 0.08, '#c9a66b', 0);
          }
          if (!cur.isBlocked(x + 0.8, z + 0.8)) {
            addInst(B, 'box', x + 0.8, cur.Y(x + 0.8, z + 0.8), z + 0.8, 0.08, 0.35 * scale, 0.08, '#c9a66b', 0);
          }
        }
        continue;
      }

      if (isTown) {
        if (models) {
          if (ch.use === 'homes') {
            const [bx, bz] = cur.nudgeFree(x + 0.5, z + 0.5);
            addModelFootprint(dynMB, cur.Y, pickVariant('house', bx, bz), bx, bz, 0.68, 0.5, q > 0.5 ? 0 : Math.PI / 2, 'house', 0, ak, 1.7);
            housesDrawn += 1;
          } else if (ch.use === 'dense') {
            const [bx1, bz1] = cur.nudgeFree(x + 0.28, z + 0.32);
            const [bx2, bz2] = cur.nudgeFree(x + 0.72, z + 0.72);
            addModelFootprint(dynMB, cur.Y, pickVariant('house', bx1, bz1), bx1, bz1, 0.44, 0.34, q > 0.5 ? 0 : Math.PI / 2, 'house', 0, ak, 1.35);
            addModelFootprint(dynMB, cur.Y, pickVariant('house', bx2, bz2), bx2, bz2, 0.44, 0.34, q > 0.5 ? Math.PI / 2 : 0, 'house', 0, ak, 1.35);
            housesDrawn += 2;
          } else if (ch.use === 'apartments') {
            if (ch.builtIdx % 2 === 0) {
              const [bx, bz] = cur.nudgeFree(x + 0.5, z + 0.5);
              addModelFootprint(dynMB, cur.Y, pickVariant('apartments', bx, bz), bx, bz, 0.86, 0.64, 0, 'apartments', 12, ak, 1.3);
            }
          } else if (ch.use === 'shops') {
            const [bx, bz] = cur.nudgeFree(x + 0.5, z + 0.45);
            const sk = q > 0.8 ? 'food' : 'shop';
            addModelFootprint(dynMB, cur.Y, pickVariant(sk, bx, bz), bx, bz, 0.78, 0.56, 0, sk, 6, ak, 1.3);
          } else if (ch.use === 'industry') {
            if (ch.builtIdx % 2 === 0) {
              const [bx, bz] = cur.nudgeFree(x + 0.5, z + 0.5);
              addModelFootprint(dynMB, cur.Y, pickVariant('industry', bx, bz), bx, bz, 1.2, 0.78, 0, 'industry', 9, ak, 1.3);
            }
          } else if (ch.use === 'park') {
            if (!cur.isBlocked(x + 0.5, z + 0.5)) {
              const txp = x + 0.25 + q * 0.4;
              const tzp = z + 0.3 + rnd(z, x) * 0.4;
              const tgeo = pickVariant('tree', txp, tzp);
              if (tgeo) {
                const s = 2.95 + 1.0 * rnd(txp * 5, tzp * 7);
                addModelInst(dynMB, tgeo, txp, cur.Y(txp, tzp) - 0.03, tzp, s, s, s, q * Math.PI * 2, ak);
              }
              if (ch.builtIdx % 10 === 0) {
                if ((ch.builtIdx / 10) % 2 === 0) {
                  addInst(B, 'box', x + 0.5, cur.Y(x + 0.5, z + 0.5), z + 0.5, 0.82, 0.06, 0.72, '#3f9aa8', 0);
                } else {
                  addInst(B, 'box', x + 0.5, cur.Y(x + 0.5, z + 0.5), z + 0.5, 0.42, 0.36, 0.42, '#d46a3e', 0, ak);
                  addInst(B, 'cone', x + 0.5, cur.Y(x + 0.5, z + 0.5) + 0.36, z + 0.5, 0.55, 0.28, 0.55, '#f2a900', 0, ak);
                }
              }
            }
          }
        } else if (ch.use === 'homes') {
          const [bx, bz] = cur.nudgeFree(x + 0.5, z + 0.5);
          addHouse(B, cur.Y, bx, bz, 0.8, q, 1, ak);
          housesDrawn += 1;
        } else if (ch.use === 'dense') {
          const [bx1, bz1] = cur.nudgeFree(x + 0.28, z + 0.32);
          const [bx2, bz2] = cur.nudgeFree(x + 0.72, z + 0.72);
          addHouse(B, cur.Y, bx1, bz1, 0.35, q, 0.68, ak);
          addHouse(B, cur.Y, bx2, bz2, 0.35, 1 - q, 0.68, ak);
          housesDrawn += 2;
        } else if (ch.use === 'apartments') {
          if (ch.builtIdx % 2 === 0) {
            const [bx, bz] = cur.nudgeFree(x + 0.5, z + 0.5);
            addBig(B, cur.Y, bx, bz, 'A', 1, 1, ak);
          }
        } else if (ch.use === 'shops') {
          const [bx, bz] = cur.nudgeFree(x + 0.5, z + 0.45);
          addBig(B, cur.Y, bx, bz, 'S', 0.5, 0.92, ak);
        } else if (ch.use === 'industry') {
          if (ch.builtIdx % 2 === 0) {
            const [bx, bz] = cur.nudgeFree(x + 0.5, z + 0.5);
            addBig(B, cur.Y, bx, bz, 'I', 0.5, 1, ak);
          }
        } else if (ch.use === 'park') {
          if (!cur.isBlocked(x + 0.5, z + 0.5)) {
            dynSprites.push([x + 0.25 + q * 0.4, cur.Y(x + 0.5, z + 0.5), z + 0.3 + rnd(z, x) * 0.4, (q * 11.999) | 0]);
            if (ch.builtIdx % 10 === 0) {
              if ((ch.builtIdx / 10) % 2 === 0) {
                addInst(B, 'box', x + 0.5, cur.Y(x + 0.5, z + 0.5), z + 0.5, 0.82, 0.06, 0.72, '#3f9aa8', 0);
              } else {
                addInst(B, 'box', x + 0.5, cur.Y(x + 0.5, z + 0.5), z + 0.5, 0.42, 0.36, 0.42, '#d46a3e', 0, ak);
                addInst(B, 'cone', x + 0.5, cur.Y(x + 0.5, z + 0.5) + 0.36, z + 0.5, 0.55, 0.28, 0.55, '#f2a900', 0, ak);
              }
            }
          }
        }
      } else {
        // County view: clear cluster of roofs that stands out at every zoom
        if (ch.use === 'homes' || ch.use === 'dense') {
          addHouse(B, cur.Y, x + 0.28, z + 0.3, 0.65, q, 0.88, ak);
          addHouse(B, cur.Y, x + 0.74, z + 0.72, 0.65, 1 - q, 0.88, ak);
          housesDrawn += 2;
        } else if (ch.use === 'apartments') {
          addBig(B, cur.Y, x + 0.5, z + 0.5, 'A', 0.6, 1.0, ak);
        } else if (ch.use === 'shops') {
          addBig(B, cur.Y, x + 0.5, z + 0.5, 'S', 0.6, 1.0, ak);
        } else if (ch.use === 'industry') {
          addBig(B, cur.Y, x + 0.5, z + 0.5, 'I', 0.6, 1.05, ak);
        } else if (ch.use === 'park') {
          dynSprites.push([x + 0.35, cur.Y(x + 0.35, z + 0.35), z + 0.35, (q * 11.999) | 0]);
          dynSprites.push([x + 0.7, cur.Y(x + 0.7, z + 0.7), z + 0.7, (((1 - q) * 11.999) | 0)]);
        }
      }
    }

    // 3. Closed white-with-dark-edge outline for land allowed this year
    disposeGroup(cur.fenceGroup);
    const fencesCount = fenceSets.length
      ? addLoopOutline(cur.fenceGroup, fenceSets, cur.Y, isTown ? 1.5 : 2.0, true, 20)
      : 0;

    // 4. Steps (schools, stations, countySchool)
    let sitesCount = 0;
    let schoolsCount = 0;
    let stationsCount = 0;
    const stepsList = Array.isArray(state.steps) ? state.steps : [];

    if (isTown) {
      for (const st of stepsList) {
        if (st.what === 'countySchool') continue;
        const pub = cur.publicPlaces[st.near] || { x: cur.courtHouse[0], z: cur.courtHouse[1] };
        const [sx, sz] = cur.spotNear(pub.x, pub.z, st.slot);
        const aKey = `step:${st.what}:${st.slot}:${st.open ? 1 : 0}`;
        curAnimKeys.add(aKey);
        const ak = !prevAnimKeys.has(aKey) ? aKey : null;
        if (!st.open) {
          addSite(B, cur.Y, sx, sz, 1, ak);
          sitesCount++;
        } else if (st.what === 'school') {
          const sGeo = models && models.get('school');
          if (sGeo) addModelInst(dynMB, sGeo, sx, cur.Y(sx, sz) - 0.04, sz, 1.65, 2.0, 1.65, 0, ak);
          else addSchool(B, cur.Y, sx, sz, 1, ak);
          schoolsCount++;
        } else if (st.what === 'station') {
          const stGeo = models && models.get('fire-station');
          if (stGeo) {
            addModelInst(dynMB, stGeo, sx, cur.Y(sx, sz) - 0.04, sz, 1.9, 2.0, 1.9, 0, ak);
            const ftGeo = models.get('firetruck');
            if (ftGeo) addModelInst(dynMB, ftGeo, sx - 0.15, cur.Y(sx - 0.15, sz + 0.72) + 0.015, sz + 0.72, 2.4, 2.4, 2.4, 0.15, ak);
          } else {
            addStation(B, cur.Y, sx, sz, 1, ak);
          }
          stationsCount++;
        }
      }
    } else {
      // County view: countySchool beside community nearest to newest country homes
      const countySteps = stepsList.filter((st) => st.what === 'countySchool');
      if (countySteps.length) {
        // Find newest country homes centroid
        let targetPt = [48.6, 69.2]; // Manchester fallback
        for (let i = landList.length - 1; i >= 0; i--) {
          const e = landList[i];
          if (e.where === 'out' && e.use === 'homes' && e.cells.length) {
            const ccCells = e.cells.filter((c) => c.map === 'county');
            if (ccCells.length) {
              targetPt = [ccCells[0].x, ccCells[0].z];
              break;
            }
          }
        }
        // Nearest community in map.county.places
        let bestPlace = cur.places[0] || ['Manchester', 48.6, 69.2, 1];
        let bestD = Infinity;
        for (const pl of cur.places) {
          const d = Math.hypot(pl[1] - targetPt[0], pl[2] - targetPt[1]);
          if (d < bestD) {
            bestD = d;
            bestPlace = pl;
          }
        }
        for (const st of countySteps) {
          const sx = bestPlace[1] + 2.2 + st.slot * 2.2;
          const sz = bestPlace[2] + 1.8;
          const aKey = `cstep:${st.slot}:${st.open ? 1 : 0}`;
          curAnimKeys.add(aKey);
          const ak = !prevAnimKeys.has(aKey) ? aKey : null;
          if (!st.open) {
            addSite(B, cur.Y, sx, sz, 1.1, ak);
            sitesCount++;
          } else {
            addSchool(B, cur.Y, sx, sz, 1.1, ak);
            schoolsCount++;
          }
        }
      }
    }

    // 5. Crowded school trailers
    let trailersCount = 0;
    if (isTown && state.crowdedCity) {
      const fs = cur.firstSchool;
      const [t1x, t1z] = cur.nudgeFree(fs.x + 1.8, fs.z + 0.6);
      const [t2x, t2z] = cur.nudgeFree(fs.x + 1.8, fs.z + 1.4);
      addTrailer(B, cur.Y, t1x, t1z, 1);
      addTrailer(B, cur.Y, t2x, t2z, 1);
      trailersCount = 2;
    } else if (!isTown && state.crowdedCounty) {
      addTrailer(B, cur.Y, 51.5, 69.5, 1.1);
      addTrailer(B, cur.Y, 51.5, 70.6, 1.1);
      trailersCount = 2;
    }

    // 6. Tourism tents beside courthouse (town view)
    let tentsCount = 0;
    if (isTown && state.tourism > 0) {
      tentsCount = Math.max(1, Math.min(8, Math.ceil((state.tourism / 2000000) * 8)));
      const [chx, chz] = cur.courtHouse;
      const offsets = [
        [-1.4, -1.2], [-0.4, -1.4], [0.6, -1.3], [1.5, -1.0],
        [-1.3, 1.3], [-0.3, 1.5], [0.7, 1.4], [1.6, 1.1],
      ];
      for (let k = 0; k < tentsCount; k++) {
        const [txp, tzp] = cur.nudgeFree(chx + offsets[k][0], chz + offsets[k][1]);
        addTent(B, cur.Y, txp, tzp, rnd(k * 7, 3));
      }
    }

    buildMeshesFromBatch(B, cur.dynGroup, animItems);
    buildModelMeshes(dynMB, cur.dynGroup, animItems);
    if (dynSprites.length && cur.atlas) {
      cur.dynSpriteLayer = createSpriteLayer(dynSprites, cur.atlasTex, cur.atlas.SP, W, H);
      cur.scene.add(cur.dynSpriteLayer.mesh);
    }

    buildPickOutline();
    buildMarkOutline();

    prevAnimKeys = curAnimKeys;
    R.shadowMap.needsUpdate = true;

    viewStats.view = viewName;
    viewStats.fields = fieldsLeft;
    viewStats.houses = housesDrawn;
    viewStats.fences = fencesCount;
    viewStats.tents = tentsCount;
    viewStats.trailers = trailersCount;
    viewStats.sites = sitesCount;
    viewStats.schools = schoolsCount;
    viewStats.stations = stationsCount;
    viewStats.picked = pickedId;
    viewStats.zoom = cur.zoomIdx;

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (state.animate && !reducedMotion && animItems.length > 0) {
      // Staggered 900ms rise animation
      const uniqueKeys = [...new Set(animItems.map((a) => a.key))];
      const keyOrder = new Map(uniqueKeys.map((k, i) => [k, i]));
      const totalKeys = Math.max(1, uniqueKeys.length);
      activeAnimItems = animItems.map((a) => ({
        ...a,
        delay: (keyOrder.get(a.key) / totalKeys) * 0.55,
      }));
      animStart = performance.now();

      const stepAnim = (now) => {
        const elapsed = (now - animStart) / ANIM_MS;
        const done = elapsed >= 1;
        const dirtyMeshes = new Set();
        for (const a of activeAnimItems) {
          const local = done ? 1 : Math.max(0.02, Math.min(1, (elapsed - a.delay) / 0.45));
          const ease = 1 - Math.pow(1 - local, 3);
          const l = a.item;
          posV.set(l[0], l[1], l[2]);
          qu.setFromAxisAngle(up, l[7]);
          sclV.set(l[3], l[4] * ease, l[5]);
          mt.compose(posV, qu, sclV);
          a.mesh.setMatrixAt(a.idx, mt);
          dirtyMeshes.add(a.mesh);
        }
        for (const m of dirtyMeshes) m.instanceMatrix.needsUpdate = true;
        R.shadowMap.needsUpdate = true;
        renderFrame();
        if (!done) {
          animRaf = requestAnimationFrame(stepAnim);
        } else {
          animRaf = 0;
          activeAnimItems = [];
        }
      };
      stepAnim(animStart);
    } else {
      renderFrame();
    }

    viewStats.ms = performance.now() - t0;
    syncWindowStats();
  }

  // Clamp pan so camera stays over the map (and never shows sky or edge in Manchester)
  function clampCenter() {
    if (cur.name === 'town') {
      const asp = W / H;
      const vhNow = getWorldVh(cur);
      const pad = Math.min(cur.W_world * 0.45, Math.ceil(0.71 * vhNow * asp + 1.22 * vhNow) + 2);
      cur.center[0] = Math.max(pad, Math.min(cur.W_world - pad, cur.center[0]));
      cur.center[1] = Math.max(pad, Math.min(cur.H_world - pad, cur.center[1]));
    } else {
      const pad = cur.zoomIdx === 2 ? 24 : 12;
      cur.center[0] = Math.max(pad, Math.min(cur.W_world - pad, cur.center[0]));
      cur.center[1] = Math.max(pad, Math.min(cur.H_world - pad, cur.center[1]));
    }
  }

  function applyPanToCenter() {
    if (panSX === 0 && panSY === 0) return;
    // Move center by the ground-plane projection of (panSX * r3 - panSY * u3) * unit
    // Since camera looks along -d3, moving cam by delta shifts ground hit by delta - (delta.y / d3.y) * d3
    const dx = (r3.x * panSX - u3.x * panSY) * unit;
    const dy = (r3.y * panSX - u3.y * panSY) * unit;
    const dz = (r3.z * panSX - u3.z * panSY) * unit;
    const t = d3.y !== 0 ? dy / d3.y : 0;
    cur.center[0] += dx - t * d3.x;
    cur.center[1] += dz - t * d3.z;
    clampCenter();
    panSX = 0;
    panSY = 0;
    syncCamera(true);
  }

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
    const origin = new THREE.Vector3(nx, ny, -1).unproject(cam);
    const farPt = new THREE.Vector3(nx, ny, 1).unproject(cam);
    const dir = farPt.sub(origin).normalize();
    if (Math.abs(dir.y) < 1e-5) return null;
    // Ray-march / fixed-point onto terrain Y(x, z)
    let t = (cur.Y(cur.center[0], cur.center[1]) - origin.y) / dir.y;
    for (let i = 0; i < 8; i++) {
      const wx = origin.x + dir.x * t;
      const wz = origin.z + dir.z * t;
      const hy = cur.Y(wx, wz);
      t = (hy - origin.y) / dir.y;
    }
    return [origin.x + dir.x * t, origin.z + dir.z * t];
  }

  // Pointer drag, pinch zoom & tap
  let dragging = false;
  let dragMoved = false;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let panRaf = 0;
  const activePointers = new Map();
  let pinchStartDist = 0;
  let pinching = false;

  const pinchDist = () => {
    const pts = [...activePointers.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  };

  const onPointerDown = (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.size >= 2) {
      pinching = true;
      dragging = false;
      dragMoved = true;
      pinchStartDist = pinchDist();
    } else {
      pinching = false;
      dragging = true;
      dragMoved = false;
      startX = lastX = e.clientX;
      startY = lastY = e.clientY;
    }
    if (canvas.setPointerCapture) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const onPointerMove = (e) => {
    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (pinching && activePointers.size >= 2) {
      const d = pinchDist();
      if (pinchStartDist > 10) {
        if (d > pinchStartDist * 1.22) {
          setZoomDelta(-1);
          pinchStartDist = d;
        } else if (d < pinchStartDist * 0.82) {
          setZoomDelta(1);
          pinchStartDist = d;
        }
      }
      return;
    }
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    if (!dragMoved && Math.hypot(e.clientX - startX, e.clientY - startY) > 6) {
      dragMoved = true;
    }
    if (dragMoved) {
      panSX -= dx / PX;
      panSY -= dy / PX;
      // Clamp pan range so user cannot drag off the map
      const maxX = (cur.W_world * 0.6) / unit;
      const maxY = (cur.H_world * 0.6) / unit;
      panSX = Math.max(-maxX, Math.min(maxX, panSX));
      panSY = Math.max(-maxY, Math.min(maxY, panSY));
      if (!panRaf) {
        panRaf = requestAnimationFrame(() => {
          panRaf = 0;
          applyPanToCenter();
          renderFrame();
        });
      }
    }
  };

  const onPointerUp = (e) => {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) pinching = false;
    if (!dragging) return;
    dragging = false;
    if (panRaf) {
      cancelAnimationFrame(panRaf);
      panRaf = 0;
      applyPanToCenter();
      renderFrame();
    }
    if (!dragMoved) {
      const hit = screenToWorld(e.clientX, e.clientY);
      if (hit) {
        const cx = Math.floor(hit[0]);
        const cz = Math.floor(hit[1]);
        const fid = cur.fieldOfCell.get(cx + ',' + cz) || null;
        if (typeof onPick === 'function') onPick(fid, { x: hit[0], z: hit[1], view: cur.name });
      }
    }
  };

  let lastWheelTime = 0;
  const onWheel = (e) => {
    if (Math.abs(e.deltaY) < 2) return;
    const now = performance.now();
    if (now - lastWheelTime < 120) return;
    lastWheelTime = now;
    setZoomDelta(e.deltaY > 0 ? 1 : -1);
  };

  const onKeyDown = (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const step = Math.max(24, Math.round(Math.min(W, H) * 0.14));
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      panSX -= step;
      applyPanToCenter();
      renderFrame();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      panSX += step;
      applyPanToCenter();
      renderFrame();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      panSY -= step;
      applyPanToCenter();
      renderFrame();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      panSY += step;
      applyPanToCenter();
      renderFrame();
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      setZoomDelta(-1);
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      setZoomDelta(1);
    }
  };

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: true });
  window.addEventListener('keydown', onKeyDown);

  // Zoom button wiring (also exposed via methods)
  function setZoomDelta(delta) {
    const next = Math.max(0, Math.min(cur.zooms.length - 1, cur.zoomIdx + delta));
    if (next === cur.zoomIdx) return;
    cur.zoomIdx = next;
    viewStats.zoom = cur.zoomIdx;
    if (cur.name === 'county' && cur.zoomIdx === 2) {
      cur.center[0] = cur.fitCenter[0];
      cur.center[1] = cur.fitCenter[1];
    } else {
      clampCenter();
    }
    syncCamera(true);
    rebuildSpritesForWorld(cur);
    renderFrame();
  }

  const nearBtn = document.getElementById('near');
  const farBtn = document.getElementById('far');
  const onNear = () => setZoomDelta(-1);
  const onFar = () => setZoomDelta(1);
  if (nearBtn) nearBtn.addEventListener('click', onNear);
  if (farBtn) farBtn.addEventListener('click', onFar);

  function projectAt(x, z, yOff = 0.2) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    const p = new THREE.Vector3(x, cur.Y(x, z) + yOff, z).project(cam);
    if (p.z < -1 || p.z > 1) return null;
    const rect = canvas.getBoundingClientRect();
    const wrect = wrap ? wrap.getBoundingClientRect() : rect;
    const sx = rect.left + ((p.x + 1) / 2) * rect.width;
    const sy = rect.top + ((1 - p.y) / 2) * rect.height;
    if (sx < wrect.left || sx > wrect.right || sy < wrect.top || sy > wrect.bottom) return null;
    return [sx, sy];
  }

  // window.TOWN_AT(id)
  window.TOWN_AT = (id) => {
    const mid = cur.fieldMids.get(id);
    if (!mid) return null;
    return projectAt(mid[0], mid[1], 0.2);
  };

  // Initial setup for town view
  syncCamera(true);
  rebuildSpritesForWorld(townWorld);

  return {
    at(x, z, yOff = 0.2) {
      return projectAt(x, z, yOff);
    },

    onView(cb) {
      if (typeof cb === 'function' && !viewCbs.includes(cb)) viewCbs.push(cb);
    },

    getView() {
      return {
        view: cur.name,
        center: [cur.center[0], cur.center[1]],
        zoom: cur.zoomIdx,
        maxZoom: cur.zooms.length - 1,
        vh,
        width: cur.W_world,
        height: cur.H_world,
      };
    },

    zoom(delta) {
      setZoomDelta(delta);
    },

    zoomIn() {
      setZoomDelta(-1);
    },

    zoomOut() {
      setZoomDelta(1);
    },

    markFields(ids) {
      markedIds = ids && (ids.size || ids.length) ? new Set(ids) : null;
      buildMarkOutline();
      renderFrame();
    },

    setZones(on) {
      const next = !!on;
      if (next === zonesOn) return;
      zonesOn = next;
      if (cur.name === 'town') {
        rebuildDynamic({ ...curState, animate: false });
      }
    },

    show(state) {
      curState = { ...curState, ...state };
      rebuildDynamic(curState);
    },

    go(view, focusAt) {
      const target = view === 'county' ? 'county' : 'town';
      if (target === 'county' && !countyWorld) {
        countyWorld = buildCountyWorld();
        rebuildSpritesForWorld(countyWorld);
      }
      const nextWorld = target === 'county' ? countyWorld : townWorld;
      const switched = cur !== nextWorld;
      cur = nextWorld;
      panSX = 0;
      panSY = 0;
      if (Array.isArray(focusAt) && focusAt.length === 2 && Number.isFinite(focusAt[0]) && Number.isFinite(focusAt[1])) {
        let fx = focusAt[0];
        let fz = focusAt[1];
        // In Manchester, when moving to changed land, pick the changed field nearest the courthouse
        if (target === 'town' && Array.isArray(curState.land) && curState.land.length) {
          let bestEntry = null;
          let bestEntryD = Infinity;
          for (const e of curState.land) {
            const tc = (e.cells || []).filter((c) => c.map === 'town');
            if (!tc.length) continue;
            const emx = tc.reduce((s, c) => s + c.x + 0.5, 0) / tc.length;
            const emz = tc.reduce((s, c) => s + c.z + 0.5, 0) / tc.length;
            const d = Math.hypot(emx - fx, emz - fz);
            if (d < bestEntryD) {
              bestEntryD = d;
              bestEntry = tc;
            }
          }
          if (bestEntry && bestEntryD < 1.5) {
            const byField = new Map();
            for (const c of bestEntry) {
              let arr = byField.get(c.field);
              if (!arr) {
                arr = [];
                byField.set(c.field, arr);
              }
              arr.push(c);
            }
            const [chx, chz] = townWorld.courtHouse;
            let bestFieldD = Infinity;
            for (const cells of byField.values()) {
              const cx = cells.reduce((s, c) => s + c.x + 0.5, 0) / cells.length;
              const cz = cells.reduce((s, c) => s + c.z + 0.5, 0) / cells.length;
              const d = Math.hypot(cx - chx, cz - chz);
              if (d < bestFieldD) {
                bestFieldD = d;
                fx = cx;
                fz = cz;
              }
            }
          }
        }
        cur.center[0] = fx;
        cur.center[1] = fz;
        clampCenter();
      } else if (target === 'county' && switched) {
        cur.zoomIdx = 2;
        cur.center[0] = cur.fitCenter[0];
        cur.center[1] = cur.fitCenter[1];
        rebuildSpritesForWorld(cur);
      }
      syncCamera(true);
      if (switched) {
        rebuildDynamic({ ...curState, animate: false });
      } else if (focusAt) {
        renderFrame();
      }
    },

    select(id) {
      pickedId = id || null;
      viewStats.picked = pickedId;
      buildPickOutline();
      renderFrame();
    },

    resize() {
      updateSize();
      if (cur.name === 'county' && cur.zoomIdx === 2) {
        cur.center[0] = cur.fitCenter[0];
        cur.center[1] = cur.fitCenter[1];
      } else {
        clampCenter();
      }
      syncCamera(true);
      rebuildSpritesForWorld(townWorld);
      if (countyWorld) rebuildSpritesForWorld(countyWorld);
      renderFrame();
    },

    dispose() {
      if (animRaf) cancelAnimationFrame(animRaf);
      if (panRaf) cancelAnimationFrame(panRaf);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      if (nearBtn) nearBtn.removeEventListener('click', onNear);
      if (farBtn) farBtn.removeEventListener('click', onFar);
      if (rtA) rtA.dispose();
      if (rtB) rtB.dispose();
      R.dispose();
    },
  };
}
