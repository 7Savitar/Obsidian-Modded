import * as THREE from './three.module.min.js';
import { RoundedBoxGeometry } from './RoundedBoxGeometry.js';

const COL = {
  skin: 0xf5cd30,
  shirt: 0x0d69ac,
  pants: 0xa4bd47,
  hairDark: 0x6b3219,
  hairMid: 0xa2532c,
  hairLight: 0xf0a18a,
};

function faceTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#f5cd30';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#111';
  g.beginPath(); g.ellipse(96, 118, 11, 20, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(160, 118, 11, 20, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#111'; g.lineWidth = 10; g.lineCap = 'round';
  g.beginPath(); g.arc(128, 150, 44, 0.18 * Math.PI, 0.82 * Math.PI); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function mat(color) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0 });
}

function part(w, h, d, color, r = 0.06) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat(color));
  m.castShadow = true;
  return m;
}

function buildBacon() {
  const root = new THREE.Group();

  const torso = part(2, 2, 1, COL.shirt); torso.position.set(0, 3, 0); root.add(torso);
  const la = part(1, 1.2, 1, COL.skin); la.position.set(-1.5, 2.6, 0); root.add(la);
  const ra = part(1, 1.2, 1, COL.skin); ra.position.set(1.5, 2.6, 0); root.add(ra);
  const ll = part(1, 2, 1, COL.pants); ll.position.set(-0.5, 1, 0); root.add(ll);
  const rl = part(1, 2, 1, COL.pants); rl.position.set(0.5, 1, 0); root.add(rl);
  const ls = part(1, 0.8, 1, COL.shirt); ls.position.set(-1.5, 3.6, 0); root.add(ls);
  const rs = part(1, 0.8, 1, COL.shirt); rs.position.set(1.5, 3.6, 0); root.add(rs);

  const headGeo = new RoundedBoxGeometry(1.25, 1.2, 1.2, 5, 0.32);
  const face = faceTexture();
  const skin = mat(COL.skin);
  const faceMat = new THREE.MeshStandardMaterial({ map: face, roughness: 0.85 });
  const head = new THREE.Mesh(headGeo, [skin, skin, skin, skin, faceMat, skin]);
  head.position.set(0, 4.62, 0);
  root.add(head);
  const neck = part(0.6, 0.3, 0.6, COL.skin, 0.05); neck.position.set(0, 4.05, 0); root.add(neck);

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.72, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
    mat(COL.hairDark)
  );
  cap.scale.set(1.0, 0.62, 0.98);
  cap.position.set(0, 4.92, -0.02);
  root.add(cap);

  const stripColors = [COL.hairMid, COL.hairLight, COL.hairDark, COL.hairMid, COL.hairLight];
  for (let i = 0; i < 5; i++) {
    const z = -0.45 + i * 0.23;
    const pts = [];
    for (let k = 0; k <= 24; k++) {
      const a = Math.PI * (k / 24);
      const x = Math.cos(a) * 0.74;
      const y = Math.sin(a) * 0.46 + 0.02 * Math.sin(k * 1.3 + i);
      pts.push(new THREE.Vector3(x, 4.95 + y, z + 0.06 * Math.sin(k * 0.9 + i * 1.7)));
    }
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.07, 8, false),
      mat(stripColors[i])
    );
    root.add(tube);
  }
  const swoopPts = [];
  for (let k = 0; k <= 20; k++) {
    const t = k / 20;
    swoopPts.push(new THREE.Vector3(-0.62 + t * 1.24, 5.18 - Math.sin(t * Math.PI) * 0.08 - t * 0.12, 0.5 + Math.sin(t * Math.PI) * 0.12));
  }
  const swoop = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(swoopPts), 32, 0.1, 8, false), mat(COL.hairMid));
  root.add(swoop);

  root.position.y = -2.45;
  return root;
}

export function mount(el) {
  if (!el || el.dataset.bacon3d === '1') return;
  el.dataset.bacon3d = '1';
  let w = el.clientWidth || 270, h = el.clientHeight || 180;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.5 : 2));
  renderer.setSize(w, h);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;cursor:grab;touch-action:none;';
  el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(new THREE.Color(200 / 255, 200 / 255, 215 / 255), 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(1, 1.8, 1.2);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffffff, 0.5);
  fill.position.set(-1.5, 0.5, -1);
  scene.add(fill);

  const bacon = buildBacon();
  scene.add(bacon);

  const cam = new THREE.PerspectiveCamera(50, w / h, 0.1, 100);
  const st = { yaw: 0, pitch: 0.1, dist: 8.2, drag: false, lx: 0, ly: 0, idle: 0 };
  function place() {
    const cp = Math.cos(st.pitch);
    cam.position.set(Math.sin(st.yaw) * cp * st.dist, Math.sin(st.pitch) * st.dist + 0.2, Math.cos(st.yaw) * cp * st.dist);
    cam.lookAt(0, 0.2, 0);
  }

  const cv = renderer.domElement;
  cv.addEventListener('pointerdown', (e) => { st.drag = true; st.lx = e.clientX; st.ly = e.clientY; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing'; e.stopPropagation(); });
  cv.addEventListener('pointermove', (e) => {
    if (!st.drag) return;
    st.yaw -= (e.clientX - st.lx) * 0.012;
    st.pitch = Math.max(-0.6, Math.min(0.9, st.pitch + (e.clientY - st.ly) * 0.008));
    st.lx = e.clientX; st.ly = e.clientY; st.idle = 0;
  });
  const up = () => { st.drag = false; cv.style.cursor = 'grab'; };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { st.dist = Math.max(4.5, Math.min(12, st.dist + Math.sign(e.deltaY) * 0.5)); e.preventDefault(); e.stopPropagation(); }, { passive: false });

  let last = performance.now();
  let alive = true;
  function frame(now) {
    if (!alive) return;
    if (!el.isConnected) { alive = false; renderer.dispose(); return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const r = el.getBoundingClientRect();
    if (!el.offsetParent || r.bottom < 0 || r.top > innerHeight) { requestAnimationFrame(frame); return; }
    if (!st.drag) { st.idle += dt; if (st.idle > 1.5) st.yaw += dt * 0.6; }
    const nw = el.clientWidth, nh = el.clientHeight;
    if (nw && nh && (nw !== w || nh !== h)) { w = nw; h = nh; renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    place();
    renderer.render(scene, cam);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
