(() => {
  "use strict";
  const $w = () => document.querySelector("obsidian-widget");
  const $r = () => { const w = $w(); return w && w.shadowRoot; };
  const shell = document.getElementById("windowShell");
  const fit = document.getElementById("windowFit");
  const MOBILE = !!window.__SAV_MOBILE_LAYOUT || matchMedia("(pointer: coarse)").matches;
  const MEM = {};
  const store = (k, v) => { MEM[k] = JSON.stringify(v); };
  const load = (k, d) => { try { const v = JSON.parse(MEM[k] == null ? "null" : MEM[k]); return v == null ? d : v; } catch (e) { return d; } };
  const drop = (k) => { delete MEM[k]; };

  const KEY = {}, DEF = {}, TYPE = {}, ADDON = {};
  const KEYIDX = {};
  let ready = false;
  const subs = {};
  const on = (idx, fn) => { (subs[idx] = subs[idx] || []).push(fn); };
  const NOPERSIST = /ThemeManager_|:addon:ColorPicker:(BackgroundColor|MainColor|AccentColor|OutlineColor|FontColor):|:el:Dropdown:FontFace$|:el:Input:(BackgroundPresetName|CursorPresetName)$/;

  function mapTab(data) {
    const tab = data.tabs && data.tabs.Settings;
    if (!tab) return;
    const els = (list, scope) => {
      for (const e of list || []) {
        if (e.index == null) continue;
        const k = `${scope}:el:${e.type}:${e.index}`;
        if (typeof e.index === "string") {
          KEY[e.index] = k; KEYIDX[k] = e.index; TYPE[e.index] = e.type; DEF[e.index] = e.value;
        }
        const ads = (e.properties && e.properties.addons) || [];
        ads.forEach((a, i) => {
          if (!a.index) return;
          const ak = `${scope}:addon:${a.type}:${e.index}:${i}`;
          KEY[a.index] = ak; KEYIDX[ak] = a.index; TYPE[a.index] = a.type; DEF[a.index] = a.value;
          ADDON[a.index] = e.index;
        });
      }
    };
    const box = (b, scope) => {
      els(b.elements, scope);
      for (const [n, db] of Object.entries(b.dependencyBoxes || {})) box(db, `${scope}:dep:${n}`);
      for (const tb of b.tabboxes || []) for (const [tn, t] of Object.entries(tb.tabs || {})) box(t, `${scope}:tabbox:${tb.name}:tab:${tn}`);
    };
    for (const side of ["Left", "Right"]) {
      for (const [gn, g] of Object.entries((tab.groupboxes && tab.groupboxes[side]) || {})) box(g, `gb:Settings:${side.toLowerCase()}:groupbox:${gn}`);
    }
  }

  const UI = () => window.__savUI;
  function get(idx) {
    const ui = UI();
    if (ui) {
      const st = ui.getState();
      const k = KEY[idx];
      if (k && st[k] !== undefined) return st[k];
      if (!k || st[k] === undefined) {
        for (const sk in st) if (KEYIDX[sk] === undefined && (sk.endsWith(":" + idx) && /:el:/.test(sk))) { KEY[idx] = sk; KEYIDX[sk] = idx; return st[sk]; }
      }
    }
    const ov = ui && ui.getState()["sav:el:" + idx];
    if (ov && "value" in ov) return ov.value;
    return DEF[idx];
  }
  function set(idx, v) { const ui = UI(); if (ui && KEY[idx]) ui.setState(KEY[idx], v); }
  function ov(idx, o) { const ui = UI(); if (ui) ui.setState("sav:el:" + idx, o); }
  const multi = (v) => (v && typeof v === "object" ? Object.keys(v).filter((k) => v[k]) : []);

  const saved = {};
  window.__savOnState = (k, v) => {
    let idx = KEYIDX[k];
    if (idx === undefined) {
      const m = k.match(/:el:[^:]+:([^:]+)$/) || null;
      if (m && TYPE[m[1]] && k.startsWith("gb:Settings")) { idx = m[1]; KEY[idx] = k; KEYIDX[k] = idx; }
    }
    if (idx === undefined) return;
    void NOPERSIST;
    for (const fn of subs[idx] || []) { try { fn(v === undefined ? DEF[idx] : v); } catch (e) { console.warn("settings", idx, e); } }
  };

  let themeEl = null;
  function themeBox() {
    if (themeEl && themeEl.isConnected) return themeEl;
    const r = $r();
    themeEl = r && r.querySelector(".obsidian-widget-root > .obsidian-theme-container");
    return themeEl;
  }
  function scheme() {
    const t = themeBox();
    const cs = t ? getComputedStyle(t) : null;
    const g = (n, d) => (cs && cs.getPropertyValue(n).trim()) || d;
    return { bg: g("--background-color", "#121214"), main: g("--main-color", "#1c1d20"), accent: g("--accent-color", "#f1f5f9"), outline: g("--outline-color", "#2d3036"), font: g("--font-color", "#ffffff") };
  }
  function rgb(c) {
    const d = document.createElement("canvas").getContext("2d");
    d.fillStyle = "#000"; d.fillStyle = c;
    const s = d.fillStyle;
    if (s[0] === "#") return [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
    const m = s.match(/\d+(\.\d+)?/g) || [0, 0, 0];
    return [+m[0], +m[1], +m[2]];
  }
  const hex = (a) => "#" + a.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, "0")).join("");
  const lerp = (a, b, t) => hex(rgb(a).map((x, i) => x + (rgb(b)[i] - x) * t));
  function pushTheme() {
    const s = scheme(), d = document.documentElement.style;
    d.setProperty("--sav-bg", s.bg); d.setProperty("--sav-main", s.main); d.setProperty("--sav-accent", s.accent);
    d.setProperty("--sav-outline", s.outline); d.setProperty("--sav-font", s.font);
    d.setProperty("--sav-radius", radius() + "px");
    if (outlineStyle) drawOutline();
    if (indStyle === "Cascade") cascadeTileColour();
  }

  const pageCss = document.createElement("style");
  pageCss.textContent = `
    .sav-toasts{position:fixed;top:14px;right:14px;z-index:9999;display:flex;flex-direction:column;gap:6px;align-items:flex-end;pointer-events:none;font-family:var(--sav-ff,Inter,system-ui,sans-serif)}
    .sav-toasts.left{right:auto;left:14px;align-items:flex-start}
    .sav-toast{min-width:180px;max-width:min(320px,80vw);background:var(--sav-main);border:1px solid var(--sav-outline);border-radius:var(--sav-radius);color:var(--sav-font);padding:8px 10px 10px;position:relative;overflow:hidden;font-size:13px;line-height:1.25;box-shadow:0 6px 20px rgba(0,0,0,.45)}
    .sav-toast b{font-weight:700}
    .sav-toast .d{opacity:.72;margin-top:3px}
    .sav-toast .bar{position:absolute;left:0;bottom:0;height:2px;width:100%;background:var(--sav-accent);transform-origin:left center}
    .sav-wm{position:fixed;left:14px;top:20px;z-index:9998;display:flex;align-items:center;gap:var(--wm-gap,6px);padding:0 var(--wm-pad,12px);height:var(--wm-h,30px);background:var(--sav-bg);border:1px solid var(--sav-outline);border-radius:var(--sav-radius);color:var(--sav-font);font-size:var(--wm-fs,15px);font-family:var(--sav-ff,Inter,system-ui,sans-serif);white-space:nowrap;pointer-events:none;box-shadow:0 4px 14px rgba(0,0,0,.4)}
    .sav-wm img{width:var(--wm-ic,30px);height:var(--wm-ic,30px);object-fit:contain}
    .sav-wm .a{color:var(--sav-accent)} .sav-wm .t{font-weight:700} .sav-wm .s{opacity:.35}
    .sav-wm.chroma{border-color:transparent;background:linear-gradient(var(--sav-bg),var(--sav-bg)) padding-box,linear-gradient(var(--wm-ang,0deg),#ff0000,#ffff00,#00ff00,#00ffff,#0000ff,#ff00ff,#ff0000) border-box}
    .sav-kb{position:fixed;left:12px;top:42%;z-index:9997;min-width:150px;background:var(--sav-bg);border:1px solid var(--sav-outline);border-radius:var(--sav-radius);color:var(--sav-font);font-size:13px;font-family:var(--sav-ff,Inter,system-ui,sans-serif);padding:6px 8px 7px;box-shadow:0 4px 14px rgba(0,0,0,.4);pointer-events:none}
    .sav-kb.m{top:86px;left:14px}
    .sav-kb .h{display:flex;align-items:center;gap:6px;font-weight:700;padding-bottom:5px;margin-bottom:5px;border-bottom:1px solid var(--sav-outline)}
    .sav-kb .r{opacity:.6;padding:1px 0;white-space:nowrap} .sav-kb .r.on{opacity:1;color:var(--sav-accent)}
    .sav-reopen{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:9996;display:none;align-items:center;gap:8px;padding:8px 14px;border-radius:999px;background:var(--sav-main);border:1px solid var(--sav-outline);color:var(--sav-font);font:600 13px Inter,system-ui,sans-serif;cursor:pointer;-webkit-tap-highlight-color:transparent}
    .sav-reopen img{width:18px;height:18px}
    .sav-cursor{position:fixed;left:0;top:0;z-index:10000;pointer-events:none;will-change:transform;display:none}
    .sav-cursor svg,.sav-cursor img{display:block}
    html.sav-nocursor, html.sav-nocursor *{cursor:none !important}
    .sav-bgimg{position:absolute;left:50%;top:50%;pointer-events:none;z-index:0;background-size:100% 100%;background-repeat:no-repeat}
  `;
  document.head.appendChild(pageCss);

  let rootCss = null;
  const rootRules = {};
  function rule(name, css) {
    rootRules[name] = css || "";
    const r = $r();
    if (!r) return;
    if (!rootCss || !rootCss.isConnected) { rootCss = document.createElement("style"); rootCss.id = "sav-settings"; r.appendChild(rootCss); }
    rootCss.textContent = Object.values(rootRules).join("\n");
  }
  function winEl() {
    const t = themeBox();
    return t && [...t.children].find((c) => c.classList.contains("obsidian-theme-container") && c.classList.contains("border"));
  }

  let toastBox = null;
  function notify(title, desc, time) {
    if (!toastBox) { toastBox = document.createElement("div"); toastBox.className = "sav-toasts"; document.body.appendChild(toastBox); }
    toastBox.classList.toggle("left", get("NotifSide") === "Left");
    const t = document.createElement("div");
    t.className = "sav-toast";
    const h = document.createElement("div"); h.innerHTML = title;
    t.appendChild(h);
    if (desc) { const d = document.createElement("div"); d.className = "d"; d.textContent = desc; t.appendChild(d); }
    const bar = document.createElement("div"); bar.className = "bar"; t.appendChild(bar);
    toastBox.appendChild(t);
    const left = toastBox.classList.contains("left");
    const dur = (time || 3) * 1000;
    t.animate([{ transform: `translateX(${left ? -30 : 30}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 260, easing: "cubic-bezier(.23,1,.32,1)" });
    bar.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], { duration: dur, easing: "linear", fill: "forwards" });
    setTimeout(() => {
      const a = t.animate([{ opacity: 1 }, { transform: `translateX(${left ? -30 : 30}px)`, opacity: 0 }], { duration: 220, easing: "ease-in", fill: "forwards" });
      a.onfinish = () => t.remove();
    }, dur);
  }
  window.__savNotify = notify;

  const BTN = {};
  function onButton(e) {
    const b = e.target && e.target.closest && e.target.closest("button");
    if (!b) return;
    const text = (b.innerText || "").trim();
    const fn = BTN[text];
    if (!fn) return;
    const r = $r();
    if (!r || !r.querySelector('[role="tab"][title="Settings"][data-state="active"]')) return;
    const same = [...r.querySelectorAll("button")].filter((x) => (x.innerText || "").trim() === text);
    try { fn(same.indexOf(b), b); } catch (err) { console.warn("settings button", text, err); }
  }

  const FONTS = {
    Arial: "Arial, Helvetica, sans-serif", ArialBold: "700|Arial, Helvetica, sans-serif", BuilderSans: "g:Inter", Code: "g:Inconsolata",
    Cartoon: "g:Comic Neue", Creepster: "g:Creepster", AmaticSC: "g:Amatic SC", Antique: "g:IM Fell English", Bangers: "g:Bangers",
    DenkOne: "g:Denk One", Fantasy: "g:Almendra", Fondamento: "g:Fondamento", FredokaOne: "g:Fredoka", Gotham: "", GothamBold: "700|",
    GrenzeGotisch: "g:Grenze Gotisch", Highway: "g:Overpass", Jura: "g:Jura", Kalam: "g:Kalam", LuckiestGuy: "g:Luckiest Guy",
    Merriweather: "g:Merriweather", Nunito: "g:Nunito", Oswald: "g:Oswald", PatrickHand: "g:Patrick Hand", PermanentMarker: "g:Permanent Marker",
    Roboto: "g:Roboto", RobotoMono: "g:Roboto Mono", Sarpanch: "g:Sarpanch", SciFi: "g:Orbitron", SourceSans: "g:Source Sans 3",
    SourceSansBold: "700|g:Source Sans 3", SpecialElite: "g:Special Elite", TitilliumWeb: "g:Titillium Web", Ubuntu: "g:Ubuntu",
  };
  const fontLoaded = {};
  function applyFont(v) {
    let spec = FONTS[v];
    if (spec == null) spec = "";
    let weight = "";
    if (spec.includes("|")) [weight, spec] = spec.split("|");
    let fam = "";
    if (spec.startsWith("g:")) {
      fam = spec.slice(2);
      if (!fontLoaded[fam]) {
        fontLoaded[fam] = true;
        const l = document.createElement("link");
        l.rel = "stylesheet";
        l.href = "https://fonts.googleapis.com/css2?family=" + fam.replace(/ /g, "+") + ":wght@400;700&display=swap";
        document.head.appendChild(l);
      }
      fam = `"${fam}", Inter, system-ui, sans-serif`;
    } else fam = spec;
    const css = (fam ? `font-family:${fam} !important;` : "") + (weight ? `font-weight:${weight} !important;` : "");
    rule("font", css ? `.obsidian-widget-root, .obsidian-widget-root *:not(svg):not(path) { ${css} }` : "");
    document.documentElement.style.setProperty("--sav-ff", fam || "Inter, system-ui, sans-serif");
    let oc = document.getElementById("sav-font-overlay");
    if (!oc) { oc = document.createElement("style"); oc.id = "sav-font-overlay"; document.head.appendChild(oc); }
    oc.textContent = css ? `obsidian-widget-overlay, obsidian-widget-overlay * { ${css} }` : "";
  }

  const THEMES_LS = "sav_custom_themes", DEFTHEME_LS = "sav_default_theme";
  const PROPS = ["backgroundColor", "mainColor", "accentColor", "outlineColor", "fontColor"];
  function customThemes() { return load(THEMES_LS, {}); }
  function refreshThemeList(keep) {
    const names = Object.keys(customThemes()).sort();
    ov("ThemeManager_CustomThemeList", { properties: { values: names } });
    const cur = get("ThemeManager_CustomThemeList");
    if (!keep || (cur && !names.includes(cur))) set("ThemeManager_CustomThemeList", null);
  }
  function currentTheme() {
    const s = scheme();
    return { backgroundColor: lerp(s.bg, s.bg, 0), mainColor: lerp(s.main, s.main, 0), accentColor: lerp(s.accent, s.accent, 0), outlineColor: lerp(s.outline, s.outline, 0), fontColor: lerp(s.font, s.font, 0), FontFace: get("FontFace") || "Gotham" };
  }
  function applyCustom(t) {
    const ui = UI();
    if (!ui || !t) return;
    for (const p of PROPS) if (t[p]) ui.setState("theme_override:" + p, t[p]);
    if (t.FontFace) set("FontFace", t.FontFace);
  }
  function selCustom() { const v = get("ThemeManager_CustomThemeList"); return typeof v === "string" && v ? v : null; }

  BTN["Set as default"] = (i) => {
    if (i <= 0) {
      const name = get("ThemeManager_ThemeList") || "Default";
      store(DEFTHEME_LS, { builtin: name });
      notify(`Set default theme to "${name}"`);
    } else {
      const name = selCustom();
      if (!name) return;
      store(DEFTHEME_LS, { custom: name });
      notify(`Set default theme to "${name}"`);
    }
  };
  BTN["Create theme"] = () => {
    const name = String(get("ThemeManager_CustomThemeName") || "").trim();
    if (!name) { notify("Invalid theme name (empty)", null, 3); return; }
    const all = customThemes(); all[name] = currentTheme(); store(THEMES_LS, all);
    refreshThemeList(true);
    notify(`Created theme "${name}"`);
  };
  BTN["Load theme"] = () => {
    const name = selCustom(); if (!name) return;
    const t = customThemes()[name];
    if (!t) { notify("Failed to load theme", `"${name}" not found`); return; }
    applyCustom(t); notify(`Loaded theme "${name}"`);
  };
  BTN["Overwrite theme"] = () => {
    const name = selCustom(); if (!name) return;
    const all = customThemes(); all[name] = currentTheme(); store(THEMES_LS, all);
    notify(`Overwrote config "${name}"`);
  };
  BTN["Delete theme"] = () => {
    const name = selCustom(); if (!name) return;
    const all = customThemes(); delete all[name]; store(THEMES_LS, all);
    const d = load(DEFTHEME_LS, null); if (d && d.custom === name) drop(DEFTHEME_LS);
    refreshThemeList(false);
    notify(`Deleted theme "${name}"`);
  };
  BTN["Refresh list"] = () => { refreshThemeList(true); };
  BTN["Reset default"] = () => { drop(DEFTHEME_LS); notify("Set default theme to nothing"); };

  function loadDefaultTheme() {
    const d = load(DEFTHEME_LS, null);
    if (!d) return;
    if (d.builtin) set("ThemeManager_ThemeList", d.builtin);
    else if (d.custom) { const t = customThemes()[d.custom]; if (t) setTimeout(() => applyCustom(t), 60); }
  }

  let menuShown = true, menuAnim = null, reopenBtn = null;
  function keyMatches(name, e) {
    if (!name || name === "None") return false;
    const map = { RightShift: "ShiftRight", LeftShift: "ShiftLeft", RightControl: "ControlRight", LeftControl: "ControlLeft", RightAlt: "AltRight", LeftAlt: "AltLeft" };
    if (map[name]) return e.code === map[name];
    if (/^[A-Z]$/.test(name)) return e.code === "Key" + name || e.key.toUpperCase() === name;
    if (/^(One|Two|Three|Four|Five|Six|Seven|Eight|Nine|Zero)$/.test(name)) return e.code === "Digit" + ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"].indexOf(name);
    return e.key === name || e.code === name || (e.key && e.key.toUpperCase() === String(name).toUpperCase());
  }
  function setMenu(show, fromToggle) {
    if (!show) { if (get("MenuKeybindToggle") === false) set("MenuKeybindToggle", true); show = true; }
    if (show === menuShown) return;
    menuShown = show;
    if (!fromToggle && get("MenuKeybindToggle") !== show) set("MenuKeybindToggle", show);
    if (menuAnim) { menuAnim.cancel(); menuAnim = null; }
    const anim = !!get("MenuOpenCloseAnim");
    const done = () => { shell.style.visibility = show ? "" : "hidden"; shell.style.pointerEvents = show ? "" : "none"; menuAnim = null; };
    if (show) shell.style.visibility = "";
    if (anim && shell.animate) {
      menuAnim = show
        ? shell.animate([{ translate: "0 18px", opacity: 0 }, { translate: "0 0", opacity: 1 }], { duration: 300, easing: "cubic-bezier(.23,1,.32,1)" })
        : shell.animate([{ translate: "0 0", opacity: 1 }, { translate: "0 12px", opacity: 0 }], { duration: 160, easing: "cubic-bezier(.55,.085,.68,.53)", fill: "forwards" });
      menuAnim.onfinish = () => { if (!show && menuAnim) menuAnim.cancel(); done(); };
    } else done();
    if (!reopenBtn) {
      reopenBtn = document.createElement("button");
      reopenBtn.className = "sav-reopen";
      reopenBtn.innerHTML = '<img src="./assets/pt/icon_small.png" alt=""><span>Open menu</span>';
      reopenBtn.addEventListener("click", () => setMenu(true));
      document.body.appendChild(reopenBtn);
    }
    reopenBtn.style.display = show ? "none" : "flex";
  }

  function keyName(idx) { const v = get(idx); return typeof v === "string" ? v : v && v.key ? v.key : DEF[idx] || "None"; }
  let kbFrame = null;
  function allKeyPickers() {
    const out = [];
    const data = window.__savUIData;
    if (!data) return out;
    const walk = (o) => {
      if (Array.isArray(o)) { o.forEach(walk); return; }
      if (!o || typeof o !== "object") return;
      if (o.type && o.properties && Array.isArray(o.properties.addons)) for (const a of o.properties.addons) if (a.type === "KeyPicker" && a.index) out.push({ el: o, a });
      for (const k in o) if (k !== "properties") walk(o[k]);
    };
    walk(data.tabs);
    const seen = new Set();
    return out.filter((x) => (seen.has(x.a.index) ? false : seen.add(x.a.index)));
  }
  function drawKeybinds() {
    const showIt = !!get("MenuShowKeybinds");
    if (!showIt) { if (kbFrame) kbFrame.style.display = "none"; return; }
    if (!kbFrame) { kbFrame = document.createElement("div"); kbFrame.className = "sav-kb" + (window.__SAV_MOBILE_LAYOUT ? " m" : ""); document.body.appendChild(kbFrame); }
    kbFrame.style.display = "";
    const st = (UI() && UI().getState()) || {};
    const rows = [];
    for (const { el, a } of allKeyPickers()) {
      let key = a.value;
      for (const k in st) if (k.includes(":addon:KeyPicker:" + el.index + ":")) key = st[k];
      if (KEY[a.index]) key = keyName(a.index);
      if (!key || key === "None") continue;
      let active = false;
      if (el.type === "Toggle") {
        let v = el.value;
        for (const k in st) if (k.endsWith(":el:Toggle:" + el.index)) v = st[k];
        active = !!v;
      }
      if (a.index === "MenuKeybind") active = menuShown;
      rows.push(`<div class="r${active ? " on" : ""}">[${key}] ${(a.text || el.text || "").replace(/</g, "&lt;")} (${a.mode || "Toggle"})</div>`);
    }
    kbFrame.innerHTML = '<div class="h"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 8h.01"/><path d="M12 12h.01"/><path d="M14 8h.01"/><path d="M16 12h.01"/><path d="M18 8h.01"/><path d="M6 8h.01"/><path d="M7 16h10"/><path d="M8 12h.01"/><rect width="20" height="16" x="2" y="4" rx="2"/></svg>Keybinds</div>' + rows.join("");
  }

  document.addEventListener("keydown", (e) => {
    if (e.repeat) return;
    const t = e.composedPath && e.composedPath()[0];
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (keyMatches(keyName("MenuShowKeybindsKey"), e)) set("MenuShowKeybinds", !get("MenuShowKeybinds"));
  });

  const radius = () => { const v = get("CornerRadiusSlider"); return typeof v === "number" ? v : 3; };
  function applyRadius(fromUser) {
    const r = radius();
    void fromUser;
    if (UI()) UI().setState("sav:cornerRadius", r);
    rule("radius", `.obsidian-widget-root > .obsidian-theme-container > .obsidian-theme-container.border { border-radius:${r}px !important; overflow:hidden; }`);
    fit.style.borderRadius = r + "px";
    document.documentElement.style.setProperty("--sav-radius", r + "px");
    if (outlineStyle) drawOutline();
  }
  function applyScaleSetting() {
    const v = parseFloat(get("GUIScale")) || 100;
    window.__savUIScale = v / 100;
    if (window.__savApplyScale) window.__savApplyScale();
  }
  function mainTabList() {
    const r = $r();
    return r && [...r.querySelectorAll('[role="tablist"]')].find((l) => l.querySelector('[role="tab"][title="Home"]'));
  }
  function applyTabSpacing() {
    const v = +get("TabSpacingSlider") || 0;
    const l = mainTabList();
    if (l) l.setAttribute("data-sav-main", "");
    rule("tabgap", v ? `[role="tablist"][data-sav-main] { gap:${v}px !important; row-gap:${v}px !important; }` : "");
    setTimeout(() => { if (window.__savTabs) window.__savTabs.refreshIndicator(); }, 30);
  }

  const GRAD = {
    "Theme Accent": { speed: 70, stops: null },
    "RGB Chroma": { speed: 100, stops: [["#ff0000", 0], ["#ffff00", .17], ["#00ff00", .33], ["#00ffff", .5], ["#0000ff", .67], ["#ff00ff", .83], ["#ff0000", 1]] },
    "Neon Aurora": { speed: 75, stops: [["#7d55ff", 0], ["#ff55a3", .25], ["#00f0ff", .5], ["#50e68c", .75], ["#7d55ff", 1]] },
    "Breathing Pulse": { speed: 0, stops: null },
    "Cyberpunk 2077": { speed: 85, stops: [["#ffe600", 0], ["#00f0ff", .33], ["#ff0080", .66], ["#ffe600", 1]] },
    "Sunset Glow": { speed: 65, stops: [["#8c2ddc", 0], ["#ff4b6e", .35], ["#ffb428", .7], ["#8c2ddc", 1]] },
    "Toxic Acid": { speed: 90, stops: [["#32ff46", 0], ["#c8ff00", .33], ["#00e696", .66], ["#32ff46", 1]] },
    "Ice & Fire": { speed: 80, stops: [["#ff3214", 0], ["#ffa014", .25], ["#f0faff", .5], ["#00c8ff", .75], ["#ff3214", 1]] },
    "Dark Galaxy": { speed: 60, stops: [["#6e1edc", 0], ["#dc28a0", .33], ["#1e5aff", .66], ["#6e1edc", 1]] },
    "Blood Moon": { speed: 70, stops: [["#ff0a1e", 0], ["#8c0014", .33], ["#ff5a28", .66], ["#ff0a1e", 1]] },
    "Christmas Lights": { speed: 55, stops: [["#e12332", 0], ["#23aa50", .25], ["#ffcd50", .5], ["#23aa50", .75], ["#e12332", 1]] },
    "Candy Cane": { speed: 45, stops: "candy" },
  };
  let outlineStyle = null, ring = null, ringSpin = null, pulseRaf = 0;
  function gradCss(stops) {
    if (stops === "candy") {
      const p = []; for (let i = 0; i < 8; i++) { const c = i % 2 ? "#fafafa" : "#dc1e2d"; p.push(`${c} ${(i / 8) * 100}%`, `${c} ${((i + 1) / 8) * 100}%`); }
      return `linear-gradient(90deg, ${p.join(",")})`;
    }
    return `linear-gradient(90deg, ${stops.map(([c, o]) => `${c} ${o * 100}%`).join(",")})`;
  }
  function drawOutline() {
    const win = winEl();
    cancelAnimationFrame(pulseRaf);
    if (!outlineStyle || !GRAD[outlineStyle] || !win) {
      if (ring) { ring.remove(); ring = null; }
      if (win) win.style.borderColor = "";
      return;
    }
    const g = GRAD[outlineStyle];
    if (!ring || !ring.isConnected || ring.parentElement !== win) {
      if (ring) ring.remove();
      ring = document.createElement("div");
      ring.className = "sav-ring";
      ring.innerHTML = "<i></i>";
      win.appendChild(ring);
    }
    const r = radius();
    const th = 1.8;
    ring.style.cssText = `position:absolute;inset:-1px;border-radius:${r}px;padding:${th}px;pointer-events:none;z-index:60;overflow:hidden;` +
      "-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);";
    win.style.borderColor = "transparent";
    const i = ring.firstChild;
    const d = Math.ceil(Math.hypot(win.offsetWidth, win.offsetHeight)) + 8;
    i.style.cssText = `position:absolute;left:50%;top:50%;width:${d}px;height:${d}px;margin:${-d / 2}px 0 0 ${-d / 2}px;will-change:transform;`;
    const s = scheme();
    if (outlineStyle === "Breathing Pulse") {
      if (ringSpin) { ringSpin.cancel(); ringSpin = null; }
      const t0 = performance.now();
      const tick = (now) => {
        if (!ring || outlineStyle !== "Breathing Pulse") return;
        const k = (Math.sin(((now - t0) / 1000) * 3.5) + 1) / 2;
        i.style.background = `linear-gradient(90deg, ${lerp("#7d55ff", "#ff55a3", k)}, ${lerp("#00f0ff", "#7d55ff", k)})`;
        ring.style.padding = (1.2 + k).toFixed(2) + "px";
        pulseRaf = requestAnimationFrame(tick);
      };
      pulseRaf = requestAnimationFrame(tick);
      return;
    }
    const stops = g.stops || [[lerp(s.accent, "#ffffff", 0.45), 0], [lerp(s.accent, "#0d0d1a", 0.65), 0.5], [lerp(s.accent, "#ffffff", 0.45), 1]];
    i.style.background = gradCss(stops);
    if (!ringSpin || ringSpin.playState !== "running" || ringSpin.__speed !== g.speed) {
      if (ringSpin) ringSpin.cancel();
      ringSpin = i.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }], { duration: (360 / g.speed) * 1000, iterations: Infinity });
      ringSpin.__speed = g.speed;
    }
  }

  const drag = { x: 0, y: 0, tx: 0, ty: 0, raf: 0, on: false, back: false };
  function applyDrag() { shell.style.translate = (drag.x || drag.y) ? `${drag.x.toFixed(2)}px ${drag.y.toFixed(2)}px` : ""; }
  function dragLoop(last) {
    drag.raf = requestAnimationFrame((now) => {
      const dt = Math.min(0.25, (now - last) / 1000);
      const rate = drag.back ? 9 : 20;
      const a = 1 - Math.exp(-rate * dt);
      drag.x += (drag.tx - drag.x) * a; drag.y += (drag.ty - drag.y) * a;
      applyDrag();
      if (Math.abs(drag.tx - drag.x) > 0.15 || Math.abs(drag.ty - drag.y) > 0.15 || drag.on) dragLoop(now);
      else { drag.x = drag.tx; drag.y = drag.ty; applyDrag(); drag.raf = 0; drag.back = false; }
    });
  }
  function installDrag(root) {
    let start = null;
    root.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      const win = winEl();
      const path = e.composedPath();
      const bar = win && win.firstElementChild;
      if (!bar || !path.includes(bar)) return;
      if (path.some((n) => n.tagName && /^(BUTTON|INPUT|TEXTAREA|A|SELECT)$/.test(n.tagName))) return;
      start = { px: e.clientX, py: e.clientY, moved: false, id: e.pointerId };
    });
    window.addEventListener("pointermove", (e) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.px, dy = e.clientY - start.py;
      if (!start.moved && Math.hypot(dx, dy) < 4) return;
      start.moved = true;
      drag.on = true; drag.back = false;
      drag.tx = dx; drag.ty = dy;
      if (get("SmoothMenuDrag")) { if (!drag.raf) dragLoop(performance.now()); }
      else { drag.x = drag.tx; drag.y = drag.ty; applyDrag(); }
    });
    const end = () => {
      if (!start) return;
      start = null; drag.on = false;
      drag.tx = 0; drag.ty = 0; drag.back = true;
      if (!drag.raf) dragLoop(performance.now());
    };
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }

  const ease = {
    outQuart: (x) => 1 - Math.pow(1 - x, 4), outQuint: (x) => 1 - Math.pow(1 - x, 5), inQuad: (x) => x * x, outQuad: (x) => 1 - (1 - x) * (1 - x),
    outSine: (x) => Math.sin((x * Math.PI) / 2), inSine: (x) => 1 - Math.cos((x * Math.PI) / 2), inOutSine: (x) => -(Math.cos(Math.PI * x) - 1) / 2,
    inOutQuart: (x) => (x < 0.5 ? 8 * x ** 4 : 1 - Math.pow(-2 * x + 2, 4) / 2),
    outBack: (x) => { const c1 = 1.70158, y = x - 1; return 1 + (c1 + 1) * y ** 3 + c1 * y * y; },
    outElastic: (x) => (x <= 0 ? 0 : x >= 1 ? 1 : Math.pow(2, -10 * x) * Math.sin(((x - 0.075) * 2 * Math.PI) / 0.3) + 1),
  };
  const CB = { outQuart: "cubic-bezier(.25,1,.5,1)", outQuint: "cubic-bezier(.22,1,.36,1)", inQuad: "cubic-bezier(.55,.085,.68,.53)", outQuad: "cubic-bezier(.25,.46,.45,.94)", outSine: "cubic-bezier(.61,1,.88,1)", inSine: "cubic-bezier(.12,0,.39,0)", inOutSine: "cubic-bezier(.37,0,.63,1)", inOutQuart: "cubic-bezier(.76,0,.24,1)" };
  function frames(prop, from, to, fn, unit, n = 24) {
    const out = [];
    for (let i = 0; i <= n; i++) { const t = i / n; const v = from + (to - from) * fn(t); out.push({ offset: t, [prop]: unit(v) }); }
    return out;
  }

  function bounceIcon(ic, kind, S, dir, amp, delay) {
    if (!ic || !ic.animate) return;
    const sc = (v) => String(+v.toFixed(4)), rt = (v) => v.toFixed(2) + "deg";
    const opts = (d, e) => ({ duration: d * 1000, delay: (delay || 0) * 1000, easing: e || "linear", composite: "replace" });
    const style = get("TabBounceStyle") || "Classic";
    if (kind === "switch" && style === "Classic") {
      ic.animate(frames("scale", Math.max(0.2, 1 - 0.5 * S), 1, ease.outElastic, sc, 30), opts(0.62));
      ic.animate(frames("rotate", dir * 18 * S, 0, ease.outBack, rt), opts(0.5));
    } else if (kind === "reclick" && style === "Classic") {
      ic.animate(frames("scale", 1 + 0.28 * S, 1, ease.outElastic, sc, 30), opts(0.5));
    } else if (kind === "wobble") {
      const a = 1 + (0.07 + Math.random() * 0.05) * S, sign = Math.random() > 0.5 ? 1 : -1;
      ic.animate([{ scale: "1", rotate: "0deg" }, { scale: String(a), rotate: sign * 7 * S + "deg", offset: 0.35 }, { scale: "1", rotate: "0deg" }], opts(0.36, "ease-out"));
    } else if (style === "Pop") ic.animate(frames("scale", 1 + 0.32 * S * amp, 1, ease.outElastic, sc, 30), opts(0.55));
    else if (style === "Jelly") ic.animate(frames("scale", Math.max(0.25, 1 - 0.42 * S * amp), 1, ease.outElastic, sc, 30), opts(0.75));
    else if (style === "Spin") ic.animate(frames("rotate", -dir * Math.min(360, 200 * S) * amp, 0, ease.outQuint, rt), opts(0.6));
    else if (style === "Wiggle") ic.animate(frames("rotate", dir * 16 * S * amp, 0, ease.outElastic, rt, 30), opts(0.7));
  }
  function bounce(active, mids, dir, reclick) {
    const style = get("TabBounceStyle") || "Classic";
    if (style === "None") return;
    const S = +get("TabBounceStrength") || 1;
    const icon = (b) => b && b.querySelector("svg,img");
    if (reclick) { bounceIcon(icon(active), "reclick", S, dir, 1); return; }
    (mids || []).forEach((b, i) => {
      const n = mids.length, u = (i + 1) / (n + 1);
      const delay = Math.pow(u, 0.84) * 0.3;
      bounceIcon(icon(b), style === "Classic" ? "wobble" : "wave", S, dir, 0.6, delay);
    });
    bounceIcon(icon(active), "switch", S, dir, 1);
  }

  let indStyle = "Glow", casTile = null, casCarrier = null, casGhosts = [];
  function indDims(btn) {
    let bw = btn.offsetWidth, bh = btn.offsetHeight;
    if (bw <= 0 || bh <= 0) { bw = 48; bh = 40; }
    if (bw > bh * 1.6) return [Math.max(bw - 8, 8), Math.max(bh - 6, 8)];
    const s = Math.max(Math.floor(Math.min(bw, bh) - 6), 8); return [s, s];
  }
  function cascadeTileColour() {
    const s = scheme();
    const fill = lerp(s.main, s.accent, 0.16);
    rule("castile", `.sav-cas-tile{background:linear-gradient(180deg, ${fill}, color-mix(in srgb, ${fill} 78%, transparent));} .sav-cas-ghost{background:${s.accent};}`);
  }
  function indicator(btn, animate) {
    const r = $r();
    if (!r) return;
    for (const b of r.querySelectorAll(".sav-tab-bar")) if (b.parentElement !== btn || indStyle !== "Bar") {
      const old = b; old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" }).onfinish = () => old.remove();
      old.classList.remove("sav-tab-bar");
    }
    if (indStyle !== "Cascade") { if (casTile) { casTile.remove(); casTile = null; } casCarrier = null; for (const g of casGhosts) g.remove(); casGhosts = []; rule("casbtn", ""); }
    if (!btn) return;
    if (indStyle === "Bar") {
      let bar = btn.querySelector(".sav-tab-bar");
      const th = +get("TabBarThickness") || 2, h = +get("TabBarHeight") || 20;
      if (!bar) {
        bar = document.createElement("div"); bar.className = "sav-tab-bar";
        if (getComputedStyle(btn).position === "static") btn.style.position = "relative";
        btn.appendChild(bar);
        bar.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
      }
      bar.style.cssText = `position:absolute;left:2px;top:50%;width:${th}px;height:${h}px;margin-top:${-h / 2}px;background:var(--accent-color);border-radius:${Math.min(th, 3)}px;pointer-events:none;z-index:2;`;
    } else if (indStyle === "Cascade") cascadeMove(btn, animate);
  }
  function makeSq(cls, w, h) {
    const d = document.createElement("div");
    d.className = cls;
    d.style.cssText = `position:absolute;left:50%;top:50%;width:${w}px;height:${h}px;margin:${-h / 2}px 0 0 ${-w / 2}px;border-radius:var(--sav-radius, 3px);pointer-events:none;box-sizing:border-box;`;
    return d;
  }
  function ghostAt(btn, w, h, delay, strong) {
    setTimeout(() => {
      if (!btn.isConnected || indStyle !== "Cascade") return;
      const g = makeSq("sav-cas-ghost", w, h);
      g.style.zIndex = "0";
      btn.appendChild(g);
      casGhosts.push(g);
      const a0 = strong ? 0.16 : 0.08;
      g.animate([{ scale: strong ? "0.9" : "0.78" }, { scale: strong ? "1.14" : "1.04" }], { duration: 380, easing: CB.outQuart, fill: "forwards" });
      g.animate([{ opacity: a0, boxShadow: "inset 0 0 0 1px transparent" }, { opacity: a0 * 0.75, boxShadow: `inset 0 0 0 1px ${scheme().accent}`, offset: 0.25 }, { opacity: 0, boxShadow: "inset 0 0 0 1px transparent" }], { duration: 400, easing: "ease-out", fill: "forwards" })
        .onfinish = () => { g.remove(); casGhosts = casGhosts.filter((x) => x !== g); };
    }, delay * 1000);
  }
  function cascadeMove(btn, animate) {
    cascadeTileColour();
    rule("casbtn", `[role="tablist"][data-sav-main] [role="tab"][data-state="active"]{background:transparent !important;}`);
    const l = mainTabList(); if (l) l.setAttribute("data-sav-main", "");
    const [w, h] = indDims(btn);
    if (getComputedStyle(btn).position === "static") btn.style.position = "relative";
    const from = casCarrier;
    if (!casTile) {
      casTile = makeSq("sav-cas-tile", w, h);
      casTile.style.boxShadow = "inset 0 0 0 1px color-mix(in srgb, var(--accent-color) 55%, transparent)";
      casTile.style.zIndex = "0";
    }
    for (const c of btn.children) if (c !== casTile && !c.classList.contains("sav-cas-ghost")) { c.style.position = c.style.position || "relative"; c.style.zIndex = "1"; }
    if (!animate || !from || from === btn || !from.isConnected) {
      btn.appendChild(casTile); casCarrier = btn;
      casTile.getAnimations().forEach((a) => a.cancel());
      Object.assign(casTile.style, { width: w + "px", height: h + "px", margin: `${-h / 2}px 0 0 ${-w / 2}px`, translate: "0 0" });
      return;
    }
    const tr = casTile.getBoundingClientRect(), br = btn.getBoundingClientRect();
    const k = btn.offsetWidth ? br.width / btn.offsetWidth : 1;
    const dx = (tr.left + tr.width / 2 - (br.left + br.width / 2)) / k, dy = (tr.top + tr.height / 2 - (br.top + br.height / 2)) / k;
    const dist = Math.hypot(dx, dy);
    casTile.getAnimations().forEach((a) => a.cancel());
    ghostAt(from, w, h, 0, true);
    btn.appendChild(casTile); casCarrier = btn;
    Object.assign(casTile.style, { width: w + "px", height: h + "px", margin: `${-h / 2}px 0 0 ${-w / 2}px`, translate: "0 0" });
    const ext = Math.min(dist * 0.45, h * 1.5);
    const sy = dy > 0.5 ? 1 : dy < -0.5 ? -1 : 0, sx = sy === 0 ? (dx > 0.5 ? 1 : dx < -0.5 ? -1 : 0) : 0;
    const w1 = sx ? w + ext : w * 0.86, h1 = sy ? h + ext : h * 0.86;
    const p1 = [dx - sx * ext * 0.5, dy - sy * ext * 0.5];
    const T = 110 + 460;
    casTile.animate([
      { offset: 0, translate: `${dx}px ${dy}px`, width: w + "px", height: h + "px", margin: `${-h / 2}px 0 0 ${-w / 2}px`, easing: CB.outSine },
      { offset: 110 / T, translate: `${p1[0] + (dx - p1[0]) * 0.1}px ${p1[1] + (dy - p1[1]) * 0.1}px`, width: (w1 * 0.95 + w * 0.05) + "px", height: (h1 * 0.95 + h * 0.05) + "px", margin: `${-h1 / 2}px 0 0 ${-w1 / 2}px`, easing: CB.outQuart },
      { offset: 1, translate: "0px 0px", width: w + "px", height: h + "px", margin: `${-h / 2}px 0 0 ${-w / 2}px` },
    ], { duration: T });
    casTile.animate([{ boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--accent-color) 55%, transparent)" }, { boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--accent-color) 88%, transparent)", offset: 130 / 850 }, { boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--accent-color) 88%, transparent)", offset: 350 / 850 }, { boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--accent-color) 55%, transparent)" }], { duration: 850, easing: "ease-in-out" });
    casTile.animate([{ scale: "1" }, { scale: "0.93", offset: 350 / 710 }, { scale: "1" }], { duration: 710, easing: CB.outQuart });
    const btns = [...l.querySelectorAll('[role="tab"]')];
    const ya = from.getBoundingClientRect().top, yb = br.top;
    const mids = btns.filter((c) => c !== from && c !== btn && c.offsetParent && ((y) => y > Math.min(ya, yb) && y < Math.max(ya, yb))(c.getBoundingClientRect().top))
      .sort((p, q) => Math.abs(p.getBoundingClientRect().top - ya) - Math.abs(q.getBoundingClientRect().top - ya)).slice(0, 10);
    mids.forEach((m, i) => ghostAt(m, w, h, 0.06 + 0.26 * ((i + 1) / (mids.length + 1)), false));
    ghostAt(btn, w, h, 0.34, true);
  }

  function swapOverlay(panel, now) {
    const host = panel.parentElement;
    const hr = host.getBoundingClientRect();
    const k = now.k || 1;
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    const o = document.createElement("div");
    o.className = "sav-swapfx";
    const ol = (now.origin.left - hr.left) / k - host.clientLeft + host.scrollLeft;
    const ot = (now.origin.top - hr.top) / k - host.clientTop + host.scrollTop;
    o.style.cssText = `position:absolute;left:${ol}px;top:${ot}px;width:${now.size.w}px;height:${now.size.h}px;overflow:hidden;pointer-events:none;z-index:30;contain:layout paint style;`;
    host.appendChild(o);
    return o;
  }
  function placeCopy(b, parent) {
    const c = b.copy; if (!c) return null;
    const r = b.rect;
    c.style.position = "absolute"; c.style.left = r.x + "px"; c.style.top = r.y + "px"; c.style.width = r.w + "px"; c.style.height = r.h + "px"; c.style.boxSizing = "border-box"; c.style.margin = "0";
    parent.appendChild(c); return c;
  }
  function clipLayer(parent, view) {
    const d = document.createElement("div");
    d.style.cssText = `position:absolute;left:${view.x}px;top:${view.y}px;width:${view.w}px;height:${view.h}px;overflow:hidden;`;
    parent.appendChild(d);
    return d;
  }
  let swapJob = null;
  function swapFinish() {
    const j = swapJob; if (!j) return;
    swapJob = null; clearTimeout(j.timer);
    for (const a of j.anims) { try { a.cancel(); } catch (e) {} }
    for (const el of j.hidden) el.style.visibility = el.__savFxVis || "";
    if (j.clip) { j.clip.style.clipPath = j.clip.__savClip || ""; }
    if (j.overlay) j.overlay.remove();
  }
  function swap(style, snap, dir) {
    const T = window.__savTabs;
    if (!T) return;
    swapFinish();
    const panel = T.panel();
    if (!panel || !panel.parentElement) return;
    T.applyNow();
    const now = T.collect(panel);
    const W = now.size.w, H = now.size.h;
    const job = { anims: [], hidden: [], overlay: null, timer: 0 };
    swapJob = job;
    const s = scheme();
    const surface = getComputedStyle(panel).backgroundColor && getComputedStyle(panel).backgroundColor !== "rgba(0, 0, 0, 0)" ? getComputedStyle(panel).backgroundColor : s.bg;
    const shade = lerp(s.bg, "#ffffff", 0.04);
    const overlay = swapOverlay(panel, now);
    job.overlay = overlay;
    let end = 0;
    const A = (el, kf, o) => { const a = el.animate(kf, { fill: "both", ...o }); job.anims.push(a); end = Math.max(end, (o.delay || 0) + o.duration); return a; };
    const oldLayer = (bg) => {
      const L = document.createElement("div");
      L.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;${bg ? "background:" + surface + ";" : ""}`;
      const clips = new Map();
      for (const col of snap.columns) for (const b of col.boxes) {
        if (!clips.has(col.view)) clips.set(col.view, clipLayer(L, col.view));
        const c = placeCopy(b, clips.get(col.view));
        if (c) { c.style.left = b.rect.x - col.view.x + "px"; c.style.top = b.rect.y - col.view.y + "px"; }
      }
      return L;
    };
    if (style === "Roll" || style === "Depth") {
      job.clip = panel; panel.__savClip = panel.style.clipPath; panel.style.clipPath = "inset(0)";
      const kids = [...panel.children];
      const old = oldLayer(true);
      overlay.appendChild(old);
      const oldShade = document.createElement("div"); oldShade.style.cssText = `position:absolute;inset:0;background:${shade};`; old.appendChild(oldShade);
      const newShade = document.createElement("div"); newShade.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${H}px;background:${shade};`;
      overlay.insertBefore(newShade, old);
      if (style === "Roll") {
        const kf = [{ transform: `translateY(${-H * dir}px)` }, { transform: "translateY(0)" }];
        for (const c of kids) A(c, kf, { duration: 750, easing: CB.outQuint });
        A(newShade, kf, { duration: 750, easing: CB.outQuint });
        A(newShade, [{ opacity: 0.5 }, { opacity: 0 }], { duration: 750, easing: CB.outSine });
        A(old, [{ transform: "translateY(0)" }, { transform: `translateY(${H * dir}px)` }], { duration: 750, easing: CB.outQuint });
        A(oldShade, [{ opacity: 0 }, { opacity: 0.5 }], { duration: 750, easing: CB.outSine });
      } else {
        const s0 = 1 - 0.12 * dir;
        for (const c of kids) { c.style.transformOrigin = `${W / 2 - c.offsetLeft}px ${H / 2 - c.offsetTop}px`; A(c, [{ transform: `scale(${s0})` }, { transform: "scale(1)" }], { duration: 550, easing: CB.outQuart }); }
        A(newShade, [{ opacity: 0.7 }, { opacity: 0 }], { duration: 450, easing: CB.outSine });
        old.style.transformOrigin = "50% 50%";
        A(old, [{ transform: "scale(1)", opacity: 1 }, { transform: `scale(${1 + 0.12 * dir})`, opacity: 1, offset: 0.99 }, { transform: `scale(${1 + 0.12 * dir})`, opacity: 0 }], { duration: 320, easing: CB.inQuad });
        A(oldShade, [{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: CB.inSine });
      }
    } else if (style === "Cascade" || style === "Cascade Fade") {
      const olds = [], news = [];
      snap.columns.forEach((col, ci) => col.boxes.forEach((b, ri) => { b.col = ci; b.row = ri; olds.push(b); }));
      now.columns.forEach((col, ci) => col.boxes.forEach((b, ri) => { b.col = ci; b.row = ri; news.push(b); }));
      const looks = (b) => T.look(b, surface);
      const coverLayer = document.createElement("div"); coverLayer.style.cssText = "position:absolute;inset:0;"; overlay.appendChild(coverLayer);
      const copyLayer = document.createElement("div"); copyLayer.style.cssText = "position:absolute;inset:0;"; overlay.appendChild(copyLayer);
      const flowLayer = document.createElement("div"); flowLayer.style.cssText = "position:absolute;inset:0;"; overlay.appendChild(flowLayer);
      const grow = 3;
      const cover = (b, pad) => {
        const d = document.createElement("div");
        const r = b.rect;
        d.style.cssText = `position:absolute;left:${r.x - pad}px;top:${r.y - pad}px;width:${r.w + pad * 2}px;height:${r.h + pad * 2}px;background:${surface};`;
        coverLayer.appendChild(d); return d;
      };
      const copies = new Map();
      for (const col of snap.columns) {
        const L = clipLayer(copyLayer, col.view);
        for (const b of col.boxes) { const c = placeCopy(b, L); if (c) { c.style.left = b.rect.x - col.view.x + "px"; c.style.top = b.rect.y - col.view.y + "px"; c.style.transformOrigin = "50% 50%"; copies.set(b, c); } }
      }
      if (style === "Cascade Fade") {
        const keys = new Map();
        const slot = (b) => { const k = b.row + ":" + b.col; if (!keys.has(k)) keys.set(k, { row: b.row, col: b.col, olds: [], news: [] }); return keys.get(k); };
        olds.forEach((b) => slot(b).olds.push(b)); news.forEach((b) => slot(b).news.push(b));
        let slots = [...keys.values()].sort((a, b) => a.row - b.row || a.col - b.col);
        if (dir < 0) slots.reverse();
        const n = slots.length, out = 0.22, inn = 0.34;
        const gap = n > 1 ? Math.min(0.16, (1.1 - (out + inn)) / (n - 1)) : 0;
        slots.forEach((sl, i) => {
          const t0 = i * gap * 1000;
          for (const b of sl.olds) { const c = copies.get(b); if (c) A(c, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0.93)" }], { delay: t0, duration: out * 1000, easing: CB.inQuad }); }
          for (const b of sl.news) A(cover(b, grow), [{ opacity: 1 }, { opacity: 0 }], { delay: t0 + out * 1000, duration: inn * 1000, easing: CB.inOutSine });
        });
      } else {
        const F = { cover: 0.15, move: 0.38, reveal: 0.3, maxGap: 0.2, minGap: 0.05, maxSpread: 0.9, total: 1.5 };
        const mid = (b) => [b.rect.x + b.rect.w / 2, b.rect.y + b.rect.h / 2];
        const cand = [];
        olds.forEach((o, i) => news.forEach((nb, j) => { const [ax, ay] = mid(o), [bx, by] = mid(nb); cand.push({ i, j, d: (ax - bx) ** 2 + (ay - by) ** 2 }); }));
        cand.sort((a, b) => a.d - b.d);
        const uO = new Set(), uN = new Set(), slots = [];
        for (const p of cand) { if (uO.has(p.i) || uN.has(p.j)) continue; uO.add(p.i); uN.add(p.j); slots.push({ from: olds[p.i], to: news[p.j] }); }
        news.forEach((b, j) => { if (!uN.has(j)) slots.push({ to: b }); });
        olds.forEach((b, i) => { if (!uO.has(i)) slots.push({ from: b }); });
        const ord = (sl) => { const b = sl.to || sl.from; return b.row * 100 + b.col; };
        slots.sort((a, b) => ord(a) - ord(b));
        if (dir < 0) slots.reverse();
        const steps = Math.max(slots.length - 1, 1);
        const one = F.cover + F.move + F.reveal;
        let gap = Math.min(F.maxGap, Math.max(F.minGap, (F.total - one) / steps));
        gap = Math.min(gap, F.maxSpread / steps);
        const accent = s.accent, dark = lerp(accent, "#000000", 0.75);
        slots.forEach((sl, p) => {
          const t0 = (p * gap + Math.random() * gap * 0.8) * 1000;
          const cv = sl.to ? cover(sl.to, grow) : null;
          const la = looks(sl.from || sl.to), lb = looks(sl.to || sl.from);
          const box = document.createElement("div");
          const base = (sl.to || sl.from).rect;
          box.style.cssText = `position:absolute;left:0;top:0;width:${base.w}px;height:${base.h}px;border-radius:${la.rad};transform-origin:0 0;box-sizing:border-box;`;
          flowLayer.appendChild(box);
          const tf = (r) => `translate(${r.x}px,${r.y}px) scale(${r.w / base.w},${r.h / base.h})`;
          const small = (r) => ({ x: r.x + r.w * 0.06, y: r.y + r.h * 0.06, w: r.w * 0.88, h: r.h * 0.88 });
          const c1 = F.cover * 1000, mv = F.move * 1000, rv = F.reveal * 1000;
          const stroke = (a, c) => `inset 0 0 0 1px color-mix(in srgb, ${c} ${Math.round(a * 100)}%, transparent)`;
          if (sl.from && sl.to) {
            const f = sl.from.rect, t = sl.to.rect;
            const tot = c1 + mv + rv;
            A(box, [
              { offset: 0, transform: tf(f), opacity: 0, background: la.col, boxShadow: stroke(0, accent) },
              { offset: c1 / tot, transform: tf(f), opacity: 1, background: la.col, boxShadow: stroke(0.45, accent), easing: CB.inOutQuart },
              { offset: (c1 + mv) / tot, transform: tf(t), opacity: 1, background: lb.col, boxShadow: stroke(0.6, accent), easing: CB.outQuad },
              { offset: 1, transform: tf(t), opacity: 0, background: lb.col, boxShadow: stroke(0.6, dark) },
            ], { delay: t0, duration: tot });
            const c = copies.get(sl.from);
            if (c) A(c, [{ opacity: 1 }, { opacity: 0 }], { delay: t0 + c1, duration: 1 });
            if (cv) A(cv, [{ opacity: 1 }, { opacity: 0 }], { delay: t0 + c1 + mv, duration: 1 });
          } else if (sl.to) {
            const t = sl.to.rect;
            const tot = c1 + mv + rv;
            const kf = frames("x", 0, 1, ease.outBack, (v) => v, 16).map((k) => {
              const r = { x: small(t).x + (t.x - small(t).x) * k.x, y: small(t).y + (t.y - small(t).y) * k.x, w: small(t).w + (t.w - small(t).w) * k.x, h: small(t).h + (t.h - small(t).h) * k.x };
              return { offset: k.offset * ((c1 + mv) / tot), transform: tf(r), opacity: Math.min(1, k.offset * 4), background: lb.col, boxShadow: stroke(0.45, accent) };
            });
            kf.push({ offset: 1, transform: tf(t), opacity: 0, background: lb.col, boxShadow: stroke(0.6, dark) });
            A(box, kf, { delay: t0, duration: tot });
            if (cv) A(cv, [{ opacity: 1 }, { opacity: 0 }], { delay: t0 + c1 + mv, duration: 1 });
          } else {
            const f = sl.from.rect;
            A(box, [{ transform: tf(f), opacity: 0, background: la.col, boxShadow: stroke(0, accent) }, { transform: tf(f), opacity: 1, background: la.col, boxShadow: stroke(0.45, accent), offset: 0.33 }, { transform: tf(small(f)), opacity: 0, background: la.col, boxShadow: stroke(0.6, dark) }], { delay: t0, duration: c1 + mv });
            const c = copies.get(sl.from);
            if (c) A(c, [{ opacity: 1 }, { opacity: 0 }], { delay: t0 + c1, duration: 1 });
          }
        });
      }
    }
    job.timer = setTimeout(() => { if (swapJob === job) swapFinish(); }, end + 80);
  }

  window.__savFx = {
    swaps: new Set(["Roll", "Depth", "Cascade", "Cascade Fade"]),
    swap, bounce, finish: swapFinish,
    indicatorStyle: () => indStyle,
    indicator,
  };

  let bgEl = null;
  const BGS_LS = "sav_bg_presets", CUR_LS = "sav_cursor_presets";
  function bgUrl(v) {
    v = String(v || "").trim();
    if (!v) return "";
    const id = (v.match(/rbxassetid:\/\/(\d+)/i) || [])[1] || (/^\d+$/.test(v) ? v : null);
    if (id) return "./assets/values/" + id + ".png";
    if (/^https?:\/\//i.test(v) || /^data:image\//.test(v)) return v;
    return null;
  }
  let bgTok = 0;
  function applyBackground() {
    const win = winEl();
    const url = bgUrl(get("BackgroundImageID"));
    const body = win && [...win.children].find((c) => /h-\[calc\(100%-69px\)\]/.test(c.className));
    if (!url) {
      if (bgEl) { bgEl.remove(); bgEl = null; }
      if (win) win.style.background = "";
      if (url === null) notify("<b>Background</b>", "Incorrect URL / ID", 3);
      return;
    }
    const my = ++bgTok;
    const img = new Image();
    img.onload = () => {
      if (my !== bgTok) return;
      if (!bgEl || !bgEl.isConnected) { bgEl = document.createElement("div"); bgEl.className = "sav-bgimg"; }
      if (win && bgEl.parentElement !== win) win.insertBefore(bgEl, win.firstChild);
      bgEl.style.backgroundImage = `url("${url.replace(/"/g, "%22")}")`;
      layoutBackground();
      win.style.background = "#000";
      void body;
    };
    img.onerror = () => { if (my === bgTok) { if (bgEl) { bgEl.remove(); bgEl = null; } notify("<b>Background</b>", "Incorrect URL / ID", 3); } };
    img.src = url;
  }
  function layoutBackground() {
    if (!bgEl) return;
    const win = winEl(); if (!win) return;
    const W = win.offsetWidth, H = win.offsetHeight;
    const z = (+get("BackgroundZoom") || 100) / 100;
    const w = W * ((+get("BackgroundWidth") || 100) / 100) * z, h = H * ((+get("BackgroundHeight") || 100) / 100) * z;
    const ox = (+get("BackgroundOffsetX") || 0) / 100 * W, oy = (+get("BackgroundOffsetZ") || 0) / 100 * H;
    const tr = get("BackgroundTransparency"); const t = typeof tr === "number" ? tr : 0.7;
    Object.assign(bgEl.style, { width: w + "px", height: h + "px", margin: `${-h / 2}px 0 0 ${-w / 2}px`, translate: `${ox}px ${oy}px`, rotate: (+get("BackgroundRotation") || 0) + "deg", opacity: String(1 - t) });
  }
  function presetBtns(prefix, lsKey, nameIdx, valIdx, listIdx, label, apply) {
    const all = () => load(lsKey, {});
    const refresh = () => ov(listIdx, { properties: { values: Object.keys(all()).sort() } });
    BTN["Save " + prefix] = () => {
      const n = String(get(nameIdx) || "").trim(), v = String(get(valIdx) || "").trim();
      if (!n) { notify(`<b>${label}</b>`, "Enter a name first", 3); return; }
      if (!v) { notify(`<b>${label}</b>`, "Enter a URL / ID first", 3); return; }
      const a = all(); a[n] = v; store(lsKey, a); refresh(); set(listIdx, n);
      notify(`<b>${label}</b>`, `Saved "${n}"`, 2.5);
    };
    BTN["Load " + prefix] = () => {
      const n = get(listIdx); const v = n && all()[n];
      if (!v) { notify(`<b>${label}</b>`, "Select a saved one first", 3); return; }
      set(nameIdx, n); set(valIdx, v); apply && apply();
      notify(`<b>${label}</b>`, `Loaded "${n}"`, 2.5);
    };
    BTN["Delete " + prefix] = () => {
      const n = get(listIdx); if (!n || !all()[n]) return;
      const a = all(); delete a[n]; store(lsKey, a); refresh(); set(listIdx, null);
      notify(`<b>${label}</b>`, `Deleted "${n}"`, 2.5);
    };
    return refresh;
  }
  const refreshBg = presetBtns("Background", BGS_LS, "BackgroundPresetName", "BackgroundImageID", "BackgroundSavedPreset", "Background", applyBackground);

  let wm = null, wmTimer = 0, wmSpin = null;
  function drawWatermark() {
    const onWm = get("MenuWatermark") !== false;
    if (!onWm) { if (wm) wm.style.display = "none"; clearInterval(wmTimer); wmTimer = 0; return; }
    if (!wm) { wm = document.createElement("div"); wm.className = "sav-wm"; document.body.appendChild(wm); }
    wm.style.display = "";
    const size = Math.max(1, Math.min(10, +get("MenuWatermarkSize") || 6));
    const k = (size - 1) / 9;
    const fs = 9 + 13 * k, hh = 20 + 22 * k, ic = 18 + 24 * k;
    wm.style.setProperty("--wm-fs", fs + "px"); wm.style.setProperty("--wm-h", hh + "px"); wm.style.setProperty("--wm-ic", ic + "px");
    wm.style.setProperty("--wm-pad", Math.round(6 + 6 * k) + "px"); wm.style.setProperty("--wm-gap", Math.round(4 + 3 * k) + "px");
    const vis = new Set(multi(get("WmVisibility")));
    wm.classList.toggle("chroma", vis.has("Chroma Wave"));
    if (vis.has("Chroma Wave") && !wmSpin) {
      let a = 0; wmSpin = setInterval(() => { a = (a + 6) % 360; wm.style.setProperty("--wm-ang", a + "deg"); }, 50);
    } else if (!vis.has("Chroma Wave") && wmSpin) { clearInterval(wmSpin); wmSpin = null; }
    const parts = [];
    const sep = '<span class="s">|</span>';
    if (vis.has("Icon")) parts.push('<img src="./assets/pt/icon_small.png" alt="">');
    const txt = [];
    if (vis.has("SAVITAR")) txt.push('<span class="t">SAVITAR</span>');
    const st = window.__SAVSTATS || {};
    if (vis.has("FPS")) txt.push(`<span class="a">${Math.round(st.fps || wmFps || 60)} FPS</span>`);
    if (vis.has("Ping")) txt.push(`<span class="a">${Math.round(st.ping || 50)} MS</span>`);
    if (vis.has("Script Version")) txt.push("<span>v5.649</span>");
    if (vis.has("Time")) txt.push(`<span>${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>`);
    if (vis.has("Account")) txt.push("<span>Guest</span>");
    wm.innerHTML = parts.join("") + txt.join(sep);
    if (!wmTimer) wmTimer = setInterval(drawWatermark, 1000);
  }
  let wmFps = 60;
  (() => { let n = 0, t0 = performance.now(); const f = (now) => { n++; if (now - t0 >= 1000) { wmFps = (n * 1000) / (now - t0); n = 0; t0 = now; } requestAnimationFrame(f); }; requestAnimationFrame(f); })();

  const CURSOR = {
    Default: "plus", Arrow: "mouse-pointer", "Arrow Filled": "mouse-pointer-2", Click: "mouse-pointer-click", Pointer: "pointer", Hand: "hand",
    Crosshair: "crosshair", Move: "move", Navigation: "navigation", "Navigation Fill": "navigation-2", Mouse: "mouse", Dot: "dot", "Circle Dot": "circle-dot", Target: "target",
  };
  const FILLED = new Set(["Arrow Filled", "Navigation Fill"]);
  let cur = null, curSvgCache = {}, curPos = null;
  async function cursorSvg(name) {
    if (curSvgCache[name]) return curSvgCache[name];
    const res = await fetch("./assets/icons/lucide/" + name + ".svg");
    if (!res.ok) throw new Error("no icon");
    return (curSvgCache[name] = await res.text());
  }
  let curTok = 0;
  async function drawCursor() {
    const enabled = get("CustomCursorEnabled") !== false && !MOBILE;
    if (!enabled) { if (cur) cur.style.display = "none"; document.documentElement.classList.remove("sav-nocursor"); return; }
    if (!cur) {
      cur = document.createElement("div"); cur.className = "sav-cursor"; document.body.appendChild(cur);
      window.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; curPos = [e.clientX, e.clientY]; cur.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; if (cur.dataset.ok) cur.style.display = "block"; }, { passive: true });
      document.addEventListener("pointerleave", () => { cur.style.display = "none"; });
    }
    const my = ++curTok;
    const px = Math.max(1, +get("CursorIconSize") || 2) * 10;
    const colour = (() => { const v = get("CursorColor"); if (!v) return "#ffffff"; if (typeof v === "string") return v.startsWith("#") || v.startsWith("rgb") ? v : "#" + v; return hex([v.r, v.g, v.b].map((x) => (x <= 1 ? x * 255 : x))); })();
    const custom = bgUrl(get("CursorCustomImageID"));
    const preset = get("CursorPreset") || "Default";
    let html = "";
    let center = true;
    if (custom) html = `<img src="${custom.replace(/"/g, "%22")}" width="${px}" height="${px}" alt="">`;
    else {
      const name = CURSOR[preset] || "plus";
      try {
        let svg = await cursorSvg(name);
        svg = svg.replace(/<!--.*?-->/s, "").replace(/stroke="[^"]*"/, `stroke="${colour}"`).replace(/width="24"/, `width="${px}"`).replace(/height="24"/, `height="${px}"`);
        if (FILLED.has(preset)) svg = svg.replace(/fill="none"/, `fill="${colour}"`);
        html = svg;
        center = !/^(Arrow|Arrow Filled|Click|Pointer|Hand|Navigation|Navigation Fill)$/.test(preset);
      } catch (e) { html = ""; }
    }
    if (my !== curTok) return;
    cur.innerHTML = html;
    const c = cur.firstElementChild;
    if (c) { c.style.marginLeft = center ? -px / 2 + "px" : "-2px"; c.style.marginTop = center ? -px / 2 + "px" : "-2px"; c.style.filter = "drop-shadow(0 1px 1px rgba(0,0,0,.6))"; }
    cur.dataset.ok = html ? "1" : "";
    document.documentElement.classList.toggle("sav-nocursor", !!html);
    if (curPos && html) cur.style.display = "block";
  }
  const refreshCur = presetBtns("Cursor", CUR_LS, "CursorPresetName", "CursorCustomImageID", "CursorSavedPreset", "Cursor", drawCursor);
  const curLoad = BTN["Load Cursor"];
  BTN["Load Cursor"] = (i, b) => {
    const n = get("CursorSavedPreset");
    if (n && CURSOR[n] && !load(CUR_LS, {})[n]) { set("CursorCustomImageID", ""); set("CursorPreset", n); set("CursorPresetName", n); notify("<b>Cursor</b>", `Loaded "${n}"`, 2.5); return; }
    curLoad(i, b);
  };

  on("FontFace", applyFont);
  on("CornerRadiusSlider", () => applyRadius(true));
  on("GUIScale", applyScaleSetting);
  on("TabSpacingSlider", applyTabSpacing);
  on("MenuGradientsDropdown", (v) => { outlineStyle = typeof v === "string" && v ? v : null; drawOutline(); });
  on("MenuKeybindToggle", (v) => { setMenu(v !== false, true); drawKeybinds(); });
  on("MenuKeybind", drawKeybinds);
  on("MenuShowKeybinds", drawKeybinds);
  on("MenuShowKeybindsKey", drawKeybinds);
  on("TabIndicatorStyle", (v) => { indStyle = v || "Glow"; if (window.__savTabs) window.__savTabs.refreshIndicator(); });
  on("TabBarThickness", () => indStyle === "Bar" && window.__savTabs && window.__savTabs.refreshIndicator());
  on("TabBarHeight", () => indStyle === "Bar" && window.__savTabs && window.__savTabs.refreshIndicator());
  on("TabBounceStyle", () => {
    const T = window.__savTabs; const a = T && T.buttons().find((b) => b.getAttribute("data-state") === "active");
    if (a) bounce(a, [], 1, true);
  });
  for (const k of ["BackgroundRotation", "BackgroundWidth", "BackgroundHeight", "BackgroundZoom", "BackgroundOffsetX", "BackgroundOffsetZ", "BackgroundTransparency"]) on(k, layoutBackground);
  on("BackgroundImageID", applyBackground);
  for (const k of ["MenuWatermark", "MenuWatermarkSize"]) on(k, drawWatermark);
  on("WmVisibility", (v) => {
    if (!multi(v).length) { set("WmVisibility", lastWm); return; }
    lastWm = v; drawWatermark();
  });
  let lastWm = { Icon: true, SAVITAR: true, FPS: true, Ping: true };
  for (const k of ["CustomCursorEnabled", "CursorColor", "CursorPreset", "CursorCustomImageID", "CursorIconSize"]) on(k, drawCursor);
  on("CursorPreset", (v) => { if (v) set("CursorPresetName", v); if (get("CursorCustomImageID")) set("CursorCustomImageID", ""); });
  on("NotifSide", () => toastBox && toastBox.classList.toggle("left", get("NotifSide") === "Left"));

  function installReclick(root) {
    root.addEventListener("click", (e) => {
      const t = e.target && e.target.closest && e.target.closest('[role="tab"]');
      const l = mainTabList();
      if (!t || !l || !l.contains(t)) return;
      if (t.__savWasActive) bounce(t, [], 1, true);
    }, true);
    root.addEventListener("pointerdown", (e) => {
      const t = e.target && e.target.closest && e.target.closest('[role="tab"]');
      if (t) t.__savWasActive = t.getAttribute("data-state") === "active";
    }, true);
  }

  function boot() {
    const r = $r();
    if (!r || !UI() || !themeBox() || !mainTabList()) { setTimeout(boot, 120); return; }
    const ui = UI();
    for (const [k, v] of Object.entries(saved)) if (KEYIDX[k] !== undefined && !NOPERSIST.test(k)) ui.setState(k, v);
    ov("MenuKeybindToggle", { value: true });
    DEF.MenuKeybindToggle = true;
    loadDefaultTheme();
    refreshThemeList(true);
    refreshBg();
    refreshCur();
    ready = true;
    r.addEventListener("click", onButton, true);
    installDrag(r);
    installReclick(r);
    indStyle = get("TabIndicatorStyle") || "Glow";
    outlineStyle = (typeof get("MenuGradientsDropdown") === "string" && get("MenuGradientsDropdown")) || null;
    applyFont(get("FontFace"));
    applyRadius(false);
    applyScaleSetting();
    applyTabSpacing();
    pushTheme();
    drawOutline();
    drawKeybinds();
    applyBackground();
    drawWatermark();
    drawCursor();
    if (window.__savTabs) window.__savTabs.refreshIndicator();
    new MutationObserver(pushTheme).observe(themeBox(), { attributes: true, attributeFilter: ["style"] });
    setInterval(() => {
      if (outlineStyle && (!ring || !ring.isConnected)) drawOutline();
      if (bgEl && !bgEl.isConnected) applyBackground();
      const l = mainTabList(); if (l && !l.hasAttribute("data-sav-main")) l.setAttribute("data-sav-main", "");
    }, 700);
  }

  fetch(($w() && $w().getAttribute("ui-data-src")) || "./ui-data.json")
    .then((r) => r.json())
    .then((d) => { window.__savUIData = d; mapTab(d); boot(); })
    .catch((e) => console.warn("settings: ui-data", e));

  window.__savSet = { get, set, on, ov, notify, keys: KEY };
})();
