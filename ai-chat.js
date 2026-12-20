
(() => {
  "use strict";

  const widget = () => document.querySelector("obsidian-widget");
  const rootOf = () => (widget() && widget().shadowRoot) || null;

  const ICONS = {
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    send: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
    "panel-left": '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
    "message-square": '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    sparkles: '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
    trash: '<path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    footprints: '<path d="M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z"/><path d="M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z"/><path d="M16 17h4"/><path d="M4 13h4"/>',
    skull: '<path d="m12.5 17-.5-1-.5 1h1z"/><path d="M15 22a1 1 0 0 0 1-1v-1a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20v1a1 1 0 0 0 1 1z"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="12" r="1"/>',
    move: '<path d="M12 2v20"/><path d="m15 19-3 3-3-3"/><path d="m19 9 3 3-3 3"/><path d="M2 12h20"/><path d="m5 9-3 3 3 3"/><path d="m9 5 3-3 3 3"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    ban: '<circle cx="12" cy="12" r="10"/><path d="M4.929 4.929 19.07 19.071"/>',
    "eye-off": '<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/>',
    crosshair: '<circle cx="12" cy="12" r="10"/><line x1="22" x2="18" y1="12" y2="12"/><line x1="6" x2="2" y1="12" y2="12"/><line x1="12" x2="12" y1="6" y2="2"/><line x1="12" x2="12" y1="22" y2="18"/>',
    zap: '<path d="M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z"/>',
    paintbrush: '<path d="m14.622 17.897-10.68-2.913"/><path d="M18.376 2.622a1 1 0 1 1 3.002 3.002L17.36 9.643a.5.5 0 0 0 0 .707l.944.944a2.41 2.41 0 0 1 0 3.408l-.944.944a.5.5 0 0 1-.707 0L8.354 7.348a.5.5 0 0 1 0-.707l.944-.944a2.41 2.41 0 0 1 3.408 0l.944.944a.5.5 0 0 0 .707 0z"/><path d="M9 8c-1.804 2.71-3.97 3.46-6.583 3.948a.507.507 0 0 0-.302.819l7.32 8.883a1 1 0 0 0 1.185.204C12.735 20.405 16 16.792 16 15"/>',
    "volume-2": '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
    "circle-slash": '<circle cx="12" cy="12" r="10"/><line x1="9" x2="15" y1="15" y2="9"/>',
  };

  function icon(name, size) {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("width", size || 18);
    svg.setAttribute("height", size || 18);
    svg.style.cssText = "width:" + (size || 18) + "px;height:" + (size || 18) + "px;flex:0 0 auto;pointer-events:none;";
    svg.innerHTML = ICONS[name] || "";
    return svg;
  }

  const fold = (s) =>
    String(s || "")
      .toLowerCase()
      .replace(/\u0131/g, "i").replace(/\u015f/g, "s").replace(/\u011f/g, "g")
      .replace(/\u00fc/g, "u").replace(/\u00f6/g, "o").replace(/\u00e7/g, "c")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  const esc = (s) =>
    String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const stripTags = (s) => String(s || "").replace(/<[^>]*>/g, "").trim();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  let store = { chats: [], activeId: null };
  const save = () => {};

  const uid = () => "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const activeChat = () => store.chats.find((c) => c.id === store.activeId) || null;

  function newChat() {
    const empty = store.chats.find((c) => !c.messages.length);
    if (empty) {
      store.activeId = empty.id;
      save();
      return empty;
    }
    const chat = { id: uid(), title: "New chat", messages: [], createdAt: Date.now() };
    store.chats.push(chat);
    store.activeId = chat.id;
    save();
    return chat;
  }

  let UI = null;
  let FEATURES = [];
  const SCRIPT_VER = (() => {
    try {
      const src = document.currentScript && document.currentScript.src;
      const v = src ? new URL(src).searchParams.get("v") : null;
      return v || String(Date.now());
    } catch (e) { return String(Date.now()); }
  })();
  const dataReady = fetch("./ui-data.json?v=" + SCRIPT_VER)
    .then((r) => r.json())
    .then((d) => {
      UI = d;
      const seen = new Set();
      for (const [tab, t] of Object.entries(d.tabs || {})) {
        const visit = (node, group) => {
          if (!node || typeof node !== "object") return;
          if (Array.isArray(node)) { node.forEach((x) => visit(x, group)); return; }
          const type = node.type;
          const text = stripTags(node.text);
          if (text && ["Toggle", "Button", "Dropdown", "Slider", "Input", "Keybind"].includes(type)) {
            const key = type + "|" + text + "|" + tab;
            if (!seen.has(key)) {
              seen.add(key);
              FEATURES.push({ tab, text, type, group: group || "", value: node.value });
            }
          }
          const gname = node.type === "Groupbox" || node.type === "Tabbox" ? stripTags(node.name) : group;
          for (const [k, v] of Object.entries(node)) {
            if (k === "properties" && v && typeof v === "object") continue;
            if (v && typeof v === "object") visit(v, gname);
          }
        };
        visit(t, "");
      }
      return d;
    })
    .catch(() => null);

  const TABS = () =>
    UI ? Object.keys(UI.tabs || {}) : ["Home", "Player", "Target", "Blobman", "Utilities", "Visual", "Telekinesis", "AI Assistant"];

  function matchTab(query) {
    const q = fold(query);
    let best = null;
    let bestScore = 0;
    for (const name of TABS()) {
      const n = fold(name);
      let score = 0;
      if (n === q) score = 100;
      else if (n.includes(q) && q.length >= 3) score = 60 + q.length;
      else if (q.includes(n) && n.length >= 3) score = 70;
      if (score > bestScore) { bestScore = score; best = name; }
    }
    return bestScore >= 50 ? best : null;
  }

  function findFeatures(query, tab) {
    const STOP = /\b(ac|acar|kapat|kapa|enable|disable|turn|on|off|toggle|aktif|pasif|et|yap|the|please|lutfen|savitar|hangi|sekmede|sekmesinde|sekmesi|sekme|tab|nerede|nedir|ne|ise|yarar|demek|means|which|where|what|is|does|do|a|an|for|of|to|and|ve|bir|bana|ben|mi|mu|misin|misiniz|nasil|neler|ozellik|listele|list)\b/g;
    const q = fold(query).replace(STOP, " ").replace(/\s+/g, " ").trim();
    if (!q) return [];
    let pool = FEATURES;
    if (tab) pool = pool.filter((f) => f.tab === tab);
    const qt = q.split(" ");
    const out = [];
    for (const f of pool) {
      const label = fold(f.text);
      const lt = label.split(" ");
      let score = 0;
      if (label === q) score = 130;
      else if (lt.every((x) => qt.includes(x))) score = 118 - Math.min(30, qt.length - lt.length);
      else if (label.startsWith(q)) score = 95 - Math.min(20, label.length - q.length);
      else if (label.includes(q)) score = 80;
      else {
        let hits = 0;
        for (const t of qt) {
          if (t.length < 3) continue;
          if (lt.some((x) => x.startsWith(t) || t.startsWith(x))) hits++;
        }
        if (hits) score = 30 + hits * 12;
      }
      if (score > 0) out.push({ f, score });
    }
    const PRIO = { Target: 0, Blobman: 1 };
    out.sort((a, b) => b.score - a.score || (PRIO[a.f.tab] ?? 5) - (PRIO[b.f.tab] ?? 5) || a.f.text.length - b.f.text.length);
    return out;
  }

  const activeTabName = () => {
    const root = rootOf();
    if (!root) return "";
    const el = root.querySelector('[role="tab"][data-state="active"]');
    return el ? (el.getAttribute("title") || "").trim() : "";
  };

  function clickEl(el) {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    const x = r.left + Math.min(12, Math.max(2, r.width / 2));
    const y = r.top + Math.min(12, Math.max(2, r.height / 2));
    for (const type of ["pointerover", "pointerenter", "pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
      const Ctor = type.startsWith("pointer") && window.PointerEvent ? PointerEvent : MouseEvent;
      el.dispatchEvent(new Ctor(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, pointerId: 1, isPrimary: true }));
    }
    return true;
  }

  function tabEl(name) {
    const root = rootOf();
    if (!root) return null;
    return [...root.querySelectorAll('[role="tablist"] [role="tab"]')].find((b) => (b.getAttribute("title") || "").trim() === name) || null;
  }

  async function openTab(name) {
    if (activeTabName() === name) return true;
    const el = tabEl(name);
    if (!el) return false;
    clickEl(el);
    for (let i = 0; i < 60; i++) {
      if (activeTabName() === name) { await sleep(120); return true; }
      await sleep(50);
    }
    return activeTabName() === name;
  }

  function leafByText(text) {
    const root = rootOf();
    if (!root) return null;
    const want = fold(text);
    const all = [...root.querySelectorAll("div,span")].filter((e) => e.children.length === 0 && fold(e.textContent) === want);
    return all.find((e) => e.getClientRects().length > 0) || all[0] || null;
  }

  function rowFor(leaf) {
    if (!leaf) return null;
    const local = leaf.closest(".sav-mrow");
    if (local) return local;
    const row = leaf.closest('div[class*="h-[18px]"]');
    if (row) return row;
    const btn = leaf.closest("button");
    if (btn) return btn;
    return leaf.parentElement ? leaf.parentElement.parentElement : null;
  }

  function readState(row) {
    if (!row) return null;
    if (row.classList.contains("sav-mrow")) return row.dataset.on === "1";
    const cb = row.querySelector("svg.lucide-check");
    if (cb) {
      const op = parseFloat(cb.style.opacity || getComputedStyle(cb).opacity || "1");
      return op > 0.5;
    }
    const inp = row.querySelector('input[type="checkbox"]');
    if (inp) return !!inp.checked;
    const sw = row.querySelector('[role="switch"],[aria-checked]');
    if (sw) return sw.getAttribute("aria-checked") === "true";
    return null;
  }

  const RISKY = /unload|rejoin|server hop|shutdown|leave|copy|discord|delete|reset/i;

  async function applyFeature(feature, wantOn) {
    const backToAI = activeTabName() === "AI Assistant";
    const ok = await openTab(feature.tab);
    if (!ok) return { ok: false, reason: "tab" };
    for (let i = 0; i < 40; i++) {
      if (leafByText(feature.text)) break;
      await sleep(50);
    }
    const row = rowFor(leafByText(feature.text));
    let out;
    if (!row) out = { ok: false, reason: "missing" };
    else if (feature.type === "Button") {
      if (RISKY.test(feature.text)) out = { ok: false, reason: "risky" };
      else {
        clickEl(row);
        await sleep(120);
        out = { ok: true, pressed: true, tab: feature.tab };
      }
    } else {
      const before = readState(row);
      if (before === null) {
        clickEl(row);
        await sleep(150);
        out = { ok: true, changed: true, state: null, tab: feature.tab };
      } else if (before === wantOn) {
        out = { ok: true, changed: false, state: before, tab: feature.tab };
      } else {
        clickEl(row);
        await sleep(180);
        let after = readState(row);
        if (after !== wantOn) { clickEl(row); await sleep(180); after = readState(row); }
        out = { ok: after === wantOn, changed: true, state: after, tab: feature.tab };
      }
    }
    if (backToAI) await openTab("AI Assistant");
    return out;
  }

  function stats() {
    const root = rootOf();
    const text = (sel) => {
      const el = root && root.querySelector(sel);
      return el ? el.textContent.trim() : "";
    };
    const g = window.__SAVSTATS;
    if (g) {
      const s = Math.floor((Date.now() - g.start) / 1000);
      const p = (n) => String(n).padStart(2, "0");
      return {
        fps: g.fps + " FPS",
        session: p(Math.floor(s / 3600)) + ":" + p(Math.floor((s % 3600) / 60)) + ":" + p(s % 60),
        clock: (() => { const d = new Date(); const p = (n) => String(n).padStart(2, "0"); return p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds()); })(),
      };
    }
    return { fps: text("#savFps") || "—", session: text("#savSession") || "—", clock: text("#savClock") || "—" };
  }

  function fmtInline(s) {
    return esc(s)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
      .replace(/(^|\s)\*([^*\n]+)\*/g, "$1<i>$2</i>");
  }

  function renderMarkdown(text) {
    const lines = String(text || "").replace(/\r/g, "").split("\n");
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (/^```/.test(line)) {
        const buf = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i])) { buf.push(lines[i]); i++; }
        i++;
        out.push('<pre><code>' + esc(buf.join("\n")) + "</code></pre>");
        continue;
      }
      if (/^\s*\|.*\|\s*$/.test(line)) {
        const rows = [];
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
          const cells = lines[i].trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
          if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells);
          i++;
        }
        if (rows.length) {
          let html = '<table><thead><tr>';
          rows[0].forEach((c) => { html += "<th>" + fmtInline(c) + "</th>"; });
          html += "</tr></thead><tbody>";
          rows.slice(1).forEach((r) => {
            html += "<tr>";
            r.forEach((c) => { html += "<td>" + fmtInline(c) + "</td>"; });
            html += "</tr>";
          });
          html += "</tbody></table>";
          out.push(html);
        }
        continue;
      }
      if (/^\s*([-*•]|\d+\.)\s+/.test(line)) {
        const ordered = /^\s*\d+\./.test(line);
        const tag = ordered ? "ol" : "ul";
        let html = "<" + tag + ">";
        while (i < lines.length && /^\s*([-*•]|\d+\.)\s+/.test(lines[i])) {
          html += "<li>" + fmtInline(lines[i].replace(/^\s*([-*•]|\d+\.)\s+/, "")) + "</li>";
          i++;
        }
        html += "</" + tag + ">";
        out.push(html);
        continue;
      }
      if (/^\s*#{1,4}\s+/.test(line)) {
        out.push("<div class='h'>" + fmtInline(line.replace(/^\s*#{1,4}\s+/, "")) + "</div>");
        i++;
        continue;
      }
      if (!line.trim()) { i++; continue; }
      const buf = [line];
      i++;
      while (i < lines.length && lines[i].trim() && !/^\s*([-*•]|\d+\.)\s+/.test(lines[i]) && !/^```/.test(lines[i]) && !/^\s*\|.*\|\s*$/.test(lines[i]) && !/^\s*#{1,4}\s+/.test(lines[i])) {
        buf.push(lines[i]);
        i++;
      }
      out.push("<p>" + buf.map(fmtInline).join("<br>") + "</p>");
    }
    return out.join("");
  }

  function helpText() {
    return "**SAVITAR AI Assistant** — here is what I can do:\n\n" +
      "- **Toggle controls:** `turn off Fps Boost`, `turn on Kick`\n" +
      "- **Open tabs:** `open Target`, `go to Utilities`\n" +
      "- **Find features:** `where is Kick?`, `what is Corruption?`\n" +
      "- **List controls:** `what's in Target?`\n" +
      "- **Status:** `fps`, `session`\n\n" +
      "Type a command and I will handle it.";
  }

  function describeFeature(f) {
    const state = (() => {
      const row = rowFor(leafByText(f.text));
      return readState(row);
    })();
    const stateTxt = state === null ? "state unknown" : state ? "on" : "off";
    return "**" + f.text + "** is in the **" + f.tab + "** tab" + (f.group ? " (" + f.group + ")" : "") + ".\n\nIt is currently **" + stateTxt + "**. The script ships no description for this control, so I will not invent one.";
  }

  function listTab(tab) {
    const items = FEATURES.filter((f) => f.tab === tab);
    if (!items.length) return "I could not find any controls in **" + tab + "**.";
    const names = [...new Set(items.map((f) => f.text))].slice(0, 18);
    return "Controls in **" + tab + "**:\n\n" + names.map((n) => "- " + n).join("\n") +
      (items.length > names.length ? "\n\n_…and more._" : "");
  }

  async function answer(text) {
    return "I'm the AI Assistant running inside the SAVITAR script. This chat is only a preview, so I don't have access to use AI here.";
  }

  const CSS = `
  .sav-ai{position:relative;display:flex;gap:8px;width:100%;height:100%;padding:8px;box-sizing:border-box;color:var(--font-color);font-family:Inter,"Segoe UI",system-ui,sans-serif;overflow:hidden}
  .sav-ai *{box-sizing:border-box}
  .sav-ai button{font-family:inherit}
  .sav-ai-side{width:208px;flex:0 0 208px;background:var(--background-color);border:1px solid var(--outline-color);border-radius:10px;display:flex;flex-direction:column;padding:12px 10px;gap:9px;min-height:0}
  .sav-ai-brand{display:flex;align-items:center;gap:10px;padding:0 2px}
  .sav-ai-tile{width:40px;height:40px;border-radius:10px;background:var(--main-color);border:1px solid var(--outline-color);display:flex;align-items:center;justify-content:center;flex:0 0 auto}
  .sav-ai-tile img{width:34px;height:34px;object-fit:contain}
  .sav-ai-brand b{font-size:15px;line-height:18px;display:block}
  .sav-ai-brand span{font-size:11px;line-height:14px;color:#89898a;display:block}
  .sav-ai-new{height:40px;border-radius:9px;background:var(--main-color);border:1px solid var(--outline-color);display:flex;align-items:center;gap:10px;color:var(--font-color);padding:0 12px;font-size:13px;cursor:pointer}
  .sav-ai-new:hover{filter:brightness(1.15)}
  .sav-ai-new svg{color:var(--accent-color)}
  .sav-ai-chatshead{display:flex;align-items:center;justify-content:center;gap:5px;color:#c4c4c5;font-size:11px;font-weight:700;margin:4px 0 0;position:relative;padding:4px 0}
  .sav-ai-chatshead:before,.sav-ai-chatshead:after{content:"";height:2px;flex:1;background:linear-gradient(90deg,transparent,var(--outline-color))}
  .sav-ai-chatshead:after{background:linear-gradient(270deg,transparent,var(--outline-color))}
  .sav-ai-chatlist{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:3px;scrollbar-width:thin}
  .sav-ai-chatlist::-webkit-scrollbar{width:3px}
  .sav-ai-chatlist::-webkit-scrollbar-thumb{background:var(--outline-color);border-radius:2px}
  .sav-ai-chatitem{position:relative;display:flex;align-items:center;gap:6px;padding:8px 9px;border-radius:8px;font-size:12px;line-height:15px;color:#c9c9ca;cursor:pointer;border:1px solid transparent}
  .sav-ai-chatitem:hover{background:var(--main-color)}
  .sav-ai-chatitem.active{background:var(--main-color);border-color:var(--outline-color);color:#fff}
  .sav-ai-chatitem .acts{display:flex;align-items:center;gap:1px;margin-left:auto;opacity:0;transition:opacity .12s ease}
  .sav-ai-chatitem:hover .acts,.sav-ai-chatitem.active .acts{opacity:1}
  .sav-ai-act{width:22px;height:22px;flex:0 0 22px;border:0;background:transparent;color:#89898a;display:flex;align-items:center;justify-content:center;border-radius:5px;cursor:pointer;padding:0}
  .sav-ai-act:hover{background:rgba(255,255,255,.09);color:#fff}
  .sav-ai-act.del:hover,.sav-ai-act.armed{color:#ff6b6b}
  .sav-ai-reninput{position:absolute;left:8px;right:8px;top:4px;bottom:4px;z-index:5;background:var(--background-color);border:1px solid var(--accent-color);border-radius:7px;color:var(--font-color);font:12px Inter,sans-serif;padding:0 8px;outline:none}
  .sav-ai-chatitem span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .sav-ai-empty{color:#6f7073;font-size:11px;text-align:center;padding:16px 6px}
  .sav-ai-main{flex:1;min-width:0;background:var(--background-color);border:1px solid var(--outline-color);border-radius:10px;display:flex;flex-direction:column;overflow:hidden;min-height:0}
  .sav-ai-head{height:56px;flex:0 0 56px;display:flex;align-items:center;gap:10px;padding:0 12px;border-bottom:1px solid var(--outline-color)}
  .sav-ai-head .t{flex:1;min-width:0;overflow:hidden}
  .sav-ai-head b{display:block;font-size:14px;line-height:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .sav-ai-head span{display:block;font-size:11px;line-height:14px;color:#89898a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .sav-ai-ibtn{width:36px;height:36px;flex:0 0 36px;border-radius:8px;border:1px solid var(--outline-color);background:var(--main-color);color:var(--font-color);display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}
  .sav-ai-ibtn:hover{filter:brightness(1.18)}
  .sav-ai-search{padding:0;height:0;overflow:hidden;border-bottom:1px solid transparent;transition:height .15s ease}
  .sav-ai-search.open{height:46px;border-bottom-color:var(--outline-color);padding:7px 12px}
  .sav-ai-search .fld{display:flex;align-items:center;gap:8px;height:32px;border:1px solid var(--outline-color);background:var(--main-color);border-radius:9px;padding:0 8px 0 10px}
  .sav-ai-search input{flex:1;min-width:0;background:transparent;border:0;outline:0;color:var(--font-color);font:13px Inter,sans-serif}
  .sav-ai-search .hits{font-size:11px;color:var(--accent-color);white-space:nowrap}
  .sav-ai-msgs{flex:1;min-height:0;overflow-y:auto;padding:14px 16px 6px;display:flex;flex-direction:column;gap:14px;scrollbar-width:thin}
  .sav-ai-msgs::-webkit-scrollbar{width:4px}
  .sav-ai-msgs::-webkit-scrollbar-thumb{background:var(--outline-color);border-radius:2px}
  .sav-ai-msg{display:flex;flex-direction:column;gap:5px;max-width:100%}
  .sav-ai-msg.user{align-items:flex-end}
  .sav-ai-msg.ai .sav-ai-bubble{padding:0}
  .sav-ai-msg .who{display:flex;align-items:center;gap:6px;font-size:11px;font-weight:700;color:var(--accent-color)}
  .sav-ai-msg .who img{width:18px;height:18px;object-fit:contain;border-radius:4px}
  .sav-ai-bubble{max-width:100%;border:0;background:transparent;border-radius:10px;padding:0;font-size:13px;line-height:1.5;overflow-wrap:anywhere}
  .sav-ai-msg.user .sav-ai-bubble{max-width:78%;border:1px solid var(--outline-color);background:var(--main-color);padding:9px 12px}
  .sav-ai-bubble p{margin:0 0 6px}
  .sav-ai-bubble p:last-child{margin-bottom:0}
  .sav-ai-bubble b{font-weight:700;color:#fff}
  .sav-ai-bubble .h{font-size:13px;font-weight:700;margin:2px 0 4px;color:#fff}
  .sav-ai-bubble ul,.sav-ai-bubble ol{margin:4px 0 6px;padding-left:18px}
  .sav-ai-bubble ul{list-style:disc outside}
  .sav-ai-bubble ol{list-style:decimal outside}
  .sav-ai-bubble li{display:list-item}
  .sav-ai-bubble li{margin:2px 0}
  .sav-ai-bubble code{background:rgba(255,255,255,.07);border:1px solid var(--outline-color);border-radius:4px;padding:1px 4px;font-family:Consolas,monospace;font-size:12px}
  .sav-ai-bubble pre{background:#121214;border:1px solid var(--outline-color);border-radius:7px;padding:8px 10px;overflow:auto;margin:6px 0}
  .sav-ai-bubble pre code{border:0;background:transparent;padding:0}
  .sav-ai-bubble table{border-collapse:collapse;width:100%;margin:6px 0;font-size:12px}
  .sav-ai-bubble th,.sav-ai-bubble td{border-bottom:1px solid var(--outline-color);padding:4px 6px;text-align:left}
  .sav-ai-bubble th{color:#fff}
  .sav-ai-composer{margin:0 12px 6px;border:1px solid var(--outline-color);border-radius:10px;background:var(--main-color);display:flex;align-items:flex-end;gap:6px;padding:5px 5px 5px 10px}
  .sav-ai-composer:focus-within{border-color:var(--accent-color)}
  .sav-ai-composer textarea{flex:1;min-width:0;background:transparent;border:0;outline:0;color:var(--font-color);font:13px/1.45 Inter,sans-serif;resize:none;max-height:110px;padding:7px 0;margin:0}
  .sav-ai-composer textarea::placeholder{color:#6f7073}
  .sav-ai-send{width:34px;height:34px;flex:0 0 34px;border-radius:8px;border:0;background:var(--accent-color);color:var(--background-color);display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}
  .sav-ai-send:disabled{opacity:.45;cursor:default}
  .sav-ai-typing{display:flex;gap:4px;align-items:center;height:18px}
  .sav-ai-typing i{width:6px;height:6px;border-radius:50%;background:#9a9a9c;display:block;animation:savai-b 1s infinite ease-in-out}
  .sav-ai-send svg{stroke:var(--background-color)}
  .sav-ai-typing i:nth-child(2){animation-delay:.15s}
  .sav-ai-typing i:nth-child(3){animation-delay:.3s}
  @keyframes savai-b{0%,80%,100%{transform:translateY(0);opacity:.4}40%{transform:translateY(-3px);opacity:1}}
  .sav-ai.hide-side .sav-ai-side{display:none}
  .sav-ai.compact .sav-ai-side{position:absolute;z-index:20;left:8px;top:8px;bottom:8px;width:232px;box-shadow:0 12px 40px rgba(0,0,0,.6)}
  .sav-ai.compact .sav-ai-main{width:100%}
  `;

  function ensureStyles(root) {
    if (root.querySelector("style[data-sav-ai]")) return;
    const st = document.createElement("style");
    st.setAttribute("data-sav-ai", "1");
    st.textContent = CSS;
    root.appendChild(st);
  }

  let els = null;
  let aiRoot = null;
  let searchQuery = "";
  let typing = false;

  function chatIconName(title) {
    const t = fold(title || "");
    const rules = [
      ["kick", "footprints"], ["bring", "move"], ["teleport", "move"], ["tp", "move"],
      ["lock", "lock"], ["kill", "skull"], ["corruption", "sparkles"], ["void", "circle-slash"],
      ["gucci", "ban"], ["invis", "eye-off"], ["target", "crosshair"], ["fps", "zap"],
      ["boost", "zap"], ["theme", "paintbrush"], ["sound", "volume-2"], ["music", "volume-2"],
      ["delete", "trash"], ["sil", "trash"],
    ];
    for (const [kw, ic] of rules) if (t.includes(kw)) return ic;
    return "message-square";
  }

  function startRename(row, titleEl, chat) {
    if (row.querySelector(".sav-ai-reninput")) return;
    const inp = document.createElement("input");
    inp.className = "sav-ai-reninput";
    inp.value = chat.title || "New chat";
    inp.maxLength = 40;
    inp.spellcheck = false;
    row.appendChild(inp);
    titleEl.style.visibility = "hidden";
    const finish = (commit) => {
      if (!inp.isConnected) return;
      if (commit) {
        const v = inp.value.trim();
        if (v) { chat.title = v.slice(0, 40); save(); }
      }
      inp.remove();
      titleEl.style.visibility = "";
      renderChats();
      if (store.activeId === chat.id && els) els.title.textContent = chat.title || "New chat";
    };
    inp.addEventListener("click", (e) => e.stopPropagation());
    inp.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter") { e.preventDefault(); finish(true); }
      else if (e.key === "Escape") { e.preventDefault(); finish(false); }
    });
    inp.addEventListener("blur", () => finish(false));
    setTimeout(() => { inp.focus(); inp.select(); }, 0);
  }

  function renderChats() {
    if (!els) return;
    const list = els.chatList;
    list.innerHTML = "";
    if (!store.chats.length) {
      const e = document.createElement("div");
      e.className = "sav-ai-empty";
      e.textContent = "No chats yet";
      list.appendChild(e);
      if (els.count) els.count.textContent = "0 CHATS";
      return;
    }
    for (const c of store.chats.slice().reverse()) {
      const active = c.id === store.activeId;
      const row = document.createElement("div");
      row.className = "sav-ai-chatitem" + (active ? " active" : "");
      const ico = icon(chatIconName(c.title), 13);
      ico.style.color = active ? "var(--accent-color)" : "#89898a";
      row.appendChild(ico);
      const span = document.createElement("span");
      span.textContent = c.title || "New chat";
      row.appendChild(span);

      const acts = document.createElement("div");
      acts.className = "acts";
      const ren = document.createElement("button");
      ren.className = "sav-ai-act";
      ren.title = "Rename";
      ren.appendChild(icon("pencil", 13));
      ren.addEventListener("click", (e) => {
        e.stopPropagation();
        startRename(row, span, c);
      });
      const del = document.createElement("button");
      del.className = "sav-ai-act del";
      del.title = "Delete";
      del.appendChild(icon("trash", 13));
      let armed = false;
      let armTimer = null;
      del.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!armed) {
          armed = true;
          del.classList.add("armed");
          del.replaceChildren(icon("check", 13));
          armTimer = setTimeout(() => {
            armed = false;
            del.classList.remove("armed");
            del.replaceChildren(icon("trash", 13));
          }, 2500);
          return;
        }
        clearTimeout(armTimer);
        del.disabled = true;
        const h = row.offsetHeight;
        row.style.overflow = "hidden";
        row.style.height = h + "px";
        row.style.transition = "opacity .14s ease, height .24s ease, padding .24s ease";
        requestAnimationFrame(() => {
          row.style.opacity = "0";
          row.style.height = "0px";
          row.style.paddingTop = "0px";
          row.style.paddingBottom = "0px";
        });
        setTimeout(() => {
          store.chats = store.chats.filter((x) => x.id !== c.id);
          if (store.activeId === c.id) {
            store.activeId = store.chats.length ? store.chats[store.chats.length - 1].id : null;
          }
          save();
          if (!store.chats.length) newChat();
          renderKey();
        }, 300);
      });
      acts.append(ren, del);
      row.appendChild(acts);

      row.addEventListener("click", () => {
        store.activeId = c.id;
        save();
        renderKey();
      });
      list.appendChild(row);
    }
    if (els.count) els.count.textContent = store.chats.length + (store.chats.length === 1 ? " CHAT" : " CHATS");
  }

  function messageNode(m, tr) {
    const wrap = document.createElement("div");
    wrap.className = "sav-ai-msg " + (m.role === "user" ? "user" : "ai");
    if (m.role === "assistant") {
      const who = document.createElement("div");
      who.className = "who";
      const img = document.createElement("img");
      img.src = "./assets/pt/icon_small.png";
      img.alt = "";
      who.appendChild(img);
      const b = document.createElement("span");
      b.textContent = "SAVITAR";
      who.appendChild(b);
      wrap.appendChild(who);
    }
    const bubble = document.createElement("div");
    bubble.className = "sav-ai-bubble";
    bubble.innerHTML = renderMarkdown(m.text);
    wrap.appendChild(bubble);
    return wrap;
  }

  function renderMessages() {
    if (!els) return;
    const box = els.msgs;
    box.innerHTML = "";
    const chat = activeChat();
    if (!chat || !chat.messages.length) return;
    const q = fold(searchQuery);
    for (const m of chat.messages) {
      if (q && !fold(m.text).includes(q)) continue;
      box.appendChild(messageNode(m));
    }
    if (!q) box.scrollTop = box.scrollHeight;
  }

  function renderKey() {
    if (!els) return;
    const chat = activeChat();
    els.title.textContent = chat ? (chat.title || "New chat") : "New chat";
    els.sub.textContent = "SAVITAR AI";
    renderChats();
    renderMessages();
  }

  async function send(text) {
    const value = String(text || "").trim();
    if (!value || typing) return;
    let chat = activeChat();
    if (!chat) chat = newChat();
    chat.messages.push({ role: "user", text: value, at: Date.now() });
    if (!chat.title || chat.title === "New chat") chat.title = value.slice(0, 42) + (value.length > 42 ? "…" : "");
    save();
    if (els) {
      els.input.value = "";
      els.input.style.height = "auto";
      els.send.disabled = true;
      if (searchQuery) {
        searchQuery = "";
        els.sinput.value = "";
        els.hits.textContent = "";
        els.searchWrap.classList.remove("open");
      }
      renderKey();
      els.msgs.scrollTop = els.msgs.scrollHeight;
      typing = true;
      const t = document.createElement("div");
      t.className = "sav-ai-msg ai";
      t.dataset.typing = "1";
      const who = document.createElement("div");
      who.className = "who";
      const img = document.createElement("img");
      img.src = "./assets/pt/icon_small.png";
      who.appendChild(img);
      const b = document.createElement("span");
      b.textContent = "SAVITAR";
      who.appendChild(b);
      t.appendChild(who);
      const bubble = document.createElement("div");
      bubble.className = "sav-ai-bubble";
      const dots = document.createElement("div");
      dots.className = "sav-ai-typing";
      dots.innerHTML = "<i></i><i></i><i></i>";
      bubble.appendChild(dots);
      t.appendChild(bubble);
      els.msgs.appendChild(t);
      els.msgs.scrollTop = els.msgs.scrollHeight;
    }

    await sleep(420);
    let reply;
    try {
      reply = await answer(value);
    } catch (e) {
      reply = "Something went wrong. Can you try that again?";
    }
    typing = false;
    chat.messages.push({ role: "assistant", text: reply, at: Date.now() });
    save();
    mount();
    if (els) {
      const t = els.msgs.querySelector('[data-typing="1"]');
      if (t) t.remove();
      renderMessages();
      els.msgs.scrollTop = els.msgs.scrollHeight;
      els.input.focus();
    }
  }

  function buildRoot() {
    const wrap = document.createElement("div");
    wrap.className = "sav-ai";

    const side = document.createElement("aside");
    side.className = "sav-ai-side";
    side.innerHTML =
      '<div class="sav-ai-brand"><div class="sav-ai-tile"><img src="./assets/pt/icon_small.png" alt=""></div>' +
      "<div><b>SAVITAR</b><span>AI Assistant</span></div></div>";
    const newBtn = document.createElement("button");
    newBtn.className = "sav-ai-new";
    newBtn.appendChild(icon("plus", 16));
    const ntxt = document.createElement("span");
    ntxt.textContent = "New chat";
    newBtn.appendChild(ntxt);
    newBtn.addEventListener("click", () => {
      newChat();
      renderKey();
    });
    side.appendChild(newBtn);
    const chead = document.createElement("div");
    chead.className = "sav-ai-chatshead";
    const cicon = icon("message-square", 12);
    chead.appendChild(cicon);
    const ccount = document.createElement("span");
    ccount.dataset.count = "1";
    ccount.textContent = "0 CHATS";
    chead.appendChild(ccount);
    side.appendChild(chead);
    const chatList = document.createElement("div");
    chatList.className = "sav-ai-chatlist";
    side.appendChild(chatList);

    const main = document.createElement("section");
    main.className = "sav-ai-main";
    const head = document.createElement("div");
    head.className = "sav-ai-head";
    const toggle = document.createElement("button");
    toggle.className = "sav-ai-ibtn";
    toggle.title = "Toggle sidebar";
    toggle.appendChild(icon("panel-left", 18));
    toggle.addEventListener("click", () => wrap.classList.toggle("hide-side"));
    const titles = document.createElement("div");
    titles.className = "t";
    titles.innerHTML = "<b>New chat</b><span>SAVITAR AI</span>";
    const searchBtn = document.createElement("button");
    searchBtn.className = "sav-ai-ibtn";
    searchBtn.title = "Search in chat";
    searchBtn.appendChild(icon("search", 17));
    head.append(toggle, titles, searchBtn);

    const searchWrap = document.createElement("div");
    searchWrap.className = "sav-ai-search";
    const fld = document.createElement("div");
    fld.className = "fld";
    fld.appendChild(icon("search", 14));
    const sinput = document.createElement("input");
    sinput.placeholder = "Search in chat...";
    const hits = document.createElement("span");
    hits.className = "hits";
    const sclose = document.createElement("button");
    sclose.className = "sav-ai-ibtn";
    sclose.style.cssText = "width:22px;height:22px;flex:0 0 22px;border:0;background:transparent";
    sclose.appendChild(icon("x", 13));
    fld.append(sinput, hits, sclose);
    searchWrap.appendChild(fld);

    const msgs = document.createElement("div");
    msgs.className = "sav-ai-msgs";
    const composer = document.createElement("div");
    composer.className = "sav-ai-composer";
    const input = document.createElement("textarea");
    input.rows = 1;
    input.placeholder = "Ask SAVITAR anything...";
    const sendBtn = document.createElement("button");
    sendBtn.className = "sav-ai-send";
    sendBtn.disabled = true;
    sendBtn.title = "Send";
    sendBtn.appendChild(icon("send", 17));
    composer.append(input, sendBtn);

    main.append(head, searchWrap, msgs, composer);
    wrap.append(side, main);

    els = {
      wrap, side, chatList, title: titles.querySelector("b"), sub: titles.querySelector("span"),
      msgs, input, send: sendBtn, searchWrap, sinput, hits, count: ccount,
    };

    input.addEventListener("input", () => {
      input.style.height = "auto";
      input.style.height = Math.min(110, input.scrollHeight) + "px";
      sendBtn.disabled = !input.value.trim() || typing;
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        send(input.value);
      }
    });
    sendBtn.addEventListener("click", () => send(input.value));

    searchBtn.addEventListener("click", () => {
      const open = searchWrap.classList.toggle("open");
      if (open) sinput.focus();
    });
    sclose.addEventListener("click", () => {
      searchWrap.classList.remove("open");
      sinput.value = "";
      searchQuery = "";
      hits.textContent = "";
      renderMessages();
    });
    sinput.addEventListener("input", () => {
      searchQuery = sinput.value.trim();
      const chat = activeChat();
      const n = chat ? chat.messages.filter((m) => fold(m.text).includes(fold(searchQuery))).length : 0;
      hits.textContent = searchQuery ? n + (n === 1 ? " hit" : " hits") : "";
      renderMessages();
      if (searchQuery && chat) {
        const first = [...els.msgs.querySelectorAll(".sav-ai-msg")][0];
        if (first) first.scrollIntoView({ block: "nearest" });
      }
    });

    const ro = new ResizeObserver(() => {
      const w = wrap.clientWidth;
      const compact = w > 0 && w < 560;
      wrap.classList.toggle("compact", compact);
      if (compact) wrap.classList.add("hide-side");
    });
    ro.observe(wrap);

    return wrap;
  }

  function mount() {
    const root = rootOf();
    if (!root) return;
    ensureStyles(root);
    const panel = root.querySelector('[role="tabpanel"][data-state="active"]');
    if (!panel) return;
    if (activeTabName() !== "AI Assistant") {
      if (aiRoot && aiRoot.isConnected) aiRoot.remove();
      return;
    }
    if (!aiRoot) aiRoot = buildRoot();
    if (aiRoot.parentElement !== panel) {
      panel.appendChild(aiRoot);
      renderKey();
    }
  }

  const obs = new MutationObserver(() => mount());
  const start = () => {
    const root = rootOf();
    if (!root) { setTimeout(start, 300); return; }
    ensureStyles(root);
    obs.observe(root, { childList: true, subtree: true });
    mount();

    root.addEventListener("click", () => setTimeout(mount, 60), true);
  };
  start();
})();
