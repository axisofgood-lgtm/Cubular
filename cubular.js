/*!
 * Cubular — a photo cube that floats over your web page and unfolds into a 12-photo gallery.
 *
 * Install: add one script tag before the closing body tag:
 *   <script src="https://cdn.jsdelivr.net/gh/axisofgood-lgtm/Cubular@1/cubular.js" data-photos="1.jpg, 2.jpg, ... 12.jpg">
 *   (and close the script tag as usual)
 * Made in BedStuy by Axis of Good · https://www.axisofgood.com · MIT licence
 *
 * Photos 1-6 go on the inside walls, 7-12 on the outside. Photo 1 is the first one you see.
 * Line colour (optional): data-line="#111111" for light pages. Default white.
 * Gallery background (optional): data-backdrop="#1b1b3a" sets its colour, data-backdrop-opacity="0.7" how see-through it is (0 to 1).
 * Open from any element:  data-cubular-open
 * From script:            Cubular.open()  Cubular.close()  Cubular.setPhotos([...urls])
 * No dependencies. Everything lives in a Shadow DOM, so your site's styles are untouched.
 */
(() => {
  if (window.Cubular) return;
  const script = document.currentScript;
  const ds = (script && script.dataset) || {};
  const photos = (ds.photos || '').split(',').map(x => x.trim()).filter(Boolean);
  // optional wireframe colour for light pages, as #rgb or #rrggbb; the open gallery always draws in white
  const LINE = (() => { const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((ds.line || '').trim()); if (!m) return [255, 255, 255];
    const h = m[1].length === 3 ? m[1].replace(/./g, c => c + c) : m[1]; return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); })();
  window.__cubularLine = LINE;
  // optional backdrop behind the open gallery and the lightbox: colour as #rgb/#rrggbb, opacity from 0 (clear) to 1 (solid)
  const BG = (() => { const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((ds.backdrop || '').trim()); if (!m) return null;
    const h = m[1].length === 3 ? m[1].replace(/./g, c => c + c) : m[1]; return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); })();
  const BGA = (() => { const v = parseFloat(ds.backdropOpacity); return isFinite(v) ? Math.min(1, Math.max(0, v)) : null; })();
  const DIM = [...(BG || [5, 5, 5]), BGA ?? 0.88], LBG = [...(BG || [0, 0, 0]), BGA ?? 0.9];
  const rgba = (c, a = c[3]) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const CSS = `
/* Floating cube: no background while it drifts; when opened, a dimmed layer with the unfolded net on top of the host page */
:host { all: initial; }
:host {
  --bg: #050505;
  --fg: #f4f4f2;
  --muted: #8a8a86;
  --line: #ffffff;
  --chip: #151515;
  --display: "Instrument Serif", Georgia, "Times New Roman", serif;
  --mono: "JetBrains Mono", ui-monospace, Menlo, Consolas, monospace;
  --s: 300px;
  color-scheme: dark;
}
.app {
  height: 100%; display: grid; grid-template-rows: auto 1fr auto;
  padding-left: max(16px, env(safe-area-inset-left, 0px));
  padding-right: max(16px, env(safe-area-inset-right, 0px));
  padding-block: 20px;
}
header { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; }
h1 { font-family: var(--display); font-weight: 400; font-size: clamp(26px, 6vw, 38px); margin: 0; letter-spacing: -0.01em; }
h1 em { color: var(--muted); }
.meta { font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--muted); font-variant-numeric: tabular-nums; }

.stage { display: grid; place-items: center; cursor: grab; min-height: 0; pointer-events: none; }
.stage.dragging { cursor: grabbing; }
.cube { width: 0; height: 0; position: relative; transform-style: preserve-3d; }
.panel {
  position: absolute; width: var(--s); height: var(--s);
  left: calc(var(--s) / -2); top: calc(var(--s) / -2);
  box-sizing: border-box; border: var(--bw, 2px) solid var(--line);
  /* hairline dark edges keep the white frame visible on light pages */
  box-shadow: 0 0 0 calc(var(--bw, 2px) * .6) rgba(0,0,0,.28), inset 0 0 0 calc(var(--bw, 2px) * .6) rgba(0,0,0,.28);
  transform-style: preserve-3d; pointer-events: none;
}
/* Each panel is double-sided: .in faces the inside of the cube, .out the outside */
.layer {
  position: absolute; inset: 0;
  background: #000 center / cover no-repeat;
  backface-visibility: hidden; -webkit-backface-visibility: hidden;
  opacity: 0; transition: opacity .45s ease-out, transform .4s ease; will-change: opacity;
}
.layer.out { transform: rotateY(180deg); }
.panel.back .layer.in { opacity: 1; }
.cube.open .layer { opacity: 1; }
.ghost {
  position: absolute; width: var(--s); height: var(--s); left: calc(var(--s) / -2); top: calc(var(--s) / -2);
  box-sizing: border-box; pointer-events: none; opacity: 0;
  border: calc(var(--bw, 2px) * .75) dashed rgba(255,255,255,.3);
  animation: breathe 3.2s ease-in-out infinite;
}
@keyframes breathe {
  0%, 100% { border-color: rgba(255,255,255,.2); scale: .985; }
  50%      { border-color: rgba(255,255,255,.55); scale: 1; }
}
@media (prefers-reduced-motion: reduce) { .ghost { animation: none; border-color: rgba(255,255,255,.28); } }
.layer span {
  position: absolute; left: 10px; bottom: 8px; font-size: 9px; letter-spacing: .14em;
  color: #fff; mix-blend-mode: difference; opacity: .85; text-transform: uppercase;
}
.lightbox {
  position: fixed; inset: 0; z-index: 20; display: grid; place-items: center;
  background: rgba(0,0,0,0); transition: background .25s ease; cursor: grab;
  padding: max(16px, env(safe-area-inset-top, 0px)) max(16px, env(safe-area-inset-right, 0px)) max(16px, env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px));
}
.lightbox.open { background: var(--cg-lb, rgba(0,0,0,.9)); }
.lightbox .persp {
  position: fixed; perspective: 1100px; pointer-events: none;
}
.lightbox .pic {
  position: absolute; border: 2px solid #fff;
  background: #000 center / cover no-repeat;
  box-shadow: 0 30px 80px rgba(0,0,0,.6);
  will-change: transform;
}
.lightbox .cap {
  position: fixed; left: 0; right: 0; bottom: max(24px, env(safe-area-inset-bottom, 0px));
  text-align: center; font-size: 11px; letter-spacing: .14em; text-transform: uppercase;
  color: var(--muted); opacity: 0; transition: opacity .2s ease .1s;
}
.lightbox.open .cap { opacity: 1; }
.lightbox .nav {
  position: fixed; top: 50%; transform: translateY(-50%); z-index: 2;
  width: 44px; height: 64px; padding: 0; font: 400 32px/1 var(--display);
  background: rgba(0,0,0,.35); color: var(--fg); border: 1px solid #2a2a2a;
  opacity: 0; transition: opacity .2s ease .1s;
}
.lightbox.open .nav { opacity: 1; }
.lightbox .nav.prev { left: max(12px, env(safe-area-inset-left, 0px)); }
.lightbox .nav.next { right: max(12px, env(safe-area-inset-right, 0px)); }
@media (max-width: 699px) { .lightbox .nav { display: none; } }
@media (prefers-reduced-motion: reduce) { .lightbox, .lightbox .pic, .lightbox .cap { transition: none; } }

footer { display: flex; flex-direction: column; align-items: center; gap: 14px; }
.hint { font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: var(--muted); text-align: center; }
.controls { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
button, .upload {
  font: 500 12px var(--mono); letter-spacing: .06em; color: var(--fg);
  background: var(--chip); border: 1px solid #2a2a2a; padding: 10px 14px; cursor: pointer;
  transition: border-color .2s, background .2s, opacity .2s;
}
button:hover, .upload:hover { border-color: var(--fg); }
button:focus-visible, .upload:focus-within { outline: 2px solid var(--fg); outline-offset: 2px; }
button[aria-pressed="true"] { background: var(--fg); color: var(--bg); border-color: var(--fg); }
button:disabled { opacity: .35; cursor: default; border-color: #2a2a2a; }
.upload input { position: absolute; width: 1px; height: 1px; opacity: 0; }
@media (prefers-reduced-motion: reduce) { .layer { transition: none; } }

.cg-overlay {
  position: fixed; inset: 0; z-index: 2147483000; box-sizing: border-box; pointer-events: none;
  color: var(--fg); font: 14px/1.4 var(--mono); overflow: hidden;
  padding-top: env(safe-area-inset-top, 0px); padding-bottom: env(safe-area-inset-bottom, 0px);
  user-select: none; -webkit-user-select: none; --g: 0; --ui: 0;
}
.cg-dim {
  position: absolute; inset: 0; background: var(--cg-dim, rgba(5,5,5,.88));
  opacity: 0; transition: opacity .3s ease; will-change: opacity;
}
.cg-overlay .app { position: relative; box-sizing: border-box; }   /* keeps the Flip row inside the window */
.cg-overlay.open .cg-dim { opacity: 1; }
.cg-overlay header, .cg-overlay footer { opacity: 0; pointer-events: none; transition: opacity .2s ease; }
.cg-overlay.open header, .cg-overlay.open footer { opacity: 1; transition-delay: .25s; }
.cg-overlay.open header, .cg-overlay.open footer, .cg-overlay.open .stage { pointer-events: auto; }
.cg-overlay.open { touch-action: none; }
.lightbox { pointer-events: auto; }
header .right { display: flex; align-items: center; gap: 14px; }
.cg-close { width: 40px; height: 40px; padding: 0; font: 300 26px/1 var(--mono); display: grid; place-items: center; }
/* the clickable area that follows the bouncing cube */
.cg-hit {
  position: fixed; left: 0; top: 0; width: 0; height: 0; pointer-events: auto; cursor: pointer;
  border-radius: 14px; touch-action: manipulation;
}
.cg-hit:focus-visible { outline: 2px dashed rgba(127,127,127,.8); outline-offset: 4px; }
.cg-hit[hidden] { display: none; }
/* Unfolded gallery stays text-free: only a Flip button and a close X */
.cg-overlay h1, .cg-overlay .meta, .cg-overlay .hint, .cg-overlay .upload,
.cg-overlay #front, .cg-overlay #unfold, .cg-overlay #spin,
.layer span, .lightbox .cap { display: none !important; }
.cg-overlay header { justify-content: flex-end; }
.cg-close { border-radius: 50%; background: rgba(20,20,20,.7); }
.cg-overlay #flip { border-radius: 999px; padding: 10px 20px; display: inline-flex; align-items: center; gap: 8px; }
.cg-overlay #flip::before { content: "⇄"; font-size: 15px; line-height: 1; }
`;
  const HTML = `<div class="cg-dim"></div>
<div class="app">
  <header>
    <h1>Cube <em>Gallery</em></h1>
    <div class="right"><div class="meta" id="meta">12 photos · 6 inside · 6 outside</div>
      <button class="cg-close" id="cg-close" aria-label="Close gallery">×</button></div>
  </header>
  <div class="stage" id="stage"><div class="cube" id="cube"></div></div>
  <footer>
    <div class="hint" id="hint">Drag to tilt · Flip for the outside · tap a photo to pull it forward</div>
    <div class="controls">
      <button id="flip" disabled aria-label="Flip to the other side">Flip</button>
      <button id="front">Face front</button>
      <button id="unfold">Fold up</button>
      <button id="spin" hidden>Auto-spin</button>
      <label class="upload" id="upload">Add your photos<input id="files" type="file" accept="image/*" multiple></label>
    </div>
  </footer>
</div>
<div class="cg-hit" id="cg-hit" role="button" tabindex="0" aria-label="Open the Cubular gallery"></div>`;
  let root, overlay, engine;
  function build() {
    if (!document.querySelector('link[data-cube-gallery-fonts]')) {
      const l = document.createElement('link');
      l.rel = 'stylesheet'; l.dataset.cubeGalleryFonts = '';
      l.href = 'https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500&display=swap';
      document.head.appendChild(l);
    }
    const host = document.createElement('div');
    host.id = 'cubular';
    document.body.appendChild(host);
    root = host.attachShadow({ mode: 'open' });
    host.style.setProperty('--cg-dim', rgba(DIM)); host.style.setProperty('--cg-lb', rgba(LBG));
    root.innerHTML = `<style>${CSS}</style><div class="cg-overlay" role="dialog" aria-label="Cubular photo gallery">${HTML}</div>`;
    overlay = root.querySelector('.cg-overlay');
    engine = makeEngine();
    if (photos.length) { engine.setPhotos(photos); root.getElementById('upload').hidden = true; }
  }
  function makeEngine() {

  const cube = root.getElementById('cube');
  const stage = root.getElementById('stage');
  const meta = root.getElementById('meta');
  const hint = root.getElementById('hint');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* ---------- generative prints ---------- */
  const R = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  // Each print gets its own shape: landscape, portrait or square.
  let W = 640, H = 640;
  const cv = document.createElement('canvas');
  const c = cv.getContext('2d');
  const hsl = (h, s, l, a = 1) => `hsla(${h % 360},${s}%,${l}%,${a})`;
  const M = () => Math.max(W, H);

  const styles = {
    Horizon() {
      const h = R(0, 360);
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, hsl(h, 60, 18)); g.addColorStop(.6, hsl(h + 40, 75, 62)); g.addColorStop(1, hsl(h + 70, 85, 80));
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.fillStyle = hsl(h + 60, 95, 88); c.beginPath(); c.arc(R(.25, .75) * W, R(.35, .55) * H, R(50, 110), 0, 7); c.fill();
      for (let k = 0; k < 4; k++) {
        c.fillStyle = hsl(h + 200, 30, 30 - k * 6);
        c.beginPath(); c.moveTo(0, H);
        let y = H * (.55 + k * .1);
        for (let x = 0; x <= W; x += 16) { y += R(-14, 14); c.lineTo(x, y); }
        c.lineTo(W, H); c.fill();
      }
    },
    Orbs() {
      const h = R(0, 360);
      c.fillStyle = hsl(h, 40, 8); c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = 'screen';
      for (let i = 0; i < 7; i++) {
        const x = R(0, W), y = R(0, H), r = R(120, 340);
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, hsl(h + R(-80, 80), 90, 60, .9)); g.addColorStop(1, hsl(h, 90, 50, 0));
        c.fillStyle = g; c.fillRect(0, 0, W, H);
      }
      c.globalCompositeOperation = 'source-over';
    },
    Rings() {
      const h = R(0, 360), cx = R(.2, .8) * W, cy = R(.2, .8) * H;
      for (let r = M() * 1.2; r > 0; r -= R(14, 34)) {
        c.fillStyle = hsl(h + r * .25, R(50, 85), R(25, 75));
        c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill();
      }
    },
    Bauhaus() {
      const h = R(0, 360), s = Math.min(W, H) / pick([3, 4]);
      const pal = [hsl(h, 80, 55), hsl(h + 150, 70, 45), hsl(h + 40, 90, 65), '#f2eee6', '#141414'];
      for (let x = 0; x < W; x += s) for (let y = 0; y < H; y += s) {
        c.fillStyle = pick(pal); c.fillRect(x, y, s, s);
        c.fillStyle = pick(pal); c.beginPath();
        const t = Math.floor(R(0, 4));
        if (t === 0) c.arc(x + s / 2, y + s / 2, s * .4, 0, 7);
        else if (t === 1) { c.moveTo(x, y); c.lineTo(x + s, y); c.lineTo(x, y + s); }
        else if (t === 2) c.arc(x, y, s, 0, Math.PI / 2), c.lineTo(x, y);
        else c.rect(x + s * .25, y, s * .5, s);
        c.fill();
      }
    },
    Stripes() {
      const h = R(0, 360), N = M();
      c.save(); c.translate(W / 2, H / 2); c.rotate(R(0, Math.PI));
      let x = -N;
      while (x < N) { const w = R(8, 60); c.fillStyle = hsl(h + R(-40, 40), R(40, 90), R(20, 80)); c.fillRect(x, -N, w, 2 * N); x += w; }
      c.restore();
    },
    Flow() {
      const h = R(0, 360), f = R(.004, .012);
      c.fillStyle = hsl(h, 30, 6); c.fillRect(0, 0, W, H);
      c.lineWidth = 1.4;
      for (let i = 0; i < W * H / 580; i++) {
        let x = R(0, W), y = R(0, H);
        c.strokeStyle = hsl(h + R(-30, 60), 80, R(45, 80), .5);
        c.beginPath(); c.moveTo(x, y);
        for (let k = 0; k < 40; k++) {
          const a = Math.sin(x * f) * 2 + Math.cos(y * f) * 2;
          x += Math.cos(a) * 4; y += Math.sin(a) * 4; c.lineTo(x, y);
        }
        c.stroke();
      }
    }
  };
  const styleNames = Object.keys(styles);
  const shapes = [[1080, 640, 'Landscape'], [640, 1000, 'Portrait'], [720, 720, 'Square'], [1200, 640, 'Panorama'], [640, 1080, 'Portrait']];

  function makePrint() {
    const name = pick(styleNames), shape = pick(shapes);
    W = cv.width = shape[0]; H = cv.height = shape[1];
    c.clearRect(0, 0, W, H); styles[name]();
    return { url: cv.toDataURL('image/jpeg', .86), ar: W / H, name: `${name} · ${shape[2]}` };
  }

  /* ---------- the 12 photos: 6 inside walls, 6 outside walls ---------- */
  // Panels: 0 back, 1 top, 2 bottom, 3 left, 4 right, 5 front. Flat, the middle row reads left · back · right · front.
  const NAMES = ['Back', 'Top', 'Bottom', 'Left', 'Right', 'Front'];
  const panels = NAMES.map((n, i) => {
    const p = document.createElement('div');
    p.className = 'panel';
    p.innerHTML = '<div class="layer in"><span></span></div><div class="layer out"><span></span></div>';
    cube.appendChild(p);
    return { el: p, in: p.children[0], out: p.children[1] };
  });
  // The faint, breathing outlines: where the other side's arms sit, so both sides share one shape.
  const ghosts = [0, 1].map(() => { const g = document.createElement('div'); g.className = 'ghost'; cube.appendChild(g); return g; });
  function placeGhosts() {
    const vis = Math.max(0, (u - 0.85) / 0.15);             // only once the net is (nearly) flat
    ghosts.forEach((g, j) => {
      const sign = j ? 1 : -1;
      // tall: beside the row above/below the arms; wide: above/below the panel right of the centre
      const m = tall ? new DOMMatrix().translate(sign * s, frontLow ? s : -s, 0)
                     : new DOMMatrix().translate(s, sign * s, 0);
      g.style.transform = m2s(m);
      g.style.opacity = vis.toFixed(3);
    });
  }
  const slots = []; // 0-5 inside, 6-11 outside
  function setSlot(k, img) {
    { const pre = new Image(); pre.src = img.url; if (pre.decode) pre.decode().catch(() => {}); }
    slots[k] = img;
    const p = panels[k % 6], el = k < 6 ? p.in : p.out;
    el.style.backgroundImage = `url("${img.url}")`;
    el.dataset.ar = img.ar;
    el.querySelector('span').textContent = `${k < 6 ? 'Inside' : 'Outside'} · ${NAMES[k % 6]} · ${img.name}`;
  }
  for (let k = 0; k < 12; k++) setSlot(k, makePrint());

  /* ---------- geometry ---------- */
  let s = 300, tall = innerWidth < 700, frontLow = true;
  function measure() {
    const r = stage.getBoundingClientRect();
    s = Math.round(Math.max(120, Math.min(r.width * 0.64, r.height * 0.62, 300)));
    cube.style.setProperty('--s', s + 'px'); sr = null;
    tall = innerWidth < 700;
    lastF = -1;
  }
  // Panel matrices for a fold amount f (1 = closed cube, 0 = flat net). Each wall is
  // hinged on the edge it shares with its neighbour, exactly like a paper cube net.
  function panelMats(f) {
    const h = s / 2, a = 90 * f, I = new DOMMatrix();
    const top    = I.translate(0, -h, 0).rotate(-a, 0, 0).translate(0, -h, 0);
    const bottom = I.translate(0,  h, 0).rotate( a, 0, 0).translate(0,  h, 0);
    const left   = I.translate(-h, 0, 0).rotate(0,  a, 0).translate(-h, 0, 0);
    const right  = I.translate( h, 0, 0).rotate(0, -a, 0).translate( h, 0, 0);
    // Desktop: the front hangs off the right wall, making a row of four.
    // Phone: it hangs off the top wall, making a tall cross with the long arm on top.
    const front  = tall
      ? (frontLow ? bottom.translate(0, h, 0).rotate(a, 0, 0).translate(0, h, 0)
                  : top.translate(0, -h, 0).rotate(-a, 0, 0).translate(0, -h, 0))
      : right.translate(h, 0, 0).rotate(0, -a, 0).translate(h, 0, 0);
    return [I, top, bottom, left, right, front];
  }
  const closedMats = () => panelMats(1);
  const inNormals = panelMats(1).map(m => ({ x: m.m31, y: m.m32, z: m.m33 })); // direction each inner side faces

  /* ---------- orientation (screen-relative, so drags never reverse) ---------- */
  let q = [1, 0, 0, 0], vx = 0, vy = 0, pendX = 0, pendY = 0, dragging = false, auto = false, autoT = 0;
  let target = null; // quaternion we're easing toward, or null
  const qmul = (a, b) => [
    a[0]*b[0] - a[1]*b[1] - a[2]*b[2] - a[3]*b[3],
    a[0]*b[1] + a[1]*b[0] + a[2]*b[3] - a[3]*b[2],
    a[0]*b[2] - a[1]*b[3] + a[2]*b[0] + a[3]*b[1],
    a[0]*b[3] + a[1]*b[2] - a[2]*b[1] + a[3]*b[0]];
  const qaxis = (x, y, z, deg) => { const h = deg * Math.PI / 360, sn = Math.sin(h); return [Math.cos(h), x * sn, y * sn, z * sn]; };
  const qnorm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  const qdot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2] + a[3]*b[3];
  const Q_IN = [1, 0, 0, 0], Q_OUT = qaxis(0, 1, 0, 180);
  const turn = (dx, dy) => { q = qnorm(qmul(qmul(qaxis(0, 1, 0, dy), qaxis(1, 0, 0, dx)), q)); };
  function qMatrix() {
    const w = Math.max(-1, Math.min(1, q[0])), sn = Math.sqrt(1 - w * w);
    if (sn < 1e-6) return new DOMMatrix();
    return new DOMMatrix().rotateAxisAngle(q[1] / sn, q[2] / sn, q[3] / sn, 2 * Math.acos(w) * 180 / Math.PI);
  }

  /* ---------- fold state ---------- */
  let uT = 0, uGoal = 0, u = 0, lastF = -1, sideOut = false;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function fitScale() {
    const r = stage.getBoundingClientRect();
    return tall ? Math.min(1, (r.width - 24) / (3 * s), (r.height - 12) / (4 * s))
                : Math.min(1, (r.width - 24) / (4 * s), (r.height * 0.9 - 12) / (3 * s));   // a little air above the Flip button
  }
  // The container: rotation, then shift so the closed cube or the flat cross is centred, then scale the net to fit.
  // The perspective is part of the cube's own transform, centred on the cube wherever it is,
  // so the cube's shape never depends on where the full-screen layer sits (mobile toolbars, overscroll).
  // Depth: a floating cube gets a stronger perspective (about 2.4× its own size) so near and far walls read clearly
  // while it spins; the open gallery keeps the gentler 1100px view so the flat net doesn't distort when flipped.
  function persp() { const d = 2.4 * s + (1100 - 2.4 * s) * ge, m = new DOMMatrix(); m.m34 = -1 / d; return m; }
  function containerMatrix(withPerspective = true) {
    const h = s / 2, k = 1 + (fitScale() - 1) * u;
    const base = qMatrix().scale(k, k, k).translate(tall ? 0 : -h * u, tall ? (frontLow ? -h : h) * u : 0, -h * (1 - u));
    // floating: shrink the cube and move it to where it is bouncing; ge = 1 means centred, full size
    const f = floatXform();
    const m = new DOMMatrix().translate(f.ox, f.oy, 0);
    const sc = m.scale(f.gs, f.gs, f.gs);
    return (withPerspective ? sc.multiply(persp()) : sc).multiply(base);
  }
  const m2s = m => `matrix3d(${m.toFloat64Array().join(',')})`;
  let curMats = panelMats(1);

  /* ---------- back wall (closed cube) ---------- */
  let backIdx = 0;
  const rotZ = [0, 0, 0, 0, 0, 0];
  function setInTransform(i, deg, animate) {
    const el = panels[i].in;
    el.style.transition = animate ? '' : 'opacity .7s ease-in-out';
    el.style.transform = deg ? `rotateZ(${deg}deg)` : '';
  }
  function upright(i, m) {
    const w = m.multiply(closedMats()[i]);
    let best = 0, bestY = -Infinity;
    for (const a of [0, 90, 180, 270]) {
      const r = a * Math.PI / 180;
      const downY = -Math.sin(r) * w.m12 + Math.cos(r) * w.m22;
      if (downY > bestY) { bestY = downY; best = a; }
    }
    rotZ[i] = best; setInTransform(i, best, false);
  }
  function setBack(i, m) {
    panels[backIdx].el.classList.remove('back');
    panels[backIdx].in.style.backgroundPosition = '';
    backIdx = i; panels[i].el.classList.add('back');
    upright(i, m); freshPan = true;
    meta.textContent = `Inside · ${NAMES[i]} wall`;
  }
  let panX = 50, panY = 50, freshPan = true;
  function updateBack(m) {
    let best = -Infinity, idx = backIdx, cur = 0;
    inNormals.forEach((n, i) => {
      const z = m.m13 * n.x + m.m23 * n.y + m.m33 * n.z;   // how much the inner side faces you
      if (i === backIdx) cur = z;
      if (z > best) { best = z; idx = i; }
    });
    if (idx !== backIdx && best > cur + 0.08) setBack(idx, m);
    // parallax: slide wide/tall photos across the square wall as it tilts
    const w = m.multiply(closedMats()[backIdx]).rotate(0, 0, rotZ[backIdx]);
    const tu = (w.m31 * w.m11 + w.m32 * w.m12) / 0.5, tv = (w.m31 * w.m21 + w.m32 * w.m22) / 0.5;
    const cl = t => Math.max(0, Math.min(100, t));
    const tx = cl(50 + tu * 50), ty = cl(50 + tv * 50);
    if (freshPan) { panX = tx; panY = ty; freshPan = false; }
    panX += (tx - panX) * 0.25; panY += (ty - panY) * 0.25;
    panels[backIdx].in.style.backgroundPosition = `${panX.toFixed(2)}% ${panY.toFixed(2)}%`;
  }

  // Far walls draw their edges dimmer than near walls, so the wireframe never reads inside-out while it spins.
  const lastA = [-1, -1, -1, -1, -1, -1];
  function shadeEdges() {
    const m = qMatrix(), k = 1 - u;
    inNormals.forEach((n, i) => {
      const far = Math.max(0, Math.min(1, (m.m13 * n.x + m.m23 * n.y + m.m33 * n.z) * 1.4));
      const a = Math.round((1 - .6 * far * k) * 50) / 50;
      const L = window.__cubularLine || [255, 255, 255], c = L.map(v => Math.round(v + (255 - v) * ge));
      const key = a + ',' + c;
      if (key !== lastA[i]) { panels[i].el.style.borderColor = `rgba(${c},${a})`; lastA[i] = key; }
    });
  }
  function render() {
    const f = 1 - u;
    if (tall) {
      const low = qMatrix().m33 >= 0;            // inside facing you → downward cross; outside → upward cross
      if (low !== frontLow) { frontLow = low; lastF = -1; }
    }
    if (f !== lastF) placeGhosts();
    if (f !== lastF) { curMats = panelMats(f); panels.forEach((p, i) => p.el.style.transform = m2s(curMats[i])); lastF = f; }
    cube.style.transform = m2s(containerMatrix());
    if (u === 0) updateBack(qMatrix());
    shadeEdges();
  }

  /* ---------- unfold / fold ---------- */
  const unfoldBtn = root.getElementById('unfold'), flipBtn = root.getElementById('flip');
  const spinBtn = root.getElementById('spin');
  function setAuto(on) { auto = on; spinBtn.setAttribute('aria-pressed', on); }
  function unfold() {
    uGoal = 1; setAuto(false); spinBtn.disabled = true;
    sideOut = false; target = Q_IN; vx = vy = pendX = pendY = 0;
    cube.classList.add('open');
    panels.forEach((p, i) => { rotZ[i] = 0; setInTransform(i, 0, true); p.in.style.backgroundPosition = ''; });
    flipBtn.disabled = false;
    meta.textContent = 'Inside · 6 photos';
    hint.textContent = 'Drag to tilt · Flip for the outside · tap a photo to pull it forward';
  }
  function fold() {
    uGoal = 0; target = Q_IN; vx = vy = pendX = pendY = 0;
    cube.classList.remove('open');
    flipBtn.disabled = true;
    hint.textContent = 'Drag to spin · tap the picture to pull it forward';
  }
  function onFolded() {
    spinBtn.disabled = false;
    freshPan = true; upright(backIdx, qMatrix());
    meta.textContent = `Inside · ${NAMES[backIdx]} wall`;
  }
  unfoldBtn.addEventListener('click', () => closeGallery());
  flipBtn.addEventListener('click', () => {
    if (uGoal !== 1) return;
    sideOut = !sideOut;
    // flip the sheet the short way round from wherever it's tilted
    target = sideOut ? Q_OUT : Q_IN;
    meta.textContent = sideOut ? 'Outside · 6 photos' : 'Inside · 6 photos';
  });
  spinBtn.addEventListener('click', () => { if (uGoal === 0) { setAuto(!auto); target = null; } });
  root.getElementById('front').addEventListener('click', () => {
    setAuto(false); vx = vy = pendX = pendY = 0;
    target = uGoal === 1 ? (sideOut ? Q_OUT : Q_IN) : Q_IN;
  });

  /* ---------- pull a photo to the front ---------- */
  let box = null, openedAt = 0;
  const visibleSide = () => (qMatrix().m33 < 0 ? 'out' : 'in'); // which side of the flat sheet faces you
  function layerMatrix(i, side, T) {
    const el = panels[i][side];
    const k = el.offsetWidth / T;
    let m = containerMatrix(false).multiply(curMats[i]);
    m = side === 'out' ? m.rotate(0, 180, 0) : m.rotate(0, 0, rotZ[i]);
    return m.scale(k, k, 1);
  }
  function frontMatrices() {
    const r = stage.getBoundingClientRect();
    const dx = innerWidth / 2 - (r.left + r.width / 2);
    const dy = innerHeight / 2 - 20 - (r.top + r.height / 2);
    return {
      mid: new DOMMatrix().translate(dx * 0.85, dy * 0.85, 45).scale(0.96, 1.04, 1),
      end: new DOMMatrix().translate(dx, dy, 0)
    };
  }
  function fullSize(ar) {
    const maxW = Math.min(innerWidth - 32, 1100), maxH = Math.min(innerHeight - 120, 900);
    return ar >= maxW / maxH ? [maxW, maxW / ar] : [maxH * ar, maxH];
  }
  function boxFrame(r, w, h, pos, transform, offset) {
    const f = { width: w + 'px', height: h + 'px', left: (r.width - w) / 2 + 'px', top: (r.height - h) / 2 + 'px',
      backgroundPosition: pos, transform: m2s(transform) };
    if (offset != null) f.offset = offset;
    return f;
  }
  // All 12 photos in lightbox order: the 6 inside walls, then the 6 outside walls.
  const ORDER = [...Array(12)].map((_, k) => ({ i: k % 6, side: k < 6 ? 'in' : 'out' }));
  const orderIndex = (i, side) => (side === 'out' ? 6 : 0) + i;
  function makePic(r, k) {
    const { i, side } = ORDER[k], src = panels[i][side];
    const [fw, fh] = fullSize(parseFloat(src.dataset.ar) || 1);
    const pic = document.createElement('div');
    pic.className = 'pic';
    pic.style.boxSizing = 'border-box';
    pic.style.backgroundImage = src.style.backgroundImage;
    return { pic, fw, fh, k };
  }
  const slid = (end, dx) => new DOMMatrix().translate(end.m41 + dx, end.m42, 0);
  function setCaption() {
    const { i, side } = ORDER[box._cur.k];
    box.querySelector('.cap').textContent =
      `${box._cur.k + 1} / 12 · ${panels[i][side].querySelector('span').textContent} · swipe for more · swipe down or tap to close`;
  }

  function openPicture(i, side) {
    if (box) return;
    openedAt = performance.now();
    const src = panels[i][side];
    const r = stage.getBoundingClientRect();
    box = document.createElement('div');
    box.className = 'lightbox';
    box.innerHTML = '<div class="persp"></div><button class="nav prev" aria-label="Previous photo">‹</button>' +
      '<button class="nav next" aria-label="Next photo">›</button><div class="cap"></div>';
    const persp = box.firstChild;
    Object.assign(persp.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    { const f = floatXform(); persp.style.perspectiveOrigin = `${r.width / 2 + f.ox}px ${r.height / 2 + f.oy}px`; }   // same centre as the cube's own perspective
    const cur = makePic(r, orderIndex(i, side));
    const { fw, fh } = cur;
    const T = Math.round(Math.sqrt(fw * fh));
    persp.appendChild(cur.pic);
    const start = layerMatrix(i, side, T), { mid, end } = frontMatrices();
    const endF = boxFrame(r, fw, fh, '50% 50%', end);
    Object.assign(cur.pic.style, endF);
    box._origin = { i, side, k: cur.k, T };
    box._cur = cur; box._end = end; box._r = r;
    setCaption();
    src.style.visibility = 'hidden';
    overlay.appendChild(box);
    requestAnimationFrame(() => box && box.classList.add('open'));
    if (!reduced) cur.pic.animate([
      boxFrame(r, T, T, src.style.backgroundPosition || '50% 50%', start),
      boxFrame(r, (T + fw) / 2, (T + fh) / 2, '50% 50%', mid, 0.55),
      endF
    ], { duration: 360, easing: 'cubic-bezier(.3,0,.15,1)' });
    box.querySelector('.prev').addEventListener('click', e => { e.stopPropagation(); go(-1); });
    box.querySelector('.next').addEventListener('click', e => { e.stopPropagation(); go(1); });
    wireSwipe(box);
  }

  // Swipe (or arrow keys / side buttons) moves through the 12 photos like a normal lightbox.
  // A new swipe never waits for the last slide: the slide in flight jumps to its end and the next one starts at once.
  let sliding = false, slide = null;
  function settle() {
    if (!slide) return;
    const s = slide; slide = null;
    s.anims.forEach(a => { a.onfinish = null; a.cancel(); });
    s.old.pic.remove(); sliding = false;
  }
  function go(dir, fromDx = 0) {
    if (!box || box.dataset.closing) return;
    settle();
    sliding = true;
    const r = box._r, end = box._end, old = box._cur;
    const next = makePic(r, (old.k + dir + 12) % 12);
    const persp = box.querySelector('.persp');
    persp.appendChild(next.pic);
    const off = innerWidth * 0.9;
    // the photo that left the cube is no longer on show, so its wall gets it back
    const { i: oi, side: os } = box._origin; panels[oi][os].style.visibility = '';
    Object.assign(next.pic.style, boxFrame(r, next.fw, next.fh, '50% 50%', end));
    const dur = reduced ? 0 : 220, ease = 'cubic-bezier(.2,.8,.2,1)';
    if (!dur) { old.pic.remove(); sliding = false; }
    else {
      const a1 = old.pic.animate([{ transform: m2s(slid(end, fromDx)) }, { transform: m2s(slid(end, -dir * off)), opacity: 0.3 }],
        { duration: dur, easing: ease, fill: 'forwards' });
      const a2 = next.pic.animate([{ transform: m2s(slid(end, dir * off + fromDx)), opacity: 0.3 }, { transform: m2s(end), opacity: 1 }],
        { duration: dur, easing: ease });
      const s = slide = { old, anims: [a1, a2] };
      a2.onfinish = () => { if (slide === s) { slide = null; old.pic.remove(); sliding = false; } };
    }
    box._cur = next; setCaption();
  }
  function wireSwipe(b) {
    let x0 = 0, y0 = 0, down = false, dx = 0, dy = 0, t0 = 0, axis = null;
    // swiping down drags the photo away and shrinks it, like closing a photo on a phone
    const pulled = d => { const k = 1 - Math.min(0.25, Math.max(0, d) / 1200); return new DOMMatrix().translate(b._end.m41, b._end.m42 + d, 0).scale(k, k, 1); };
    b.addEventListener('pointerdown', e => {
      if (e.target.closest('.nav')) return;
      settle();   // grabbing mid-slide lands the current photo so you can swipe straight on
      down = true; x0 = e.clientX; y0 = e.clientY; dx = dy = 0; axis = null; t0 = performance.now();
      b.setPointerCapture(e.pointerId);
    });
    b.addEventListener('pointermove', e => {
      if (!down || sliding || b.dataset.closing) return;
      dx = e.clientX - x0; dy = e.clientY - y0;
      if (!axis && Math.hypot(dx, dy) > 10) axis = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x';
      if (axis === 'y') {
        b._cur.pic.style.transform = m2s(pulled(dy));
        b.style.background = rgba(LBG, (LBG[3] * (1 - Math.min(1, Math.max(0, dy) / 400))).toFixed(3));
      } else if (axis === 'x') {
        b._cur.pic.style.transform = m2s(slid(b._end, dx));   // photo follows your finger
      }
    });
    const up = e => {
      if (!down) return;
      down = false;
      const dt = performance.now() - t0;
      const dist = Math.hypot(e.clientX - x0, e.clientY - y0), fast = Math.abs(dx) / dt > 0.5;
      if (axis === 'y') {
        if (dy > 90 || (dy > 25 && dy / dt > 0.5)) { b._from = pulled(dy); closePicture(true, true); }
        else {
          b._cur.pic.animate([{ transform: m2s(pulled(dy)) }, { transform: m2s(b._end) }], { duration: 200, easing: 'ease-out' });
          b._cur.pic.style.transform = m2s(b._end); b.style.background = '';
        }
        return;
      }
      if (Math.abs(dx) > 60 || (fast && Math.abs(dx) > 20)) go(dx < 0 ? 1 : -1, dx);
      else if (dist < 10) closePicture();
      else if (b._cur) {
        b._cur.pic.animate([{ transform: m2s(slid(b._end, dx)) }, { transform: m2s(b._end) }], { duration: 200, easing: 'ease-out' });
        b._cur.pic.style.transform = m2s(b._end);
      }
    };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', () => { down = false; if (b._cur) b._cur.pic.style.transform = m2s(b._end); });
  }

  function closePicture(instant, animated) {
    if (!box || box.dataset.closing) return;
    if (!instant && performance.now() - openedAt < 400) return;
    if (animated) instant = false;
    settle();
    const b = box, cur = b._cur, o = b._origin, r = b._r;
    b.dataset.closing = '1';
    b.classList.remove('open'); b.style.background = '';
    const from = b._from || b._end;
    const backHome = cur.k === o.k;   // still on the photo that came out of the cube
    const src = panels[o.i][o.side];
    const done = () => { src.style.visibility = ''; b.remove(); if (box === b) box = null; sliding = false; };
    if (reduced || instant) return done();
    if (backHome) {
      // fly back into its wall
      const { mid, end } = frontMatrices(), start = layerMatrix(o.i, o.side, o.T);
      const startF = boxFrame(r, o.T, o.T, src.style.backgroundPosition || '50% 50%', start);
      Object.assign(cur.pic.style, startF);
      cur.pic.animate([
        boxFrame(r, cur.fw, cur.fh, '50% 50%', from),
        boxFrame(r, (o.T + cur.fw) / 2, (o.T + cur.fh) / 2, '50% 50%', mid, 0.35),
        startF
      ], { duration: 320, easing: 'cubic-bezier(.4,0,.2,1)' }).onfinish = done;
    } else {
      // a different photo: let it settle away rather than fly to a wall you can't see
      cur.pic.animate([{ transform: m2s(from), opacity: 1 }, { transform: m2s(from.translate(0, 60, 0).scale(0.9, 0.9, 1)), opacity: 0 }],
        { duration: 240, easing: 'ease-in', fill: 'forwards' }).onfinish = done;
    }
  }
  addEventListener('keydown', e => {
    if (!box) { if (e.key === 'Escape' && mode !== 'float') closeGallery(); return; }
    if (e.key === 'Escape') closePicture();
    else if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
  });

  // Which photo is under the pointer? Checked against on-screen boxes, since browsers
  // hit-test 3D layers unreliably.
  function photoAt(x, y) {
    const inside = el => { const r = el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
    if (u === 0) return inside(panels[backIdx].in) ? [backIdx, 'in'] : null;
    if (u === 1) {
      const side = visibleSide();
      for (let i = 0; i < 6; i++) if (inside(panels[i][side])) return [i, side];
    }
    return null;
  }

  /* ---------- pointer ---------- */
  let lx = 0, ly = 0, lt = 0, sx = 0, sy = 0, downHit = null, flatStart = false, downT = 0, flatAxis = null;
  stage.addEventListener('pointerdown', e => {
    downHit = photoAt(e.clientX, e.clientY);
    flatStart = sideOut; downT = performance.now(); flatAxis = null;
    sx = lx = e.clientX; sy = ly = e.clientY; lt = performance.now();
    dragging = true; target = null; vx = vy = pendX = pendY = 0;
    stage.setPointerCapture(e.pointerId); stage.classList.add('dragging');
  });
  stage.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - lx, dy = e.clientY - ly;
    // unfolded, the sheet only turns sideways (around its vertical axis); the closed cube turns any way
    const flat = uGoal === 1;
    if (flat && mode === 'open') {
      // decide once per gesture: sideways turns the sheet, downward pulls it away
      const tdx = e.clientX - sx, tdy = e.clientY - sy;
      if (!flatAxis && Math.hypot(tdx, tdy) > 10) flatAxis = Math.abs(tdy) > Math.abs(tdx) ? 'y' : 'x';
      if (flatAxis === 'y') {
        pullY = Math.max(0, tdy);
        dim.style.opacity = (1 - Math.min(1, pullY / 420) * 0.75).toFixed(3);
        lx = e.clientX; ly = e.clientY; lt = performance.now();
        return;
      }
    }
    const sens = flat ? 0.75 : 0.38;   // the flat sheet turns twice as readily, so a short swipe goes a long way
    pendX += flat ? 0 : -dy * 0.38; pendY += dx * sens;
    vy = dx * sens * 0.75; vx = flat ? 0 : -dy * 0.38 * 0.75;
    lx = e.clientX; ly = e.clientY; lt = performance.now();
  });
  function endDrag(e) {
    if (!dragging) return;
    dragging = false; stage.classList.remove('dragging');
    if (performance.now() - lt > 80) vx = vy = 0;
    const tap = e && Math.hypot(e.clientX - sx, e.clientY - sy) < 12;
    if (flatAxis === 'y') {
      // swipe down on the unfolded net: past ~90px or a quick flick sends it back to floating
      const tdy = e ? e.clientY - sy : 0, quick = tdy / Math.max(1, performance.now() - downT) > 0.5;
      flatAxis = null; downHit = null; dim.style.opacity = '';
      if (tdy > 90 || (quick && tdy > 30)) closeGallery();
      return;                                             // otherwise pullY eases back to 0
    }
    if (tap && downHit) { vx = vy = pendX = pendY = 0; openPicture(...downHit); }
    else if (tap && mode === 'open') { closeGallery(); }   // tap outside the net folds it away
    else if (uGoal === 1) {
      // when flat, let go and the sheet settles back to whichever side is facing you
      // a short, deliberate swipe is enough: past 45px, or a quick flick, turns it to the other side
      const swipe = e ? e.clientX - sx : 0, quick = Math.abs(swipe) / Math.max(1, performance.now() - downT) > 0.35;
      sideOut = (Math.abs(swipe) > 45 || (quick && Math.abs(swipe) > 15)) ? !flatStart : flatStart;
      pendX = pendY = 0;
      target = sideOut ? Q_OUT : Q_IN; vx = vy = 0;
      meta.textContent = sideOut ? 'Outside · 6 photos' : 'Inside · 6 photos';
    }
    downHit = null;
  }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', () => endDrag(null));

  /* ---------- your own photos ---------- */
  let nextSlot = 0;
  root.getElementById('files').addEventListener('change', e => {
    const files = [...e.target.files].filter(f => f.type.startsWith('image/')).slice(0, 12);
    files.forEach(f => {
      const url = URL.createObjectURL(f), im = new Image();
      im.onload = () => {
        const k = nextSlot; nextSlot = (nextSlot + 1) % 12;
        setSlot(k, { url, ar: im.naturalWidth / im.naturalHeight, name: 'Photo' });
        hint.textContent = `Photos fill the walls in order: inside first, then outside`;
      };
      im.src = url;
    });
    e.target.value = '';
  });

  /* ---------- floating like a DVD logo ---------- */
  // mode: 'float' (bouncing) → 'opening' → 'open' (unfolded net) → 'closing' → 'float'
  let mode = 'float', gT = 0, gGoal = 0, ge = 0, sr = null, pullY = 0;
  const dim = overlay.querySelector('.cg-dim');
  const hit = root.getElementById('cg-hit');
  const floatEdge = () => (innerWidth < 700 ? 92 : 128);       // on-screen size of the floating cube
  const speed = () => (innerWidth < 700 ? 55 : 85);              // px per second
  let px = innerWidth * (0.25 + Math.random() * 0.5), py = innerHeight * (0.3 + Math.random() * 0.3);
  let fvx = speed() * (Math.random() < .5 ? -1 : 1), fvy = speed() * 0.72 * (Math.random() < .5 ? -1 : 1);
  if (reduced) { px = innerWidth - floatEdge(); py = innerHeight - floatEdge(); }
  // Desktop: lift the open net so the top edge of its top square lines up with the centre of the × button.
  let liftY = 0;
  function computeLift() {
    if (tall) return 0;
    const x = root.getElementById('cg-close').getBoundingClientRect();
    const netTop = sr.top + sr.height / 2 - 1.5 * s * fitScale();
    return Math.min(0, (x.top + x.height / 2) - netTop);
  }
  function floatXform() {
    if (!sr) { sr = stage.getBoundingClientRect(); liftY = computeLift(); }
    const ox = (px - (sr.left + sr.width / 2)) * (1 - ge), oy = (py - (sr.top + sr.height / 2)) * (1 - ge) + (pullY + liftY * u) * ge;
    const kf = floatEdge() / s, gs = kf + (1 - kf) * ge;
    return { ox, oy, gs };
  }
  let lastBw = '', lastPo = '';
  function stepFloat(dt) {
    if (gT !== gGoal) {
      const step = reduced ? 1 : dt / 420;
      gT = gGoal > gT ? Math.min(gGoal, gT + step) : Math.max(gGoal, gT - step);
    }
    ge = ease(gT);
    if (!(dragging && flatAxis === 'y') && pullY) { pullY *= 0.8; if (pullY < 0.5) pullY = 0; }
    if (mode === 'closing' && uT < 0.45) gGoal = 0;
    if (mode === 'opening' && gT === 1) mode = 'open';
    if (mode === 'closing' && gT === 0 && uT === 0) { mode = 'float'; setAuto(!reduced); target = null; }
    if (mode === 'float' && !reduced) { px += fvx * dt / 1000; py += fvy * dt / 1000; }
    // re-read the layer's box every frame, so a browser toolbar sliding away can't throw the cube off
    const nr = stage.getBoundingClientRect();
    if (!sr || nr.width !== sr.width || nr.height !== sr.height || nr.top !== sr.top || nr.left !== sr.left) { sr = nr; liftY = computeLift(); }
    const f = floatXform();
    const bw = (Math.round(4 / f.gs) / 2) + 'px';   // half-pixel steps, so lines aren't repainted every frame
    if (bw !== lastBw) { cube.style.setProperty('--bw', bw); lastBw = bw; }
  }
  // bounce off the window edges using the cube's real on-screen outline, and move the click area with it
  function afterRender() {
    if (mode !== 'float') { if (!hit.hidden) hit.hidden = true; return; }
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    panels.forEach(p => { const q = p.el.getBoundingClientRect(); l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom); });
    const pad = 6;
    if (l < pad) { fvx = Math.abs(fvx); px += pad - l; }
    if (r > innerWidth - pad) { fvx = -Math.abs(fvx); px -= r - (innerWidth - pad); }
    if (t < pad) { fvy = Math.abs(fvy); py += pad - t; }
    if (b > innerHeight - pad) { fvy = -Math.abs(fvy); py -= b - (innerHeight - pad); }
    hit.hidden = false;
    Object.assign(hit.style, { left: l + 'px', top: t + 'px', width: (r - l) + 'px', height: (b - t) + 'px' });
  }
  let savedOverflow = '';
  function openGallery() {
    if (mode !== 'float') return;
    mode = 'opening'; gGoal = 1; hit.hidden = true;
    overlay.classList.add('open');
    savedOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    unfold();                                   // the net opens while the cube glides to the middle
    setTimeout(() => root.getElementById('cg-close').focus({ preventScroll: true }), 60);
  }
  function closeGallery() {
    if (mode !== 'open' && mode !== 'opening') return;
    closePicture(true);
    mode = 'closing';
    overlay.classList.remove('open');
    document.documentElement.style.overflow = savedOverflow;
    fold();
  }
  hit.addEventListener('click', openGallery);
  hit.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openGallery(); } });
  root.getElementById('cg-close').addEventListener('click', closeGallery);
  addEventListener('resize', () => { sr = null; px = Math.min(px, innerWidth - 40); py = Math.min(py, innerHeight - 40); });

  /* ---------- loop ---------- */
  let lastT = performance.now();
  function tick(now) {
    const dt = Math.min(50, now - lastT); lastT = now;
    stepFloat(dt);
    if (uT !== uGoal) {
      const step = reduced ? 1 : dt / 560;
      uT = uGoal > uT ? Math.min(uGoal, uT + step) : Math.max(uGoal, uT - step);
      if (uT === 0 && uGoal === 0) onFolded();
    }
    u = uT === 0 ? 0 : uT === 1 ? 1 : ease(uT);
    if (!box) {
      if (pendX || pendY) {
        const kx = pendX * 0.3, ky = pendY * 0.3;
        turn(kx, ky); pendX -= kx; pendY -= ky;
        if (Math.abs(pendX) < .01) pendX = 0; if (Math.abs(pendY) < .01) pendY = 0;
      }
      if (target && !dragging) {
        let t = target; if (qdot(q, t) < 0) t = t.map(v => -v);
        const k = reduced ? 1 : 0.12;
        q = qnorm(q.map((v, i) => v + (t[i] - v) * k));
        if (1 - Math.abs(qdot(q, t)) < 1e-7) { q = t.slice(); target = null; }
      } else if (!dragging) {
        if (auto) { autoT += 1; turn(0.25 * Math.cos(autoT / 80), 0.6); }
        if (vx || vy) turn(vx, vy);
        vx *= 0.94; vy *= 0.94;
        if (Math.abs(vx) < .01) vx = 0; if (Math.abs(vy) < .01) vy = 0;
      }
    }
    render(); afterRender(); requestAnimationFrame(tick);
  }
  measure();
  addEventListener('resize', measure);
  panels[0].el.classList.add('back');
  setAuto(!reduced);
  render(); requestAnimationFrame(tick);
  function setPhotos(list) {
    list.slice(0, 12).forEach((src, k) => {
      const im = new Image();
      im.onload = () => setSlot(k, { url: src, ar: im.naturalWidth / im.naturalHeight, name: 'Photo ' + (k + 1) });
      im.src = src;
    });
  }
  return { open: openGallery, close: closeGallery, setPhotos };

  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('[data-cubular-open], [data-cube-gallery-open]');
    if (t && engine) { e.preventDefault(); engine.open(); }
  });
  window.Cubular = window.CubeGallery = {
    open: () => engine && engine.open(), close: () => engine && engine.close(),
    setPhotos: list => { if (engine) { engine.setPhotos(list); root.getElementById('upload').hidden = true; } }
  };
})();
