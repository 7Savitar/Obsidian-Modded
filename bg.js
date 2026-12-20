import * as THREE from "./assets/vendor/three.module.min.js";
const REDUCE = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
const TOUCH = !!(window.matchMedia && matchMedia("(hover: none)").matches);
function boot() {
  const canvas = document.createElement("canvas");
  canvas.className = "sav-bg";
  canvas.setAttribute("aria-hidden", "true");
  document.body.insertBefore(canvas, document.body.firstChild);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas, antialias: true, alpha: false, depth: true, stencil: false,
      powerPreference: "high-performance"
    });
  } catch (e) { dbg("no webgl: " + (e && e.message)); canvas.remove(); return; }
  dbg("gl: " + (renderer.capabilities.isWebGL2 ? "webgl2" : "webgl1"));
  let PR = Math.min(window.devicePixelRatio || 1, TOUCH ? 1.25 : 1.5);
  renderer.setPixelRatio(PR);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setClearColor(0x000000, 1);
  renderer.autoClear = false;
  const DEF = { bg: [18, 18, 20], main: [28, 29, 32], acc: [241, 245, 249] };
  const target = { bg: DEF.bg.slice(), main: DEF.main.slice(), acc: DEF.acc.slice() };
  const cur = { bg: DEF.bg.slice(), main: DEF.main.slice(), acc: DEF.acc.slice() };
  let themeEl = null, widget = null;
  function parseColor(v) {
    v = (v || "").trim();
    let m = v.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
    if (m) return [+m[1], +m[2], +m[3]];
    m = v.match(/^#?([0-9a-f]{6})$/i);
    if (m) { const x = parseInt(m[1], 16); return [(x >> 16) & 255, (x >> 8) & 255, x & 255]; }
    return null;
  }
  function getWidget() {
    if (!widget || !widget.isConnected) widget = document.querySelector("obsidian-widget");
    return widget;
  }
  function readTheme() {
    const w = getWidget();
    const sr = w && w.shadowRoot;
    if (!sr) return false;
    if (!themeEl || !themeEl.isConnected) themeEl = sr.querySelector('[style*="--accent-color"]');
    if (!themeEl) return false;
    const cs = getComputedStyle(themeEl);
    let changed = false;
    for (const [k, prop] of [["bg", "--background-color"], ["main", "--main-color"], ["acc", "--accent-color"]]) {
      const c = parseColor(cs.getPropertyValue(prop));
      if (!c) continue;
      const tg = target[k];
      if (tg[0] !== c[0] || tg[1] !== c[1] || tg[2] !== c[2]) { target[k] = c; changed = true; }
    }
    return changed;
  }
  function easeTheme(k) {
    let moving = false;
    for (const key of ["bg", "main", "acc"]) {
      const c = cur[key], tg = target[key];
      for (let i = 0; i < 3; i++) {
        const d = tg[i] - c[i];
        if (Math.abs(d) > 0.25) { c[i] += d * k; moving = true; } else c[i] = tg[i];
      }
    }
    return moving;
  }
  const lin = (rgb) => new THREE.Color().setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace);
  const BG_SCALE = TOUCH ? 0.3 : 0.42;
  const bgTarget = new THREE.WebGLRenderTarget(4, 4, {
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, type: THREE.UnsignedByteType
  });
  const tri = new THREE.BufferGeometry();
  tri.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const backdropMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: {
      uRes: { value: new THREE.Vector2(1, 1) }, uT: { value: 0 },
      uBg: { value: new THREE.Vector3() }, uMain: { value: new THREE.Vector3() }, uAcc: { value: new THREE.Vector3() },
      uWin: { value: new THREE.Vector4(0, 0, 0.3, 0.3) }, uRad: { value: 0.01 },
      uMouse: { value: new THREE.Vector2() }, uMouseOn: { value: 0 },
      uPhoto: { value: null }, uPhotoOn: { value: 0 }, uPhotoAsp: { value: 1.78 }
    },
    vertexShader: "void main(){gl_Position=vec4(position.xy,0.0,1.0);}",
    fragmentShader: `
      precision highp float;
      uniform vec2 uRes; uniform float uT;
      uniform vec3 uBg; uniform vec3 uMain; uniform vec3 uAcc;
      uniform vec4 uWin; uniform float uRad; uniform vec2 uMouse; uniform float uMouseOn;
      uniform sampler2D uPhoto; uniform float uPhotoOn; uniform float uPhotoAsp;
      float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
        return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
      float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<4;i++){v+=a*n(p);p=m*p;a*=.5;}return v;}
      float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
      void main(){
        vec2 p=(gl_FragCoord.xy-0.5*uRes)/uRes.y;
        float t=uT;
        vec3 acc=uAcc;
        float lum=dot(acc,vec3(0.299,0.587,0.114));
        vec3 accN=acc/max(max(acc.r,max(acc.g,acc.b)),0.001);
        vec2 s=p*1.25;
        vec2 q=vec2(fbm(s+vec2(0.,t*.03)),fbm(s+vec2(5.2,1.3)-vec2(t*.024,0.)));
        float f=fbm(s+1.9*q+vec2(t*.016,-t*.011));
        float silk=smoothstep(.42,.95,f);
        float sheen=pow(.5+.5*sin((f*1.7+q.x)*7.5-t*.1),8.)*silk;
        vec3 col=uBg*.22+uMain*.09*f;
        col+=accN*(silk*.03+sheen*.05)*(1.-.4*lum);
        if(uPhotoOn>0.001){
          vec2 uv=gl_FragCoord.xy/uRes;
          float A=uRes.x/uRes.y;
          vec2 sc=vec2(min(1.,A/uPhotoAsp),min(1.,uPhotoAsp/A));
          float zP=mix(1.,1.65,smoothstep(1.,.5,A));
          sc*=zP;
          float z=1.12+.04*sin(t*.045);
          vec2 drift=vec2(sin(t*.031),cos(t*.024))*.018+uMouse*vec2(-.02,-.015)*uMouseOn;
          vec2 pu=(uv-.5)*sc/z+.5+drift;
          pu.x+=.03*(1.-sc.x);
          pu.y-=.12*(zP-1.);
          vec3 ph=vec3(0.);
          float bl=.009;
          ph+=texture2D(uPhoto,pu,1.6).rgb*.24;
          ph+=texture2D(uPhoto,pu+vec2(bl,0.),1.6).rgb*.19;
          ph+=texture2D(uPhoto,pu-vec2(bl,0.),1.6).rgb*.19;
          ph+=texture2D(uPhoto,pu+vec2(0.,bl*1.6),1.6).rgb*.19;
          ph+=texture2D(uPhoto,pu-vec2(0.,bl*1.6),1.6).rgb*.19;
          float pl=dot(ph,vec3(.299,.587,.114));
          vec3 duo=mix(uBg*.5,mix(accN,vec3(1.),.25),smoothstep(.04,.95,pl));
          ph=pow(ph,vec3(1.2));
          vec3 graded=mix(duo,ph,.72);
          float m=smoothstep(-.75,.25,p.y)*(1.-.55*smoothstep(.35,1.05,abs(p.x)/max(A*.5,.3)));
          col=mix(col,graded*.46,uPhotoOn*m*.94);
        }
        float lx=uMouse.x*.15*uMouseOn;
        float w=.13+(.7-p.y)*.26;
        float cone=exp(-pow((p.x-lx)/w,2.))*smoothstep(-.7,.6,p.y);
        cone*=.7+.3*fbm(vec2(p.x*3.-t*.04,p.y*.7+t*.02));
        col+=mix(vec3(1.),accN,.45)*cone*(.075-.025*lum);
        vec2 c=uWin.xy;
        float d=box(p-c,uWin.zw,uRad);
        float od=max(d,0.);
        vec2 dir=normalize(p-c+1e-4);
        float rays=fbm(dir*2.6+vec2(t*.05,-t*.04));
        float fine=n(dir*13.+vec2(-t*.09,t*.07)-od*3.);
        float glow=exp(-od*10.)*.32+exp(-od*3.2)*.09;
        glow*=.35+1.05*rays+.3*fine;
        float rim=exp(-od*95.)*.26;
        float k=smoothstep(-.002,.002,d);
        col+=(accN*glow*(1.15-.5*lum)+mix(accN,vec3(1.),.6)*rim)*k;
        float floorL=exp(-pow((p.y+.62)/.11,2.))*exp(-pow(p.x/.9,2.));
        col+=accN*floorL*.035;
        col+=accN*.05*uMouseOn*exp(-dot(p-uMouse,p-uMouse)*4.);
        float v=length(p*vec2(.74,1.));
        col*=1.-.8*smoothstep(.25,1.15,v);
        gl_FragColor=vec4(max(col,0.),1.);
      }`
  });
  new THREE.TextureLoader().load("./assets/ftap/cover.jpg?v=278", (tx) => {
    tx.colorSpace = THREE.NoColorSpace;
    tx.generateMipmaps = true;
    tx.minFilter = THREE.LinearMipmapLinearFilter;
    tx.wrapS = tx.wrapT = THREE.MirroredRepeatWrapping;
    backdropMat.uniforms.uPhoto.value = tx;
    backdropMat.uniforms.uPhotoAsp.value = tx.image.width / tx.image.height || 1.78;
    photoReady = true;
  });
  let photoReady = false;
  const bgScene = new THREE.Scene();
  const bgQuad = new THREE.Mesh(tri, backdropMat);
  bgQuad.frustumCulled = false;
  bgScene.add(bgQuad);
  const flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const blitMat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { uTex: { value: bgTarget.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uFade: { value: 0 } },
    vertexShader: "varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.0,1.0);}",
    fragmentShader: `
      precision highp float; varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uRes; uniform float uFade;
      float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      void main(){vec3 c=texture2D(uTex,vUv).rgb;c+=(h(gl_FragCoord.xy)-.5)/200.;gl_FragColor=vec4(c*uFade,1.);
        #include <colorspace_fragment>
      }`
  });
  blitMat.fragmentShader = blitMat.fragmentShader.replace("#include <colorspace_fragment>", "");
  const blitScene = new THREE.Scene();
  const blitQuad = new THREE.Mesh(tri, blitMat);
  blitQuad.frustumCulled = false;
  blitScene.add(blitQuad);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
  const CAM_Z = 16;
  camera.position.set(0, 0, CAM_Z);
  (function studio() {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: 0x030304, side: THREE.BackSide })));
    const panel = (w, h, x, y, z, e) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(e, e, e) }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
    };
    panel(12, 4, 0, 12, 3, 5.5);
    panel(3, 14, -12, 1, 4, 2.6);
    panel(3, 14, 12, -1, -2, 1.8);
    panel(10, 3, 0, -12, 0, 0.35);
    panel(6, 6, 4, 3, 13, 1.2);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(s, 0.03).texture;
    pm.dispose();
  })();
  scene.environmentIntensity = 0.9;
  scene.fog = new THREE.FogExp2(0x000000, 0.03);
  const key = new THREE.DirectionalLight(0xfff3e6, 1.75); key.position.set(-4, 7, 9); scene.add(key);
  const front = new THREE.DirectionalLight(0xdfe8ff, 0.55); front.position.set(5, -1.5, 8); scene.add(front);
  const top = new THREE.DirectionalLight(0xffffff, 0.45); top.position.set(1, 10, -2); scene.add(top);
  const rimL = new THREE.PointLight(0xffffff, 170, 40, 2); rimL.position.set(-7, 5, -6); scene.add(rimL);
  const rimR = new THREE.PointLight(0xffffff, 140, 40, 2); rimR.position.set(8, -5, -5); scene.add(rimR);
  const fill = new THREE.HemisphereLight(0xffffff, 0x1a1410, 0.42); scene.add(fill);
  const MD = "./assets/models/";
  const V = "?v=278";
  const tl = new THREE.TextureLoader();
  const texCache = {}, allTex = [];
  const tex = (f, srgb, rep) => {
    const key = f + (srgb ? "|s" : "") + (rep ? "|r" : "");
    if (texCache[key]) return texCache[key];
    let done;
    const ready = new Promise((r) => { done = r; });
    const t = tl.load(MD + f + V, () => done(), undefined, () => done());
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    t.userData.ready = ready;
    allTex.push(t);
    return (texCache[key] = t);
  };
  const TEX_SLOTS = ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap", "alphaMap"];
  const texReady = (mats) => {
    const w = [];
    for (const m of mats) for (const k of TEX_SLOTS) if (m && m[k] && m[k].userData.ready) w.push(m[k].userData.ready);
    return Promise.all(w);
  };
  const linC = (r, g, b, k) => new THREE.Color().setRGB(r * (k || 1), g * (k || 1), b * (k || 1));
  let woodMap = null, woodN = null;
  const wood = () => { if (!woodMap) { woodMap = tex("wood/wood_diff.jpg", true, true); woodN = tex("wood/wood_nmap.jpg", false, true); } return [woodMap, woodN]; };
  const MODELS = {
    keyboard: { r: 0.95, mats() {
      const keyN = tex("keyboard/key_nmap.jpg");
      const body = new THREE.MeshPhysicalMaterial({ map: tex("keyboard/body_diff.jpg", true, true), normalMap: tex("keyboard/body_nmap.jpg", false, true), roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.22 });
      body.color.copy(linC(0.0915, 0.0135, 0.0135, 2.2));
      return {
        Key1g1Mtl: new THREE.MeshPhysicalMaterial({ color: 0xf3efe6, roughness: 0.32, clearcoat: 0.55, clearcoatRoughness: 0.2, normalMap: keyN }),
        Key1dsharp1Mtl: new THREE.MeshPhysicalMaterial({ color: 0x0c0c0e, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12, normalMap: keyN }),
        Soundpart1Mtl: body
      };
    } },
    ladder: { r: 0.95, mats() {
      const [m, n] = wood();
      return { wood: new THREE.MeshStandardMaterial({ map: m, normalMap: n, color: linC(0.827726, 0.687031, 0.573159), roughness: 0.62 }) };
    } },
    pallet: { r: 1.05, mats() {
      const [m, n] = wood();
      return { wood: new THREE.MeshStandardMaterial({ map: m, normalMap: n, color: linC(0.598942, 0.529523, 0.373615), roughness: 0.66 }) };
    } },
    humanoid: { r: 0.85 },
    humanoid2: { r: 0.85 },
    boombox: { r: 1.0, mats() {
      const sm = tex("boombox/stud_diff.jpg", true, true), sn = tex("boombox/stud_nmap.jpg", false, true);
      return {
        Balloctagon1Mtl: new THREE.MeshStandardMaterial({ map: tex("boombox/plate_diff.jpg", true, true), normalMap: tex("boombox/plate_nmap.jpg", false, true), color: linC(0.0494335, 0.0511221, 0.0581872, 5), metalness: 0.75, roughness: 0.32 }),
        Colorpart1Mtl: new THREE.MeshStandardMaterial({ map: sm, normalMap: sn, color: linC(0.0511221, 0.0962661, 0.529523, 1.5), roughness: 0.5 }),
        Part1Mtl: new THREE.MeshStandardMaterial({ map: sm, normalMap: sn, color: linC(0.103634, 0.108711, 0.14198, 1.4), roughness: 0.55 })
      };
    } },
    jukebox: { r: 1.0, mats() {
      const bm = tex("jukebox/btn_diff.jpg", true, true), bn = tex("jukebox/btn_nmap.jpg", false, true);
      const S = (o) => new THREE.MeshStandardMaterial(o);
      return {
        gold: S({ map: bm, normalMap: bn, color: linC(0.585973, 0.420508, 0.193972, 1.15), metalness: 0.85, roughness: 0.3 }),
        wood: S({ map: tex("hoop/wood_diff.jpg", true, true), normalMap: tex("hoop/wood_nmap.jpg", false, true), color: linC(0.14198, 0.0477758, 0.0169881, 2.2), roughness: 0.42 }),
        red: S({ color: linC(1, 0.0986892, 0.0986892, 1), emissive: linC(1, 0.0986892, 0.0986892, 0.9), roughness: 0.3 }),
        yellow: S({ color: linC(0.982826, 0.827726, 0.271577, 1), emissive: linC(0.982826, 0.827726, 0.271577, 0.8), roughness: 0.3 }),
        speaker: S({ color: linC(0.353741, 0.363604, 0.420508, 1.1), roughness: 0.7 }),
        silver: S({ color: linC(0.598942, 0.605484, 0.645555, 1.1), metalness: 0.8, roughness: 0.3 }),
        dark: S({ map: bm, normalMap: bn, color: linC(0.00715504, 0.018913, 0.0315514, 2.5), roughness: 0.35 }),
        black: S({ color: linC(0.00258583, 0.00258583, 0.00258583, 3), roughness: 0.4 })
      };
    } },
    roller: { r: 1.0, mats() {
      return {
        Ball801Mtl: new THREE.MeshStandardMaterial({ map: tex("hoop/wood_diff.jpg", true, true), normalMap: tex("roller/ball_nmap.jpg", false, true), color: linC(0.751895, 0.453456, 0.638779, 1.1), roughness: 0.42 }),
        Cylinderoctagon1Mtl: new THREE.MeshStandardMaterial({ map: tex("roller/stone_diff.jpg", true, true), normalMap: tex("roller/stone_nmap.jpg", false, true), color: linC(0.201096, 0.0242229, 0.201096, 2.2), roughness: 0.75 })
      };
    } },
    hoop: { r: 1.0, mats() {
      const wm = tex("hoop/wood_diff.jpg", true, true), wn = tex("hoop/wood_nmap.jpg", false, true);
      const w = (r, g, b, k, rough) => new THREE.MeshStandardMaterial({ map: wm, normalMap: wn, color: linC(r, g, b, k), roughness: rough });
      return {
        Soundpart1Mtl: w(0, 0.280124, 0.339223, 1.25, 0.5),
        Soundpart2Mtl: w(0.673049, 0.173439, 0.042987, 1.2, 0.5),
        Soundpart5Mtl: w(0.00715504, 0.018913, 0.0315514, 2.2, 0.45),
        Soundpart8Mtl: w(0.598942, 0.605484, 0.645555, 1.1, 0.55),
        Soundpart11Mtl: new THREE.MeshStandardMaterial({ map: tex("hoop/brick_diff.jpg", true, true), normalMap: tex("hoop/brick_nmap.jpg", false, true), color: linC(0.103634, 0.108711, 0.14198, 1.3), roughness: 0.85 })
      };
    } },
    glass: { r: 1.15, mats() {
      return {
        frame: new THREE.MeshPhysicalMaterial({ color: linC(0.163641, 0.0638149, 0.368591), roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
        glass: new THREE.MeshPhysicalMaterial({ color: linC(0.00715504, 0.018913, 0.0315514, 9), normalMap: tex("glass/glass_nmap.jpg", false, true),
          transparent: true, opacity: 0.34, roughness: 0.06, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide, depthWrite: false })
      };
    } }
  };
  let humMats = null;
  const humanoidMats = () => humMats || (humMats = {
    humanoid: { body: new THREE.MeshStandardMaterial({ map: tex("humanoid/skin_diff.jpg", true), roughness: 0.62 }) },
    humanoid2: {
      Book1Mtl: new THREE.MeshStandardMaterial({ color: linC(0.91575, 0.618686, 0.0253713, 1), roughness: 0.55 }),
      face: new THREE.MeshStandardMaterial({ map: tex("humanoid2/face_diff.jpg", true), color: linC(0.91575, 0.618686, 0.0253713, 1), roughness: 0.55 }),
      Book2Mtl: new THREE.MeshStandardMaterial({ color: linC(0.00143313, 0.14198, 0.420508, 1.15), roughness: 0.55 }),
      Book4Mtl: new THREE.MeshStandardMaterial({ color: linC(0.378676, 0.517401, 0.0600316, 1.05), roughness: 0.55 }),
      hat: new THREE.MeshStandardMaterial({ map: tex("humanoid2/hat_diff.jpg", true), color: linC(0.373615, 0.368591, 0.383775, 2.4), roughness: 0.5, side: THREE.DoubleSide })
    }
  });
  const humData = {};
  const LIMB = {
    head: { s: -1, len: 0.42, lx: 0.5, lz: 0.45, rz: 0 },
    armL: { s: 1, len: 0.85, lx: 2.6, lz: 1.6, rz: -0.14 },
    armR: { s: 1, len: 0.85, lx: 2.6, lz: 1.6, rz: 0.14 },
    legL: { s: 1, len: 0.72, lx: 1.35, lz: 0.55, rz: -0.04 },
    legR: { s: 1, len: 0.72, lx: 1.35, lz: 0.55, rz: 0.04 }
  };
  function makeHumanoid(which) {
    humanoidMats();
    const root = new THREE.Group();
    root.userData.rag = [];
    if (!humData[which]) humData[which] = fetch(MD + which + "/" + which + ".json" + V).then((r) => r.json());
    root.userData.ready = humData[which].then((d) => {
      const mats = humanoidMats()[which];
      for (const [name, P] of Object.entries(d.parts)) {
        const g = new THREE.Group();
        g.position.fromArray(P.pivot);
        for (const [k, m] of Object.entries(P.mats)) {
          const geo = new THREE.BufferGeometry();
          geo.setAttribute("position", new THREE.Float32BufferAttribute(m.p, 3));
          geo.setAttribute("normal", new THREE.Float32BufferAttribute(m.n, 3));
          geo.setAttribute("uv", new THREE.Float32BufferAttribute(m.uv, 2));
          g.add(new THREE.Mesh(geo, mats[k] || mats.body || Object.values(mats)[0]));
        }
        root.add(g);
        const L = LIMB[name];
        if (L) root.userData.rag.push({ g, ...L, pivot: g.position.clone(), ax: 0, az: L.rz, vx: 0, vz: 0, ph: Math.random() * 6.28 });
      }
      return texReady(Object.values(mats));
    }).catch(() => {});
    return root;
  }
  const loaded = {};
  function loadModel(name) {
    if (loaded[name]) return loaded[name];
    const M = MODELS[name], mats = M.mats();
    loaded[name] = fetch(MD + name + "/" + name + ".json" + V).then((r) => r.json()).then((d) => {
      const parts = [];
      for (const [k, m] of Object.entries(d.mats)) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(m.p, 3));
        geo.setAttribute("normal", new THREE.Float32BufferAttribute(m.n, 3));
        geo.setAttribute("uv", new THREE.Float32BufferAttribute(m.uv, 2));
        const mat = mats[k] || Object.values(mats)[0];
        parts.push([geo, mat, mat.transparent ? 1 : 0]);
      }
      return parts;
    });
    return loaded[name];
  }
  function makeModel(name) {
    if (name === "humanoid" || name === "humanoid2") return makeHumanoid(name);
    const g = new THREE.Group();
    g.userData.ready = loadModel(name).then((parts) => {
      for (const [geo, mat, order] of parts) { const m = new THREE.Mesh(geo, mat); m.renderOrder = order; g.add(m); }
      return texReady(parts.map((p) => p[1]));
    }).catch(() => {});
    return g;
  }
  const heroKind = ["humanoid", "keyboard", "pallet", "ladder", "glass", "hoop", "boombox", "jukebox", "roller", "humanoid2"];
  const heroSize = [1.4, 1.45, 1.2, 1.35, 1.1, 1.9, 0.95, 1.2, 1.1, 1.35];
  const HEROES = heroKind.length;
  const propCycle = ["humanoid", "humanoid2", "roller", "jukebox", "boombox", "glass", "hoop", "keyboard", "ladder", "pallet"];
  const propScale = { keyboard: 1.2, ladder: 1.15, pallet: 0.95, glass: 0.85, humanoid: 1.1, hoop: 1.5, boombox: 0.8, jukebox: 1.0, roller: 0.9, humanoid2: 1.1 };
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  const COUNT = HEROES;
  const SIZE_K = TOUCH ? 0.62 : 1;
  const bodies = [];
  for (let i = 0; i < COUNT; i++) {
    const hero = i < HEROES;
    const pk = hero ? heroKind[i] : propCycle[(i - HEROES) % propCycle.length];
    const mesh = makeModel(pk);
    const size = hero ? heroSize[i] * (TOUCH ? 0.62 : 1) : (0.5 + rnd() * 0.55) * SIZE_K * (propScale[pk] || 1);
    mesh.quaternion.setFromEuler(new THREE.Euler(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28));
    scene.add(mesh);
    bodies.push({
      mesh, size, hero, kind: "solid", r: MODELS[pk].r * size,
      prevVel: new THREE.Vector3(),
      home: new THREE.Vector3(), pos: new THREE.Vector3(), vel: new THREE.Vector3(),
      spin: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(),
      spinSpeed: 0.12 + rnd() * 0.22, spinBoost: 0,
      phase: rnd() * 6.28, bobF: 0.25 + rnd() * 0.3,
      zPick: rnd(), xPick: rnd(), yPick: rnd(), appear: 0, start: Infinity, loaded: false, kicked: false
    });
  }
  let introAt = Infinity;
  const nowS = () => (performance.now() - t0) / 1000;
  function launch(b, at) {
    b.start = REDUCE ? -1e3 : at;
  }
  function startIntro() {
    if (introAt !== Infinity) return;
    introAt = Math.max(nowS() + 0.1, 0.55);
    const order = bodies.filter((b) => b.loaded).sort((a, c) => c.home.z - a.home.z);
    order.forEach((b, k) => launch(b, introAt + k * 0.13));
    nextAutoFling = introAt + order.length * 0.13 + 3.5;
    if (REDUCE) { frame = 0; kick(); }
  }
  function warm() {
    for (const tx of allTex) if (tx.image) { try { renderer.initTexture(tx); } catch (e) {} }
    const c = renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera));
    return Promise.race([c.catch(() => {}), new Promise((r) => setTimeout(r, 2500))]);
  }
  let handed = false;
  function handOff() {
    if (handed) return;
    handed = true;
    startIntro();
  }
  Promise.all(bodies.map((b) => Promise.resolve(b.mesh.userData.ready).catch(() => {}).then(() => {
    b.loaded = true;
    if (introAt !== Infinity) launch(b, Math.max(nowS(), introAt) + 0.15);
  }))).then(warm).then(handOff);
  setTimeout(handOff, 3500);
  let cssW = 1, cssH = 1;
  const win = { cx: 0, cy: 0, hx: 0.3, hy: 0.3, rad: 0.01, ndc: { l: -0.3, r: 0.3, t: 0.3, b: -0.3 } };
  let winMoved = true;
  function measureWin() {
    const el = getWidget();
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    if (r.left === win.pl && r.top === win.pt && r.width === win.pw && r.height === win.ph) return;
    win.pl = r.left; win.pt = r.top; win.pw = r.width; win.ph = r.height; winMoved = true;
    win.cx = (r.left + r.width / 2 - cssW / 2) / cssH;
    win.cy = (cssH / 2 - (r.top + r.height / 2)) / cssH;
    win.hx = r.width / 2 / cssH;
    win.hy = r.height / 2 / cssH;
    const shell = document.getElementById("windowShell");
    const sc = shell && shell.dataset.scale ? parseFloat(shell.dataset.scale) || 1 : 1;
    win.rad = Math.max(0.002, (7 * sc) / cssH);
    win.ndc.l = (r.left / cssW) * 2 - 1; win.ndc.r = (r.right / cssW) * 2 - 1;
    win.ndc.t = 1 - (r.top / cssH) * 2; win.ndc.b = 1 - (r.bottom / cssH) * 2;
  }
  const tmp = new THREE.Vector3();
  function layout() {
    const aspect = cssW / cssH;
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    seed = 99;
    const portrait = aspect < 1;
    const leftX = (-1 + win.ndc.l) / 2, rightX = (1 + win.ndc.r) / 2;
    const topY = (1 + win.ndc.t) / 2, botY = (-1 + win.ndc.b) / 2;
    const slots = portrait
      ? [[-0.42, topY + 0.04, 1.2], [0.5, botY - 0.04, 0.9], [0.55, topY + 0.1, -3.5], [-0.55, botY - 0.1, -3], [-0.05, botY - 0.2, -6], [0.45, topY + 0.22, -7], [-0.45, topY + 0.28, -6], [0.05, topY + 0.05, -9], [-0.4, botY - 0.3, -8], [0.42, botY - 0.22, -4.5]]
      : [[leftX, 0.3, 1.6], [rightX, -0.4, 1.0], [rightX + 0.04, 0.58, -3.5], [leftX - 0.02, -0.62, -3], [rightX - 0.05, 0.1, -6.5], [leftX + 0.06, -0.2, -2.5], [rightX + 0.03, -0.8, -2.2], [leftX + 0.1, 0.75, -5], [rightX - 0.02, 0.85, -6], [leftX + 0.05, -0.7, -4]];
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.hero) {
        const [sx, sy, sz] = slots[i];
        const hh = tanH * (CAM_Z - sz), hw = hh * aspect;
        const first = b.home.lengthSq() === 0 && b.pos.lengthSq() === 0;
        b.home.set(sx * hw, sy * hh, sz);
        if (first) b.pos.copy(b.home);
        continue;
      }
      const z = -12 + b.zPick * 11;
      const hh = tanH * (CAM_Z - z), hw = hh * aspect;
      let best = null;
      for (let tries = 0; tries < 80; tries++) {
        const nx = tries === 0 ? b.xPick * 2 - 1 : rnd() * 2 - 1;
        const ny = tries === 0 ? b.yPick * 2 - 1 : rnd() * 2 - 1;
        const x = nx * hw * 0.92, y = ny * hh * 0.9;
        const mx = z > -5 ? -(b.r / hw) - 0.03 : 0.05, my = z > -5 ? -(b.r / hh) - 0.03 : 0.05;
        const inside = nx > win.ndc.l + mx && nx < win.ndc.r - mx && ny < win.ndc.t - my && ny > win.ndc.b + my;
        if (inside) continue;
        let ok = true;
        for (let j = 0; j < i; j++) {
          tmp.set(x, y, z);
          if (tmp.distanceTo(bodies[j].home) < (b.r + bodies[j].r) * 1.6) { ok = false; break; }
        }
        best = new THREE.Vector3(x, y, z);
        if (ok) break;
      }
      if (!best) best = new THREE.Vector3((b.xPick < 0.5 ? -1 : 1) * hw * 0.85, (b.yPick * 2 - 1) * hh * 0.8, z);
      const first = b.home.lengthSq() === 0 && b.pos.lengthSq() === 0;
      b.home.copy(best);
      if (first) b.pos.copy(best);
    }
  }
  function resize() {
    cssW = window.innerWidth || document.documentElement.clientWidth || 1;
    cssH = window.innerHeight || document.documentElement.clientHeight || 1;
    if (TOUCH) { const cap = Math.max(0.6, Math.sqrt(1.2e6 / (cssW * cssH))); if (PR > cap) { PR = cap; renderer.setPixelRatio(PR); } }
    renderer.setSize(cssW, cssH, false);
    camera.aspect = cssW / cssH;
    camera.updateProjectionMatrix();
    const bw = Math.max(64, Math.round(cssW * BG_SCALE)), bh = Math.max(64, Math.round(cssH * BG_SCALE));
    bgTarget.setSize(bw, bh);
    backdropMat.uniforms.uRes.value.set(bw, bh);
    measureWin();
    layout();
  }
  const mouse = new THREE.Vector2(), mouseT = new THREE.Vector2();
  let mouseOn = 0, mouseOnT = 0;
  const ndcPtr = new THREE.Vector2(9, 9), lastPtr = new THREE.Vector2(9, 9);
  let ptrSpeed = 0, lastPtrTime = 0;
  function overWindow(x, y) {
    const el = getWidget();
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    mouseT.set((e.clientX - cssW / 2) / cssH, (cssH / 2 - e.clientY) / cssH);
    mouseOnT = 1;
    const nx = (e.clientX / cssW) * 2 - 1, ny = 1 - (e.clientY / cssH) * 2;
    const now = performance.now();
    if (lastPtrTime) {
      const dt = Math.max(8, now - lastPtrTime);
      ptrSpeed = Math.min(6, Math.hypot(nx - lastPtr.x, ny - lastPtr.y) / dt * 1000);
    }
    lastPtr.set(nx, ny); lastPtrTime = now;
    ndcPtr.set(overWindow(e.clientX, e.clientY) ? 9 : nx, overWindow(e.clientX, e.clientY) ? 9 : ny);
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { mouseOnT = 0; ndcPtr.set(9, 9); });
  const proj = new THREE.Vector3();
  function screenOf(b) { proj.copy(b.pos).project(camera); return proj; }
  function fling(b, dirX, dirY, power) {
    const len = Math.hypot(dirX, dirY) || 1;
    const sp = power * (0.75 + Math.random() * 0.5);
    b.vel.x += (dirX / len) * sp;
    b.vel.y += (dirY / len) * sp;
    b.vel.z += (Math.random() - 0.5) * sp * 0.25;
    b.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    b.spinBoost = (b.kind === "solid" ? 5 : 6.5) + Math.random() * 4;
  }
  const drag = { b: null, id: -1, nx: 0, ny: 0, z: 0, hist: [], target: new THREE.Vector3() };
  const ray = new THREE.Vector3();
  function ndcOf(e) { return [(e.clientX / cssW) * 2 - 1, 1 - (e.clientY / cssH) * 2]; }
  function pick(nx, ny, slack) {
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    let best = null, bs = 1e9;
    for (const b of bodies) {
      if (b.appear < 0.5) continue;
      const s = screenOf(b);
      if (s.z > 1) continue;
      const rs = b.r / (camera.position.distanceTo(b.pos) * tanH);
      const d = Math.hypot((s.x - nx) * camera.aspect, s.y - ny);
      const score = d / (rs * slack);
      if (score < 1 && score < bs) { bs = score; best = b; }
    }
    return best;
  }
  function worldAt(nx, ny, z, out) {
    ray.set(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize();
    const k = (z - camera.position.z) / (ray.z || -1e-4);
    return out.copy(camera.position).addScaledVector(ray, k);
  }
  function inWidget(e) {
    const t = e.target;
    return !!(t && t.closest && t.closest("obsidian-widget, .window-shell"));
  }
  window.addEventListener("pointerdown", (e) => {
    if (REDUCE || drag.b || e.button > 0 || inWidget(e) || overWindow(e.clientX, e.clientY)) return;
    const [nx, ny] = ndcOf(e);
    const b = pick(nx, ny, e.pointerType === "touch" ? 1.5 : 1.1);
    if (b) {
      e.preventDefault();
      drag.b = b; drag.id = e.pointerId; drag.nx = nx; drag.ny = ny; drag.z = b.pos.z;
      drag.hist = [[nx, ny, performance.now()]];
      worldAt(nx, ny, drag.z, drag.target);
      drag.off = b.pos.clone().sub(drag.target);
      document.documentElement.classList.add("sav-grabbing");
      kick();
      return;
    }
    let best = null, bd = 1e9;
    for (const o of bodies) {
      const s = screenOf(o);
      const d = Math.hypot((s.x - nx) * camera.aspect, s.y - ny);
      if (d < bd) { bd = d; best = o; }
    }
    if (best && bd < 0.6) {
      const s = screenOf(best);
      let dx = (s.x - nx) * camera.aspect, dy = s.y - ny;
      if (Math.hypot(dx, dy) < 0.02) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; }
      fling(best, dx, dy, 11);
    }
  }, { passive: false });
  window.addEventListener("pointermove", (e) => {
    if (drag.b) {
      if (e.pointerId !== drag.id) return;
      const [nx, ny] = ndcOf(e);
      drag.nx = nx; drag.ny = ny;
      const now = performance.now();
      drag.hist.push([nx, ny, now]);
      while (drag.hist.length > 2 && now - drag.hist[0][2] > 90) drag.hist.shift();
      return;
    }
    if (e.pointerType !== "touch") {
      const [nx, ny] = ndcOf(e);
      document.documentElement.classList.toggle("sav-grab", !inWidget(e) && !overWindow(e.clientX, e.clientY) && !!pick(nx, ny, 1.1));
    }
  }, { passive: true });
  function release(e) {
    if (!drag.b || (e && e.pointerId !== drag.id)) return;
    const b = drag.b, h = drag.hist;
    if (h.length > 1) {
      const a = h[0], z = h[h.length - 1];
      const dt = Math.max(16, z[2] - a[2]) / 1000;
      const p0 = worldAt(a[0], a[1], drag.z, new THREE.Vector3()), p1 = worldAt(z[0], z[1], drag.z, new THREE.Vector3());
      b.vel.copy(p1.sub(p0).multiplyScalar(1 / dt));
      const sp = b.vel.length();
      if (sp > 40) b.vel.multiplyScalar(40 / sp);
      b.vel.z += (Math.random() - 0.5) * Math.min(sp, 40) * 0.15;
      b.spin.set(-b.vel.y, b.vel.x, (Math.random() - 0.5) * sp * 0.3).normalize();
      b.spinBoost = Math.min(10, 1 + sp * 0.35);
    }
    drag.b = null; drag.id = -1;
    document.documentElement.classList.remove("sav-grabbing");
  }
  window.addEventListener("pointerup", release, { passive: true });
  window.addEventListener("pointercancel", release, { passive: true });
  window.addEventListener("blur", () => release(), { passive: true });
  document.addEventListener("touchmove", (e) => { if (drag.b || !inWidget(e)) e.preventDefault(); }, { passive: false });
  document.addEventListener("gesturestart", (e) => e.preventDefault(), { passive: false });
  let nextAutoFling = 2.6;
  function autoFling(t) {
    if (REDUCE || t < nextAutoFling) return;
    nextAutoFling = t + 3.8 + Math.random() * 4.5;
    const b = bodies[(Math.random() * bodies.length) | 0];
    if (!b || b.appear < 1) return;
    const s = screenOf(b);
    const cx = (win.ndc.l + win.ndc.r) / 2, cy = (win.ndc.t + win.ndc.b) / 2;
    let rx = (s.x - cx) * camera.aspect, ry = s.y - cy;
    const rl = Math.hypot(rx, ry) || 1; rx /= rl; ry /= rl;
    const side = Math.random() < 0.5 ? -1 : 1;
    fling(b, -ry * side + rx * 0.35, rx * side + ry * 0.35, 8 + Math.random() * 4);
  }
  const iq = new THREE.Quaternion(), dvL = new THREE.Vector3(), wL = new THREE.Vector3(), tipL = new THREE.Vector3(), cfL = new THREE.Vector3();
  function swingLimbs(b, dt, t) {
    if (!dt) return;
    iq.copy(b.mesh.quaternion).invert();
    dvL.subVectors(b.vel, b.prevVel).applyQuaternion(iq).multiplyScalar(1 / Math.max(b.size, 0.3));
    b.prevVel.copy(b.vel);
    wL.copy(b.spin).multiplyScalar(b.spinSpeed + b.spinBoost).applyQuaternion(iq);
    const n = Math.max(1, Math.ceil(dt / 0.009)), h = dt / n;
    for (const L of b.mesh.userData.rag) {
      tipL.set(Math.sin(L.az) * L.s, -Math.cos(L.ax) * L.s, -Math.sin(L.ax) * L.s).multiplyScalar(L.len * 0.6).add(L.pivot);
      cfL.crossVectors(wL, tipL); cfL.crossVectors(wL, cfL).multiplyScalar(-1);
      const k = 0.55 / L.len;
      L.vx += -L.s * -dvL.z * k; L.vz += L.s * -dvL.x * k;
      const rx = Math.sin(t * 0.7 + L.ph) * 0.22 * (L.s > 0 ? 1 : 0.5);
      const rz = L.rz + Math.sin(t * 0.53 + L.ph * 1.7) * 0.12;
      for (let i = 0; i < n; i++) {
        L.vx += (-L.s * cfL.z * k * 0.4 - (L.ax - rx) * 16 - L.vx * 2.4) * h;
        L.vz += (L.s * cfL.x * k * 0.4 - (L.az - rz) * 16 - L.vz * 2.4) * h;
        L.ax += L.vx * h; L.az += L.vz * h;
        if (L.ax > L.lx) { L.ax = L.lx; L.vx *= -0.3; } else if (L.ax < -L.lx) { L.ax = -L.lx; L.vx *= -0.3; }
        if (L.az > L.lz) { L.az = L.lz; L.vz *= -0.3; } else if (L.az < -L.lz) { L.az = -L.lz; L.vz *= -0.3; }
      }
      L.g.rotation.set(L.ax, 0, L.az);
    }
  }
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), faceQ = new THREE.Quaternion(), faceE = new THREE.Euler();
  function step(dt, t) {
    autoFling(t);
    for (const b of bodies) {
      const bobX = Math.sin(t * b.bobF + b.phase) * 0.22;
      const bobY = Math.cos(t * b.bobF * 0.8 + b.phase * 1.3) * 0.3;
      tmpA.set(b.home.x + bobX - b.pos.x, b.home.y + bobY - b.pos.y, b.home.z - b.pos.z).multiplyScalar(0.55);
      tmpA.addScaledVector(b.vel, -1.05);
      if (b === drag.b) {
        worldAt(drag.nx, drag.ny, drag.z, tmpB).add(drag.off);
        drag.off.multiplyScalar(Math.exp(-dt * 6));
        b.vel.subVectors(tmpB, b.pos).multiplyScalar(Math.min(1, dt * 22) / Math.max(dt, 1e-4));
        b.pos.addScaledVector(b.vel, dt);
        b.spinBoost *= Math.exp(-dt * 3);
        tmpQ.setFromAxisAngle(b.spin, (b.spinSpeed + b.spinBoost) * dt);
        b.mesh.quaternion.premultiply(tmpQ);
        if (b.mesh.userData.rag) swingLimbs(b, dt, t);
        continue;
      }
      if (ndcPtr.x < 5) {
        const s = screenOf(b);
        const dx = (s.x - ndcPtr.x) * camera.aspect, dy = s.y - ndcPtr.y;
        const d = Math.hypot(dx, dy);
        const reach = 0.18 + b.r * 0.08;
        if (d < reach && d > 1e-4) {
          const f = (1 - d / reach) * (6 + ptrSpeed * 9);
          tmpA.x += (dx / d) * f; tmpA.y += (dy / d) * f;
          b.spinBoost = Math.max(b.spinBoost, 1.5 + ptrSpeed);
        }
      }
      b.vel.addScaledVector(tmpA, dt);
      b.pos.addScaledVector(b.vel, dt);
      b.spinBoost *= Math.exp(-dt * 1.1);
      tmpQ.setFromAxisAngle(b.spin, (b.spinSpeed + b.spinBoost) * dt);
      b.mesh.quaternion.premultiply(tmpQ);
      if (b.mesh.userData.rag) swingLimbs(b, dt, t);
    }
    const tanW = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    for (const b of bodies) {
      const hh = tanW * (camera.position.z - b.pos.z), hw = hh * camera.aspect;
      const mx = hw - b.r * 0.6, my = hh - b.r * 0.6;
      if (b.pos.x > mx && b.vel.x > 0) b.vel.x *= -0.55; else if (b.pos.x < -mx && b.vel.x < 0) b.vel.x *= -0.55;
      if (b.pos.y > my && b.vel.y > 0) b.vel.y *= -0.55; else if (b.pos.y < -my && b.vel.y < 0) b.vel.y *= -0.55;
    }
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      for (let j = i + 1; j < bodies.length; j++) {
        const c = bodies[j];
        tmpA.subVectors(c.pos, a.pos);
        const d = tmpA.length(), min = a.r + c.r;
        if (d < min && d > 1e-4) {
          tmpA.multiplyScalar(1 / d);
          const push = (min - d) * 0.5;
          a.pos.addScaledVector(tmpA, -push); c.pos.addScaledVector(tmpA, push);
          const rel = (c.vel.x - a.vel.x) * tmpA.x + (c.vel.y - a.vel.y) * tmpA.y + (c.vel.z - a.vel.z) * tmpA.z;
          if (rel < 0) {
            const imp = -rel * 0.8;
            a.vel.addScaledVector(tmpA, -imp); c.vel.addScaledVector(tmpA, imp);
            a.spinBoost = Math.max(a.spinBoost, imp * 0.8); c.spinBoost = Math.max(c.spinBoost, imp * 0.8);
          }
        }
      }
    }
    for (const b of bodies) {
      const a = Math.min(1, Math.max(0, (t - b.start) / 1.9));
      if (a > 0 && !b.kicked) { b.kicked = true; b.spinBoost = Math.max(b.spinBoost, 1.4); }
      b.appear = a;
      const back = Math.pow(1 - a, 4);
      b.mesh.position.set(b.pos.x, b.pos.y - back * 0.9, b.pos.z - back * 7);
      b.mesh.scale.setScalar(b.size * (0.001 + 0.999 * (1 - Math.pow(1 - a, 3))));
    }
  }
  const cA = new THREE.Color(), cM = new THREE.Color(), cW = new THREE.Color(1, 1, 1);
  function applyTheme() {
    const a = lin(cur.acc), m = lin(cur.main);
    cA.copy(a); cM.copy(m);
    const accN = cA.clone();
    const mx = Math.max(accN.r, accN.g, accN.b, 0.001);
    accN.multiplyScalar(1 / mx);
    rimL.color.copy(accN); rimR.color.copy(accN).lerp(cW, 0.35);
    const U = backdropMat.uniforms;
    U.uBg.value.set(cur.bg[0] / 255, cur.bg[1] / 255, cur.bg[2] / 255);
    U.uMain.value.set(cur.main[0] / 255, cur.main[1] / 255, cur.main[2] / 255);
    U.uAcc.value.set(cur.acc[0] / 255, cur.acc[1] / 255, cur.acc[2] / 255);
  }
  const FPS = TOUCH ? 60 : 120;
  const BG_EVERY = 1;
  const t0 = performance.now();
  const tOff = 30 + Math.random() * 30;
  let last = 0, lastSim = 0, frame = 0, running = false, raf = 0, fade = 0;
  function render(now) {
    const t = (now - t0) / 1000;
    const U = backdropMat.uniforms;
    U.uT.value = REDUCE ? tOff : tOff + t;
    U.uWin.value.set(win.cx, win.cy, win.hx, win.hy);
    U.uRad.value = win.rad;
    U.uMouse.value.copy(mouse);
    U.uMouseOn.value = mouseOn;
    if (photoReady && U.uPhotoOn.value < 1) U.uPhotoOn.value = Math.min(1, U.uPhotoOn.value + 0.012);
    if (frame % BG_EVERY === 0 || frame < 3 || winMoved) {
      winMoved = false;
      renderer.setRenderTarget(bgTarget);
      renderer.render(bgScene, flatCam);
      renderer.setRenderTarget(null);
    }
    fade = Math.min(1, fade + 0.03);
    blitMat.uniforms.uFade.value = fade;
    renderer.clear();
    renderer.render(blitScene, flatCam);
    renderer.render(scene, camera);
  }
  function tick(now) {
    raf = 0;
    if (!running) return;
    if (now - last >= 700 / FPS) {
      const dt = Math.min(0.05, lastSim ? (now - lastSim) / 1000 : 1 / 60);
      last = now; lastSim = now; frame++;
      if (!TOUCH || frame % 3 === 0) measureWin();
      if (frame % 24 === 0) readTheme();
      if (easeTheme(0.07) || frame < 3) applyTheme();
      mouse.lerp(mouseT, 0.08);
      mouseOn += (mouseOnT - mouseOn) * 0.05;
      ptrSpeed *= 0.9;
      camera.position.x = mouse.x * 0.9 * mouseOn;
      camera.position.y = mouse.y * 0.6 * mouseOn;
      camera.lookAt(0, 0, 0);
      const t = (now - t0) / 1000;
      step(REDUCE ? 0 : dt, REDUCE ? 99 : t);
      render(now);
      adapt(now);
      if (frame === 2) canvas.classList.add("on");
      if (REDUCE && frame > 70) { running = false; return; }
    }
    raf = requestAnimationFrame(tick);
  }
  let slowSince = 0, prevNow = 0, avg = 16;
  function adapt(now) {
    if (prevNow) avg = avg * 0.95 + Math.min(100, now - prevNow) * 0.05;
    prevNow = now;
    const floor = TOUCH ? 0.6 : 0.7;
    if (frame < 90 || PR <= floor) return;
    if (avg > (TOUCH ? 19.5 : 24)) {
      if (!slowSince) slowSince = now;
      if (now - slowSince > 1500) {
        PR = Math.max(floor, PR - (TOUCH ? 0.15 : 0.25));
        renderer.setPixelRatio(PR);
        renderer.setSize(cssW, cssH, false);
        slowSince = 0; avg = 16; dbg("pixel ratio -> " + PR);
      }
    } else slowSince = 0;
  }
  function kick() {
    if (document.hidden) return;
    if (!running) { running = true; lastSim = 0; prevNow = 0; if (!raf) raf = requestAnimationFrame(tick); }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; } else kick();
  });
  window.addEventListener("resize", () => { resize(); kick(); }, { passive: true });
  window.addEventListener("orientationchange", () => setTimeout(() => { resize(); kick(); }, 250));
  window.addEventListener("scroll", () => { measureWin(); kick(); }, { passive: true });
  if (REDUCE) setInterval(() => { measureWin(); if (readTheme()) { frame = 0; kick(); } }, 900);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); running = false; }, false);
  canvas.addEventListener("webglcontextrestored", () => kick(), false);
  resize();
  readTheme();
  for (const k in target) cur[k] = target[k].slice();
  applyTheme();

  setTimeout(() => { measureWin(); layout(); }, 1300);
  kick();
  window.__savBg = { kick, bodies, fling: () => { nextAutoFling = 0; } };
  if (DEBUG) window.__savTestTheme = (hex) => { const c = parseColor(hex); if (c) { target.acc = c; for (const k in target) cur[k] = target[k].slice(); applyTheme(); } };
}
const DEBUG = /[?&]bgdebug/.test(location.search);
function dbg(msg) {
  if (!DEBUG) return;
  let el = document.getElementById("sav-bg-debug");
  if (!el) {
    el = document.createElement("div");
    el.id = "sav-bg-debug";
    el.setAttribute("role", "status");
    el.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:99999;font:12px monospace;color:#0f0;background:#000a;padding:6px;max-width:90vw;white-space:pre-wrap";
    document.body.appendChild(el);
  }
  el.textContent += msg + "\n";
}
if (DEBUG) window.addEventListener("error", (e) => dbg("err: " + e.message));
function safeBoot() {
  try { boot(); dbg("boot ok " + (window.__savBg ? "running" : "no renderer")); }
  catch (e) { dbg("boot fail: " + (e && e.message)); const c = document.querySelector(".sav-bg"); if (c) c.remove(); }
}
if (document.body) safeBoot(); else document.addEventListener("DOMContentLoaded", safeBoot);