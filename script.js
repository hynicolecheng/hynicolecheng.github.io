const dropdown = document.querySelector(".dropdown");
const toggle = dropdown.querySelector(".dropdown__toggle");

function setOpen(open) {
  dropdown.classList.toggle("open", open);
  toggle.setAttribute("aria-expanded", String(open));
}

toggle.addEventListener("click", (e) => {
  e.stopPropagation();
  setOpen(!dropdown.classList.contains("open"));
});
dropdown.addEventListener("mouseenter", () => setOpen(true));
dropdown.addEventListener("mouseleave", () => setOpen(false));
document.addEventListener("click", () => setOpen(false));
document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });

/* ===== Sticker sheet ===== */
(() => {
  const DEFS = [
    { id: "flower",  w: 130, ar: 294 / 334, alt: "hand-drawn smiling flower" },
    { id: "dog",     w: 150, ar: 334 / 330, alt: "hand-drawn scruffy dog" },
    { id: "bunny",   w: 100, ar: 224 / 334, alt: "hand-drawn bunny face" },
    { id: "sparkles",w: 100, ar: 244 / 334, alt: "hand-drawn sparkles" },
    { id: "alpaca",  w: 150, ar: 334 / 314, alt: "hand-drawn alpaca" },
    { id: "girl",    w: 86,  ar: 192 / 334, alt: "hand-drawn girl in a coat and boots" },
    { id: "hat",     w: 150, ar: 334 / 230, alt: "hand-drawn animal in a top hat" },
  ];
  const SLOT_SCALE = 0.68;
  const KEY = "nc-stickers-v1";

  const layer = document.getElementById("sticker-layer");
  const grid = document.getElementById("sticker-grid");
  const sheet = document.getElementById("sticker-sheet");
  const clearBtn = document.getElementById("sticker-clear");
  if (!layer || !grid) return;

  const placed = new Map(); // id -> { el, x (fraction of page width), y (px), rot }
  const slots = new Map();
  let zTop = 1;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const imgUrl = (d) => `images/stickers/${d.id}.png`;
  const H = (d) => d.w / d.ar;

  /* ---- build sheet ---- */
  DEFS.forEach((d) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "slot";
    b.setAttribute("aria-label", `Peel off sticker: ${d.alt}`);
    b.style.cssText = `--w:${d.w}px;--wn:${d.w};--ar:${d.ar};--img:url(${imgUrl(d)})`;
    b.innerHTML = `<img src="${imgUrl(d)}" alt="" draggable="false">`;
    b.addEventListener("pointerdown", (e) => startFromSlot(e, d, b));
    b.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      const W = layer.clientWidth;
      const left = clamp(scrollX + innerWidth * (0.15 + Math.random() * 0.7) - d.w / 2, 0, W - d.w);
      const top = clamp(scrollY + innerHeight * (0.25 + Math.random() * 0.5) - H(d) / 2, 0, layer.clientHeight - H(d));
      const el = makeSticker(d);
      stick(d, el, left, top, rand(-8, 8), true);
    });
    grid.appendChild(b);
    slots.set(d.id, b);
  });

  function rand(a, b) { return a + Math.random() * (b - a); }

  function makeSticker(d) {
    const el = document.createElement("div");
    el.className = "sticker";
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", d.alt);
    el.style.cssText = `--w:${d.w}px;--img:url(${imgUrl(d)})`;
    el.innerHTML = `<img src="${imgUrl(d)}" alt="" draggable="false">`;
    el.addEventListener("pointerdown", (e) => startFromPlaced(e, d, el));
    layer.appendChild(el);
    return el;
  }

  /* ---- persistence ---- */
  function save() {
    const out = {};
    placed.forEach((p, id) => (out[id] = { x: p.x, y: p.y, rot: p.rot }));
    try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (_) {}
    clearBtn.hidden = placed.size === 0;
  }

  function stick(d, el, left, top, rot, animate = true) {
    const W = layer.clientWidth;
    left = clamp(left, 0, Math.max(0, W - d.w));
    top = clamp(top, 0, Math.max(0, layer.clientHeight - H(d)));
    const x = left / W;
    el.classList.remove("is-held", "is-peeling");
    el.style.left = x * 100 + "%";
    el.style.top = top + "px";
    el.style.setProperty("--rot", rot + "deg");
    el.style.zIndex = ++zTop;
    slots.get(d.id).classList.add("is-empty");
    placed.set(d.id, { el, x, y: top, rot });
    if (animate) {
      el.classList.add("is-stuck");
      el.addEventListener("animationend", () => el.classList.remove("is-stuck"), { once: true });
    }
    save();
  }

  function unstick(d) {
    const p = placed.get(d.id);
    if (p) p.el.remove();
    placed.delete(d.id);
    const slot = slots.get(d.id);
    slot.classList.remove("is-empty");
    slot.classList.add("is-returning");
    setTimeout(() => slot.classList.remove("is-returning"), 500);
    save();
  }

  clearBtn.addEventListener("click", () => DEFS.forEach((d) => placed.has(d.id) && unstick(d)));

  /* ---- dragging ---- */
  let drag = null;
  let lastTap = { el: null, t: 0 };

  function startFromSlot(e, d, slot) {
    if (e.button > 0 || slot.classList.contains("is-empty")) return;
    e.preventDefault();
    const r = slot.getBoundingClientRect();
    const img = slot.querySelector("img");
    const w0 = img.offsetWidth, h0 = img.offsetHeight;   // the sheet scales with the screen
    const s0 = w0 / d.w;
    const left0 = r.left + (r.width - w0) / 2, top0 = r.top + (r.height - h0) / 2;
    const gx = clamp((e.clientX - left0) / w0, 0, 1), gy = clamp((e.clientY - top0) / h0, 0, 1);
    const el = makeSticker(d);
    el.style.setProperty("--s0", s0);
    el.classList.add("is-peeling", "is-held");
    el.addEventListener("animationend", (ev) => {
      if (ev.animationName === "peel") el.classList.remove("is-peeling");
    });
    slot.classList.add("is-empty");
    begin(e, d, el, gx, gy, false);
  }

  function startFromPlaced(e, d, el) {
    if (e.button > 0) return;
    e.preventDefault();
    const now = performance.now();
    if (lastTap.el === el && now - lastTap.t < 350) { lastTap = { el: null, t: 0 }; unstick(d); return; }
    const r = el.getBoundingClientRect();
    const gx = clamp((e.clientX - r.left) / r.width, 0, 1), gy = clamp((e.clientY - r.top) / r.height, 0, 1);
    const p = placed.get(d.id);
    el.style.zIndex = "";
    el.style.setProperty("--tilt", (p ? p.rot : 0) + "deg");
    el.classList.remove("is-stuck");
    el.classList.add("is-held");
    begin(e, d, el, gx, gy, true);
  }

  function begin(e, d, el, gx, gy, wasPlaced) {
    el.style.setProperty("--ox", gx * 100 + "%");
    el.style.setProperty("--oy", gy * 100 + "%");
    const W = d.w, Hh = H(d);
    el.style.left = e.clientX + scrollX - gx * W + "px";
    el.style.top = e.clientY + scrollY - gy * Hh + "px";
    drag = { d, el, gx, gy, W, Hh, cx: e.clientX, cy: e.clientY, sx: e.clientX, sy: e.clientY,
             moved: false, wasPlaced, tilt: -3, px: e.clientX, raf: 0 };
    drag.raf = requestAnimationFrame(tick);
  }

  addEventListener("pointermove", (e) => {
    if (!drag) return;
    drag.cx = e.clientX; drag.cy = e.clientY;
    if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 5) drag.moved = true;
  });

  function tick() {
    if (!drag) return;
    // auto-scroll near the viewport edges
    const edge = 70;
    if (drag.cy < edge) scrollBy({ top: -Math.ceil((edge - drag.cy) / 5), behavior: "instant" });
    else if (drag.cy > innerHeight - edge) scrollBy({ top: Math.ceil((drag.cy - (innerHeight - edge)) / 5), behavior: "instant" });
    const W = layer.clientWidth;
    const left = clamp(drag.cx + scrollX - drag.gx * drag.W, 0, W - drag.W);
    const top = clamp(drag.cy + scrollY - drag.gy * drag.Hh, 0, layer.clientHeight - drag.Hh);
    drag.el.style.left = left + "px";
    drag.el.style.top = top + "px";
    // lean into the direction of travel
    const dx = drag.cx - drag.px; drag.px = drag.cx;
    drag.tilt += (clamp(-3 + dx * 0.9, -16, 12) - drag.tilt) * 0.25;
    drag.el.style.setProperty("--tilt", drag.tilt.toFixed(2) + "deg");
    drag.left = left; drag.top = top;
    drag.raf = requestAnimationFrame(tick);
  }

  function end(e) {
    if (!drag) return;
    cancelAnimationFrame(drag.raf);
    const { d, el, moved, wasPlaced } = drag;
    const s = sheet.getBoundingClientRect();
    const overSheet = e.clientX >= s.left && e.clientX <= s.right && e.clientY >= s.top && e.clientY <= s.bottom;
    const left = drag.left ?? parseFloat(el.style.left), top = drag.top ?? parseFloat(el.style.top);
    drag = null;
    if (!moved && wasPlaced) { // a tap: remember it for double-tap detection
      lastTap = { el, t: performance.now() };
      const p = placed.get(d.id);
      stick(d, el, left, top, p ? p.rot : 0, false);
      return;
    }
    if (overSheet) { el.remove(); placed.delete(d.id); slots.get(d.id).classList.remove("is-empty"); unstick(d); return; }
    const p = placed.get(d.id);
    stick(d, el, left, top, wasPlaced && p ? p.rot : rand(-9, 9), true);
  }
  addEventListener("pointerup", end);
  addEventListener("pointercancel", end);

  /* ---- restore saved stickers ---- */
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
    const W = layer.clientWidth;
    DEFS.forEach((d) => {
      const s = saved[d.id];
      if (!s) return;
      stick(d, makeSticker(d), s.x * W, s.y, s.rot, false);
    });
  } catch (_) {}
  clearBtn.hidden = placed.size === 0;
})();

/* ===== Washi tape: rolls out over each case title, then tears and peels off ===== */
(() => {
  const titles = document.querySelectorAll(".case__title");
  if (!titles.length) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const EASE = 0.07; // lower = slower, floatier
  const items = [];

  titles.forEach((h) => {
    const wrap = document.createElement("div");
    wrap.className = "case__heading";
    h.parentNode.insertBefore(wrap, h);
    wrap.appendChild(h);
    items.push({ h, wrap, tapes: [] });
  });

  // one strip of tape per line of text, like a highlighter
  function build(it) {
    it.tapes.forEach((t) => t.el.remove());
    it.tapes = [];
    const wr = it.wrap.getBoundingClientRect();
    const lh = parseFloat(getComputedStyle(it.h).lineHeight) || it.h.offsetHeight;
    const range = document.createRange();
    range.selectNodeContents(it.h);
    const lines = [];
    [...range.getClientRects()].filter((r) => r.width > 2).forEach((r) => {
      const cy = r.top + r.height / 2;
      const l = lines.find((l) => Math.abs(l.cy - cy) < lh * 0.4);
      if (l) { l.l = Math.min(l.l, r.left); l.r = Math.max(l.r, r.right); }
      else lines.push({ cy, l: r.left, r: r.right });
    });
    lines.sort((a, b) => a.cy - b.cy).forEach((ln, i) => {
      const pad = 12, h = lh * 0.92, w = ln.r - ln.l + pad * 2;
      const el = document.createElement("span");
      el.className = "tape";
      el.setAttribute("aria-hidden", "true");
      el.style.cssText = `left:${ln.l - wr.left - pad}px;top:${ln.cy - wr.top - h / 2}px;width:${w}px;height:${h}px;--tilt:${i % 2 ? 0.8 : -1.1}deg`;
      el.innerHTML = '<span class="tape__strip"></span>';
      it.wrap.appendChild(el);
      it.tapes.push({ el, strip: el.firstChild, key: "" });
    });
  }

  // jagged torn edges on both ends of the visible piece of tape
  function polygon(xl, xr) {
    const n = 6, t = 4, pts = [];
    for (let i = 0; i <= n; i++) pts.push([`calc(${xl}% + ${i % 2 ? t : 0}px)`, `${(i / n) * 100}%`]);
    for (let i = n; i >= 0; i--) pts.push([`calc(${xr}% - ${i % 2 ? t : 0}px)`, `${(i / n) * 100}%`]);
    return `polygon(${pts.map((p) => p.join(" ")).join(",")})`;
  }

  function apply(t, u, r) {
    const key = u.toFixed(3) + "|" + r.toFixed(3);
    if (key === t.key) return;
    t.key = key;
    const on = u > 0 && r < 1;
    t.el.classList.toggle("is-on", on);
    if (!on) return;
    const xl = r * 100, xr = u * 100;
    t.strip.style.clipPath = polygon(xl, xr);
  }

  // Tablet/desktop (cards in one row): tape rolls out on hover and peels off on leave.
  // Mobile (stacked): tape is driven by scroll position.
  const hoverMq = matchMedia("(min-width: 768px)");

  // progress eases toward its target, so the tape keeps gliding after you stop scrolling / hovering
  function update() {
    const vh = innerHeight;
    const hoverMode = hoverMq.matches;
    const ease = hoverMode ? 0.1 : EASE;
    let busy = false;
    items.forEach((it) => {
      let tu, tr;
      if (hoverMode) {
        if (it.hovered) { tu = 1; tr = 0; }
        else if (it.u >= 0.999 || it.r > 0.001) { tu = 1; tr = 1; }   // fully out: tear + peel away
        else { tu = 0; tr = 0; }                                       // mid roll-out: roll back
        if (reduce) { it.u = it.hovered ? 1 : 0; it.r = 0; tu = it.u; tr = 0; }
      } else {
        const rect = it.wrap.getBoundingClientRect();
        const cy = rect.top + rect.height / 2;
        tu = clamp((vh * 0.95 - cy) / (vh * 0.37), 0, 1);   // rolls out slowly while entering
        tr = clamp((vh * 0.32 - cy) / (vh * 0.30), 0, 1);   // tears + peels slowly while leaving
        if (reduce) { tu = 1; tr = 0; }
      }
      it.u = it.u == null ? tu : it.u + (tu - it.u) * ease;
      it.r = it.r == null ? tr : it.r + (tr - it.r) * ease;
      if (Math.abs(tu - it.u) < 0.0008) it.u = tu; else busy = true;
      if (Math.abs(tr - it.r) < 0.0008) it.r = tr; else busy = true;
      if (hoverMode && !it.hovered && it.r >= 1) { it.u = 0; it.r = 0; } // peeled away: ready for next hover
      const n = it.tapes.length;
      it.tapes.forEach((t, i) => apply(t, clamp(it.u * n - i, 0, 1), clamp(it.r * n - i, 0, 1)));
    });
    if (busy) request();
  }

  let ticking = false;
  const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; update(); }); } };
  const rebuild = () => { items.forEach(build); items.forEach((it) => it.tapes.forEach((t) => (t.key = ""))); update(); };

  items.forEach((it) => {
    const card = it.wrap.closest(".case");
    const set = (v) => () => { it.hovered = v; request(); };
    card.addEventListener("mouseenter", set(true));
    card.addEventListener("mouseleave", set(false));
    card.addEventListener("focusin", set(true));
    card.addEventListener("focusout", set(false));
  });
  hoverMq.addEventListener("change", () => { items.forEach((it) => { it.u = it.r = null; it.hovered = false; }); rebuild(); });

  rebuild();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(rebuild);
  addEventListener("load", rebuild);
  addEventListener("resize", rebuild);
  if (!reduce) addEventListener("scroll", request, { passive: true });
})();

/* ===== Nav: hide on scroll down, show on scroll up ===== */
(() => {
  const nav = document.querySelector(".nav");
  if (!nav) return;
  let last = scrollY, ticking = false;
  const update = () => {
    ticking = false;
    const y = Math.max(0, scrollY);
    const delta = y - last;
    const set = (hidden) => { nav.classList.toggle("is-hidden", hidden); document.documentElement.classList.toggle("nav-hidden", hidden); };
    if (y < 80 || nav.matches(":focus-within") || nav.querySelector(".dropdown.open")) set(false);
    else if (delta > 6) set(true);
    else if (delta < -6) set(false);
    if (Math.abs(delta) > 6 || y < 80) last = y;
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
})();

/* ===== Case study: sticky design-process timeline (progress bar) ===== */
(() => {
  const tl = document.getElementById("timeline");
  if (!tl) return;
  const bar = tl.querySelector(".timeline__bar");
  const segs = [...tl.querySelectorAll(".tl")];
  // each phase starts at its first section; the last one ends where Reflections begins
  const ids = [...segs.map((s) => s.dataset.target), tl.dataset.end || "reflections"];
  const n = segs.length;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let ticking = false;

  const top = (id) => document.getElementById(id).getBoundingClientRect().top + scrollY;

  function update() {
    ticking = false;
    const starts = ids.map(top);
    const probe = scrollY + innerHeight * 0.4;          // the "reading line"
    let active = -1, total = 0;
    if (probe >= starts[n]) { active = n - 1; total = 1; }
    else if (probe >= starts[0]) {
      active = starts.findIndex((s, i) => probe >= s && probe < starts[i + 1]);
      const local = (probe - starts[active]) / (starts[active + 1] - starts[active]);
      total = (active + local) / n;
    }
    bar.style.setProperty("--p", (total * 100).toFixed(2) + "%");
    segs.forEach((el, i) => {
      el.classList.toggle("is-active", i === active);
      el.classList.toggle("is-done", i < active || total === 1);
      if (i === active) el.setAttribute("aria-current", "step"); else el.removeAttribute("aria-current");
    });
    // compact once it is pinned to the top of the screen
    const stickyTop = parseFloat(getComputedStyle(tl).top) || 0;
    tl.classList.toggle("is-stuck", tl.getBoundingClientRect().top <= stickyTop + 1 && scrollY > 0);
  }

  const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener("scroll", request, { passive: true });
  addEventListener("resize", request);
  addEventListener("load", request);
  update();
})();

/* ===== CoolClimate problem statements: lines draw as you scroll and light up each card =====
   phone (<=560px): a line down the side; tablet/desktop: two angled lines from the goal box to the cards */
(() => {
  const hmw = document.querySelector(".hmw");
  if (!hmw) return;
  const phone = matchMedia("(max-width: 560px)");
  const top = hmw.querySelector(".hmw__top");
  const cards = [...hmw.querySelectorAll(".hmw__card")];
  const parts = [top, ...cards];
  const svg = hmw.querySelector(".hmw__arrows");
  const track = svg.querySelector(".hmw__track");
  const lines = [...svg.querySelectorAll(".hmw__line")];
  const clamp = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));
  let ticking = false;

  function update() {
    ticking = false;
    hmw.classList.add("hmw--live");
    const probe = innerHeight * 0.62;                       // the "reading line"
    const mid = (e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; };

    if (phone.matches) {
      const h = hmw.getBoundingClientRect();
      const centers = parts.map(mid);
      const start = centers[0], end = centers[centers.length - 1];
      hmw.style.setProperty("--rail-top", start - h.top + "px");
      hmw.style.setProperty("--rail-len", end - start + "px");
      hmw.style.setProperty("--p", clamp(probe, start, end).toFixed(3));
      parts.forEach((e, i) => e.classList.toggle("is-lit", probe >= centers[i]));
      return;
    }

    // angled lines: sized in real pixels so the stroke stays even
    const W = svg.clientWidth, H = svg.clientHeight;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const L = `M${W / 2} 0 L${W * 0.25} ${H}`, R = `M${W / 2} 0 L${W * 0.75} ${H}`;
    track.setAttribute("d", `${L} ${R}`);
    lines[0].setAttribute("d", L);
    lines[1].setAttribute("d", R);
    const r = svg.getBoundingClientRect();
    const p = clamp(probe, r.top, r.bottom);                // 0 at the goal box, 1 when it reaches the cards
    lines.forEach((l) => (l.style.strokeDashoffset = (1 - p).toFixed(3)));
    top.classList.toggle("is-lit", probe >= mid(top));
    cards.forEach((c) => c.classList.toggle("is-lit", p >= 0.98));
  }

  const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener("scroll", request, { passive: true });
  addEventListener("resize", request);
  addEventListener("load", request);
  phone.addEventListener("change", request);
  update();
})();

/* ===== CoolClimate decision #3: on every screen size the before -> after rows are revealed and highlighted one at a time
   as you scroll, with their matching input screen; on devices that can hover, hovering overrides the scroll highlight ===== */
(() => {
  const sec = document.getElementById("decision-3");
  if (!sec) return;
  const imgs = [...sec.querySelectorAll(".overlap .shot")];
  const rows = [...sec.querySelectorAll(".flow li")];
  const canHover = matchMedia("(hover: hover)");
  let hovered = 0, ticking = false;

  function setActive(n) {                       // n: 1-based index, 0 = none
    sec.classList.toggle("d3--focus", n > 0);
    imgs.forEach((el, i) => el.classList.toggle("is-on", i === n - 1));
    rows.forEach((el, i) => el.classList.toggle("is-on", i === n - 1));
  }

  // The pairs light up one by one while the whole block (input screens + rows) is on screen,
  // so the matching screen is always visible: progress follows the block's centre moving up the viewport.
  function update() {
    ticking = false;
    sec.classList.add("d3--live");
    const top = sec.querySelector(".overlap").getBoundingClientRect().top;
    const bottom = rows[rows.length - 1].getBoundingClientRect().bottom;
    const centre = (top + bottom) / 2;
    const t = Math.min(1, Math.max(0, (innerHeight * 0.62 - centre) / (innerHeight * 0.22)));
    const current = t <= 0 ? 0 : Math.min(rows.length, Math.floor(t * rows.length) + 1);
    rows.forEach((row, i) => row.classList.toggle("is-revealed", current >= i + 1));
    setActive(hovered || current);
  }
  const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };

  const hover = (n) => () => { if (canHover.matches) { hovered = n; request(); } };
  imgs.forEach((img, i) => {
    img.tabIndex = 0;
    img.addEventListener("mouseenter", hover(i + 1));
    img.addEventListener("mouseleave", hover(0));
    img.addEventListener("focus", hover(i + 1));
    img.addEventListener("blur", hover(0));
  });
  rows.forEach((row, i) => {                   // hovering a row lights its screen too
    row.addEventListener("mouseenter", hover(i + 1));
    row.addEventListener("mouseleave", hover(0));
  });

  addEventListener("scroll", request, { passive: true });
  addEventListener("resize", request);
  addEventListener("load", request);
  update();
})();
