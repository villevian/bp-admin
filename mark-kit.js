/* Teacher marks for lesson pages: highlight in 4 colours, bold, italic, strikethrough.
   Teacher = this browser has the teacher key (localStorage "bp_admin_key", the same key as bp-admin / Teacher view).
   The teacher selects text → a small toolbar appears above it. Students see the marks, read-only.
   Storage: Supabase "Business Partner", table page_notes (sql/page_notes.sql): get_page_notes / admin_set_page_notes,
   one row per site + page. Until that SQL is run the marks stay in this browser only (localStorage).
   Loaded by vocab-kit.js, or directly: <script src="https://villevian.github.io/bp-admin/mark-kit.js" defer></script> */
(function () {
  if (window.__mkit) return; window.__mkit = 1;
  const SB = "https://zuegojpfhgigsvyrnymt.supabase.co", KEY = "sb_publishable__Xn8xRhne9Hp2ckaXu6xCQ_MOe52bng";
  const rpc = (f, b) => fetch(SB + "/rest/v1/rpc/" + f, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify(b) })
    .then(async r => { const t = await r.text(); if (!r.ok) throw new Error(t || r.status); return t ? JSON.parse(t) : null; });
  const Q = new URLSearchParams(location.search), VIEWONLY = Q.has("view");
  const GH = location.hostname.endsWith("github.io"), seg = location.pathname.split("/").filter(Boolean);
  const SITE = GH && seg.length ? seg[0] : (location.hostname || "local");
  let PAGE = (GH ? seg.slice(1) : seg).join("/"); if (!PAGE || location.pathname.endsWith("/")) PAGE = (PAGE ? PAGE + "/" : "") + "index.html";
  const LS = "mk:" + SITE + ":" + PAGE;
  let TK = ""; try { TK = localStorage.getItem("bp_admin_key") || sessionStorage.getItem("tk") || ""; } catch (e) {}
  const TEACHER = !!TK && !VIEWONLY;
  let ON = TEACHER; try { if (localStorage.getItem("mk_on") === "0") ON = false; } catch (e) {}

  const STY = [["hy", "Yellow highlight", "#fff1a1"], ["hg", "Green highlight", "#c8f0d0"], ["hp", "Pink highlight", "#ffd3e4"], ["hb", "Blue highlight", "#cfe4ff"],
               ["b", "Bold", ""], ["i", "Italic", ""], ["s", "Strikethrough", ""]];
  document.head.insertAdjacentHTML("beforeend", `<style>
  .mk-hy{background:#fff1a1}.mk-hg{background:#c8f0d0}.mk-hp{background:#ffd3e4}.mk-hb{background:#cfe4ff}
  .mk[class*="mk-h"]{border-radius:3px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
  .mk-b{font-weight:700!important}.mk-i{font-style:italic!important}.mk-s{text-decoration:line-through!important;text-decoration-color:#d0312d!important;text-decoration-thickness:2px!important}
  .mk-bar{position:absolute;z-index:9998;display:none;gap:3px;align-items:center;background:#fff;border:1.5px solid #d5d6dd;border-radius:12px;padding:4px;box-shadow:0 6px 20px rgba(0,0,0,.14);font:500 15px system-ui,sans-serif}
  .mk-bar.on{display:flex}.mk-bar button{width:32px;height:32px;border:1.5px solid transparent;border-radius:8px;background:#fff;cursor:pointer;font:inherit;color:#231f20;padding:0}
  .mk-bar button:hover{border-color:#5b5fc7}.mk-bar .sw{border:1.5px solid #d5d6dd}.mk-bar .sep{width:1px;height:22px;background:#e2e3e7;margin:0 2px}
  .mk-pill{position:fixed;left:14px;bottom:16px;z-index:9997;background:#fff;color:#231f20;border:1.5px solid #d5d6dd;border-radius:24px;padding:7px 12px;font:500 14px system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.08);display:flex;gap:8px;align-items:center}
  .mk-pill button{border:0;background:none;font:inherit;cursor:pointer;color:#4044a8;padding:0}.mk-pill .st{color:#6d6e70;font-size:12.5px}
  .mk-pill.off{opacity:.75}
  @media print{.mk-bar,.mk-pill{display:none!important}}
  </style>`);

  // ---------- text index: the page text with spaces collapsed, and where each character lives ----------
  const SKIP = "script,style,noscript,textarea,input,select,option,button,svg,.mk-bar,.mk-pill,.vk-ov,.vk-plus,.vk-fab,.vk-toast,#tdock,#tvbar,#vcard";
  function idx() {
    const nodes = [], tn = [], to = [], out = []; let sp = true;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: n => { const p = n.parentElement; return !p || p.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } });
    let n;
    while ((n = w.nextNode())) {
      const s = n.data, map = new Int32Array(s.length + 1), ni = nodes.length;
      for (let i = 0; i < s.length; i++) {
        map[i] = out.length; const c = s[i];
        if (c === " " || c === "\n" || c === "\t" || c === "\r" || c === " ") { if (sp) continue; out.push(" "); sp = true; }
        else { out.push(c); sp = false; }
        tn.push(ni); to.push(i);
      }
      map[s.length] = out.length; nodes.push({ n, map });
    }
    return { nodes, tn, to, txt: out.join("") };
  }
  function rangeToNorm(r, I) {
    let a = -1, b = -1;
    for (const it of I.nodes) {
      if (!r.intersectsNode(it.n)) continue;
      const s = it.n === r.startContainer ? r.startOffset : 0, e = it.n === r.endContainer ? r.endOffset : it.n.length;
      if (e <= s) continue; const na = it.map[s], nb = it.map[e]; if (nb <= na) continue;
      if (a < 0) a = na; b = nb;
    }
    if (a < 0) return null;
    while (a < b && I.txt[a] === " ") a++; while (b > a && I.txt[b - 1] === " ") b--;
    return b > a ? [a, b] : null;
  }
  function wrap(a, b, s, id) {
    const I = idx(), segs = [];
    for (let k = a; k < b; k++) { const ni = I.tn[k], off = I.to[k], L = segs[segs.length - 1]; if (L && L.ni === ni) L.e = off + 1; else segs.push({ ni, s: off, e: off + 1 }); }
    segs.forEach(g => {
      const node = I.nodes[g.ni].n; if (!node.parentNode || !node.data.slice(g.s, g.e).trim()) return;
      const mid = g.s > 0 ? node.splitText(g.s) : node; if (g.e - g.s < mid.length) mid.splitText(g.e - g.s);
      const sp = document.createElement("span"); sp.className = "mk mk-" + s; sp.dataset.mk = id;
      mid.parentNode.insertBefore(sp, mid); sp.appendChild(mid);
    });
  }
  function locate(m, I) {
    let best = -1, bs = -1, i = I.txt.indexOf(m.q);
    while (i > -1) {
      let sc = 0; const pre = m.pre || "", suf = m.suf || "";
      for (let k = 1; k <= pre.length && i - k >= 0 && I.txt[i - k] === pre[pre.length - k]; k++) sc++;
      for (let k = 0; k < suf.length && I.txt[i + m.q.length + k] === suf[k]; k++) sc++;
      if (sc > bs) { bs = sc; best = i; }
      i = I.txt.indexOf(m.q, i + 1);
    }
    return best;
  }
  function unwrap(sel) {
    document.querySelectorAll(sel).forEach(sp => { const p = sp.parentNode; if (!p) return; while (sp.firstChild) p.insertBefore(sp.firstChild, sp); p.removeChild(sp); p.normalize(); });
  }

  // ---------- marks ----------
  let MARKS = [], MISSING = 0;
  function applyAll() {
    unwrap("span.mk"); MISSING = 0;
    MARKS.forEach(m => { const I = idx(), i = locate(m, I); if (i < 0) { MISSING++; return; } wrap(i, i + m.q.length, m.s, m.id); });
    pill();
  }
  function addMark(r, s) {
    const I = idx(), ab = rangeToNorm(r, I); if (!ab) return;
    const [a, b] = ab; if (b - a > 3000) { status("Too long — select a smaller part"); return; }
    const m = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), s, q: I.txt.slice(a, b), pre: I.txt.slice(Math.max(0, a - 40), a), suf: I.txt.slice(b, b + 40) };
    MARKS.push(m); wrap(a, b, s, m.id); save();
  }
  function eraseIn(r) {
    const ids = new Set([...document.querySelectorAll("span.mk")].filter(sp => r.intersectsNode(sp)).map(sp => sp.dataset.mk));
    if (!ids.size) { status("No marks in the selection"); return; }
    MARKS = MARKS.filter(m => !ids.has(m.id)); ids.forEach(id => unwrap('span.mk[data-mk="' + id + '"]')); save();
  }

  // ---------- storage ----------
  let st = "", tsave;
  function status(t) { st = t; pill(); }
  function save() {
    pill(); clearTimeout(tsave);
    tsave = setTimeout(async () => {
      try { localStorage.setItem(LS, JSON.stringify(MARKS)); } catch (e) {}
      if (!TK) { status("Saved on this device"); return; }
      status("Saving…");
      try { await rpc("admin_set_page_notes", { p_key: TK, p_site: SITE, p_page: PAGE, p_data: MARKS }); status("Saved ✓ students see it"); }
      catch (e) { status(/wrong teacher key/.test(e.message) ? "Teacher key is wrong — saved on this device" : "Saved on this device only"); }
    }, 500);
  }
  async function load() {
    let server = null, local = null;
    try { const r = await rpc("get_page_notes", { p_site: SITE, p_page: PAGE }); if (Array.isArray(r)) server = r; } catch (e) {}
    try { local = JSON.parse(localStorage.getItem(LS) || "null"); } catch (e) {}
    if (server && server.length) MARKS = server;
    else if (TEACHER && Array.isArray(local) && local.length) { MARKS = local; if (server) save(); }   // the database step was done later: upload what this browser kept
    else MARKS = server || [];
    if (TEACHER && !server) st = "Marks stay on this device until the database step is done";
  }

  // ---------- teacher toolbar ----------
  let bar, R = null, pl;
  function pill() {
    if (!TEACHER || !pl) return;
    pl.classList.toggle("off", !ON);
    pl.innerHTML = `✏️ <button type="button" data-a="on" title="Turn the marking toolbar on / off">Marks: ${ON ? "on" : "off"}</button>` +
      (MARKS.length ? ` <span class="st">${MARKS.length}${MISSING ? " · " + MISSING + " not found" : ""}</span> <button type="button" data-a="clr" title="Remove all marks on this page">Clear page</button>` : "") +
      (st ? ` <span class="st">${st}</span>` : "");
  }
  function hideBar() { if (bar) bar.classList.remove("on"); }
  function onSel() {
    if (!ON) return hideBar();
    const sel = getSelection(); if (!sel || sel.isCollapsed || !sel.rangeCount) return hideBar();
    const r = sel.getRangeAt(0), anc = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement;
    if (!anc || anc.closest("input,textarea,select,.mk-bar,.mk-pill,.vk-ov,#tdock")) return hideBar();
    if (!sel.toString().trim()) return hideBar();
    R = r.cloneRange(); const b = r.getBoundingClientRect(), w = 300;
    bar.style.left = Math.max(window.scrollX + 6, Math.min(window.scrollX + b.left + b.width / 2 - w / 2, window.scrollX + document.documentElement.clientWidth - w - 6)) + "px";
    bar.style.top = (b.top > 60 ? window.scrollY + b.top - 48 : window.scrollY + b.bottom + 50) + "px";
    bar.classList.add("on");
  }
  function teacherUI() {
    bar = document.createElement("div"); bar.className = "mk-bar";
    bar.innerHTML = STY.map(([k, t, c]) => (k === "b" ? '<span class="sep"></span>' : "") +
      `<button type="button" data-s="${k}" title="${t}" ${c ? `class="sw" style="background:${c}"` : ""}>${k === "b" ? "<b>B</b>" : k === "i" ? "<i>I</i>" : k === "s" ? "<s>S</s>" : ""}</button>`).join("") +
      '<span class="sep"></span><button type="button" data-s="x" title="Remove marks in the selection">⌫</button>';
    bar.addEventListener("pointerdown", e => e.preventDefault());
    bar.addEventListener("mousedown", e => e.preventDefault());
    bar.addEventListener("click", e => {
      const btn = e.target.closest("button"); if (!btn || !R) return;
      if (btn.dataset.s === "x") eraseIn(R); else addMark(R, btn.dataset.s);
      try { getSelection().removeAllRanges(); } catch (x) {} hideBar(); R = null;
    });
    pl = document.createElement("div"); pl.className = "mk-pill";
    pl.addEventListener("click", e => {
      const a = e.target.closest("button"); if (!a) return;
      if (a.dataset.a === "on") { ON = !ON; try { localStorage.setItem("mk_on", ON ? "1" : "0"); } catch (x) {} if (!ON) hideBar(); pill(); }
      if (a.dataset.a === "clr" && confirm("Remove all your marks on this page?")) { MARKS = []; unwrap("span.mk"); save(); }
    });
    document.body.append(bar, pl);
    let t; document.addEventListener("selectionchange", () => { clearTimeout(t); t = setTimeout(onSel, 200); });
    pill();
  }

  async function boot() {
    if (TEACHER) teacherUI();
    await load(); applyAll();
    if (MISSING) setTimeout(applyAll, 1500);   // parts of some pages are drawn a moment later
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
