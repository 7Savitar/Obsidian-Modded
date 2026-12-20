(function () {
  const shell = document.getElementById("windowShell");
  const fit = document.getElementById("windowFit");
  const widget = document.querySelector("obsidian-widget");
  const BASE_W = 720;
  const BASE_H = 712;

  const SAV_START = Date.now();
  const SAV_FPS = 700 + Math.floor(Math.random() * 501);
  const SAV_FRAME = (1000 / SAV_FPS).toFixed(1);
  const SAV_PING = 42;
  window.__SAVSTATS = { fps: SAV_FPS, frame: SAV_FRAME, ping: SAV_PING, start: SAV_START };
  const SAV_METHODS_KEY = "sav_methods_v1";
  let SAV_METHODS = {};
  try { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && k.indexOf("sav_") === 0) localStorage.removeItem(k); } } catch (e) {}

  let PT = null;
  let widgetRoot = null;

  function applyScale() {
    if (window.__SAV_MOBILE_LAYOUT) {
      shell.style.width = BASE_W + "px";
      shell.style.height = BASE_H + "px";
      const us = window.__savUIScale || 1;
      shell.style.width = BASE_W * us + "px";
      shell.style.height = BASE_H * us + "px";
      fit.style.transform = "scale(" + us + ")";
      fit.style.transformOrigin = "top left";
      shell.dataset.scale = String(us);
      return;
    }
    const vv = window.visualViewport;
    const vw = Math.round(vv ? vv.width : window.innerWidth);
    const vh = Math.round(vv ? vv.height : window.innerHeight);
    const mobile = vw < 820;
    const padX = mobile ? 20 : 40;
    const padY = mobile ? 20 : 40;
    const scale = Math.max(0.2, Math.min(1, (vw - padX) / BASE_W, (vh - padY) / BASE_H)) * (window.__savUIScale || 1);
    shell.style.width = BASE_W * scale + "px";
    shell.style.height = BASE_H * scale + "px";
    fit.style.transform = `scale(${scale})`;
    fit.style.transformOrigin = "top left";
    shell.dataset.scale = String(scale);
    if (window.__savReposition) window.__savReposition();
  }

  applyScale();
  window.__savApplyScale = applyScale;
  window.addEventListener("resize", applyScale);
  window.addEventListener("orientationchange", applyScale);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", applyScale);

  const SAV_REDUCE = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const SAV_EASE = "cubic-bezier(.22,1,.36,1)";
  const SAV_IN = SAV_REDUCE ? "0s" : "1.05s";

  fit.style.opacity = "0";
  fit.style.filter = SAV_REDUCE ? "none" : "blur(10px)";
  fit.style.willChange = "opacity, filter";
  fit.style.transition = `opacity ${SAV_IN} ${SAV_EASE}, filter ${SAV_IN} ${SAV_EASE}`;

  shell.style.opacity = "0";
  shell.style.transform = SAV_REDUCE ? "none" : "translateY(28px)";
  shell.style.transition = `opacity ${SAV_IN} ${SAV_EASE}, transform ${SAV_IN} ${SAV_EASE}`;

  let savRevealAsked = false;
  function savReveal() {
    if (savRevealAsked) return;
    savRevealAsked = true;
    savRevealNow();
  }
  function savRevealNow() {
    fit.style.opacity = "1";
    fit.style.filter = "blur(0px)";
    shell.style.opacity = "1";
    shell.style.transform = "translateY(0)";
    document.documentElement.classList.add("sav-ready");
    setTimeout(() => {
      fit.style.filter = "none";
      fit.style.willChange = "auto";
      fit.style.transition = "none";
      shell.style.willChange = "auto";
    }, SAV_REDUCE ? 50 : 1300);
  }

  const rgb = (hex, alpha) => {
    if (!hex) return "transparent";
    const h = String(hex);
    if (h.length < 6) return "transparent";
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const a = alpha === undefined ? 1 : Math.max(0, Math.min(1, alpha));
    return `rgba(${r},${g},${b},${a})`;
  };

  const SAV_SCHEME = [
    ["121214", "--background-color"], ["1c1d20", "--main-color"], ["f1f5f9", "--accent-color"],
    ["2d3036", "--outline-color"], ["ffffff", "--font-color"], ["000000", null],
  ];
  const savHexRGB = (h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  const savVar = (v) => (v ? `var(${v})` : "#000000");
  const savThemeCache = new Map();
  function savThemeColor(hex) {
    const h = String(hex || "").toLowerCase();
    if (h.length < 6) return null;
    if (savThemeCache.has(h)) return savThemeCache.get(h);
    const c = savHexRGB(h);
    let best = null;
    for (let i = 0; i < SAV_SCHEME.length; i++) {
      const A = savHexRGB(SAV_SCHEME[i][0]);
      const ea = Math.max(...c.map((v, k) => Math.abs(v - A[k])));
      if (ea <= 1 && (!best || ea < best.e)) best = { e: ea, css: savVar(SAV_SCHEME[i][1]) };
      for (let j = 0; j < SAV_SCHEME.length; j++) {
        if (i === j) continue;
        const B = savHexRGB(SAV_SCHEME[j][0]);
        const d = B.map((v, k) => v - A[k]);
        const dd = d.reduce((a, v) => a + v * v, 0);
        if (!dd) continue;
        const t = c.reduce((a, v, k) => a + (v - A[k]) * d[k], 0) / dd;
        if (t <= 0.02 || t >= 0.98) continue;
        const e = Math.max(...c.map((v, k) => Math.abs(v - (A[k] + t * d[k]))));
        const ep = e + (SAV_SCHEME[i][1] === "--font-color" || SAV_SCHEME[j][1] === "--font-color" ? 1.5 : 0);
        if (e <= 3 && (!best || ep < best.e - 0.5)) {
          best = { e: ep, css: `color-mix(in srgb, ${savVar(SAV_SCHEME[j][1])} ${(t * 100).toFixed(1)}%, ${savVar(SAV_SCHEME[i][1])})` };
        }
      }
    }
    const out = best ? best.css : null;
    savThemeCache.set(h, out);
    return out;
  }
  const tcol = (hex, alpha) => {
    const a = alpha === undefined ? 1 : Math.max(0, Math.min(1, alpha));
    if (a <= 0) return "transparent";
    const t = savThemeColor(hex);
    if (!t) return rgb(hex, a);
    return a >= 1 ? t : `color-mix(in srgb, ${t} ${(a * 100).toFixed(1)}%, transparent)`;
  };

  const imageUrl = (src) => {
    if (!src) return null;
    const s = String(src);
    if (s.startsWith("./") || s.startsWith("/") || s.startsWith("assets/")) return s;
    if (/^https?:\/\//i.test(s)) return s;
    const m = s.match(/rbxassetid:\/\/(\d+)/i);
    if (m) return `https://www.roblox.com/asset-thumbnail/image?assetId=${m[1]}&width=150&height=150&format=png`;
    const t = s.match(/rbxthumb:\/\/[^?]*\?([^"]*)/i);
    if (t) {
      const id = (t[1].match(/id=(\d+)/) || [])[1];
      if (id && id !== "1") return `https://www.roblox.com/headshot-thumbnail/image?userId=${id}&width=100&height=100&format=png`;
    }
    return null;
  };

  const alignX = (v) => (v === "Center" ? "center" : v === "Right" ? "flex-end" : "flex-start");
  const alignY = (v) => (v === "Top" ? "flex-start" : v === "Bottom" ? "flex-end" : "center");

  function fitText(el, wrapped) {
    if (wrapped) {
      el.style.whiteSpace = "pre-wrap";
      return;
    }
    el.style.whiteSpace = "nowrap";
    let fs = parseFloat(el.style.fontSize) || 14;
    let guard = 0;
    while (el.scrollWidth > el.clientWidth + 1 && fs > 6 && guard < 80) {
      fs -= 0.5;
      el.style.fontSize = `${fs}px`;
      guard += 1;
    }
  }

  function buildNode(n, parent, px, py, textNodes) {
    if (!n || n.visible === false) return;
    px = px || 0;
    py = py || 0;
    const el = document.createElement("div");
    el.style.position = "absolute";
    el.style.left = `${(n.x || 0) - px}px`;
    el.style.top = `${(n.y || 0) - py}px`;
    el.style.width = `${Math.max(0, n.w || 0)}px`;
    el.style.height = `${Math.max(0, n.h || 0)}px`;
    if (n.z) el.style.zIndex = String(n.z);
    if (n.rot) el.style.transform = `rotate(${n.rot}deg)`;

    if (n.bg) el.style.background = tcol(n.bg, 1 - (n.bgt || 0));
    const radius = (n.corner || 0) + (n.cornerScale ? (n.cornerScale * Math.min(n.w || 0, n.h || 0)) / 2 : 0);
    if (radius > 0) {
      el.style.borderRadius = n.cornerScale ? `${radius}px` : "var(--sav-radius, 3px)";
      el.style.overflow = "hidden";
    }
    if (n.stroke) {
      const a = 1 - (n.stroke.t || 0);
      const th = Math.max(1, n.stroke.th || 1);
      el.style.boxShadow = `inset 0 0 0 ${th}px ${tcol(n.stroke.color, a)}`;
    }
    if (n.clip || n.class === "ScrollingFrame") el.style.overflow = "hidden";

    const hasText = n.text !== undefined && n.text !== null && String(n.text).length > 0;
    if (hasText && (n.tt === undefined || n.tt < 0.99)) {
      el.style.display = "flex";
      el.style.alignItems = alignY(n.yalign);
      el.style.justifyContent = alignX(n.xalign);
      el.style.color = tcol(n.tcolor || "ffffff", 1 - (n.tt || 0));
      el.style.fontSize = `${n.tsize || 14}px`;
      el.style.lineHeight = "1.08";
      el.style.fontFamily = 'Inter, "Segoe UI", system-ui, sans-serif';
      el.style.overflow = "hidden";
      el.style.textAlign = n.xalign === "Center" ? "center" : n.xalign === "Right" ? "right" : "left";
      el.textContent = String(n.text).trim() === "check" ? "\u2713" : String(n.text);
      textNodes.push([el, !!n.wrapped]);
    }

    if (n.image && (n.it === undefined || n.it < 1)) {
      const url = imageUrl(n.image);
      if (url) {
        const img = document.createElement("img");
        img.src = url;
        img.alt = "";
        img.style.width = "100%";
        img.style.height = "100%";
        img.style.objectFit = n.scaleType === "Tile" ? "none" : "contain";
        img.style.opacity = String(1 - (n.it || 0));
        img.style.pointerEvents = "none";
        el.appendChild(img);
      }
    }

    parent.appendChild(el);

    const kids = (n.children || []).slice().sort((a, b) => (a.z || 0) - (b.z || 0));
    const spark = kids.length === 30 && kids.every((c) => c.class === "Frame" && !c.text && !(c.children || []).length);
    kids.forEach((c, i) => {
      buildNode(c, el, n.x || 0, n.y || 0, textNodes);
      if (spark && el.lastElementChild) {
        const k = 0.5 * (1 - (i + 1) / kids.length);
        el.lastElementChild.style.background = `color-mix(in srgb, var(--background-color) ${(k * 100).toFixed(1)}%, var(--accent-color))`;
      }
    });
  }

  function realToggleRow(host, label) {
    const panel = host.closest('[role="tabpanel"]') || widgetRoot;
    if (!panel) return null;
    const lbl = [...panel.querySelectorAll("div")].find(
      (e) => e.children.length === 0 && e.textContent.trim() === label
    );
    return lbl ? lbl.parentElement : null;
  }

  function renderMethodGrid(host, item) {
    host.innerHTML = "";
    host.style.background = "transparent";
    host.style.border = "none";
    host.style.overflow = "hidden";
    host.style.padding = "0";

    const cells = (item.nodes.children || []).filter((c) => c.class === "TextButton");
    const labels = cells.map((c) => {
      const t = (c.children || []).find((x) => x.class === "TextLabel");
      return (t && t.text) || "";
    });

    const panel = host.closest('[role="tabpanel"]') || widgetRoot;
    const grid = document.createElement("div");
    grid.className = "pt-root";
    grid.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:6px;width:100%;";

    for (const label of labels) {
      if (!panel) continue;
      const lbl = [...panel.querySelectorAll("div,p,span")].find(
        (e) => e.children.length === 0 && e.textContent.trim() === label
      );
      const row = lbl && (lbl.closest('div[class*="h-[18px]"]') || lbl.parentElement);
      if (row) {
        row.style.cssText = "display:flex;align-items:center;height:18px;min-width:0;";
        grid.appendChild(row);
      }
    }

    host.appendChild(grid);
  }

  function renderPreviewCard(host, item) {
    host.innerHTML = "";
    host.style.background = "transparent";
    host.style.border = "none";
    host.style.overflow = "hidden";
    host.style.padding = "0";
    const eye = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0"/><circle cx="12" cy="12" r="3"/></svg>';
    const pin = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="2"/></svg>';
    const card = document.createElement("div");
    card.className = "sav-pv";
    card.style.height = (item.h || 287) + "px";
    card.innerHTML =
      '<div class="sav-pv-card">' +
        '<div class="sav-pv-top">' +
          '<img class="sav-pv-av" src="./assets/pt/bacon_head.svg" alt="">' +
          '<div class="sav-pv-names"><div class="sav-pv-dn">N</div><div class="sav-pv-un">@n</div></div>' +
          '<div class="sav-pv-pill">● Alive</div>' +
        '</div>' +
        '<div class="sav-pv-vp"></div>' +
        '<div class="sav-pv-dist"><b>649</b> <span>studs</span></div>' +
        '<div class="sav-pv-btns"><div class="sav-pv-btn">' + eye + '<span>View</span></div><div class="sav-pv-btn">' + pin + '<span>TP</span></div></div>' +
      '</div>';
    host.appendChild(card);
    const vp = card.querySelector(".sav-pv-vp");
    import("./assets/vendor/bacon3d.js?v=277").then((m) => m.mount(vp)).catch(() => {
      vp.innerHTML = '<img src="./assets/pt/bacon.svg" alt="" style="height:160px">';
    });
  }

  function renderPassthrough(host, item) {
    if (item && /^PreviewHolder_/.test(item.name || "")) return renderPreviewCard(host, item);
    host.innerHTML = "";
    host.style.background = "transparent";
    host.style.border = "none";
    host.style.overflow = "hidden";
    host.style.padding = "0";

    const width = host.clientWidth || item.w || 1;
    const s = Math.min(1.6, Math.max(0.4, width / (item.w || width)));

    const root = document.createElement("div");
    root.className = "pt-root";
    root.style.position = "absolute";
    root.style.left = "0";
    root.style.top = "0";
    root.style.width = `${item.w}px`;
    root.style.height = `${item.h}px`;
    root.style.transform = `scale(${s})`;
    root.style.transformOrigin = "top left";
    root.style.pointerEvents = "none";

    const textNodes = [];
    buildNode(item.nodes, root, 0, 0, textNodes);
    host.appendChild(root);
    setTimeout(() => {
      for (const [el, wrapped] of textNodes) fitText(el, wrapped);
    }, 0);
  }

  function applyPassthroughs() {
    if (!PT || !widgetRoot) return;
    const divs = widgetRoot.querySelectorAll("div");
    for (const div of divs) {
      const st = div.getAttribute("style") || "";
      const m = st.match(/height:\s*([0-9.]+)px/);
      if (!m) continue;
      const h = parseFloat(m[1]);
      const id = Math.round((h - Math.floor(h)) * 1000);
      if (!id || !PT[String(id)]) continue;
      if (div.querySelector(".pt-root, .sav-pv")) continue;
      renderPassthrough(div, PT[String(id)]);
    }
  }

  function injectCustomIcons() {
    if (!widgetRoot) return;
    const nodes = widgetRoot.querySelectorAll("div");
    for (const h of nodes) {
      const cls = String(h.className || "");
      if (!cls.includes("p-[6px]")) continue;
      const txt = (h.textContent || "").trim();
      if (!txt.startsWith("SAVITAR") || !txt.includes("Greetings")) continue;
      if (h.querySelector(".gb-custom-icon")) continue;
      const inner = h.firstElementChild;
      if (!inner) continue;
      const img = document.createElement("img");
      img.className = "gb-custom-icon";
      img.src = "./assets/pt/box_small.png";
      img.alt = "";
      img.style.cssText = "width:22px;height:22px;object-fit:contain;flex:0 0 auto;margin-right:2px;";
      inner.insertBefore(img, inner.firstChild);
    }
  }

  function homeArtTabActive() {
    if (!widgetRoot) return false;
    const btns = [...widgetRoot.querySelectorAll("button")].filter((b) =>
      ["v5.649", "Info", "Notifies"].includes(b.textContent.trim())
    );
    for (const b of btns) {
      if (String(b.className).includes("border-b-transparent")) return b.textContent.trim() === "v5.649";
    }
    return false;
  }

  function injectHomeArt() {
    if (!widgetRoot) return;
    const label = [...widgetRoot.querySelectorAll("div,span")].find(
      (e) => e.children.length === 0 && e.textContent.trim() === "v5.649 Christmas Edition"
    );
    const visible = !!label;
    const btn = tabButton("v5.649");
    const activeByClass = !!btn && String(btn.className).includes("border-b-transparent");
    const shown = visible && (label.getClientRects().length > 0 || activeByClass);
    if (!shown) {
      widgetRoot.querySelectorAll(".home-art").forEach((el) => el.remove());
      return;
    }
    let content = label.parentElement;
    for (let i = 0; i < 6 && content; i++) {
      const cls = String(content.className || "");
      if (cls.includes("flex-col") && cls.includes("p-[7px]")) break;
      content = content.parentElement;
    }
    if (!content || content.querySelector(".home-art")) return;
    const row = [...content.children].find((ch) => ch.contains(label));
    if (!row) return;
    const img = document.createElement("img");
    img.className = "home-art";
    img.src = "./assets/pt/box_small.png";
    img.alt = "";
    img.style.cssText = "width:100%;max-width:294px;height:220px;object-fit:contain;display:block;margin:0 auto;";
    content.insertBefore(img, content.firstChild);
  }

  function injectHomeBanner() {
    if (!widgetRoot) return;
    const note = widgetRoot.querySelector('div[role="note"], div[role="alert"]');
    if (!note || note.querySelector(".sav-banner")) return;

    note.style.cssText += `
      width: calc(100% - 20px) !important;
      height: 88px !important;
      margin: 10px 10px 0 10px !important;
      padding: 0 !important;
      position: relative !important;
      overflow: hidden !important;
      display: block !important;
      background: var(--background-color) !important;
      border: 1px solid var(--outline-color) !important;
      border-radius: var(--sav-radius, 3px) !important;
      transition: height .25s ease;
    `;

    const BARS = 18;
    const bars = () => {
      let out = "";
      for (let i = 1; i <= BARS; i++) {
        const k = i / BARS;
        out += `<span style="--k:${(55 * (1 - k)).toFixed(1)}%;opacity:${(0.25 + 0.6 * k).toFixed(3)};height:2px"></span>`;
      }
      return out;
    };

    note.innerHTML = `
      <div class="sav-banner">
        <div class="sav-amb"></div>
        <div class="sav-hl"></div>
        <div class="sav-accent-bottom"></div>
        <div class="sav-ava"><img src="./assets/pt/roblox.png" alt=""></div>
        <div class="sav-txt">
          <div class="sav-title">Good Evening, <b>Roblox</b></div>
          <div class="sav-sub"><b>@Roblox</b><span class="dim">  \u00b7  Script version </span><b>5.649</b></div>
          <div class="sav-row"><span class="v" id="savClock">00:00:00</span><span class="dim sep">\u00b7</span><span class="dim" id="savDate">?? ???</span><span class="dim sep">\u00b7</span><span class="dim">Session&nbsp;</span><span class="v" id="savSession">00:00:00</span></div>
        </div>
        <div class="sav-chips">
          <div class="sav-card fps"><div class="sav-val" id="savFps">0 FPS</div><div class="sav-graph">${bars()}</div></div>
          <div class="sav-card ping"><div class="sav-val" id="savPing">0 MS</div><div class="sav-graph">${bars()}</div></div>
        </div>
      </div>`;

    const clockEl = note.querySelector("#savClock");
    const dateEl = note.querySelector("#savDate");
    const sessionEl = note.querySelector("#savSession");
    const fpsEl = note.querySelector("#savFps");
    const pingEl = note.querySelector("#savPing");
    const rowEl = note.querySelector(".sav-row");
    const graphs = [...note.querySelectorAll(".sav-graph")];
    const hist = [new Array(BARS).fill(SAV_FPS), new Array(BARS).fill(SAV_PING)];
    const fit = () => {
      const w = note.clientWidth;
      const narrow = w > 0 && w < 563;
      note.classList.toggle("sav-narrow", narrow);
      note.style.setProperty("height", narrow ? "140px" : "88px", "important");
      if (rowEl) {
        rowEl.classList.remove("nodate");
        if (rowEl.scrollWidth > rowEl.clientWidth + 1) rowEl.classList.add("nodate");
      }
    };
    if (window.ResizeObserver) new ResizeObserver(fit).observe(note);
    const shown = [0, 0];
    const countTo = (i, target, el, suf) => {
      const from = shown[i], t0 = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - t0) / 350), e = 1 - (1 - k) * (1 - k);
        shown[i] = from + (target - from) * e;
        el.textContent = `${Math.round(shown[i])}${suf}`;
        if (k < 1 && el.isConnected) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    const drawBars = (g, hs) => {
      const lo = Math.min(...hs), hi = Math.max(...hs);
      const spans = g.children;
      for (let i = 0; i < spans.length; i++) {
        const v = hi > lo ? (hs[i] - lo) / (hi - lo) : 0.5;
        spans[i].style.height = `${(2 + v * 11).toFixed(1)}px`;
      }
    };
    const tickBanner = () => {
      if (!clockEl || !clockEl.isConnected) return;
      const d = new Date();
      const p = (n) => String(n).padStart(2, "0");
      clockEl.textContent = `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
      if (dateEl) {
        const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        const MO = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        dateEl.textContent = `${WD[d.getDay()]}, ${p(d.getDate())} ${MO[d.getMonth()]}`;
      }
      const s = Math.floor((Date.now() - SAV_START) / 1000);
      sessionEl.textContent = `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
      const fps = Math.max(1, Math.round(SAV_FPS + (Math.random() - 0.5) * SAV_FPS * 0.06));
      const ping = Math.max(1, Math.round(SAV_PING + (Math.random() - 0.5) * 6));
      hist[0].push(fps); hist[0].shift();
      hist[1].push(ping); hist[1].shift();
      if (Math.round(shown[0]) !== fps) countTo(0, fps, fpsEl, " FPS");
      if (Math.round(shown[1]) !== ping) countTo(1, ping, pingEl, " MS");
      drawBars(graphs[0], hist[0]);
      drawBars(graphs[1], hist[1]);
      setTimeout(tickBanner, 1000);
    };
    tickBanner();
    fit();
  }

  function injectHomeTabIcon() {
    if (!widgetRoot) return;
    const btn = [...widgetRoot.querySelectorAll("button")].find((b) => b.textContent.trim() === "v5.649");
    if (!btn || btn.querySelector(".tab-img")) return;
    const img = document.createElement("img");
    img.className = "tab-img";
    img.src = "./assets/pt/icon_small.png";
    img.alt = "";
    img.style.cssText = "height:30px;width:auto;object-fit:contain;flex:0 0 auto;margin:-6px 0;";
    btn.insertBefore(img, btn.firstChild);
  }

  const SAV_LUCIDE = {
    check: '<path d="M20 6 9 17l-5-5"/>',
    "sliders-horizontal": '<path d="M10 5H3" /> <path d="M12 19H3" /> <path d="M14 3v4" /> <path d="M16 17v4" /> <path d="M21 12h-9" /> <path d="M21 19h-5" /> <path d="M21 5h-7" /> <path d="M8 10v4" /> <path d="M8 12H3" />',
    "footprints": "<path d=\"M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z\" /> <path d=\"M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z\" /> <path d=\"M16 17h4\" /> <path d=\"M4 13h4\" />",
    "skull": "<path d=\"m12.5 17-.5-1-.5 1h1z\" /> <path d=\"M15 22a1 1 0 0 0 1-1v-1a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20v1a1 1 0 0 0 1 1z\" /> <circle cx=\"15\" cy=\"12\" r=\"1\" /> <circle cx=\"9\" cy=\"12\" r=\"1\" />",
    "circle-slash": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <line x1=\"9\" x2=\"15\" y1=\"15\" y2=\"9\" />",
    "move": "<path d=\"M12 2v20\" /> <path d=\"m15 19-3 3-3-3\" /> <path d=\"m19 9 3 3-3 3\" /> <path d=\"M2 12h20\" /> <path d=\"m5 9-3 3 3 3\" /> <path d=\"m9 5 3-3 3 3\" />",
    "lock": "<rect width=\"18\" height=\"11\" x=\"3\" y=\"11\" rx=\"2\" ry=\"2\" /> <path d=\"M7 11V7a5 5 0 0 1 10 0v4\" />",
    "ban": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"M4.929 4.929 19.07 19.071\" />",
    "hand": "<path d=\"M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2\" /> <path d=\"M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2\" /> <path d=\"M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8\" /> <path d=\"M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15\" />",
    "eye-off": "<path d=\"M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49\" /> <path d=\"M14.084 14.158a3 3 0 0 1-4.242-4.242\" /> <path d=\"M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143\" /> <path d=\"m2 2 20 20\" />",
    "armchair": "<path d=\"M19 9V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v3\" /> <path d=\"M3 16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v1.5a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5V11a2 2 0 0 0-4 0z\" /> <path d=\"M5 18v2\" /> <path d=\"M19 18v2\" />",
    "sparkles": "<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\" /> <path d=\"M20 2v4\" /> <path d=\"M22 4h-4\" /> <circle cx=\"4\" cy=\"20\" r=\"2\" />",
    "shield-off": "<path d=\"m2 2 20 20\" /> <path d=\"M5 5a1 1 0 0 0-1 1v7c0 5 3.5 7.5 7.67 8.94a1 1 0 0 0 .67.01c2.35-.82 4.48-1.97 5.9-3.71\" /> <path d=\"M9.309 3.652A12.252 12.252 0 0 0 11.24 2.28a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1v7a9.784 9.784 0 0 1-.08 1.264\" />",
    "zap": "<path d=\"M15.914 4a1.5 1.5 0 00-2.474-1.561l-9 9A1.5 1.5 0 005.5 14h4.002a.5.5 0 01.471.666L8.086 20a1.5 1.5 0 002.475 1.56l9-9A1.5 1.5 0 0018.5 10h-3.997a.5.5 0 01-.472-.667z\" />",
    "user-round": '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
    swords: '<path d="m13 19 6-6"/><path d="M14.5 17.5 3.586 6.586A2 2 0 0 1 3 5.172V3h2.172a2 2 0 0 1 1.414.586L17.5 14.5"/><path d="m14.828 6.172 2.586-2.586A2 2 0 0 1 18.828 3H21v2.172a2 2 0 0 1-.586 1.414l-2.586 2.586"/><path d="m16 16 4 4"/><path d="m19 21 2-2"/><path d="m5 14 4 4"/><path d="m5 21-2-2"/><path d="M7.5 16.5 4 20"/>',
    network: '<rect x="16" y="16" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="9" y="2" width="6" height="6" rx="1"/><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3"/><path d="M12 12V8"/>',
    shuffle: '<path d="m18 14 4 4-4 4"/><path d="m18 2 4 4-4 4"/><path d="M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22"/><path d="M2 6h1.972a4 4 0 0 1 3.6 2.2"/><path d="M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    "user-round-x": "<path d=\"m16.5 16.5 5 5\" /> <path d=\"M2 21a8 8 0 0 1 11.531-7.18\" /> <path d=\"m21.5 16.5-5 5\" /> <circle cx=\"10\" cy=\"8\" r=\"5\" />"
  };

  const SAV_ICON_PATHS = {
    "Crosshair": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <line x1=\"22\" x2=\"18\" y1=\"12\" y2=\"12\" /> <line x1=\"6\" x2=\"2\" y1=\"12\" y2=\"12\" /> <line x1=\"12\" x2=\"12\" y1=\"6\" y2=\"2\" /> <line x1=\"12\" x2=\"12\" y1=\"22\" y2=\"18\" />",

    "TrashOff": "<path d=\"M10 11v6\" /> <path d=\"M14 11v6\" /> <path d=\"M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6\" /> <path d=\"M3 6h18\" /> <path d=\"M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2\" />",
    "CircleQuestionMark": "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <path d=\"M9 9.5a3 2.5 0 016 0c0 2-2 2-3 3.5\" /> <path d=\"M12 17h.01\" />",
    "WavesHorizontal": "<path d=\"M2 12q2.5 2 5 0t5 0 5 0 5 0\" /> <path d=\"M2 19q2.5 2 5 0t5 0 5 0 5 0\" /> <path d=\"M2 5q2.5 2 5 0t5 0 5 0 5 0\" />",
    "HatGlasses": "<circle cx=\"6\" cy=\"15\" r=\"4\" /> <circle cx=\"18\" cy=\"15\" r=\"4\" /> <path d=\"M14 15a2 2 0 0 0-2-2 2 2 0 0 0-2 2\" /> <path d=\"M2.5 13 5 7c.7-1.3 1.4-2 3-2\" /> <path d=\"M21.5 13 19 7c-.7-1.3-1.5-2-3-2\" />",
    "ChessQueen": "<path d=\"M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z\" /> <path d=\"M5 21h14\" />",
    "VectorPolygon": "<path d=\"M10.83 2.38a2 2 0 0 1 2.34 0l8 5.74a2 2 0 0 1 .73 2.25l-3.04 9.26a2 2 0 0 1-1.9 1.37H7.04a2 2 0 0 1-1.9-1.37L2.1 10.37a2 2 0 0 1 .73-2.25z\" />",
    "Houses": "<path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\" /> <path d=\"M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\" />",
    "StarPlus": "<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\" /> <path d=\"M20 2v4\" /> <path d=\"M22 4h-4\" /> <circle cx=\"4\" cy=\"20\" r=\"2\" />",
    "EyeDashed": "<path d=\"M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49\" /> <path d=\"M14.084 14.158a3 3 0 0 1-4.242-4.242\" /> <path d=\"M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143\" /> <path d=\"m2 2 20 20\" />",
    "ZodiacAquarius": "<path d=\"M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z\" /> <path d=\"M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97\" />"
  };

  const SAV_ICON_BY_LABEL = {
    "Target": "Crosshair",
    "Delete Background": "TrashOff",
    "Delete Cursor": "TrashOff",
    "Style": "ChessQueen",
    "Delete Sound": "TrashOff",
    "Break Plot": "Houses",
    "Tsunami": "WavesHorizontal",
    "Silent Kick": "HatGlasses",
    "Delete Preset": "TrashOff",
    "Delete Blackhole Image": "TrashOff",
    "Delete Blackhole Sound": "TrashOff",
    "Delete Sky": "TrashOff",
    "ESP": "EyeDashed",
    "Delete Effect": "TrashOff",
    "Delete Pallet Image": "TrashOff",
    "Ocean": "ZodiacAquarius",
    "Delete Custom Preset": "TrashOff"
  };

  function savInsertFallbackIcon(el, key) {
    const path = SAV_ICON_PATHS[key];
    if (!path || el.querySelector("svg,img")) return;
    const svg = savSvg(path, 14);
    if (!svg) return;
    svg.setAttribute("class", "lucide sav-fallback-icon size-3.5 shrink-0");
    svg.setAttribute("aria-hidden", "true");
    svg.dataset.savIcon = key;
    const label = (el.getAttribute("title") || el.innerText || "").trim();
    const wrap = el.firstElementChild && el.firstElementChild.children.length ? el.firstElementChild : el;
    const textEl = [...wrap.children].find((c) => (c.textContent || "").trim() === label);
    wrap.insertBefore(svg, textEl || wrap.firstChild);
  }

  function injectFallbackIcons() {
    if (!widgetRoot) return;
    const nodes = widgetRoot.querySelectorAll('button, [role="tab"]');
    for (const el of nodes) {
      if (el.querySelector("svg,img")) continue;
      const label = (el.getAttribute("title") || el.innerText || "").trim();
      const key = SAV_ICON_BY_LABEL[label];
      if (!key) continue;
      savInsertFallbackIcon(el, key);
    }
  }

  const SAV_ROW_ICON = {
    Kick: "footprints", Corruption: "sparkles", Void: "circle-slash", Kill: "skull",
    Bring: "move", Lock: "lock", Gucci: "ban", Holdables: "hand",
    Invisibility: "eye-off", Seatables: "armchair",
  };

  const SAV_ICON = {
    zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
    userx: '<path d="M2 21a8 8 0 0 1 13.29-6"/><circle cx="10" cy="8" r="5"/><path d="m17 16 5 5"/><path d="m22 16-5 5"/>',
  };

  function savSvg(path, size) {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.style.cssText = `width:${size}px;height:${size}px;flex:0 0 auto;`;
    svg.innerHTML = path;
    return svg;
  }

  function savFindRow(group, label) {
    if (!group) return null;
    const rows = [...group.querySelectorAll('div[class*="h-[18px]"]')].filter(
      (r) => !r.closest(".sav-tcard")
    );
    for (const row of rows) {
      if (!row.querySelector("button")) continue;
      const hit = [...row.querySelectorAll("span,div,p")].some(
        (e) => e.children.length === 0 && e.textContent.trim() === label
      );
      if (hit) return row;
    }
    return null;
  }

  function savChecked(row) {
    if (!row) return false;
    const svg = row.querySelector("button svg");
    if (svg) return String(svg.style.opacity || "") === "1";
    return false;
  }

  const SAV_CONFLICT = {
    Void: ["Bring", "Kill"],
    Kill: ["Bring", "Void"],
    Bring: ["Kick", "Lock", "Void", "Kill"],
    Kick: ["Bring", "Lock"],
    Lock: ["Kick", "Bring"],
  };

  const SAV_DEF_KEY = "sav_defence_v1";
  let SAV_DEF = {};
  const defGet = (grp, key, fallback) => {
    SAV_DEF[grp] = SAV_DEF[grp] || {};
    return Object.prototype.hasOwnProperty.call(SAV_DEF[grp], key) ? SAV_DEF[grp][key] : fallback;
  };
  const defSet = (grp, key, value) => {
    SAV_DEF[grp] = SAV_DEF[grp] || {};
    SAV_DEF[grp][key] = value;
  };

  function defCard(title, iconName) {
    const card = document.createElement("div");
    card.className = "sav-dcard";
    const head = document.createElement("div");
    head.className = "sav-dhead";
    if (SAV_LUCIDE[iconName]) head.appendChild(savSvg(SAV_LUCIDE[iconName], 15));
    const sp = document.createElement("span");
    sp.textContent = title;
    head.appendChild(sp);
    const body = document.createElement("div");
    body.className = "sav-dbody";
    card.append(head, body);
    return { card, body };
  }

  function defToggle(parent, label, grp, key, fallback) {
    const row = document.createElement("div");
    row.className = "sav-drow";
    const cb = document.createElement("span");
    cb.className = "sav-dcb";
    if (SAV_LUCIDE.check) {
      const tick = savSvg(SAV_LUCIDE.check, 13);
      tick.setAttribute("stroke-width", "3");
      cb.appendChild(tick);
    }
    const tx = document.createElement("span");
    tx.className = "sav-dtx";
    tx.textContent = label;
    row.append(cb, tx);
    const on0 = !!defGet(grp, key, fallback);
    row.classList.toggle("on", on0);
    row.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const on = !row.classList.contains("on");
      row.classList.toggle("on", on);
      defSet(grp, key, on);
    });
    parent.appendChild(row);
    return row;
  }

  function defSelect(parent, label, values, grp, key, fallback) {
    const wrap = document.createElement("div");
    wrap.className = "sav-dsel";
    const lb = document.createElement("div");
    lb.className = "sav-dlbl";
    lb.textContent = label;
    const sel = document.createElement("select");
    sel.className = "sav-dselect";
    for (const v of values) {
      const o = document.createElement("option");
      o.value = o.textContent = v;
      sel.appendChild(o);
    }
    const cur = defGet(grp, key, fallback);
    if (values.includes(cur)) sel.value = cur;
    sel.addEventListener("change", () => defSet(grp, key, sel.value));
    wrap.append(lb, sel);
    parent.appendChild(wrap);
    return sel;
  }

  function defSlider(parent, label, min, max, step, grp, key, fallback, suffix) {
    const wrap = document.createElement("div");
    wrap.className = "sav-dslider";
    const lab = document.createElement("div");
    lab.className = "lab";
    const a = document.createElement("span");
    a.textContent = label;
    const b = document.createElement("span");
    const inp = document.createElement("input");
    inp.type = "range";
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.value = String(defGet(grp, key, fallback));
    const fmt = () => {
      const v = parseFloat(inp.value);
      b.textContent = (Number.isInteger(step) ? v : v.toFixed(String(step).split(".")[1]?.length || 2)) + (suffix || "");
    };
    fmt();
    inp.addEventListener("input", () => {
      fmt();
      defSet(grp, key, parseFloat(inp.value));
    });
    lab.append(a, b);
    wrap.append(lab, inp);
    parent.appendChild(wrap);
    return inp;
  }

  function defColor(parent, label, grp, key, fallback) {
    const row = document.createElement("label");
    row.className = "sav-dcolor";
    const sp = document.createElement("span");
    sp.textContent = label;
    const inp = document.createElement("input");
    inp.type = "color";
    inp.value = defGet(grp, key, fallback);
    inp.addEventListener("input", () => defSet(grp, key, inp.value));
    row.append(sp, inp);
    parent.appendChild(row);
  }

  function defMulti(parent, label, values, icons, grp, key, fallback) {
    const lb = document.createElement("div");
    lb.className = "sav-dlbl";
    lb.textContent = label;
    parent.appendChild(lb);
    const grid = document.createElement("div");
    grid.className = "sav-dgrid";
    const saved = defGet(grp, key, null) || fallback;
    const on = new Set(Array.isArray(saved) ? saved : []);
    for (const v of values) {
      const row = document.createElement("div");
      row.className = "sav-drug";
      row.classList.toggle("on", on.has(v));
      const cb = document.createElement("span");
      cb.className = "sav-dcb";
      if (SAV_LUCIDE.check) {
        const tick = savSvg(SAV_LUCIDE.check, 12);
        tick.setAttribute("stroke-width", "3");
        cb.appendChild(tick);
      }
      const ic = icons[v] && SAV_LUCIDE[icons[v]] ? savSvg(SAV_LUCIDE[icons[v]], 13) : null;
      if (ic) ic.style.opacity = "0.75";
      const tx = document.createElement("span");
      tx.className = "sav-dtx";
      tx.textContent = v;
      row.append(cb);
      if (ic) row.append(ic);
      row.append(tx);
      row.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (on.has(v)) on.delete(v); else on.add(v);
        row.classList.toggle("on", on.has(v));
        defSet(grp, key, [...on]);
      });
      grid.appendChild(row);
    }
    parent.appendChild(grid);
  }

  function buildConfigCards(host) {
    const h = document.createElement("div");
    h.className = "sav-dcards";

    const ag = defCard("Anti Grab", "hand");
    defSelect(ag.body, "Anti Grab Method",
      ["Struggle - Ragdoll", "Struggle", "HvH Anti Grab", "Constant Anti Grab", "Anti Kill"],
      "config", "agMethod", "Struggle - Ragdoll");
    h.appendChild(ag.card);

    const gu = defCard("Anti Grab [GUCCI]", "shield");
    defSelect(gu.body, "Anti Grab [GUCCI] Seat",
      ["Blobman", "Train [Invisibility]", "Tractor [Invisibility]", "Sleigh [Invisibility]"],
      "config", "gucciSeat", "Blobman");
    h.appendChild(gu.card);

    const no = defCard("Anti Network Ownership", "network");
    defSelect(no.body, "Anti Netowner Item",
      ["InstrumentDrumBongos", "InstrumentBrassTrumpet", "InstrumentBrassBugle", "InstrumentVoiceMicrophone",
       "InstrumentWoodwindOcarina", "InstrumentGuitarUkulele", "InstrumentGuitarLyre", "InstrumentGuitarBanjo",
       "InstrumentGuitarAcoustic", "CupMugBrown", "CupMugWhite", "FoodBanana", "FoodBread", "FoodBroccoli",
       "FoodCakePink", "FoodCoconut", "FoodDippyEgg", "FoodDonut", "FoodFrenchFries", "FoodHotdog",
       "FoodMayonnaise", "FoodMeatStick", "FoodMushroomPoison", "FoodPizzaCheese", "FoodPizzaPepperoni",
       "FoodSodaCan", "FoodHamburger", "PoopPile", "PoopPileSparkle"],
      "config", "anoItem", "FoodHamburger");
    defSlider(no.body, "Anti Netowner Delay", 0.15, 0.75, 0.01, "config", "anoDelay", 0.28, "s");
    defSlider(no.body, "Anti Netowner Transparency", 0, 1, 0.01, "config", "anoTransparency", 1, "");
    h.appendChild(no.card);

    const ak = defCard("Anti Kick", "footprints");
    defToggle(ak.body, "Highlight", "config", "akHighlight", false);
    defColor(ak.body, "Fill Color", "config", "akFill", "#ffffff");
    defColor(ak.body, "Outline Color", "config", "akOutline", "#000000");
    defSlider(ak.body, "Fill Transparency", 0, 1, 0.1, "config", "akFillT", 0.5, "");
    defSlider(ak.body, "Outline Transparency", 0, 1, 0.1, "config", "akOutlineT", 0, "");
    defSlider(ak.body, "Shuriken Transparency", 0, 1, 0.1, "config", "akShurikenT", 0.6, "");
    h.appendChild(ak.card);

    const ms = defCard("Miscellaneous", "shuffle");
    defSelect(ms.body, "Loop TP Type", ["Plots", "Void"], "config", "loopType", "Plots");
    defSlider(ms.body, "Auto Anti Lag FPS Rate", 1, 120, 1, "config", "aalFps", 20, "");
    h.appendChild(ms.card);

    host.appendChild(h);
  }

  function buildMiscCards(host) {
    const h = document.createElement("div");
    h.className = "sav-dcards";

    const grab = defCard("Last Person Grabbed You", "user-round");
    const prev = document.createElement("div");
    prev.className = "sav-dprev";
    const ava = document.createElement("div");
    ava.className = "ava";
    const img = document.createElement("img");
    img.src = "./assets/pt/roblox.png";
    img.alt = "";
    ava.appendChild(img);
    const tt = document.createElement("div");
    tt.className = "t";
    const b = document.createElement("b");
    b.textContent = "No one grabbed you yet.";
    const sp = document.createElement("span");
    sp.textContent = "Last person who grabbed you shows here";
    tt.append(b, sp);
    prev.append(ava, tt);
    grab.body.appendChild(prev);
    h.appendChild(grab.card);

    const counter = defCard("Counter Attack", "swords");
    defMulti(counter.body, "Consequence",
      ["Kill", "Void", "Ragdoll", "Fling", "Unstick", "Highlight", "TP to Spawn", "Struggle"],
      {
        Kill: "skull", Void: "circle-slash", Ragdoll: "user-round-x", Fling: "move",
        Unstick: "move", Highlight: "eye-off", "TP to Spawn": "move", Struggle: "zap",
      },
      "misc", "consequence", ["Kill"]);
    h.appendChild(counter.card);

    const misc = defCard("Miscellaneous", "shuffle");
    defToggle(misc.body, "Loop TP", "misc", "loopTP", false);
    defToggle(misc.body, "Loop Reset", "misc", "loopReset", false);
    defToggle(misc.body, "Ocean Walk", "misc", "oceanWalk", false);
    defToggle(misc.body, "Sync All", "misc", "syncAll", false);
    h.appendChild(misc.card);

    host.appendChild(h);
  }

  function decorateConfigCards(content) {
    if (!content) return;
    const rows = [...content.children].filter((c) => c.classList && c.classList.contains("relative"));
    const pick = (re) => rows.filter((r) => re.test((r.innerText || "").trim()));
    const groups = [
      { title: "Anti Grab", icon: "hand", rows: pick(/^Anti Grab Method/) },
      { title: "Anti Grab [GUCCI]", icon: "shield", rows: pick(/^Anti Grab \[GUCCI\] Seat/) },
      { title: "Anti Network Ownership", icon: "network", rows: pick(/^Anti Netowner/) },
      { title: "Anti Kick", icon: "footprints", rows: pick(/^(Highlight$|Fill Transparency|Outline Transparency|Shuriken Transparency)/) },
      { title: "Miscellaneous", icon: "shuffle", rows: pick(/^(Loop TP Type|Auto Anti Lag FPS Rate)/) },
    ];
    for (const g of groups) {
      if (!g.rows.length) continue;
      const first = g.rows[0];
      let head = first.previousElementSibling;
      if (!head || !head.classList || !head.classList.contains("sav-dchead")) {
        head = document.createElement("div");
        head.className = "sav-dhead sav-dchead";
        if (SAV_LUCIDE[g.icon]) head.appendChild(savSvg(SAV_LUCIDE[g.icon], 15));
        const sp = document.createElement("span");
        sp.textContent = g.title;
        head.appendChild(sp);
        content.insertBefore(head, first);
      }
      g.rows.forEach((r, i) => {
        r.classList.add("sav-dbody-row");
        r.classList.toggle("first", i === 0);
        r.classList.toggle("last", i === g.rows.length - 1);
      });
    }
  }

  function undecorateConfigCards(content) {
    if (!content) return;
    for (const h of [...content.querySelectorAll(".sav-dchead")]) h.remove();
    for (const r of [...content.querySelectorAll(".sav-dbody-row")]) {
      r.classList.remove("sav-dbody-row", "first", "last");
    }
  }

  function buildGrabCard() {
    const { card, body } = defCard("Last Person Grabbed You", "user-round");
    card.classList.add("sav-grab-card");
    const prev = document.createElement("div");
    prev.className = "sav-grab-preview";
    const ava = document.createElement("div");
    ava.className = "ava";
    const img = document.createElement("img");
    img.src = "./assets/pt/roblox.png";
    img.alt = "";
    ava.appendChild(img);
    const b = document.createElement("b");
    b.textContent = "No one grabbed you yet.";
    const sp = document.createElement("span");
    sp.textContent = "Last person who grabbed you shows here";
    prev.append(ava, b, sp);
    body.appendChild(prev);
    return card;
  }

  function addCardHeader(content, before, title, iconName) {
    let head = before.previousElementSibling;
    if (head && head.classList && head.classList.contains("sav-dchead")) return head;
    head = document.createElement("div");
    head.className = "sav-dhead sav-dchead";
    if (SAV_LUCIDE[iconName]) head.appendChild(savSvg(SAV_LUCIDE[iconName], 15));
    const sp = document.createElement("span");
    sp.textContent = title;
    head.appendChild(sp);
    content.insertBefore(head, before);
    return head;
  }

  function decorateMiscDefence(body) {
    if (!body) return;
    const rows = [...body.children].filter((c) => c.classList && c.classList.contains("relative"));
    if (!rows.length) return;
    const txt = (r) => (r.innerText || "").trim();
    const preview = rows.find((r) => r.querySelector(".pt-root")) || rows[0];
    const consequence = rows.find((r) => /^Consequence/.test(txt(r)));
    const counter = rows.find((r) => /^Counter Attack/.test(txt(r)));
    const misc = rows.filter((r) => /^(Loop TP|Loop Reset|Ocean Walk|Sync All)/.test(txt(r)));

    if (preview) {
      preview.style.display = "none";
      const oldHead = preview.previousElementSibling;
      if (oldHead && oldHead.classList && oldHead.classList.contains("sav-dchead")) oldHead.remove();
      if (!body.querySelector(".sav-grab-card")) {
        const grab = buildGrabCard();
        const counterHead = [...body.querySelectorAll(".sav-dchead")].find((h) => (h.innerText || "").trim() === "Counter Attack");
        body.insertBefore(grab, counterHead || consequence || body.firstChild);
      }
    }
    if (consequence) addCardHeader(body, consequence, "Counter Attack", "swords");
    if (misc.length) addCardHeader(body, misc[0], "Miscellaneous", "shuffle");

    const group = consequence ? [consequence, counter].filter(Boolean) : [];
    group.forEach((r, i) => {
      r.classList.add("sav-dbody-row");
      r.classList.toggle("first", i === 0);
      r.classList.toggle("last", i === group.length - 1);
    });
    misc.forEach((r, i) => {
      r.classList.add("sav-dbody-row");
      r.classList.toggle("first", i === 0);
      r.classList.toggle("last", i === misc.length - 1);
    });
  }

  let savLastTab = "";
  let savSmoothInit = false;
  let savTabIndicator = null;
  let savIndAnim = null;
  let savWobbles = [];
  let savSyncDone = false;
  let savSmoothClickBound = false;
  const SAV_SMOOTH = true;

  function savSmoothOn() {
    return true;
  }

  function savMainTabList() {
    const root = (widget && widget.shadowRoot) || widgetRoot;
    if (!root) return null;
    return [...root.querySelectorAll('[role="tablist"]')].find((l) => l.querySelector('[role="tab"][title="Home"]')) || null;
  }

  function savTabButtons() {
    const list = savMainTabList();
    return list ? [...list.querySelectorAll('[role="tab"]')] : [];
  }

  function savGlowParts(ind) {
    if (ind.__gl) return ind.__gl;
    const mk = (c) => { const d = document.createElement("div"); d.className = c; ind.appendChild(d); return d; };
    ind.__gl = { fill: mk("sav-gi-fill"), halo: mk("sav-gi-halo"), bar: mk("sav-gi-bar"), stroke: mk("sav-gi-stroke") };
    return ind.__gl;
  }
  let savGlowAnims = [];
  function savGlowCancel() { for (const a of savGlowAnims) a.cancel(); savGlowAnims = []; }
  function savPlaceIndicator(btn, on, animate) {
    const root = (widget && widget.shadowRoot) || widgetRoot;
    if (!root || !btn) return;
    const fx = window.__savFx;
    if (fx) {
      const st = fx.indicatorStyle();
      if (st !== "Glow") {
        if (savTabIndicator) { if (savIndAnim) { savIndAnim.cancel(); savIndAnim = null; } savGlowCancel(); savTabIndicator.style.opacity = "0"; }
        fx.indicator(on ? btn : null, animate);
        return;
      }
      fx.indicator(null, false);
    }
    const list = btn.parentElement;
    if (!list) return;
    if (getComputedStyle(list).position === "static") list.style.position = "relative";
    if (!savTabIndicator || !savTabIndicator.isConnected) {
      savTabIndicator = document.createElement("div");
      savTabIndicator.className = "sav-tab-indicator";
      list.appendChild(savTabIndicator);
    }
    if (savTabIndicator.parentElement !== list) list.appendChild(savTabIndicator);
    const gl = savGlowParts(savTabIndicator);
    if (!on) {
      if (savIndAnim) { savIndAnim.cancel(); savIndAnim = null; }
      savGlowCancel();
      savTabIndicator.style.opacity = "0";
      return;
    }
    const left = btn.offsetLeft, top = btn.offsetTop, width = btn.offsetWidth, height = btn.offsetHeight;
    const shown = savTabIndicator.style.opacity === "1";
    const o = { l: savTabIndicator.offsetLeft, t: savTabIndicator.offsetTop, w: savTabIndicator.offsetWidth, h: savTabIndicator.offsetHeight };
    const set = (l, t, w, h) => { const st = savTabIndicator.style; st.left = l + "px"; st.top = t + "px"; st.width = w + "px"; st.height = h + "px"; };
    set(left, top, width, height);
    savTabIndicator.style.opacity = "1";
    if (savIndAnim) { savIndAnim.cancel(); savIndAnim = null; }
    savGlowCancel();
    if (!animate || !shown || (o.l === left && o.t === top && o.w === width && o.h === height)) return;

    const roll = /^(Roll|Depth|Cascade|Cascade Fade|Cascade Flow)$/.test(savSwapStyle());
    const d1 = roll ? 120 : 100, d2 = roll ? 500 : 420;
    const total = d1 + d2;
    const uL = Math.min(o.l, left), uT = Math.min(o.t, top);
    const uR = Math.max(o.l + o.w, left + width), uB = Math.max(o.t + o.h, top + height);
    const k = Math.sin((d1 / 130) * Math.PI / 2);
    const mid = { l: o.l + (uL - o.l) * k, t: o.t + (uT - o.t) * k, w: o.w + (uR - uL - o.w) * k, h: o.h + (uB - uT - o.h) * k };
    const px = (r) => ({ left: r.l + "px", top: r.t + "px", width: r.w + "px", height: r.h + "px" });
    const anim = savTabIndicator.animate(
      [
        Object.assign(px(o), { easing: "cubic-bezier(0.61, 1, 0.88, 1)" }),
        Object.assign(px(mid), { offset: d1 / total, easing: roll ? "cubic-bezier(0.25, 1, 0.5, 1)" : "cubic-bezier(0.22, 1, 0.36, 1)" }),
        px({ l: left, t: top, w: width, h: height }),
      ],
      { duration: total }
    );
    savIndAnim = anim;
    anim.onfinish = () => { savIndAnim = null; };
    anim.oncancel = () => { savIndAnim = null; };
    const gUp = 120 / 620;
    const up = "cubic-bezier(0.61, 1, 0.88, 1)", io = "cubic-bezier(0.37, 0, 0.63, 1)";
    savGlowAnims = [
      gl.fill.animate([{ opacity: 0.7, easing: up }, { opacity: 1, offset: gUp, easing: io }, { opacity: 0.7 }], { duration: 620 }),
      gl.stroke.animate([{ opacity: 0.643, easing: up }, { opacity: 1, offset: gUp, easing: io }, { opacity: 0.643 }], { duration: 620 }),
      gl.halo.animate([{ width: "12px", easing: up }, { width: "22px", offset: gUp, easing: io }, { width: "12px" }], { duration: 620 }),
    ];
  }

  const SAV_CAS = {
    grab: 0.14, move: 0.46, reveal: 0.36,
    spread: 0.6, gap: 0.085, jitter: 0.035,
    arc: 0.09, arcMax: 28, swapArc: 0.17, swapArcMax: 46,
    lift: 0.035, press: 0.015, land: 0.02, rise: 7,
    ghostDelay: 0.065, ghostMin: 48, ghostMax: 32,
  };
  const SAV_CAS_PATTERNS = {
    Home: "orbit", Player: "cross", Defence: "weave", Protection: "weave",
    Miscellaneous: "flip", Combat: "flip", Target: "cross", Blobman: "orbit",
    Pose: "weave", Telekinesis: "flip", Aim: "cross", AimActivity: "cross",
    Keybinds: "orbit", ESP: "weave", NewESP: "weave", Utilities: "weave",
    Visual: "flip", ShaderMap: "flip", AimTrainer: "cross", Whitelist: "orbit",
    "AI Assistant": "near", "Artificial Intelligence": "near", Settings: "weave",
  };
  const SAV_CAS_CYCLE = ["cross", "orbit", "weave", "flip"];
  let savCasSnap = null;
  let savCasJob = null;

  function savSwapStyle() {
    let v = null;
    try { if (window.__savSet) v = window.__savSet.get("AdditionalFeaturesDropdown") || null; } catch (e) {}
    if (v) { if (v === "Smooth") v = "Smooth Tab Swap"; return v; }
    const root = (widget && widget.shadowRoot) || widgetRoot;
    if (root && root.querySelector('[role="tab"][title="Settings"][data-state="active"]')) {
      try { v = savDropdownValue("Swap Style"); } catch (e) {}
    }
    if (v) {
      if (v === "Smooth") v = "Smooth Tab Swap";
      return v;
    }
    return "Cascade Flow";
  }

  function savCasPanel() {
    const root = (widget && widget.shadowRoot) || widgetRoot;
    if (!root) return null;
    const list = savMainTabList();
    const act = [...root.querySelectorAll('[role="tabpanel"][data-state="active"]')];
    return act.find((p) => list && p.parentElement && p.parentElement.contains(list)) || act[0] || null;
  }

  function savCasCollect(panel) {
    const pr = panel.getBoundingClientRect();
    const k = panel.offsetWidth ? pr.width / panel.offsetWidth : 1;
    const rel = (r) => ({ x: (r.left - pr.left) / k, y: (r.top - pr.top) / k, w: r.width / k, h: r.height / k });
    const size = { x: 0, y: 0, w: Math.max(pr.width / k, 1), h: Math.max(pr.height / k, 1) };
    const columns = [];
    const inPanel = (r) => r.w >= 12 && r.h >= 12 && r.x < size.w && r.x + r.w > 0 && r.y < size.h && r.y + r.h > 0;

    const cols = [...panel.querySelectorAll(".overflow-y-scroll")].filter((c) => c.closest('[role="tabpanel"]') === panel);
    for (const sc of cols) {
      const view = rel(sc.getBoundingClientRect());
      if (view.x >= size.w || view.x + view.w <= 0 || view.h < 12) continue;
      const col = { view, boxes: [] };
      for (const el of sc.children) {
        const r = rel(el.getBoundingClientRect());
        if (r.h < 12 || r.w < 2) continue;
        if (r.y < view.y + view.h && r.y + r.h > view.y) col.boxes.push({ el, rect: r, view });
      }
      col.boxes.sort((a, b) => a.rect.y - b.rect.y);
      if (col.boxes.length) columns.push(col);
    }

    const addLoose = (el, loose, big) => {
      const r = rel(el.getBoundingClientRect());
      if (!inPanel(r)) return;
      const view = { x: r.x - 4, y: r.y - 4, w: r.w + 8, h: r.h + 8 };
      columns.push({ view, loose, boxes: [{ el, rect: r, view, panel: big }] });
    };
    for (const ch of panel.children) {
      if (cols.some((c) => ch.contains(c))) continue;
      if (ch.classList && ch.classList.contains("sav-ai")) {
        for (const part of ch.children) {
          const r = rel(part.getBoundingClientRect());
          addLoose(part, true, r.w * r.h > size.w * size.h * 0.35);
        }
      } else addLoose(ch, false, false);
    }
    columns.sort((a, b) => (a.view.x !== b.view.x ? a.view.x - b.view.x : a.view.y - b.view.y));
    return { columns, size, k, origin: pr };
  }

  const savCasOpaque = (c) => {
    if (!c || c === "transparent") return false;
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return true;
    const p = m[1].split(/[\s,\/]+/).filter(Boolean);
    return p.length < 4 || parseFloat(p[3]) >= 0.5;
  };

  function savCasLook(box, fallback) {
    if (box.look) return box.look;
    let frame = null;
    const cs = getComputedStyle(box.el);
    if (savCasOpaque(cs.backgroundColor)) frame = box.el;
    else {
      let n = 0;
      for (const d of box.el.getElementsByTagName("*")) {
        if (++n > 200) break;
        if (savCasOpaque(getComputedStyle(d).backgroundColor)) { frame = d; break; }
      }
    }
    if (frame) {
      const fs = frame === box.el ? cs : getComputedStyle(frame);
      box.look = { col: fs.backgroundColor, rad: "var(--sav-radius, 3px)" };
    } else box.look = { col: fallback, rad: "var(--sav-radius, 3px)" };
    return box.look;
  }

  function savCasHeavy(el) {
    return el.getElementsByTagName("*").length > 250 || !!el.querySelector("canvas,iframe,video");
  }

  function savCasLightCopy(el) {
    const d = document.createElement("div");
    const cs = getComputedStyle(el);
    d.style.cssText = "background:" + cs.backgroundColor + ";border:" + cs.borderTopWidth + " " + cs.borderTopStyle + " " + cs.borderTopColor + ";border-radius:" + cs.borderTopLeftRadius + ";box-sizing:border-box;";
    return d;
  }

  function savCasCopy(el) {
    if (savCasHeavy(el)) return savCasLightCopy(el);
    const c = el.cloneNode(true);
    c.style.margin = "0";
    return c;
  }

  function savCasSnapshot() {
    const panel = savCasPanel();
    if (!panel) return null;
    const active = savTabButtons().find((b) => b.getAttribute("data-state") === "active");
    const snap = savCasCollect(panel);
    for (const col of snap.columns) for (const b of col.boxes) {
      try { b.copy = savCasCopy(b.el); } catch (e) { b.copy = null; }
    }
    snap.tab = active ? active.getAttribute("title") || "" : "";
    return snap;
  }

  function savCasFinish() {
    const job = savCasJob;
    if (!job) return;
    savCasJob = null;
    clearTimeout(job.timer);
    for (const a of job.anims) { try { a.cancel(); } catch (e) {} }
    for (const el of job.hidden) el.style.visibility = el.__savCasVis || "";
    for (const el of job.shown) el.style.visibility = el.__savCasVis || "";
    if (job.overlay) job.overlay.remove();
  }

  const casEase = {
    c01: (x) => (x < 0 ? 0 : x > 1 ? 1 : x),
    outQuad: (x) => 1 - (1 - x) * (1 - x),
    outCubic: (x) => 1 - Math.pow(1 - x, 3),
    inOutSine: (x) => -(Math.cos(Math.PI * x) - 1) / 2,
    inOutQuart: (x) => (x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2),
    outBack: (x) => { const c1 = 1.25, y = x - 1; return 1 + (c1 + 1) * y * y * y + c1 * y * y; },
  };
  const casMix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, w: a.w + (b.w - a.w) * t, h: a.h + (b.h - a.h) * t });
  const casGrow = (r, s) => ({ x: r.x + (r.w - r.w * s) / 2, y: r.y + (r.h - r.h * s) / 2, w: r.w * s, h: r.h * s });
  const casClamp = (b) => {
    if (!b) return null;
    const r = b.rect, v = b.view;
    const x = Math.max(r.x, v.x), y = Math.max(r.y, v.y);
    return { x, y, w: Math.max(Math.min(r.x + r.w, v.x + v.w) - x, 1), h: Math.max(Math.min(r.y + r.h, v.y + v.h) - y, 1) };
  };

  function casArc(from, to) {
    const F = SAV_CAS;
    const dx = to.x + to.w / 2 - (from.x + from.w / 2);
    const dy = to.y + to.h / 2 - (from.y + from.h / 2);
    const len = Math.hypot(dx, dy);
    if (len <= 0.5) return { ax: 0, ay: 0, len };
    let px, py, a;
    if (Math.abs(dx) > Math.abs(dy) * 0.6) {
      px = dy / len; py = -dx / len;
      a = Math.min(len * F.swapArc, F.swapArcMax);
    } else {
      px = -dy / len; py = dx / len;
      if (py > 0 || (py === 0 && px > 0)) { px = -px; py = -py; }
      a = Math.min(len * F.arc, F.arcMax);
    }
    return { ax: px * a, ay: py * a, len };
  }

  function casPattern(tabName, loose) {
    if (loose) return "near";
    if (SAV_CAS_PATTERNS[tabName]) return SAV_CAS_PATTERNS[tabName];
    let h = 0;
    for (let i = 0; i < tabName.length; i++) h = (h * 31 + tabName.charCodeAt(i)) % 9973;
    return SAV_CAS_CYCLE[h % SAV_CAS_CYCLE.length];
  }

  function casPair(W, H, pat, dirSign, olds, news) {
    const shift = 0.25 * dirSign;
    const mid = (b) => [b.rect.x + b.rect.w / 2, b.rect.y + b.rect.h / 2];
    const c01 = casEase.c01;
    const ring = (x, y) => (x < W / 2 ? 0.5 * c01(y / H) : 0.5 + 0.5 * (1 - c01(y / H)));
    const want = (o) => {
      const [x, y] = mid(o);
      if (pat === "cross") return [W - x, y];
      if (pat === "flip") return [W - x, H - y];
      if (pat === "weave" && (o.row || 1) % 2 === 1) return [W - x, y];
      return [x, y];
    };
    const cost = (o, n) => {
      const [ox, oy] = mid(o), [nx, ny] = mid(n);
      const plain = ((nx - ox) / W) ** 2 + ((ny - oy) / H) ** 2;
      if (pat === "orbit") {
        const a = (((ring(ox, oy) + shift) % 1) + 1) % 1;
        let d = Math.abs(a - ring(nx, ny));
        d = Math.min(d, 1 - d);
        return d * d * 4 + plain * 0.05;
      }
      const [wx, wy] = want(o);
      return ((wx - nx) / W) ** 2 + ((wy - ny) / H) ** 2 + plain * 0.02;
    };
    const slots = [];
    if (!olds.length) { for (const n of news) slots.push({ target: n, cover: true }); return slots; }
    if (!news.length) { for (const o of olds) slots.push({ old: o }); return slots; }
    const cand = [];
    olds.forEach((o, i) => news.forEach((n, j) => cand.push({ i, j, d: cost(o, n) })));
    cand.sort((x, y) => x.d - y.d || x.i - y.i || x.j - y.j);
    const usedO = new Set(), usedN = new Set();
    for (const p of cand) {
      if (usedO.has(p.i) || usedN.has(p.j)) continue;
      usedO.add(p.i); usedN.add(p.j);
      slots.push({ old: olds[p.i], target: news[p.j], cover: true });
    }
    olds.forEach((o, i) => {
      if (usedO.has(i)) return;
      let best = null, bd = Infinity;
      for (const n of news) { const d = cost(o, n); if (d < bd) { best = n; bd = d; } }
      slots.push({ old: o, target: best });
    });
    news.forEach((n, j) => {
      if (usedN.has(j)) return;
      let best = null, bd = Infinity;
      for (const o of olds) { const d = cost(o, n); if (d < bd) { best = o; bd = d; } }
      slots.push({ old: best, target: n, cover: true });
    });
    return slots;
  }

  const SAV_CAS_T = !!window.__SAV_MOBILE_LAYOUT || !!(window.matchMedia && matchMedia("(hover: none)").matches);
  function savCasRun(snap) {
    const F = SAV_CAS, E = casEase;
    const panel = savCasPanel();
    if (!panel || !panel.parentElement) return;
    savCasApplyNow();
    const host = panel.parentElement;
    const now = savCasCollect(panel);
    const olds = [], news = [];
    let loose = false;
    for (const col of snap.columns) { loose = loose || col.loose; col.boxes.forEach((b, r) => { b.row = r + 1; olds.push(b); }); }
    for (const col of now.columns) { loose = loose || col.loose; for (const b of col.boxes) news.push(b); }
    if (!olds.length && !news.length) return;

    const btns = savTabButtons();
    const order = (n) => btns.findIndex((b) => (b.getAttribute("title") || "") === n);
    const active = btns.find((b) => b.getAttribute("data-state") === "active");
    const tabName = active ? active.getAttribute("title") || "" : "";
    const dirSign = order(tabName) < order(snap.tab) ? -1 : 1;

    const W = now.size.w, H = now.size.h;
    const slots = casPair(W, H, casPattern(tabName, loose), dirSign, olds, news);
    if (!slots.length) return;

    const hr = host.getBoundingClientRect();
    const k = now.k || 1;
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    const overlay = document.createElement("div");
    overlay.className = "sav-cas";
    const ol = (now.origin.left - hr.left) / k - host.clientLeft + host.scrollLeft;
    const ot = (now.origin.top - hr.top) / k - host.clientTop + host.scrollTop;
    overlay.style.cssText = "position:absolute;left:" + ol + "px;top:" + ot + "px;width:" + W + "px;height:" + H + "px;overflow:hidden;pointer-events:none;z-index:30;contain:layout paint style;";
    const clipper = (v, parent, z) => {
      const c = document.createElement("div");
      c.style.cssText = "position:absolute;left:" + v.x + "px;top:" + v.y + "px;width:" + v.w + "px;height:" + v.h + "px;overflow:hidden;" + (z ? "z-index:" + z + ";" : "");
      parent.appendChild(c);
      return c;
    };
    const copyLayer = clipper({ x: 0, y: 0, w: W, h: H }, overlay, 1);
    const flowLayer = clipper({ x: 0, y: 0, w: W, h: H }, overlay, 2);
    const revealLayer = clipper({ x: 0, y: 0, w: W, h: H }, overlay, 3);
    const oldClips = new Map(), newClips = new Map();
    const clipFor = (map, layer, v) => { if (!map.has(v)) map.set(v, clipper(v, layer)); return map.get(v); };

    const job = { overlay, anims: [], hidden: [], shown: [], timer: 0 };
    for (const ch of panel.children) {
      ch.__savCasVis = ch.style.visibility;
      ch.style.visibility = "hidden";
      job.hidden.push(ch);
    }
    host.appendChild(overlay);
    savCasJob = job;

    const surface = getComputedStyle(panel).backgroundColor;
    const accent = getComputedStyle(host).getPropertyValue("--accent-color").trim() || "#fff";
    const ox = dirSign === -1 ? W : 0, oy = dirSign === -1 ? H : 0;
    let maxM = 0;
    for (const s of slots) {
      const b = (s.target || s.old).rect;
      s.m = Math.abs(b.x + b.w / 2 - ox) / W * 0.6 + Math.abs(b.y + b.h / 2 - oy) / H;
      maxM = Math.max(maxM, s.m);
    }
    const spread = Math.min(F.spread, F.gap * Math.max(slots.length - 1, 0));
    for (const s of slots) {
      const k2 = maxM > 0 ? s.m / maxM : 0;
      s.start = spread * Math.pow(k2, 0.85) + Math.random() * F.jitter;
      if (s.old && s.target && !s.cover) s.start += 0.03;
      if (s.target && s.target.panel) s.start = Math.random() * F.jitter;
    }
    const first = Math.min(...slots.map((s) => s.start));
    const ghosts = slots.length <= F.ghostMax;
    const g = F.grab, mv = F.move, rv = F.reveal;
    let end = 0;

    for (const s of slots) {
      const t0 = s.start - first;
      const from = casClamp(s.old), to = casClamp(s.target);
      const lookA = savCasLook(s.old || s.target, surface), lookB = savCasLook(s.target || s.old, surface);
      const sameCol = lookA.col === lookB.col;
      const base = to || from;
      const dur = to ? g + mv + rv : g + mv;
      end = Math.max(end, t0 + dur);
      const at = (sec) => sec * 1000;

      const old = s.old;
      if (old && old.copy && !old.taken) {
        old.taken = true;
        const c = old.copy;
        const r = old.rect, v = old.view;
        c.style.position = "absolute";
        c.style.left = r.x - v.x + "px"; c.style.top = r.y - v.y + "px";
        c.style.width = r.w + "px"; c.style.height = r.h + "px";
        c.style.boxSizing = "border-box"; c.style.transformOrigin = "50% 50%";
        clipFor(oldClips, copyLayer, v).appendChild(c);
        job.anims.push(c.animate(
          [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0.96)" }],
          { delay: at(t0), duration: at(g), easing: "cubic-bezier(.5,1,.89,1)", fill: "both" }
        ));
      }

      let ax = 0, ay = 0, len = 0;
      if (from && to) ({ ax, ay, len } = casArc(from, to));
      const path = (e) => {
        const r = casMix(from, to, e), b = Math.sin(Math.PI * e);
        r.x += ax * b; r.y += ay * b;
        return casGrow(r, (1 + F.lift * b) * (1 - F.press * (1 - e)));
      };
      const bw = Math.max(1, (to || from).w), bh = Math.max(1, (to || from).h);
      const tf = SAV_CAS_T
        ? (r) => ({ transform: "translate3d(" + r.x.toFixed(2) + "px," + r.y.toFixed(2) + "px,0) scale(" + (Math.max(0, r.w) / bw).toFixed(4) + "," + (Math.max(0, r.h) / bh).toFixed(4) + ")" })
        : (r) => ({ left: r.x.toFixed(2) + "px", top: r.y.toFixed(2) + "px", width: Math.max(0, r.w).toFixed(2) + "px", height: Math.max(0, r.h).toFixed(2) + "px" });

      const N = Math.max(24, Math.round(dur * 60));
      const pk = [], ek = [], rk = [], sk = [], bk = [];
      for (let i = 0; i <= N; i++) {
        const t = (i / N) * dur;
        const pg = E.c01(t / g), pm = E.c01((t - g) / mv), pr = E.c01((t - g - mv) / rv);
        const fill = E.outCubic(pg);
        let r;
        if (from && to) {
          if (t < g) r = casGrow(from, 1 - F.press * fill);
          else if (pm < 1) r = path(E.inOutQuart(pm));
          else r = casGrow(to, 1 - F.land * Math.sin(Math.PI * E.c01(pr / 0.45)));
        } else if (to) {
          r = casMix(casGrow(to, 0.86), to, E.outBack(E.c01(t / (g + mv))));
        } else {
          r = casGrow(from, 1 - F.press * fill - 0.05 * E.inOutSine(pm));
        }
        let pt, st;
        if (t < g) { pt = 1 - fill; st = 1 - 0.45 * fill; }
        else if (pm < 1) {
          if (to) { pt = 0; st = 0.55 - 0.25 * Math.sin(Math.PI * pm); }
          else { pt = E.inOutSine(pm); st = 0.55 + 0.45 * pm; }
        } else { pt = E.outQuad(E.c01((pr - 0.12) / 0.88)); st = 0.55 + 0.45 * E.outQuad(pr); }
        const off = i / N;
        pk.push(Object.assign({ offset: off, opacity: +(1 - pt).toFixed(3) }, tf(r)));
        ek.push(Object.assign({ offset: off, opacity: +((1 - st) * (1 - 0.75 * (t >= g + mv ? pr : 0))).toFixed(3) }, tf(r)));
        if (from && to) {
          const moving = t >= g && pm < 1;
          sk.push({ offset: off, opacity: moving ? +((1 - pt) * Math.sin(Math.PI * pm)).toFixed(3) : 0, transform: "translateX(" + ((-1 + 2 * E.inOutSine(pm)) * 100).toFixed(2) + "%)" });
          if (!sameCol) bk.push({ offset: off, opacity: t < g ? 0 : pm < 1 ? +E.inOutQuart(pm).toFixed(3) : 1 });
        }
      }
      const timing = { delay: at(t0), duration: at(dur), easing: "linear", fill: "both" };
      const mk = (css, parent) => {
        const d = document.createElement("div");
        d.style.cssText = "position:absolute;left:0;top:0;box-sizing:border-box;" + css;
        (parent || flowLayer).appendChild(d);
        return d;
      };
      const big = (s.target && s.target.panel) || (!s.target && s.old && s.old.panel);

      if (ghosts && from && to && len >= F.ghostMin) {
        const gh = mk("width:" + base.w + "px;height:" + base.h + "px;transform-origin:0 0;border-radius:" + lookA.rad + ";background:" + lookA.col + ";opacity:0;");
        const gk = [];
        for (let i = 0; i <= 24; i++) {
          const pe = i / 24;
          gk.push(Object.assign({ offset: pe, opacity: +(0.3 * Math.sin(Math.PI * pe)).toFixed(3) }, tf(path(E.inOutQuart(pe)))));
        }
        job.anims.push(gh.animate(gk, { delay: at(t0 + g + F.ghostDelay), duration: at(mv), easing: "linear", fill: "both" }));
      }

      const p = mk("width:" + base.w + "px;height:" + base.h + "px;transform-origin:0 0;border-radius:" + lookA.rad + ";background:" + lookA.col + ";opacity:0;overflow:hidden;will-change:transform,opacity;" + (big ? "z-index:0;" : "z-index:1;"));
      job.anims.push(p.animate(pk, timing));
      if (bk.length) {
        const pb = mk("inset:0;width:100%;height:100%;background:" + lookB.col + ";opacity:0;", p);
        job.anims.push(pb.animate(bk, timing));
      }
      if (sk.length) {
        const sh = mk("inset:0;width:100%;height:100%;opacity:0;background:linear-gradient(112deg,rgba(255,255,255,0) 38%,rgba(255,255,255,.14) 50%,rgba(255,255,255,0) 62%);", p);
        job.anims.push(sh.animate(sk, timing));
      }
      const edge = mk("width:" + base.w + "px;height:" + base.h + "px;border:1px solid " + accent + ";border-radius:" + lookA.rad + ";opacity:0;" + (SAV_CAS_T ? "transform-origin:0 0;will-change:transform,opacity;" : "") + (big ? "z-index:0;" : "z-index:2;"));
      job.anims.push(edge.animate(ek, timing));

      if (s.cover && s.target) {
        const tgt = s.target;
        const re = { delay: at(t0 + g + mv), duration: at(rv * 0.85), easing: "cubic-bezier(0.33,1,0.68,1)", fill: "both" };
        const rise = F.rise * dirSign;
        if (savCasHeavy(tgt.el)) {
          const el = tgt.el;
          el.__savCasVis = el.style.visibility;
          el.style.visibility = "visible";
          job.shown.push(el);
          job.anims.push(el.animate([{ opacity: 0, transform: "translateY(" + rise + "px)" }, { opacity: 1, transform: "translateY(0)" }], re));
        } else {
          const c = tgt.el.cloneNode(true);
          const r = tgt.rect, v = tgt.view;
          c.style.cssText += ";position:absolute;margin:0;left:" + (r.x - v.x) + "px;top:" + (r.y - v.y) + "px;width:" + r.w + "px;height:" + r.h + "px;box-sizing:border-box;visibility:visible;opacity:0;";
          clipFor(newClips, revealLayer, v).appendChild(c);
          job.anims.push(c.animate([{ opacity: 0, transform: "translateY(" + rise + "px)" }, { opacity: 1, transform: "translateY(0)" }], re));
        }
      }
    }
    job.timer = setTimeout(() => { if (savCasJob === job) savCasFinish(); }, end * 1000 + 60);
  }

  window.__savTabs = {
    panel: () => savCasPanel(), collect: (p) => savCasCollect(p), snapshot: () => savCasSnapshot(),
    look: (b, f) => savCasLook(b, f), buttons: () => savTabButtons(), applyNow: () => savCasApplyNow(), finish: () => savCasFinish(),
    refreshIndicator: () => { const a = savTabButtons().find((b) => b.getAttribute("data-state") === "active"); if (a) savPlaceIndicator(a, true, false); },
  };

  function savCasInstall(root) {
    if (!root || root.__savCas) return;
    root.__savCas = true;
    const begin = (tab) => {
      if (!tab || tab.getAttribute("data-state") === "active") return;
      const list = savMainTabList();
      if (!list || !list.contains(tab)) return;
      const style = savSwapStyle();
      const fx = window.__savFx;
      const other = !!(fx && fx.swaps.has(style));
      if (style !== "Cascade Flow" && !other) return;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      if (other) fx.finish();
      savCasFinish();
      const snap = savCasSnapshot();
      if (!snap) return;
      savCasSnap = snap;
      let frames = 0;
      const poll = () => {
        if (savCasSnap !== snap) return;
        const act = savTabButtons().find((b) => b.getAttribute("data-state") === "active");
        const name = act ? act.getAttribute("title") || "" : "";
        if (name && name !== snap.tab) {
          savCasSnap = null;
          if (other) {
            const sorted = [...savTabButtons()].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
            const fi = sorted.findIndex((b) => (b.getAttribute("title") || "") === snap.tab);
            const dir = sorted.indexOf(act) > fi ? 1 : -1;
            try { fx.swap(style, snap, dir); } catch (e) { console.warn("swap", e); fx.finish(); }
            return;
          }
          try { savCasRun(snap); } catch (e) { savCasFinish(); }
          return;
        }
        if (++frames < 90) requestAnimationFrame(poll); else savCasSnap = null;
      };
      requestAnimationFrame(poll);
    };
    root.addEventListener("mousedown", (e) => {
      if (e.button !== 0 || !(e.isTrusted || window.__savCasTest)) return;
      begin(e.target && e.target.closest && e.target.closest('[role="tab"]'));
    }, true);
    root.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      begin(e.target && e.target.closest && e.target.closest('[role="tab"]'));
    }, true);
  }

  function injectSmoothTabs() {
    const btns = savTabButtons();
    if (!btns.length) return;
    const active = btns.find((b) => b.getAttribute("data-state") === "active");
    const name = active ? (active.getAttribute("title") || "") : "";
    const on = savSmoothOn();
    const changed = !!(savSmoothInit && name && name !== savLastTab);
    if (on) {
      if (changed) {
        const fromBtn = btns.find((b) => (b.getAttribute("title") || "") === savLastTab);
        const toBtn = active;
        const sorted = [...btns].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
        const fi = fromBtn ? sorted.indexOf(fromBtn) : -1;
        const ti = toBtn ? sorted.indexOf(toBtn) : -1;
        const dir = fi >= 0 && ti >= 0 ? (ti >= fi ? -1 : 1) : -1;

        const root = (widget && widget.shadowRoot) || widgetRoot;
        const panel = root && root.querySelector('[role="tabpanel"][data-state="active"]');
        const swapSt = savSwapStyle();
        if (panel && panel.animate && (swapSt === "Smooth Tab Swap" || !window.__savFx && swapSt !== "Cascade Flow")) {
          panel.style.willChange = "transform";
          const anim = panel.animate(
            [
              { transform: "translate3d(0, " + (dir * 24) + "px, 0)" },
              { transform: "translate3d(0, 0, 0)" },
            ],
            { duration: 420, easing: "cubic-bezier(0.25, 1, 0.5, 1)", composite: "replace" }
          );
          anim.onfinish = () => { panel.style.willChange = ""; };
          anim.oncancel = () => { panel.style.willChange = ""; };
        }

        for (const a of savWobbles) a.cancel();
        savWobbles = [];

        if (window.__savFx) {
          const mids = [];
          if (fi >= 0 && ti >= 0) { const step = ti > fi ? 1 : -1; for (let i = fi + step; i !== ti; i += step) mids.push(sorted[i]); }
          try { window.__savFx.bounce(active, mids, ti > fi ? 1 : -1, false); } catch (e) {}
        } else if (fi >= 0 && ti >= 0 && Math.abs(ti - fi) > 1) {
          const step = ti > fi ? 1 : -1;
          const mids = [];
          for (let i = fi + step; i !== ti; i += step) mids.push(sorted[i]);
          const n = mids.length;
          mids.forEach((b, idx) => {
            const ic = b.querySelector("svg,img");
            if (!ic) return;
            const u = (idx + 1) / (n + 1);
            const delay = Math.pow(u, 0.84) * 0.3 + (Math.random() - 0.5) * 0.02;
            const sign = Math.random() > 0.5 ? 1 : -1;
            const a = ic.animate(
              [
                { transform: "rotate(0deg) scale(1)" },
                { transform: "rotate(" + (sign * 7) + "deg) scale(0.86)", offset: 0.35 },
                { transform: "rotate(" + (-sign * 3) + "deg) scale(1.06)", offset: 0.7 },
                { transform: "rotate(0deg) scale(1)" },
              ],
              { duration: 400, delay: Math.max(0, delay) * 1000, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" }
            );
            savWobbles.push(a);
          });
        }

        const ic = window.__savFx ? null : active.querySelector("svg,img");
        if (ic && ic.animate) {
          const sign = Math.random() > 0.5 ? 1 : -1;
          ic.animate(
            [
              { transform: "scale(0.5) rotate(" + (sign * 18) + "deg)" },
              { transform: "scale(1.08) rotate(" + (-sign * 4) + "deg)", offset: 0.65 },
              { transform: "scale(1) rotate(0deg)" },
            ],
            { duration: 560, easing: "cubic-bezier(0.22, 1.4, 0.36, 1)" }
          );
        }
      }
    }
    if (name) savLastTab = name;
    savSmoothInit = true;
    const ind = savTabIndicator;
    const indHidden = !ind || !ind.isConnected || getComputedStyle(ind).opacity === "0";
    if (!on || changed || indHidden) savPlaceIndicator(active, on, changed);
    else if (active && !savIndAnim) {
      if (ind.offsetTop !== active.offsetTop || ind.offsetLeft !== active.offsetLeft ||
          ind.offsetHeight !== active.offsetHeight || ind.offsetWidth !== active.offsetWidth) {
        savPlaceIndicator(active, true, false);
      }
    }
  }

  let SAV_XMAS = false;
  let savXmasSync = false;

  function savXmasRow() {
    const root = (widget && widget.shadowRoot) || widgetRoot;
    if (!root) return null;
    const labels = [...root.querySelectorAll("div,span")].filter(
      (e) => e.children.length === 0 && e.textContent.trim() === "v5.649 Christmas Edition"
    );
    const lbl = labels.find((e) => e.getClientRects().length > 0);
    if (!lbl) return null;
    return lbl.closest('div[class*="h-[18px]"]') || lbl.parentElement;
  }

  function savReadXmas() {
    const row = savXmasRow();
    if (!row) return null;
    const tick = row.querySelector("svg.lucide-check");
    if (!tick) return null;
    return parseFloat(tick.style.opacity || getComputedStyle(tick).opacity || "1") > 0.5;
  }

  function applyXmasSection() {
    const root = (widget && widget.shadowRoot) || widgetRoot;
    if (!root) return;
    const names = [
      "Christmas Section", "Track Progress", "Play", "Previous", "Next", "Music Volume",
      "Loop", "Tracks to Loop", "Music List", "Music Name", "Music ID / Link",
      "Save Music", "Delete Music", "Christmas Tweaks",
    ];
    for (const name of names) {
      const labels = [...root.querySelectorAll("div,span")].filter((e) => {
        if (e.children.length !== 0) return false;
        const t = e.textContent.trim();
        return t === name || t.startsWith(name + ":");
      });
      for (const lbl of labels) {
        let content = lbl;
        for (let i = 0; i < 8 && content; i++) {
          const cls = String(content.className || "");
          if (cls.includes("flex-col") && cls.includes("p-[7px]")) break;
          content = content.parentElement;
        }
        if (!content || !(content.textContent || "").includes("Christmas Tweaks")) continue;
        let child = lbl;
        while (child.parentElement && child.parentElement !== content) child = child.parentElement;
        if (name === "Christmas Section") {
          child.style.display = "none";
          continue;
        }
        child.style.display = SAV_XMAS ? "" : "none";
        if (name === "Previous" || name === "Next") {
          content.classList.add("sav-xmas-rowwrap");
          child.classList.add("sav-xmas-half");
        }
        const prev = child.previousElementSibling;
        if (prev && !(prev.classList && prev.classList.contains("home-art")) && !(prev.textContent || "").trim()) prev.style.display = SAV_XMAS ? "" : "none";
      }
    }
  }

  function injectXmas() {
    const row = savXmasRow();
    if (row) {
      if (row.dataset.savXmasObs !== "1") {
        row.dataset.savXmasObs = "1";
        new MutationObserver(() => {
          setTimeout(() => {
            const state = savReadXmas();
            if (state === null) return;
            SAV_XMAS = state;
            applyXmasSection();
          }, 0);
        }).observe(row, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class"] });
      }
      const state = savReadXmas();
      if (state !== null && state !== SAV_XMAS && !savXmasSync) {
        savXmasSync = true;
        const r = row.getBoundingClientRect();
        for (const t of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
          row.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, clientX: r.x + 8, clientY: r.y + 8, button: 0 }));
        }
        setTimeout(() => { savXmasSync = false; }, 450);
      }
    }
    applyXmasSection();
  }

  function injectProtectionCards() {
    const root = (widget && widget.shadowRoot) || widgetRoot;
    if (!root) return;

    const defHdr = [...root.querySelectorAll("div")].find(
      (d) => String(d.className || "").includes("p-[6px]") && (d.innerText || "").trim().startsWith("Defence Functions")
    );
    if (defHdr) {
      const group = defHdr.parentElement;
      const cfg = [...group.querySelectorAll("button")].find((b) => b.textContent.trim() === "Config");
      const tabbox = cfg && cfg.closest('div[class*="bg-[var(--background-color)]"][class*="border"]');
      const content = tabbox && tabbox.children[1];
      if (content) {
        const cfgActive = cfg && !String(cfg.className || "").includes("border-b-[var(--outline-color)]");
        if (cfgActive) decorateConfigCards(content);
        else undecorateConfigCards(content);
      }
    }

    const miscHdr = [...root.querySelectorAll("div")].find(
      (d) => String(d.className || "").includes("p-[6px]") && (d.innerText || "").trim().startsWith("Miscellaneous Defence")
    );
    if (miscHdr) {
      const body = miscHdr.parentElement && miscHdr.parentElement.children[1];
      if (body) {
        for (const ch of [...body.children]) {
          if (ch.classList && ch.classList.contains("sav-dcards")) ch.remove();
        }
        decorateMiscDefence(body);
      }
    }
  }

  const SAV_METHOD_CONFLICTS = {
    Kick: ["Bring", "Lock"],
    Bring: ["Kick", "Lock", "Void", "Kill"],
    Void: ["Bring", "Kill"],
    Kill: ["Bring", "Void"],
    Lock: ["Kick", "Bring"],
  };

  function injectTargetMethods() {
    const root = (widget && widget.shadowRoot) || widgetRoot;
    if (!root) return;
    const header = [...root.querySelectorAll("div")].find(
      (d) => String(d.className || "").includes("p-[6px]") && ((d.textContent || "").trim().startsWith("Methods") || (d.textContent || "").trim().startsWith("Actions"))
    );
    if (!header) return;
    const group = header.parentElement;
    const content = group && group.children[1];
    if (!group || !content) return;

    for (const d of content.querySelectorAll("div")) {
      const st = d.getAttribute("style") || "";
      if (/height:\s*(66\.012|42\.013|27\.011|66\.023)px/.test(st)) d.style.display = "none";
    }

    const realRow = (label) => {
      const rows = [...group.querySelectorAll('div[class*="h-[18px]"]')].filter(
        (r) => !r.closest(".sav-tcard") && r.querySelector("button")
      );
      return rows.find((r) =>
        [...r.querySelectorAll("span,div,p")].some(
          (e) => e.children.length === 0 && e.textContent.trim() === label
        )
      );
    };
    const isBlob = !!realRow("Remove Gucci");
    const storeKey = isBlob ? "Blobman" : "Target";
    const savedState = SAV_METHODS[storeKey] || {};
    const actionLabels = isBlob
      ? ["Corruption", "Kick", "Remove Gucci", "Kill", "Lock", "Bring"]
      : ["Corruption", "Kick", "Void", "Kill", "Bring", "Lock"];
    const removeLabels = isBlob ? [] : ["Gucci", "Holdables", "Invisibility", "Seatables"];
    const tabNames = isBlob ? ["Kick", "Bring", "Lock"] : ["Bring", "Kick", "Lock", "Gucci", "Holdables"];
    const ALL = [...actionLabels, ...removeLabels];
    for (const l of ALL) {
      const r = realRow(l);
      if (r) r.style.display = "none";
    }

    let actions = group.querySelector(".sav-tcard-actions");
    let remove = group.querySelector(".sav-tcard-remove");
    if (!actions) {
      const make = (cls, title, icon) => {
        const card = document.createElement("div");
        card.className = "sav-tcard " + cls;
        const head = document.createElement("div");
        head.className = "sav-tcard-head";
        head.appendChild(savSvg(icon, 14));
        const sp = document.createElement("span");
        sp.textContent = title;
        head.appendChild(sp);
        const grid = document.createElement("div");
        grid.className = "sav-tcard-grid";
        card.append(head, grid);
        return card;
      };
      actions = make("sav-tcard-actions", "Actions", SAV_ICON.zap);
      remove = make("sav-tcard-remove", "Remove", SAV_ICON.userx);
    }
    if (content.firstChild !== actions) {
      content.insertBefore(remove, content.firstChild);
      content.insertBefore(actions, content.firstChild);
    }

    const aGrid = actions.querySelector(".sav-tcard-grid");
    const rGrid = remove.querySelector(".sav-tcard-grid");
    if (aGrid.dataset.built !== "1") {
      aGrid.dataset.built = "1";
      rGrid.dataset.built = "1";
      const build = (label, grid) => {
        const row = document.createElement("div");
        row.className = "sav-mrow";
        row.dataset.label = label;
        if (label === "Corruption") {
          row.title = "Enable Corrupt Blobman from Player Tab [Additional Blobman functions. Using this will bypass any Anti-Grab, including Gucci.]";
        }
        row.dataset.on = savedState[label] ? "1" : "0";
        const cb = document.createElement("span");
        cb.className = "sav-mcb";
        if (SAV_LUCIDE.check) {
          const tick = savSvg(SAV_LUCIDE.check, 14);
          tick.setAttribute("stroke-width", "3");
          tick.style.opacity = "0";
          cb.appendChild(tick);
        }
        const ic = SAV_ROW_ICON[label] && SAV_LUCIDE[SAV_ROW_ICON[label]] ? savSvg(SAV_LUCIDE[SAV_ROW_ICON[label]], 14) : null;
        const tx = document.createElement("span");
        tx.className = "sav-mtx";
        tx.textContent = label;
        row.append(cb);
        row.append(tx);
        row.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          const on = row.dataset.on !== "1";
          row.dataset.on = on ? "1" : "0";
          SAV_METHODS[storeKey] = SAV_METHODS[storeKey] || {};
          SAV_METHODS[storeKey][label] = on;
          if (on && label !== "Corruption") {
            const blockers = SAV_METHOD_CONFLICTS[label] || [];
            for (const other of [...aGrid.children, ...rGrid.children]) {
              if (other === row) continue;
              if (!blockers.includes(other.dataset.label)) continue;
              if (other.dataset.on === "1") {
                other.dataset.on = "0";
                other.classList.remove("on");
                SAV_METHODS[storeKey][other.dataset.label] = false;
              }
            }
          }
          row.classList.toggle("on", on);
          scheduleApply();
        });
        grid.appendChild(row);
      };
      actionLabels.forEach((l) => build(l, aGrid));
      removeLabels.forEach((l) => build(l, rGrid));
      if (!removeLabels.length) remove.style.display = "none";
    }

    for (const row of [...aGrid.children, ...rGrid.children]) {
      const on = row.dataset.on === "1";
      row.classList.toggle("on", on);
      const cb = row.querySelector(".sav-mcb");
      if (cb) {
        const tick = cb.querySelector("svg");
        if (tick) tick.style.opacity = on ? "1" : "0";
      }
    }

    const localRow = (label) => [...aGrid.children, ...rGrid.children].find((r) => r.dataset.label === label);
    const isOn = (label) => {
      const r = localRow(label);
      return !!r && r.dataset.on === "1";
    };
    const names = tabNames;
    const anyChecked = names.some(isOn);
    const tabOf = (n) => [...group.querySelectorAll("button")].find((b) => b.textContent.trim() === n);

    if (isBlob) {
      for (const [seg, lab] of [["Kick Settings", "Kick"], ["Bring Settings", "Bring"], ["Lock Settings", "Lock"]]) {
        const el = group.querySelector('.sav-seg[data-seg="' + seg + '"]');
        if (el) el.style.display = isOn(lab) ? "" : "none";
      }
      const segs = [...content.querySelectorAll(":scope > .sav-seg")];
      if (segs.length) {
        let bh = content.querySelector(":scope > .sav-settings-hdr");
        if (!bh) {
          bh = document.createElement("div");
          bh.className = "sav-settings-hdr";
          if (SAV_LUCIDE["sliders-horizontal"]) {
            const icon = savSvg(SAV_LUCIDE["sliders-horizontal"], 18);
            icon.style.color = "var(--accent-color)";
            bh.appendChild(icon);
          }
          const sp = document.createElement("span");
          sp.textContent = "Settings";
          bh.appendChild(sp);
        }
        if (bh.nextElementSibling !== segs[0]) content.insertBefore(bh, segs[0]);
        bh.style.display = segs.some((x) => x.style.display !== "none") ? "flex" : "none";
      }
      for (const child of [...content.children]) {
        if (child === actions || child === remove) continue;
        if (child.classList && (child.classList.contains("sav-seg") || child.classList.contains("sav-settings-hdr"))) continue;
        child.style.display = "none";
      }
    }

    let box = null;
    const tb = tabOf("Bring");
    if (tb) {
      let el = tb.parentElement;
      while (el && el !== group) {
        const cls = String(el.className || "");
        if (cls.includes("bg-[var(--background-color)]") && cls.includes("border")) {
          box = el;
          break;
        }
        el = el.parentElement;
      }
    }

    if (box && box.parentElement) {
      let hdr = group.querySelector(".sav-settings-hdr");
      if (!hdr) {
        hdr = document.createElement("div");
        hdr.className = "sav-settings-hdr";
        if (SAV_LUCIDE["sliders-horizontal"]) {
          const icon = savSvg(SAV_LUCIDE["sliders-horizontal"], 18);
          icon.style.color = "var(--accent-color)";
          hdr.appendChild(icon);
        }
        const sp = document.createElement("span");
        sp.textContent = "Settings";
        hdr.appendChild(sp);
      }
      if (hdr.parentElement !== box.parentElement || hdr.nextElementSibling !== box) {
        box.parentElement.insertBefore(hdr, box);
      }
      hdr.style.display = anyChecked ? "flex" : "none";
      box.style.display = anyChecked ? "" : "none";

      for (const child of [...box.parentElement.children]) {
        if (child === actions || child === remove || child === hdr || child === box) continue;
        child.style.display = "none";
      }
    }

    for (const name of names) {
      const btn = tabOf(name);
      if (btn) btn.style.display = isOn(name) ? "" : "none";
    }
    const mTabs = [...group.querySelectorAll("button")].filter((b) => names.includes(b.textContent.trim()));
    const activeTab = mTabs.find((b) => String(b.className).includes("border-b-transparent"));
    if (anyChecked && (!activeTab || activeTab.style.display === "none")) {
      const first = mTabs.find((b) => b.style.display !== "none");
      if (first) {
        const rr = first.getBoundingClientRect();
        for (const ty of ["mousedown", "mouseup", "click"]) {
          first.dispatchEvent(new MouseEvent(ty, { bubbles: true, cancelable: true, clientX: rr.x + 5, clientY: rr.y + 5, button: 0 }));
        }
      }
    }
  }

  function savFindLabel(label) {
    const root = (widget && widget.shadowRoot) || widgetRoot;
    if (!root) return null;
    const all = [...root.querySelectorAll("div,span")].filter(
      (e) => e.children.length === 0 && e.textContent.trim() === label
    );
    return all.find((e) => e.getClientRects().length > 0) || all[0] || null;
  }

  function savDropdownValue(label) {
    const lbl = savFindLabel(label);
    if (!lbl || !lbl.parentElement) return null;
    const btn = lbl.parentElement.querySelector("button");
    return btn ? btn.textContent.trim() : null;
  }

  function savSetVisible(label, show) {
    const lbl = savFindLabel(label);
    if (!lbl) return;
    let root = lbl.closest("button");
    if (!root) root = lbl.closest('div[class*="h-[18px]"]');
    if (!root) {
      let el = lbl.parentElement;
      let best = el;
      for (let i = 0; i < 3 && el && el.parentElement; i++) {
        if (el.querySelector("input,textarea,button")) { best = el; break; }
        el = el.parentElement;
      }
      root = best;
      if (root && root.getBoundingClientRect().height > 120) root = lbl.parentElement;
    }
    if (root) root.style.display = show ? "" : "none";
  }

  function applyMorphControl() {
    const val = savDropdownValue("Control");
    if (!val) return;
    savSetVisible("Player", val === "Follow Player");
    const custom = val === "Custom Offset";
    for (const l of ["Custom Offset", "Set Current Position", "Roam Around", "Roam Distance", "Roam Speed"]) {
      savSetVisible(l, custom);
    }
    const drive = val === "Drive";
    for (const l of ["Jump", "Up Key", "Left Key", "Right Key", "Down Key"]) {
      savSetVisible(l, drive);
    }
  }

  function applyBringConditionals() {
    const root = (widget && widget.shadowRoot) || widgetRoot;
    const val = savDropdownValue("Bring Center");
    if (!root || !val) return;
    savSetVisible("Center Player", val === "Player");

    const showCustom = val === "Custom Offset";
    savSetVisible("Custom Center Offset", showCustom);
    const inp = [...root.querySelectorAll("input")].find((i) => i.placeholder === "Enter X Y Z Offset");
    if (inp) {
      let box = inp.parentElement;
      if (box && box.parentElement && inp.closest("div") !== box) box = box.parentElement;
      box.style.display = showCustom ? "" : "none";
    }
    const btn = [...root.querySelectorAll("button")].find((b) => b.textContent.trim() === "Set Current Position");
    if (btn) btn.style.display = showCustom ? "" : "none";
  }

  function injectControlPanel() {
    const root = (widget && widget.shadowRoot) || widgetRoot;
    if (!root) return;
    const ctlLabel = savFindLabel("Control");
    if (!ctlLabel) return;
    let panel = ctlLabel.parentElement;
    while (panel && !String(panel.className || "").includes("p-[7px]")) panel = panel.parentElement;
    if (!panel) return;
    if (panel.querySelector(".sav-ctl")) return;

    for (const l of ["Control", "Player", "Custom Offset", "Set Current Position", "Roam Around",
                     "Roam Distance", "Roam Speed", "Jump", "Up Key", "Left Key", "Right Key", "Down Key"]) {
      savSetVisible(l, false);
    }

    const wrap = document.createElement("div");
    wrap.className = "sav-ctl";
    wrap.style.cssText = "display:flex;flex-direction:column;gap:8px;";

    const label = (t) => {
      const d = document.createElement("div");
      d.textContent = t;
      d.style.cssText = "font-size:14px;color:#fff;margin-bottom:-4px;";
      return d;
    };

    const control = document.createElement("select");
    control.style.cssText = "width:100%;height:21px;background:#1c1d20;border:1px solid #2d3036;border-radius:3px;color:#fff;font-size:14px;padding:0 4px;";
    for (const o of ["Follow Player", "Custom Offset", "Mouse", "Drive"]) {
      const op = document.createElement("option");
      op.value = op.textContent = o;
      control.appendChild(op);
    }
    wrap.append(label("Control"), control);

    const playerBox = document.createElement("div");
    playerBox.style.cssText = "display:flex;flex-direction:column;gap:4px;";
    const player = document.createElement("select");
    player.style.cssText = control.style.cssText;
    for (const o of ["Roblox", "Player1", "Player2"]) {
      const op = document.createElement("option");
      op.value = op.textContent = o;
      player.appendChild(op);
    }
    playerBox.append(label("Player"), player);

    const customBox = document.createElement("div");
    customBox.style.cssText = "display:none;flex-direction:column;gap:6px;";
    const off = document.createElement("input");
    off.value = "0 0 0";
    off.placeholder = "Enter X Y Z";
    off.style.cssText = "width:100%;height:24px;background:#1c1d20;border:1px solid #2d3036;border-radius:3px;color:#fff;font-size:14px;padding:0 6px;";
    const setpos = document.createElement("button");
    setpos.textContent = "Set Current Position";
    setpos.style.cssText = "height:24px;background:#1c1d20;border:1px solid #2d3036;border-radius:3px;color:#fff;font-size:14px;";
    const roam = document.createElement("label");
    roam.style.cssText = "display:flex;align-items:center;gap:8px;font-size:14px;color:#fff;";
    const roamCb = document.createElement("input");
    roamCb.type = "checkbox";
    roam.append(roamCb, document.createTextNode("Roam Around"));
    const roamDist = document.createElement("input");
    roamDist.type = "range"; roamDist.min = "5"; roamDist.max = "100"; roamDist.value = "30";
    roamDist.style.display = "none";
    const roamSpd = document.createElement("input");
    roamSpd.type = "range"; roamSpd.min = "1"; roamSpd.max = "10"; roamSpd.value = "1";
    roamSpd.style.display = "none";
    customBox.append(label("Custom Offset"), off, setpos, roam, roamDist, roamSpd);

    const driveBox = document.createElement("div");
    driveBox.style.cssText = "display:none;flex-direction:column;gap:4px;";
    for (const t of ["Jump", "Up Key", "Left Key", "Right Key", "Down Key"]) {
      const b = document.createElement("button");
      b.textContent = t;
      b.style.cssText = "height:24px;background:#1c1d20;border:1px solid #2d3036;border-radius:3px;color:#fff;font-size:14px;";
      driveBox.appendChild(b);
    }

    wrap.append(playerBox, customBox, driveBox);
    panel.insertBefore(wrap, panel.firstChild);

    const render = () => {
      const v = control.value;
      playerBox.style.display = v === "Follow Player" ? "flex" : "none";
      customBox.style.display = v === "Custom Offset" ? "flex" : "none";
      driveBox.style.display = v === "Drive" ? "flex" : "none";
      roamDist.style.display = roamCb.checked ? "block" : "none";
      roamSpd.style.display = roamCb.checked ? "block" : "none";
    };
    control.addEventListener("change", render);
    roamCb.addEventListener("change", render);
    render();
  }

  function placeHumanizeCard() {
    const root = (widget && widget.shadowRoot) || widgetRoot;
    if (!root) return;
    const pt = [...root.querySelectorAll(".pt-root")].find((r) =>
      (r.textContent || "").trim().startsWith("Feel")
    );
    if (!pt) return;
    const host = pt.parentElement;
    if (!host || host.dataset.savPlaced === "1") return;
    const feel = savFindLabel("Feel");
    if (!feel) return;
    let panel = feel.parentElement;
    while (panel && !String(panel.className || "").includes("p-[7px]")) panel = panel.parentElement;
    if (!panel) return;
    host.dataset.savPlaced = "1";
    host.style.position = "relative";
    host.style.marginTop = "6px";
    panel.appendChild(host);
  }

  let statsTimer = null;
  function animateStats() {
    const root = (widget && widget.shadowRoot) || widgetRoot;
    if (!root) return;
    const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
    for (const el of root.querySelectorAll(".pt-root div")) {
      if (el.children.length) continue;
      const t = (el.textContent || "").trim();
      if (/^\d+ fps$/i.test(t)) {
        el.textContent = `${SAV_FPS} fps`;
      } else if (/^\d+(\.\d+)? ms$/i.test(t)) {
        const prev = parseFloat(t);
        el.textContent = prev < 20 ? `${SAV_FRAME} ms` : `${SAV_PING} ms`;
      } else if (/^\d+m \d+s$/.test(t)) {
        const total = Math.floor((Date.now() - SAV_START) / 1000);
        el.textContent = `${Math.floor(total / 60)}m ${total % 60}s`;
      }
    }
    if (!statsTimer) {
      statsTimer = setInterval(animateStats, 900);
    }
  }

  let scheduled = false;
  function tabButton(name) {
    if (!widgetRoot) return null;
    return [...widgetRoot.querySelectorAll("button")].find((b) => b.textContent.trim() === name);
  }

  function injectTabIcons() {
    if (!widgetRoot) return;

    const wm = tabButton("WM");
    if (wm && !wm.querySelector(".tab-img")) {
      const img = document.createElement("img");
      img.className = "tab-img";
      img.src = "./assets/pt/icon_small.png";
      img.alt = "";
      img.style.cssText = "height:26px;width:auto;object-fit:contain;flex:0 0 auto;margin:-5px 0;";
      wm.insertBefore(img, wm.firstChild);
    }
    if (wm) wm.querySelectorAll("svg").forEach((x) => x.remove());

    const notif = tabButton("Notifies");
    if (notif && !notif.querySelector("svg, .tab-img")) {
      const NS = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "2");
      svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round");
      svg.style.cssText = "width:18px;height:18px;flex:0 0 auto;";
      svg.innerHTML = '<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>';
      notif.insertBefore(svg, notif.firstChild);
    }

    const style = tabButton("Style");
    if (style && !style.querySelector("svg, .tab-img")) {
      const NS = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "2");
      svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round");
      svg.style.cssText = "width:18px;height:18px;flex:0 0 auto;";
      svg.innerHTML =
        '<path d="m10.68 5.499-.996 4.982a.65.65 0 01-1.131.295L5.885 7.663"/><path d="m13.32 5.5.995 4.98a.65.65 0 001.131.296l2.668-3.113"/><path d="M20.428 8.952 17.5 18"/><path d="M4 20a2 2 0 012-2h12a2 2 0 012 2v1a1 1 0 01-1 1H5a1 1 0 01-1-1z"/><path d="M6.5 18 3.571 8.952"/><circle cx="12" cy="4" r="2"/><circle cx="20" cy="7" r="2"/><circle cx="4" cy="7" r="2"/>';
      style.insertBefore(svg, style.firstChild);
    }
  }

  const SIDEBAR_ICONS = {
    Utilities: {
      name: "star-plus",
      path: '<path d="M11.013 18.582 6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16l2.309-4.679a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904L20 11.5" /> <path d="M15 18h6" /> <path d="M18 15v6" />',
    },
    Telekinesis: {
      name: "vector-polygon",
      path: '<path d="m12.828 4.813 5.344 2.375" /> <path d="m15.769 18.153 3.461-8.306" /> <path d="m5.687 14.074 7.625 4.852" /> <path d="M9.772 5.579 5.228 11.42" /> <circle cx="11" cy="4" r="2" /> <circle cx="15" cy="20" r="2" /> <circle cx="20" cy="8" r="2" /> <circle cx="4" cy="13" r="2" />',
    },
  };

  const SAV_TRASH_OFF = '<path d="M10 11v6" /> <path d="M14 11v6" /> <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /> <path d="M3 6h18" /> <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />';
  function injectMissingButtonIcons() {
    if (!widgetRoot) return;
    const labels = new Set(["Delete Custom Preset", "Delete Background", "Delete Sound", "Delete Preset", "Delete Music"]);
    for (const b of widgetRoot.querySelectorAll("button")) {
      const t = (b.innerText || "").trim();
      if (!labels.has(t) || b.querySelector("svg,img")) continue;
      const wrap = b.firstElementChild;
      if (!wrap) continue;
      const textEl = [...wrap.children].find((c) => (c.textContent || "").trim() === t);
      const svg = savSvg(SAV_TRASH_OFF, 14);
      svg.setAttribute("class", "lucide lucide-trash-2 size-3.5 shrink-0 object-contain");
      svg.setAttribute("aria-hidden", "true");
      svg.dataset.savIcon = "trash-2";
      wrap.insertBefore(svg, textEl || wrap.firstChild);
    }
  }

  const SAV_GB_ICONS = {
    "Aim|Aim Assist": { name: "crosshair", path: "<circle cx=\"12\" cy=\"12\" r=\"10\" /> <line x1=\"22\" x2=\"18\" y1=\"12\" y2=\"12\" /> <line x1=\"6\" x2=\"2\" y1=\"12\" y2=\"12\" /> <line x1=\"12\" x2=\"12\" y1=\"6\" y2=\"2\" /> <line x1=\"12\" x2=\"12\" y1=\"22\" y2=\"18\" />" },
    "Aim|Silent Aim": { name: "hat-glasses", path: "<path d=\"M14 18a2 2 0 0 0-4 0\" /> <path d=\"m19 11-2.11-6.657a2 2 0 0 0-2.752-1.148l-1.276.61A2 2 0 0 1 12 4H8.5a2 2 0 0 0-1.925 1.456L5 11\" /> <path d=\"M2 11h20\" /> <circle cx=\"17\" cy=\"18\" r=\"3\" /> <circle cx=\"7\" cy=\"18\" r=\"3\" />" },
    "Aim|Triggerbot": { name: "mouse-left", path: "<path d=\"M12 7.318V10\" /> <path d=\"M5 10v5a7 7 0 0 0 14 0V9c0-3.527-2.608-6.515-6-7\" /> <circle cx=\"7\" cy=\"4\" r=\"2\" />" },
    "AimTrainer|Aim Room": { name: "settings-2", path: "<path d=\"M14 17H5\" /> <path d=\"M19 7h-9\" /> <circle cx=\"17\" cy=\"17\" r=\"3\" /> <circle cx=\"7\" cy=\"7\" r=\"3\" />" },
    "AimTrainer|Map Loader": { name: "map", path: "<path d=\"M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z\" /> <path d=\"M15 5.764v15\" /> <path d=\"M9 3.236v15\" />" },
    "AimTrainer|Target Dummy": { name: "bot", path: "<path d=\"M12 8V4H8\" /> <rect width=\"16\" height=\"12\" x=\"4\" y=\"8\" rx=\"2\" /> <path d=\"M2 14h2\" /> <path d=\"M20 14h2\" /> <path d=\"M15 13v2\" /> <path d=\"M9 13v2\" />" },
    "Blobman|Methods": { name: "sparkles", path: "<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\" /> <path d=\"M20 2v4\" /> <path d=\"M22 4h-4\" /> <circle cx=\"4\" cy=\"20\" r=\"2\" />" },
    "Blobman|Target": { name: "users-round", path: "<path d=\"M18 21a8 8 0 0 0-16 0\" /> <circle cx=\"10\" cy=\"8\" r=\"5\" /> <path d=\"M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3\" />" },
    "Home|Activity": { name: "activity", path: "<path d=\"M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2\" />" },
    "Keybinds|Local Player": { name: "user", path: "<path d=\"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2\" /> <circle cx=\"12\" cy=\"7\" r=\"4\" />" },
    "Keybinds|Miscellaneous": { name: "shapes", path: "<path d=\"M8.3 10a.7.7 0 0 1-.626-1.079L11.4 3a.7.7 0 0 1 1.198-.043L16.3 8.9a.7.7 0 0 1-.572 1.1Z\" /> <rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\" /> <circle cx=\"17.5\" cy=\"17.5\" r=\"3.5\" />" },
    "Keybinds|Mobile Buttons": { name: "tablet", path: "<rect width=\"16\" height=\"20\" x=\"4\" y=\"2\" rx=\"2\" ry=\"2\" /> <line x1=\"12\" x2=\"12.01\" y1=\"18\" y2=\"18\" />" },
    "Keybinds|Other Players": { name: "users", path: "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\" /> <path d=\"M16 3.128a4 4 0 0 1 0 7.744\" /> <path d=\"M22 21v-2a4 4 0 0 0-3-3.87\" /> <circle cx=\"9\" cy=\"7\" r=\"4\" />" },
    "Miscellaneous|Auras": { name: "zap", path: "<path d=\"M15.914 4a1.5 1.5 0 00-2.474-1.561l-9 9A1.5 1.5 0 005.5 14h4.002a.5.5 0 01.471.666L8.086 20a1.5 1.5 0 002.475 1.56l9-9A1.5 1.5 0 0018.5 10h-3.997a.5.5 0 01-.472-.667z\" />" },
    "Miscellaneous|Environment": { name: "house", path: "<path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\" /> <path d=\"M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\" />" },
    "Miscellaneous|Explosions": { name: "flame", path: "<path d=\"M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4\" />" },
    "Miscellaneous|Lag Server": { name: "wifi", path: "<path d=\"M12 20h.01\" /> <path d=\"M2 8.82a15 15 0 0 1 20 0\" /> <path d=\"M5 12.859a10 10 0 0 1 14 0\" /> <path d=\"M8.5 16.429a5 5 0 0 1 7 0\" />" },
    "Miscellaneous|Line & Grabs": { name: "line-squiggle", path: "<path d=\"M7 3.5c5-2 7 2.5 3 4C1.5 10 2 15 5 16c5 2 9-10 14-7s.5 13.5-4 12c-5-2.5.5-11 6-2\" />" },
    "Miscellaneous|Shutdown": { name: "power", path: "<path d=\"M12 2v10\" /> <path d=\"M18.4 6.6a9 9 0 1 1-12.77.04\" />" },
    "Player|Animations": { name: "activity", path: "<path d=\"M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2\" />" },
    "Player|Character": { name: "person-standing", path: "<circle cx=\"12\" cy=\"5\" r=\"1\" /> <path d=\"m9 20 3-6 3 6\" /> <path d=\"m6 8 6 2 6-2\" /> <path d=\"M12 10v4\" />" },
    "Player|Players": { name: "users", path: "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\" /> <path d=\"M16 3.128a4 4 0 0 1 0 7.744\" /> <path d=\"M22 21v-2a4 4 0 0 0-3-3.87\" /> <circle cx=\"9\" cy=\"7\" r=\"4\" />" },
    "Player|Teleporting": { name: "map-pin", path: "<path d=\"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0\" /> <circle cx=\"12\" cy=\"10\" r=\"3\" />" },
    "Player|Values": { name: "sliders-horizontal", path: "<path d=\"M10 5H3\" /> <path d=\"M12 19H3\" /> <path d=\"M14 3v4\" /> <path d=\"M16 17v4\" /> <path d=\"M21 12h-9\" /> <path d=\"M21 19h-5\" /> <path d=\"M21 5h-7\" /> <path d=\"M8 10v4\" /> <path d=\"M8 12H3\" />" },
    "Pose|Presets": { name: "settings", path: "<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\" /> <circle cx=\"12\" cy=\"12\" r=\"3\" />" },
    "Pose|Target": { name: "user", path: "<path d=\"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2\" /> <circle cx=\"12\" cy=\"7\" r=\"4\" />" },
    "Protection|Defence Functions": { name: "shield-check", path: "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\" /> <path d=\"m9 12 2 2 4-4\" />" },
    "Protection|Miscellaneous Defence": { name: "shield-alert", path: "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\" /> <path d=\"M12 8v4\" /> <path d=\"M12 16h.01\" />" },
    "Settings|Background": { name: "image", path: "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" ry=\"2\" /> <circle cx=\"9\" cy=\"9\" r=\"2\" /> <path d=\"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21\" />" },
    "Settings|Interactive Controls": { name: "layout-grid", path: "<rect width=\"7\" height=\"7\" x=\"3\" y=\"3\" rx=\"1\" /> <rect width=\"7\" height=\"7\" x=\"14\" y=\"3\" rx=\"1\" /> <rect width=\"7\" height=\"7\" x=\"14\" y=\"14\" rx=\"1\" /> <rect width=\"7\" height=\"7\" x=\"3\" y=\"14\" rx=\"1\" />" },
    "Settings|Interface": { name: "layout-dashboard", path: "<rect width=\"7\" height=\"9\" x=\"3\" y=\"3\" rx=\"1\" /> <rect width=\"7\" height=\"5\" x=\"14\" y=\"3\" rx=\"1\" /> <rect width=\"7\" height=\"9\" x=\"14\" y=\"12\" rx=\"1\" /> <rect width=\"7\" height=\"5\" x=\"3\" y=\"16\" rx=\"1\" />" },
    "Settings|Notifications": { name: "bell-ring", path: "<path d=\"M10.268 21a2 2 0 0 0 3.464 0\" /> <path d=\"M22 8c0-2.3-.8-4.3-2-6\" /> <path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\" /> <path d=\"M4 2C2.8 3.7 2 5.7 2 8\" />" },
    "Settings|Themes": { name: "paintbrush", path: "<path d=\"m14.622 17.897-10.68-2.913\" /> <path d=\"M18.376 2.622a1 1 0 1 1 3.002 3.002L17.36 9.643a.5.5 0 0 0 0 .707l.944.944a2.41 2.41 0 0 1 0 3.408l-.944.944a.5.5 0 0 1-.707 0L8.354 7.348a.5.5 0 0 1 0-.707l.944-.944a2.41 2.41 0 0 1 3.408 0l.944.944a.5.5 0 0 0 .707 0z\" /> <path d=\"M9 8c-1.804 2.71-3.97 3.46-6.583 3.948a.507.507 0 0 0-.302.819l7.32 8.883a1 1 0 0 0 1.185.204C12.735 20.405 16 16.792 16 15\" />" },
    "Target|Methods": { name: "sparkles", path: "<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\" /> <path d=\"M20 2v4\" /> <path d=\"M22 4h-4\" /> <circle cx=\"4\" cy=\"20\" r=\"2\" />" },
    "Target|Target": { name: "users-round", path: "<path d=\"M18 21a8 8 0 0 0-16 0\" /> <circle cx=\"10\" cy=\"8\" r=\"5\" /> <path d=\"M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3\" />" },
    "Telekinesis|Break Functions": { name: "hammer", path: "<path d=\"m15 12-9.373 9.373a1 1 0 0 1-3.001-3L12 9\" /> <path d=\"m18 15 4-4\" /> <path d=\"m21.5 11.5-1.914-1.914A2 2 0 0 1 19 8.172v-.344a2 2 0 0 0-.586-1.414l-1.657-1.657A6 6 0 0 0 12.516 3H9l1.243 1.243A6 6 0 0 1 12 8.485V10l2 2h1.172a2 2 0 0 1 1.414.586L18.5 14.5\" />" },
    "Telekinesis|Penis": { name: "brush", path: "<path d=\"m11 10 3 3\" /> <path d=\"M6.5 21A3.5 3.5 0 1 0 3 17.5a2.62 2.62 0 0 1-.708 1.792A1 1 0 0 0 3 21z\" /> <path d=\"M9.969 17.031 21.378 5.624a1 1 0 0 0-3.002-3.002L6.967 14.031\" />" },
    "Telekinesis|Piano": { name: "keyboard-music", path: "<rect width=\"20\" height=\"16\" x=\"2\" y=\"4\" rx=\"2\" /> <path d=\"M6 8h4\" /> <path d=\"M14 8h.01\" /> <path d=\"M18 8h.01\" /> <path d=\"M2 12h20\" /> <path d=\"M6 12v4\" /> <path d=\"M10 12v4\" /> <path d=\"M14 12v4\" /> <path d=\"M18 12v4\" />" },
    "Telekinesis|Prop Assembly Telekinesis": { name: "send-to-back", path: "<rect x=\"14\" y=\"14\" width=\"8\" height=\"8\" rx=\"2\" /> <rect x=\"2\" y=\"2\" width=\"8\" height=\"8\" rx=\"2\" /> <path d=\"M7 14v1a2 2 0 0 0 2 2h1\" /> <path d=\"M14 7h1a2 2 0 0 1 2 2v1\" />" },
    "Telekinesis|Toys Telekinesis": { name: "box", path: "<path d=\"M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z\" /> <path d=\"m3.3 7 8.7 5 8.7-5\" /> <path d=\"M12 22V12\" />" },
    "Utilities|Blackhole Kicks": { name: "shell", path: "<path d=\"M14 11a2 2 0 1 1-4 0 4 4 0 0 1 8 0 6 6 0 0 1-12 0 8 8 0 0 1 16 0 10 10 0 1 1-20 0 11.93 11.93 0 0 1 2.42-7.22 2 2 0 1 1 3.16 2.44\" />" },
    "Utilities|Extrasensory Perception": { name: "person-standing", path: "<circle cx=\"12\" cy=\"5\" r=\"1\" /> <path d=\"m9 20 3-6 3 6\" /> <path d=\"m6 8 6 2 6-2\" /> <path d=\"M12 10v4\" />" },
    "Utilities|Game Utilities": { name: "bolt", path: "<path d=\"M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z\" /> <circle cx=\"12\" cy=\"12\" r=\"4\" />" },
    "Utilities|Local Tweaks": { name: "sliders-horizontal", path: "<path d=\"M10 5H3\" /> <path d=\"M12 19H3\" /> <path d=\"M14 3v4\" /> <path d=\"M16 17v4\" /> <path d=\"M21 12h-9\" /> <path d=\"M21 19h-5\" /> <path d=\"M21 5h-7\" /> <path d=\"M8 10v4\" /> <path d=\"M8 12H3\" />" },
    "Utilities|Visual & Audio": { name: "settings-2", path: "<path d=\"M14 17H5\" /> <path d=\"M19 7h-9\" /> <circle cx=\"17\" cy=\"17\" r=\"3\" /> <circle cx=\"7\" cy=\"7\" r=\"3\" />" },
    "Visual|Beach": { name: "tree-palm", path: "<path d=\"M13 8c0-2.76-2.46-5-5.5-5S2 5.24 2 8h2l1-1 1 1h4\" /> <path d=\"M13 7.14A5.82 5.82 0 0 1 16.5 6c3.04 0 5.5 2.24 5.5 5h-3l-1-1-1 1h-3\" /> <path d=\"M5.89 9.71c-2.15 2.15-2.3 5.47-.35 7.43l4.24-4.25.7-.7.71-.71 2.12-2.12c-1.95-1.96-5.27-1.8-7.42.35\" /> <path d=\"M11 15.5c.5 2.5-.17 4.5-1 6.5h4c2-5.5-.5-12-1-14\" />" },
    "Visual|Forest": { name: "tree-pine", path: "<path d=\"m17 14 3 3.3a1 1 0 0 1-.7 1.7H4.7a1 1 0 0 1-.7-1.7L7 14h-.3a1 1 0 0 1-.7-1.7L9 9h-.2A1 1 0 0 1 8 7.3L12 3l4 4.3a1 1 0 0 1-.8 1.7H15l3 3.3a1 1 0 0 1-.7 1.7H17Z\" /> <path d=\"M12 22v-3\" />" },
    "Visual|Jet": { name: "plane", path: "<path d=\"M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z\" />" },
    "Visual|Shader": { name: "sparkles", path: "<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\" /> <path d=\"M20 2v4\" /> <path d=\"M22 4h-4\" /> <circle cx=\"4\" cy=\"20\" r=\"2\" />" },
    "Whitelist|Protection": { name: "shield-user", path: "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\" /> <path d=\"M6.376 18.91a6 6 0 0 1 11.249.003\" /> <circle cx=\"12\" cy=\"11\" r=\"4\" />" },
    "Whitelist|Whitelist": { name: "contact-round", path: "<path d=\"M16 2v2\" /> <path d=\"M17.915 21a6 6 0 10-12 0\" /> <path d=\"M8 2v2\" /> <circle cx=\"12\" cy=\"11\" r=\"4\" /> <rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\" />" },
  };

  function fixHumanizeTabs() {
    if (!widgetRoot) return;
    for (const b of widgetRoot.querySelectorAll("button")) {
      const t = (b.innerText || "").trim();
      if (t !== "Timing" && t !== "Chords" && t !== "Mistakes") continue;
      const sp = b.querySelector("span");
      if (!sp) continue;
      sp.style.fontSize = "14px";
      sp.style.letterSpacing = "0px";
    }
  }

  function injectGroupboxIcons() {
    if (!widgetRoot) return;
    for (const h of widgetRoot.querySelectorAll('div[class*="p-[6px]"]')) {
      const cls = String(h.className || "");
      if (!cls.includes("justify-between") || !cls.includes("select-none")) continue;
      const row = h.firstElementChild;
      if (!row) continue;
      const mine = row.querySelector('[data-sav-gb="1"]');
      const others = [...row.querySelectorAll("svg,img")].filter((x) => x !== mine);
      if (others.length) {
        if (mine) mine.remove();
        continue;
      }
      if (mine) continue;
      const stack = [...row.children].find((c) => c.querySelector && c.querySelector("span"));
      if (!stack) continue;
      const titleSpan = [...stack.querySelectorAll("span")].find((x) => x.children.length === 0 && x.textContent.trim());
      if (!titleSpan) continue;
      const name = titleSpan.textContent.trim();
      let tabName = "";
      const pnl = h.closest('[role="tabpanel"]');
      if (pnl) {
        const m = String(pnl.id || "").match(/content-(.+)$/);
        if (m) tabName = m[1];
      }
      if (name === "Blobman Settings") {
        const img = document.createElement("span");
        img.dataset.savGb = "1";
        img.setAttribute("aria-hidden", "true");
        img.style.cssText = "display:block;width:22px;height:22px;flex:0 0 auto;background:var(--accent-color);" +
          "-webkit-mask:url(./assets/icons/blobman.png) center/contain no-repeat;mask:url(./assets/icons/blobman.png) center/contain no-repeat;";
        row.insertBefore(img, stack);
        continue;
      }
      const def = SAV_GB_ICONS[tabName + "|" + name];
      if (!def) continue;
      const svg = savSvg(def.path, 22);
      svg.setAttribute("class", "lucide lucide-" + def.name + " size-[22px] shrink-0 text-[var(--accent-color)]");
      svg.setAttribute("aria-hidden", "true");
      svg.dataset.savGb = "1";
      row.insertBefore(svg, stack);
    }
  }

  function injectSidebarIcons() {
    if (!widgetRoot) return;
    const NS = "http://www.w3.org/2000/svg";
    const tabs = [...widgetRoot.querySelectorAll('[role="tablist"] [role="tab"]')];
    for (const btn of tabs) {
      const name = (btn.getAttribute("title") || "").trim();
      const def = SIDEBAR_ICONS[name];
      if (!def) continue;
      const old = btn.querySelector("svg, img.sav-tabicon");
      if (old && old.dataset.savIcon === def.name) continue;
      if (old) old.remove();
      const svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "2");
      svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round");
      svg.setAttribute("class", `lucide lucide-${def.name} h-full text-[var(--accent-color)]`);
      svg.setAttribute("aria-hidden", "true");
      svg.dataset.savIcon = def.name;
      svg.innerHTML = def.path;
      btn.insertBefore(svg, btn.firstChild);
    }
    const blob = tabs.find((b) => (b.getAttribute("title") || "").trim() === "Blobman");
    if (blob && !blob.querySelector('.sav-tabicon[data-sav-icon="blobman"]')) {
      blob.querySelectorAll("svg, img.sav-tabicon").forEach((s) => s.remove());
      const ic = document.createElement("span");
      ic.className = "sav-tabicon";
      ic.dataset.savIcon = "blobman";
      ic.setAttribute("aria-hidden", "true");
      ic.style.cssText = "display:block;width:22px;height:22px;flex:0 0 auto;pointer-events:none;background:var(--accent-color);" +
        "-webkit-mask:url(./assets/icons/blobman.png) center/contain no-repeat;mask:url(./assets/icons/blobman.png) center/contain no-repeat;";
      blob.insertBefore(ic, blob.firstChild);
    }
  }

  let homeDone = false;
  let homeTries = 0;
  function forceHome() {
    if (homeDone || !widgetRoot) return;
    const act = widgetRoot.querySelector('[role="tab"][data-state="active"]');
    const nameOf = (b) => (b ? (b.getAttribute("title") || b.textContent || "").trim() : "");
    if (act && nameOf(act) === "Home") {
      homeDone = true;
      return;
    }
    const home = [...widgetRoot.querySelectorAll('[role="tab"]')].find((b) => nameOf(b) === "Home");
    if (!home) return;
    const r = home.getBoundingClientRect();
    for (const type of ["mousedown", "mouseup", "click"]) {
      home.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: r.x + 5, clientY: r.y + 5, button: 0 }));
    }
    homeTries += 1;
    if (homeTries > 12) homeDone = true;
  }

  let savObs = null;
  let savLastApply = 0;
  function savObserve() {
    if (savObs && widgetRoot) savObs.observe(widgetRoot, { childList: true, subtree: true });
  }
  function savCasApplyNow() {
    if (!widgetRoot) return;
    if (savObs) savObs.disconnect();
    try { savApplyAll(); } catch (e) {} finally { savObserve(); }
    savLastApply = Date.now();
  }
  function scheduleApply() {
    if (scheduled) return;
    scheduled = true;
    const wait = Math.max(16, 80 - (Date.now() - savLastApply));
    setTimeout(() => {
      scheduled = false;
      savLastApply = Date.now();
      if (savObs) savObs.disconnect();
      try { savApplyAll(); } finally { savObserve(); }
    }, wait);
  }
  function savApplyAll() {
    {
      injectCustomIcons();
      injectHomeBanner();
      injectHomeTabIcon();
      injectTabIcons();
      injectSidebarIcons();
      injectMissingButtonIcons();
      injectFallbackIcons();
      injectGroupboxIcons();
      fixHumanizeTabs();
      injectHomeArt();
      injectTargetMethods();
      injectProtectionCards();
      injectSmoothTabs();
      injectXmas();
      applyBringConditionals();
      applyMorphControl();
      animateStats();
      applyPassthroughs();
    }
  }

  window.__savApply = scheduleApply;
  window.__savTarget = injectTargetMethods;

  const started = Date.now();
  let styled = false;

  function injectStyle(root) {
    if (styled) return;
    styled = true;
    const style = document.createElement("style");
    style.textContent = `
      .obsidian-widget-root, .obsidian-widget-root * {
        font-family: Inter, "Segoe UI", system-ui, sans-serif !important;
      }
      .obsidian-widget-root img[alt="logo"] { object-fit: contain; }
      .obsidian-widget-root [role="tablist"] { scrollbar-width: none; -ms-overflow-style: none; }
      .obsidian-widget-root [role="tablist"]::-webkit-scrollbar { width: 0 !important; height: 0 !important; display: none !important; }
      .sav-banner { position: absolute; inset: 0; --sav-hi: var(--accent-color); --sav-lo: color-mix(in srgb, var(--accent-color) 30%, var(--main-color)); --sav-mut: color-mix(in srgb, var(--font-color) 50%, var(--background-color)); }
      .sav-amb { position: absolute; inset: 0; pointer-events: none; background-image: linear-gradient(110deg, transparent 33.3%, color-mix(in srgb, var(--accent-color) 6%, transparent) 50%, transparent 66.6%); background-size: 300% 100%; animation: savAmb 14s ease-in-out infinite alternate; }
      .sav-hl { position: absolute; left: 0; top: 0; width: 100%; height: 1px; pointer-events: none; background: linear-gradient(90deg, transparent, rgba(255,255,255,.14), transparent); z-index: 4; }
      .sav-accent-bottom { position: absolute; left: 0; bottom: 0; width: 100%; height: 3px; z-index: 4; background-image: linear-gradient(90deg, var(--sav-hi) 33.3%, var(--sav-lo) 50%, var(--sav-hi) 66.6%); background-size: 300% 100%; animation: savAmb 7s ease-in-out infinite alternate; }
      @keyframes savAmb { from { background-position: 0% 0; } to { background-position: 100% 0; } }
      .sav-ava { position: absolute; left: 10px; top: 50%; margin-top: -33px; width: 66px; height: 66px; display: flex; align-items: center; justify-content: center; border-radius: 50%; overflow: visible; z-index: 5; }
      .sav-ava img { width: 56px; height: 56px; border-radius: 50%; background: var(--main-color); object-fit: cover; }
      .sav-ava::after {
        content: "";
        position: absolute;
        inset: 0;
        border-radius: 50%;
        background: conic-gradient(from 90deg, var(--sav-hi), var(--sav-lo), var(--sav-hi));
        -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px));
        mask: radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 2px));
        animation: savRingSpin 7s linear infinite;
        pointer-events: none;
      }
      @keyframes savRingSpin { to { transform: rotate(360deg); } }
      .sav-txt { position: absolute; left: 86px; right: 242px; top: 6px; z-index: 5; }
      .sav-title { font-size: 18px; line-height: 22px; font-weight: 700; color: var(--font-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .sav-title b, .sav-sub b { color: var(--accent-color); font-weight: 700; }
      .sav-sub { position: absolute; top: 30px; left: 0; right: 0; font-size: 16px; line-height: 18px; color: var(--sav-mut); white-space: pre; overflow: hidden; text-overflow: ellipsis; }
      .sav-row { position: absolute; top: 49px; left: 0; right: 0; display: flex; align-items: center; font-size: 16px; line-height: 22px; color: var(--sav-mut); white-space: nowrap; overflow: hidden; }
      .sav-row .v { color: var(--accent-color); font-weight: 700; font-variant-numeric: tabular-nums; }
      .sav-row .sep { padding: 0 7px; }
      .sav-row.nodate #savDate, .sav-row.nodate #savDate + .sep { display: none; }
      .sav-chips { position: absolute; right: 10px; top: 50%; margin-top: -24px; display: flex; gap: 6px; z-index: 7; }
      .sav-card { position: relative; width: 108px; height: 48px; box-sizing: border-box; background: var(--background-color); border: 1px solid var(--outline-color); border-radius: var(--sav-radius, 3px); overflow: hidden; }
      .sav-card.fps { --tone: color-mix(in srgb, var(--accent-color) 85%, #ffffff); }
      .sav-card.ping { --tone: color-mix(in srgb, var(--accent-color) 80%, var(--main-color)); }
      .sav-val { position: absolute; left: 0; right: 0; top: 3px; height: 24px; line-height: 24px; text-align: center; font-size: 16px; font-weight: 700; color: var(--tone); font-variant-numeric: tabular-nums; }
      .sav-graph { position: absolute; left: 10px; bottom: 6px; display: flex; align-items: flex-end; gap: 2px; height: 13px; }
      .sav-graph span { width: 3px; background: color-mix(in srgb, var(--main-color) var(--k), var(--tone)); border-radius: 1.5px; transition: height .4s ease-out; }
      .sav-narrow .sav-txt { right: 12px; }
      .sav-narrow .sav-title { font-size: 16px; }
      .sav-narrow .sav-ava { top: 44px; }
      .sav-narrow .sav-chips { top: auto; bottom: 10px; margin-top: 0; left: 86px; right: auto; }
      .sav-sec { display: flex; flex-direction: column; gap: 8px; }
      .sav-sec-head { height: 22px; box-sizing: border-box; padding-bottom: 4px; font-size: 13px; font-weight: 700; color: var(--font-color); opacity: .75; border-bottom: 1px solid color-mix(in srgb, var(--outline-color) 60%, transparent); display: flex; align-items: flex-end; }
      .sav-pv { position: relative; width: 100%; box-sizing: border-box; padding: 1px 2px; }
      .sav-pv-card { position: relative; height: 100%; box-sizing: border-box; background: var(--main-color); border: 1px solid var(--outline-color); border-radius: 4px; }
      .sav-pv-top { position: absolute; left: 10px; right: 10px; top: 10px; height: 32px; display: flex; align-items: center; gap: 8px; }
      .sav-pv-av { width: 32px; height: 32px; border-radius: 4px; border: 1px solid var(--outline-color); background: var(--background-color); flex: 0 0 auto; }
      .sav-pv-names { flex: 1; min-width: 0; line-height: 1.15; }
      .sav-pv-dn { font-size: 14px; color: var(--font-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .sav-pv-un { font-size: 12px; color: color-mix(in srgb, var(--font-color) 55%, var(--main-color)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .sav-pv-pill { height: 20px; padding: 0 8px; display: flex; align-items: center; font-size: 12px; color: rgb(80,230,140); background: var(--background-color); border: 1px solid var(--outline-color); border-radius: 4px; flex: 0 0 auto; }
      .sav-pv-vp { position: absolute; left: 6px; right: 6px; top: 52px; height: 180px; background: var(--background-color); border: 1px solid var(--outline-color); border-radius: 4px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
      .sav-pv-vp img { height: 160px; width: auto; } .sav-pv-vp canvas { position: absolute; inset: 0; }
      .sav-pv-dist { position: absolute; left: 50%; top: 206px; transform: translateX(-50%); height: 20px; padding: 0 8px; display: flex; align-items: center; gap: 4px; font-size: 12px; color: var(--font-color); background: var(--main-color); border: 1px solid var(--outline-color); border-radius: 4px; white-space: nowrap; }
      .sav-pv-dist span { color: rgb(135,135,142); }
      .sav-pv-btns { position: absolute; left: 6px; right: 6px; top: 241px; height: 34px; display: flex; gap: 8px; justify-content: center; align-items: center; }
      .sav-pv-btn { flex: 1; height: 30px; display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 14px; color: rgb(190,190,197); background: var(--background-color); border: 1px solid var(--outline-color); border-radius: 4px; }
      .sav-pv-btn svg { color: var(--accent-color); }
      .sav-seg { background: var(--background-color); border: 1px solid var(--outline-color); border-radius: 5px; padding: 8px; display: flex; flex-direction: column; gap: 6px; }
      .sav-seg-head { display: flex; align-items: center; gap: 6px; height: 24px; padding: 0 2px 4px; border-bottom: 1px solid var(--outline-color); box-sizing: border-box; }
      .sav-seg-ic { width: 16px; height: 16px; flex-shrink: 0; color: var(--accent-color); }
      .sav-seg-title { font-size: 14px; font-weight: 700; color: var(--font-color); line-height: 1; }
      .sav-seg-body { display: flex; flex-direction: column; gap: 8px; }
      .sav-seg-body:empty { display: none; }
      .sav-tcard { border: 1px solid var(--outline-color); border-radius: 3px; padding: 6px; margin: 4px 0 6px; }
      .sav-tcard-head { display: flex; align-items: center; gap: 6px; height: 20px; padding: 0 2px 4px; margin-bottom: 6px; border-bottom: 1px solid var(--outline-color); font-size: 14px; font-weight: 600; color: #fff; }
      .sav-tcard-head svg { color: var(--accent-color); }
      .sav-tcard-grid { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1fr); gap: 8px 8px; }
      .sav-tcard-grid > div { min-width: 0; gap: 5px !important; }
      .sav-settings-hdr { align-items: center; gap: 7px; height: 28px; padding: 0 2px 4px; border-bottom: 1px solid var(--outline-color); margin: 2px 0 4px; font-size: 17px; font-weight: 600; color: #fff; }
      .sav-settings-hdr svg { color: var(--accent-color); }
      .sav-mrow { display: flex; align-items: center; gap: 6px; height: 18px; cursor: pointer; user-select: none; }
      .sav-mcb { width: 18px; height: 18px; flex: 0 0 18px; border: 1px solid #2d3036; border-radius: 3px; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; line-height: 1; color: #f1f5f9; background: #1c1d20; }
      .sav-dcards { display: flex; flex-direction: column; gap: 8px; width: 100%; }
      .sav-dcard { background: var(--background-color); border: 1px solid var(--outline-color); border-radius: 6px; overflow: hidden; }
      .sav-grab-card .sav-dhead { background: var(--background-color); border-bottom: 1px solid var(--outline-color); }
      .sav-dhead { display: flex; align-items: center; gap: 6px; padding: 7px 9px; background: var(--main-color); border-bottom: 1px solid var(--outline-color); font-size: 14px; font-weight: 600; color: #fff; }
      .sav-dhead svg { color: var(--accent-color); }
      .sav-dbody { display: flex; flex-direction: column; gap: 7px; padding: 8px; }
      .sav-dprev { display: flex; align-items: center; gap: 10px; padding: 9px; background: var(--main-color); border: 1px solid var(--outline-color); border-radius: 6px; }
      .sav-dprev .ava { width: 38px; height: 38px; border-radius: 50%; overflow: hidden; background: var(--background-color); border: 1px solid var(--outline-color); flex: 0 0 auto; }
      .sav-dprev .ava img { width: 100%; height: 100%; object-fit: cover; }
      .sav-dprev .t b { display: block; font-size: 13px; line-height: 16px; color: #fff; }
      .sav-dprev .t span { display: block; font-size: 11px; line-height: 14px; color: #89898a; }
      .sav-drow { display: flex; align-items: center; gap: 7px; height: 18px; cursor: pointer; }
      .sav-dcb { width: 18px; height: 18px; border: 1px solid var(--outline-color); border-radius: 3px; background: var(--main-color); display: flex; align-items: center; justify-content: center; flex: 0 0 auto; color: #fff; }
      .sav-dcb svg { opacity: 0; }
      .sav-drow.on .sav-dcb svg, .sav-drug.on .sav-dcb svg { opacity: 1; }
      .sav-dtx { font-size: 14px; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .sav-drow:not(.on) .sav-dtx { opacity: .6; }
      .sav-dsel { display: flex; flex-direction: column; gap: 4px; }
      .sav-dlbl { font-size: 14px; color: #fff; line-height: 14px; }
      .sav-dselect { height: 24px; background: var(--main-color); border: 1px solid var(--outline-color); border-radius: 4px; color: #fff; font-size: 13px; padding: 0 4px; outline: none; }
      .sav-dslider { display: flex; flex-direction: column; gap: 3px; }
      .sav-dslider .lab { display: flex; justify-content: space-between; font-size: 12px; color: #c9c9ca; }
      .sav-dslider input[type=range] { width: 100%; accent-color: var(--accent-color); }
      .sav-dgrid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 8px; }
      .sav-drug { display: flex; align-items: center; gap: 6px; height: 18px; cursor: pointer; }
      .sav-drug .sav-dtx { font-size: 13px; }
      .sav-drug:not(.on) .sav-dtx { opacity: .6; }
      .sav-dcolor { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 13px; color: #fff; }
      .sav-dcolor input { width: 38px; height: 20px; border: 1px solid var(--outline-color); background: transparent; padding: 0; }
      .sav-dchead { margin: 8px 0 0; height: 24px; padding: 0 8px; border-radius: 6px 6px 0 0; background: var(--background-color) !important; border: 1px solid var(--outline-color); border-bottom: 1px solid var(--outline-color) !important; }
      .sav-dbody-row { background: var(--background-color); border-left: 1px solid var(--outline-color); border-right: 1px solid var(--outline-color); padding-left: 8px; padding-right: 8px; }
      .sav-dbody-row.first { padding-top: 6px; }
      .sav-dbody-row.last { border-bottom: 1px solid var(--outline-color); border-radius: 0 0 6px 6px; margin-bottom: 8px; padding-bottom: 8px; }
      .sav-xmas-rowwrap { display: flex !important; flex-direction: row !important; flex-wrap: wrap !important; }
      .sav-xmas-rowwrap > * { width: 100%; }
      .sav-xmas-rowwrap > .sav-xmas-half { width: calc(50% - 4px); }
      .sav-tab-indicator { position: absolute; left: 0; top: 0; width: 40px; height: 40px; border-radius: var(--sav-radius, 3px); overflow: hidden; opacity: 0; pointer-events: none; z-index: 20; will-change: left, top, width, height; }
      .sav-tab-indicator > div { position: absolute; pointer-events: none; }
      .sav-gi-fill { inset: 0; opacity: 0.7; background: linear-gradient(90deg, color-mix(in srgb, var(--accent-color) 22%, transparent) 0%, color-mix(in srgb, var(--accent-color) 10%, transparent) 40%, transparent 100%); }
      .sav-gi-halo { left: 0; top: 0; bottom: 0; width: 12px; background: linear-gradient(90deg, color-mix(in srgb, var(--accent-color) 28%, transparent), transparent); }
      .sav-gi-bar { left: 0; top: 0; bottom: 0; width: 3px; background: var(--accent-color); }
      .sav-gi-stroke { inset: 0; opacity: 0.643; border-radius: inherit; padding: 1px; background: linear-gradient(90deg, color-mix(in srgb, var(--accent-color) 56%, transparent) 0%, color-mix(in srgb, var(--accent-color) 21%, transparent) 50%, transparent 100%); -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0); }
      .sav-preview-row { background: var(--background-color); border-left: 1px solid var(--outline-color); border-right: 1px solid var(--outline-color); border-bottom: 1px solid var(--outline-color); border-radius: 0 0 6px 6px; padding: 0 8px 8px; margin-bottom: 8px; }
      .sav-grab-preview { height: 150px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; text-align: center; background: var(--main-color); border: 1px solid var(--outline-color); border-radius: 6px; }
      .sav-grab-preview .ava { width: 44px; height: 44px; border-radius: 50%; overflow: hidden; background: var(--background-color); border: 2px solid var(--outline-color); }
      .sav-grab-preview .ava img { width: 100%; height: 100%; object-fit: cover; }
      .sav-grab-preview b { font-size: 14px; color: #fff; }
      .sav-grab-preview span { font-size: 11px; color: #89898a; }

      .sav-mrow.on .sav-mcb { background: #121214; }
      .sav-mtx { font-size: 14px; color: #fff; opacity: .6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .sav-mrow.on .sav-mtx { opacity: 1; }

      .obsidian-widget-root button,
      .obsidian-widget-root [role="tab"],
      .obsidian-widget-root [role="checkbox"],
      .obsidian-widget-root [role="combobox"] {
        transition: background-color .18s ease, border-color .18s ease,
                    box-shadow .18s ease, filter .18s ease,
                    transform .12s cubic-bezier(.3,0,.2,1);
      }
      .obsidian-widget-root button { border-radius: 5px !important; }
      @media (hover: hover) and (pointer: fine) { .obsidian-widget-root button:hover { filter: brightness(1.16); } }
      .obsidian-widget-root, .obsidian-widget-root * { touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
      .sav-pv-vp canvas { touch-action: none; }
      .obsidian-widget-root button:active { transform: scale(.975); }
      @media (hover: hover) and (pointer: fine) { .obsidian-widget-root button:active { filter: brightness(.9); } }
      .obsidian-widget-root [role="tab"] { border-radius: 6px !important; }
      .obsidian-widget-root [role="tab"]:active { transform: scale(.94); }
      .obsidian-widget-root .obsidian-theme-container { border-radius: 7px !important; }
    `;
    root.appendChild(style);
  }

  fetch("./passthrough.json?v=241")
    .then((r) => r.json())
    .then((d) => {
      PT = d;
      scheduleApply();
    })
    .catch(() => {});

  function activateEl(el) {
    try {
      el.focus();
    } catch (e) {}
    const r = el.getBoundingClientRect();
    for (const type of ["mousedown", "mouseup", "click"]) {
      el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: r.x + 5, clientY: r.y + 5, button: 0 }));
    }
  }

  const savIndSyncTimer = setInterval(() => {
    if (!savSmoothInit || savIndAnim || !savTabIndicator) return;
    const btns = savTabButtons();
    if (!btns.length) return;
    const active = btns.find((b) => b.getAttribute("data-state") === "active");
    if (!active) return;
    if (savTabIndicator.offsetTop !== active.offsetTop ||
        savTabIndicator.offsetLeft !== active.offsetLeft ||
        savTabIndicator.offsetHeight !== active.offsetHeight ||
        savTabIndicator.offsetWidth !== active.offsetWidth) {
      savPlaceIndicator(active, true, false);
    }
  }, 300);

  const timer = setInterval(() => {
    if (!widget || !widget.shadowRoot) {
      if (Date.now() - started > 30000) {
        clearInterval(timer);
        savReveal();
      }
      return;
    }
    widgetRoot = widget.shadowRoot;
    injectStyle(widgetRoot);
    savCasInstall(widgetRoot);
    if (!fit.dataset.shown && widgetRoot.querySelector('[role="tab"]')) {
      fit.dataset.shown = "1";
      savReveal();
      savObs = new MutationObserver((muts) => {
        for (const m of muts) {
          const t = m.target && m.target.nodeType === 1 ? m.target : m.target && m.target.parentElement;
          if (t && t.closest && t.closest(".pt-root, .sav-pv, .sav-banner, .sav-cas")) continue;
          const casOnly = (list) => [...list].every((n) => n.nodeType === 1 && n.classList.contains("sav-cas"));
          if ((m.addedNodes.length || m.removedNodes.length) && casOnly(m.addedNodes) && casOnly(m.removedNodes)) continue;
          scheduleApply();
          return;
        }
      });
      savObserve();
      setTimeout(scheduleApply, 600);
      setTimeout(scheduleApply, 1500);
      setTimeout(scheduleApply, 3000);
      setTimeout(scheduleApply, 6000);
    }
    if (fit.dataset.shown) {
      scheduleApply();
      if (Date.now() - started > 2500) clearInterval(timer);
    }
  }, 120);
})();

