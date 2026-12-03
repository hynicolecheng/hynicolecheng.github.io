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
// hover is for a real mouse only: a finger tap also "enters", which would open and instantly close the menu
dropdown.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && !dropdown.closest(".menu-open")) setOpen(true); });
dropdown.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && !dropdown.closest(".menu-open")) setOpen(false); });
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
    if (y < 80 || nav.matches(":focus-within") || nav.querySelector(".dropdown.open") || nav.classList.contains("menu-open")) set(false);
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

  // Once the in-page bar scrolls away, a torn sheet of paper hangs from the top of the screen with the same progress
  const paper = document.createElement("nav");
  paper.className = "paper";
  paper.setAttribute("aria-label", "Design process progress, pinned");
  paper.innerHTML = '<span class="paper__fibre" aria-hidden="true"></span><div class="paper__sheet"><div class="paper__space"></div><div class="paper__bar"></div></div>';
  const sheet = paper.querySelector(".paper__sheet");
  const fibre = paper.querySelector(".paper__fibre");
  const pbar = paper.querySelector(".paper__bar");
  pbar.style.setProperty("--n", n);
  const copies = segs.map((seg) => {
    const copy = seg.cloneNode(true);
    copy.querySelector(".tl__sub")?.remove();
    pbar.appendChild(copy);
    return copy;
  });
  pbar.insertAdjacentHTML("beforeend", '<span class="timeline__line" aria-hidden="true"><i></i></span>');
  document.body.appendChild(paper);

  // ragged bottom edge: a fixed pseudo-random sequence, so the tear keeps its shape between visits and resizes
  function tear(seed, depth) {
    let x = 0, r = seed;
    const rand = () => (r = (r * 16807) % 2147483647) / 2147483647;
    const width = Math.max(innerWidth, 320);
    const points = [];
    while (x < width) {
      const bite = rand() < 0.08 ? depth * 1.5 : depth;            // now and then a deeper nick
      points.push(`${x.toFixed(1)}px calc(100% - ${(rand() * bite).toFixed(1)}px)`);
      x += 4 + rand() * 11;
    }
    points.push(`100% calc(100% - ${(depth / 2).toFixed(1)}px)`);
    return `polygon(0 0, ${points.join(", ")}, 100% 0)`.replace("polygon(0 0, ", "polygon(0 0, 0 100%, ");
  }
  function rip() {
    sheet.style.clipPath = tear(7919, 11);
    fibre.style.clipPath = tear(104729, 9);
  }
  rip();
  addEventListener("resize", rip);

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
    pbar.style.setProperty("--p", (total * 100).toFixed(2) + "%");
    [...segs, ...copies].forEach((el, j) => {
      const i = j % n;
      el.classList.toggle("is-active", i === active);
      el.classList.toggle("is-done", i < active || total === 1);
      if (i === active) el.setAttribute("aria-current", "step"); else el.removeAttribute("aria-current");
    });
    // hang the paper once the in-page steps have scrolled away; put it away again at the footer
    const main = document.querySelector("main").getBoundingClientRect();
    paper.classList.toggle("is-shown", tl.getBoundingClientRect().bottom <= 80 && main.bottom > 200);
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

/* ===== Binder: the hero is a pinned stage. A closed 3-ring binder sits beside the intro; scrolling or dragging opens it
   (it slides to the centre, the intro moves above it) and then turns one case study per page. ===== */
(() => {
  const hero = document.querySelector(".hero");
  const work = document.querySelector(".work");
  if (!hero || !work) return;
  const stageEl = hero.querySelector(".hero__stage");
  const textEl = hero.querySelector(".hero__text");
  const titleEl = hero.querySelector(".hero__title");
  const copyEl = hero.querySelector(".hero__copy");
  const articles = [...work.querySelectorAll(".case")];
  if (!stageEl || !articles.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const data = articles.map((a) => ({
    id: a.id,
    num: a.querySelector(".case__num").textContent.trim(),
    title: a.querySelector(".case__title").textContent.trim(),
    tags: [...a.querySelectorAll(".case__tags li")].map((li) => [li.dataset.label, li.textContent.trim()]),
    href: a.querySelector(".case__media").getAttribute("href"),
    img: a.querySelector(".case__media img").getAttribute("src"),
    alt: a.querySelector(".case__media img").getAttribute("alt"),
  }));
  const N = data.length;            // case studies
  const F = N + 1;                  // page turns: open the cover, then one per case study
  const PER = 0.8;                  // viewport heights of scrolling per turn
  const STICKERS = ["flower", "bunny", "dog", "hat", "alpaca", "girl", "sparkles"];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const invEase = (t) => { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (ease(m) < t) lo = m; else hi = m; } return (lo + hi) / 2; };
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const stk = (name, css) => `<img class="pg__sticker" style="${css}" src="images/stickers/${name}.png" alt="">`;
  const openT = (p) => ease(clamp((clamp(p) - 0.12) / 0.76));   // the cover's own turn, with a rest at each end

  const tagLine = (d) => `<dl class="pg__tags">${d.tags.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`;

  /* ---- pages ---- */
  const coverPage = () => `
    <div class="pg pg--cover">
      <span class="cover__snap"><img class="cover__photo" src="images/nicole-grad.webp?v=3" alt="Nicole Cheng smiling in a cream dress and a navy UC Berkeley graduation stole"></span>
      <h2 class="cover__title">flip through my scrapbook of case studies!</h2>
      <p class="cover__years">2024–2026</p>
      <p class="cover__scroll">scroll me!</p>
    </div>`;
  const textPage = (d, i) => `
    <div class="pg pg--r">
      <h3 class="pg__title"><a href="${d.href}">${esc(d.title)}</a></h3>
      ${tagLine(d)}
      ${stk(STICKERS[(i * 2 + 1) % STICKERS.length], `right:7%;bottom:10%;transform:rotate(${i % 2 ? 8 : -7}deg)`)}
    </div>`;
  const mediaPage = (d, i) => `
    <div class="pg pg--l">
      <a class="pg__photo" href="${d.href}" aria-label="${esc(d.title)} case study">
        <img src="${d.img}" alt="${esc(d.alt)}">
        <span class="pg__tape pg__tape--l"></span><span class="pg__tape pg__tape--r"></span>
        <span class="pg__click">click me!</span>
      </a>
      ${stk(STICKERS[(i * 2) % STICKERS.length], `left:5%;bottom:3%;transform:rotate(${i % 2 ? -9 : 7}deg);width:15%`)}
    </div>`;
  // phone: the left-hand page is off screen, so the photo moves onto the right-hand page with the text
  const comboPage = (d, i) => `
    <div class="pg pg--r pg--combo">
      <a class="pg__photo" href="${d.href}" aria-label="${esc(d.title)} case study">
        <img src="${d.img}" alt="${esc(d.alt)}">
        <span class="pg__tape pg__tape--l"></span><span class="pg__tape pg__tape--r"></span>
        <span class="pg__click">click me!</span>
      </a>
      <div class="combo__text">
        <h3 class="pg__title"><a href="${d.href}">${esc(d.title)}</a></h3>
        ${tagLine(d)}
      </div>
      ${stk(STICKERS[(i * 2 + 1) % STICKERS.length], `right:6%;bottom:3%;transform:rotate(${i % 2 ? 8 : -7}deg);width:17%`)}
    </div>`;
  const blankLeft = () => '<div class="pg pg--l"></div>';
  const endLeft = () => `
    <div class="pg pg--l pg--end">
      ${stk("flower", "left:8%;top:9%;transform:rotate(-10deg);width:22%")}
      ${stk("hat", "right:12%;top:14%;transform:rotate(8deg);width:28%")}
      ${stk("sparkles", "left:30%;bottom:9%;transform:rotate(4deg);width:20%")}
      <h3>more to come soon...</h3>
    </div>`;
  const endRight = () => `
    <div class="pg pg--r pg--end">
      <h3>let's connect</h3>
      <a class="pg__btn" href="Nicole_Cheng_UX_Resume.pdf" download>Download resume</a>
      <p><a class="pg__link" href="mailto:hy.nicolecheng@gmail.com">hy.nicolecheng@gmail.com</a></p>
      <p><a class="pg__link" href="https://www.linkedin.com/in/hynicolecheng/" target="_blank" rel="noopener">linkedin.com/in/hynicolecheng</a></p>
      ${stk("girl", "right:6%;bottom:3%;transform:rotate(6deg);width:13%")}
    </div>`;
  const ring = (n) => `<span class="spread__ring" style="top:calc(${[18, 50, 82][n]}% - 7px)"><svg viewBox="0 0 64 14"><defs><linearGradient id="rg${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#cfd2da"/><stop offset=".6" stop-color="#8f939e"/><stop offset="1" stop-color="#e6e8ee"/></linearGradient></defs><rect x="1" y="1" width="62" height="12" rx="6" fill="url(#rg${n})"/></svg></span>`;

  /* ---- scatter the stickers: a new random spot each visit, never on top of anything ---- */
  const SEED = Math.floor(Math.random() * 1e9);
  const random = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // layout position (offsets ignore the 3D page turns and tilts)
  const at = (el) => { let x = 0, y = 0; for (let e = el; e; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { x, y }; };

  function scatter(spread) {
    spread.querySelectorAll(".pg").forEach((page, n) => {
      const stickers = [...page.querySelectorAll(".pg__sticker")];
      if (!stickers.length) return;
      const rnd = random(SEED + n * 7919);
      const o = at(page), W = page.clientWidth, H = page.clientHeight;
      const taken = [...page.querySelectorAll("*")]
        .filter((el) => el instanceof HTMLElement && !el.classList.contains("pg__sticker") && el.offsetWidth)
        .map((el) => { const q = at(el); return { l: q.x - o.x, t: q.y - o.y, r: q.x - o.x + el.offsetWidth, b: q.y - o.y + el.offsetHeight }; });
      const edge = 14, spine = 44, gap = 16;                  // keep off the page edges, the rings and the content
      const minX = page.classList.contains("pg--r") ? spine : edge;
      const maxX = W - (page.classList.contains("pg--l") ? spine : edge);
      stickers.forEach((img) => {
        img.style.right = img.style.bottom = "auto";
        img.style.width = img.dataset.w || (img.dataset.w = img.style.width || "24%");
        const ratio = img.naturalHeight / img.naturalWidth || 1;
        let w = img.offsetWidth, spot = null;
        for (let shrink = 0; shrink < 5 && !spot; shrink++, w *= 0.84) {
          const h = w * ratio;
          for (let i = 0; i < 300 && !spot; i++) {
            const x = minX + rnd() * (maxX - minX - w), y = edge + rnd() * (H - 2 * edge - h);
            const clear = x >= minX && y >= edge && taken.every((k) => x > k.r + gap || x + w < k.l - gap || y > k.b + gap || y + h < k.t - gap);
            if (clear) spot = { x, y, w, h };
          }
        }
        img.style.visibility = spot ? "visible" : "hidden";   // no free room: leave it off rather than cover something
        if (!spot) return;
        Object.assign(img.style, { left: spot.x + "px", top: spot.y + "px", width: spot.w + "px", transform: `rotate(${Math.round(rnd() * 28 - 14)}deg)` });
        taken.push({ l: spot.x, t: spot.y, r: spot.x + spot.w, b: spot.y + spot.h });
      });
    });
  }
  // place once the pictures and fonts have their final sizes
  function scatterWhenReady(spread) {
    const pictures = [...spread.querySelectorAll("img")].map((img) => (img.complete ? null : new Promise((done) => { img.addEventListener("load", done, { once: true }); img.addEventListener("error", done, { once: true }); })));
    Promise.all([document.fonts.ready, ...pictures]).then(() => { if (spread.isConnected) scatter(spread); });
  }

  /* ---- build ---- */
  let spreadEl, leaves = [], boardL, countEl, metaEl, prevBtn, nextBtn, G = null;
  let phone = false, compactText = false, built = "", lastP = 0, ticking = false, dragging = false, justDragged = false, drag = null;

  function build() {
    const vw = innerWidth, vh = innerHeight;
    phone = vw < 760;
    textEl.style.transform = ""; textEl.style.pointerEvents = ""; copyEl.style.opacity = ""; textEl.style.width = ""; textEl.style.marginLeft = "";   // measure the intro where it naturally sits
    const sr = stageEl.getBoundingClientRect();
    const wr = stageEl.querySelector(".hero__inner").getBoundingClientRect();
    const rgT = document.createRange(); rgT.selectNodeContents(titleEl);
    const navH = 84;
    const measure = () => { const tr = textEl.getBoundingClientRect(); return { L0: tr.left - sr.left, T0: tr.top - sr.top, Ht: tr.height, Wt: tr.width }; };

    let m = measure(), pw, ph, sc, coverW, sideBySide, f, titleBox, Hopen;
    compactText = true;                       // open book: only the name stays above it, on every screen
    for (let pass = 0; pass < 2; pass++) {
      titleBox = rgT.getBoundingClientRect();
      if (phone) { f = 0.8; Hopen = titleBox.height * f; ph = Math.round(clamp(vh - (navH + Hopen + 14) - 72, 300, 640)); pw = vw - 30; }
      else {
        f = 0.8; Hopen = titleBox.height * f;
        const room = vh - (navH + 2 + Hopen + 14) - 76;
        ph = Math.round(clamp(room, 300, 560)); pw = Math.round(Math.min(ph * 0.84, (vw - 120) / 2));
      }
      // side by side when the book fits beside the intro (the intro narrows to make room); otherwise below it, as wide as the book
      const textW = clamp(wr.width * 0.5, 300, 470);
      const availR = wr.width - textW - 56;
      sideBySide = !phone && Math.min(pw * 0.95, availR) >= 230;
      if (sideBySide) {
        // the intro and the closed book sit together in the middle, a fixed gap apart, however wide the screen is
        coverW = Math.min(pw * 0.95, availR, Math.min(vh * 0.56, 540) * 0.84); sc = coverW / pw;
        textEl.style.width = textW + "px";
        textEl.style.marginLeft = Math.max(0, (wr.width - (textW + 56 + coverW)) / 2) + "px";
      } else {
        coverW = Math.min(wr.width, 420, pw);
        let tw = Math.max(coverW, 260);
        textEl.style.width = tw + "px"; textEl.style.marginLeft = vw / 2 - tw / 2 - wr.left + "px";
        m = measure();
        sc = clamp(Math.min(coverW / pw, (vh - (m.T0 + m.Ht) - 16 - 40) / ph), 0.5, 1);
        coverW = pw * sc;
        tw = Math.max(coverW, 260);
        textEl.style.width = tw + "px"; textEl.style.marginLeft = vw / 2 - tw / 2 - wr.left + "px";
      }
      m = measure();
    }
    let open, closed, text;
    open = { x: phone ? 18 : vw / 2, y: navH + 2 + Hopen + (compactText ? 14 : 24) + ph / 2, s: 1 };
    // when the intro is centred, the whole block is what gets centred; otherwise (name only) centre on the name itself
    const centred = getComputedStyle(textEl).textAlign === "center";
    text = { f, tx: ((vw - (compactText && !centred ? titleBox.width : m.Wt) * f) / 2) - m.L0, ty: navH + 2 - m.T0 };
    if (!sideBySide) {                                   // make sure the whole closed book stays on screen
      const room = vh - 24 - (m.T0 + m.Ht + 16);
      if (ph * sc > room) { sc = clamp(room / ph, 0.4, sc); coverW = pw * sc; }
    }
    closed = sideBySide
      ? { x: sr.left + m.L0 + m.Wt + 56, y: m.T0 + m.Ht / 2, s: sc }
      : { x: vw / 2 - coverW / 2, y: m.T0 + m.Ht + 16 + (ph * sc) / 2, s: sc };
    G = { vw, vh, open, closed, text, pw, ph, cx0: vw / 2, cy0: vh / 2 + 24 };
    built = [vw, vh, phone].join("|");

    hero.style.height = Math.round(vh * (1 + F * PER)) + "px";
    stageEl.classList.add("book");
    stageEl.querySelectorAll(".spread, .book__meta").forEach((e) => e.remove());

    const faces = (f, b, cls = "") => `<div class="leaf__face leaf__front">${f}</div><div class="leaf__face leaf__back">${b}</div>`;
    let html = '<div class="board board--l"></div><div class="board board--r"></div>';
    html += `<div class="base base--right">${endRight()}</div>`;
    // leaf 0 is the cover (its back is the first left-hand page); leaf k+1 carries case study k
    html += `<div class="leaf leaf--cover" data-k="0">${faces(coverPage(), phone ? blankLeft() : mediaPage(data[0], 0))}</div>`;
    data.forEach((d, k) => {
      const back = phone ? blankLeft() : k + 1 < N ? mediaPage(data[k + 1], k + 1) : endLeft();
      html += `<div class="leaf" data-k="${k + 1}">${faces(phone ? comboPage(d, k) : textPage(d, k), back)}</div>`;
    });
    html += '<span class="spread__spine"></span>';
    const wrap = document.createElement("div");
    wrap.className = "spread";
    wrap.style.cssText = `--pw:${pw}px;--ph:${ph}px`;
    wrap.innerHTML = html;
    stageEl.appendChild(wrap);
    scatterWhenReady(wrap);
    const meta = document.createElement("div");
    meta.className = "book__meta";
    meta.innerHTML = '<button type="button" aria-label="Previous page">‹</button><span class="book__count"></span><button type="button" aria-label="Next page">›</button>';
    stageEl.appendChild(meta);

    spreadEl = wrap;
    leaves = [...wrap.querySelectorAll(".leaf")].map((el) => ({ el, front: el.children[0], back: el.children[1] }));
    boardL = wrap.querySelector(".board--l");
    metaEl = meta; countEl = meta.querySelector(".book__count");
    [prevBtn, nextBtn] = meta.querySelectorAll("button");
    prevBtn.addEventListener("click", () => tweenTo(Math.max(0, Math.round(lastP) - 1)));
    nextBtn.addEventListener("click", () => tweenTo(Math.min(F, Math.round(lastP) + 1)));
    wrap.addEventListener("pointerdown", onDown);
    stageEl.addEventListener("click", (e) => { if (justDragged) { e.preventDefault(); e.stopPropagation(); } }, true);
    hero.classList.add("hero--book");
    work.classList.add("work--book");
    render(progress());
  }

  /* ---- scroll -> progress -> pose ---- */
  const heroTop = () => hero.getBoundingClientRect().top + scrollY;
  const scrollable = () => G.vh * F * PER;
  const progress = () => clamp((clamp((scrollY - heroTop()) / scrollable()) - 0.04) / 0.92) * F;
  const scrollForP = (p) => heroTop() + (0.04 + (0.92 * p) / F) * scrollable();

  function render(p) {
    lastP = p;
    const tt = openT(p);
    const { open, closed, text, cx0, cy0 } = G;
    spreadEl.style.transform = `translate(${lerp(closed.x, open.x, tt) - cx0}px, ${lerp(closed.y, open.y, tt) - cy0}px) scale(${lerp(closed.s, open.s, tt)})`;
    const fs = lerp(1, text.f, tt);
    textEl.style.transform = `translate(${text.tx * tt}px, ${text.ty * tt}px) scale(${fs})`;
    textEl.style.pointerEvents = tt > 0.4 ? "none" : "";           // once the book is open, the intro's box must not swallow taps on it
    if (compactText) { copyEl.style.opacity = String(1 - clamp(tt * 2.4)); copyEl.style.pointerEvents = tt > 0.4 ? "none" : ""; }
    boardL.style.opacity = String(clamp(tt * 2.5 - 0.8));
    leaves.forEach((lf, k) => {
      const raw = clamp(p - k);
      const a = (k === 0 ? tt : ease(clamp((raw - 0.12) / 0.76))) * 180;
      lf.el.style.transform = `rotateY(${-a}deg)`;
      lf.el.style.zIndex = raw > 0 && raw < 1 ? 100 : raw >= 1 ? 10 + k : 10 + leaves.length - k;
      const sh = (0.1 * Math.sin((a * Math.PI) / 180)).toFixed(3);
      lf.front.style.setProperty("--sh", sh);
      lf.back.style.setProperty("--sh", sh);
    });
    countEl.textContent = `${clamp(Math.round(p), 1, N)} / ${N}`;
    metaEl.style.opacity = String(clamp((tt - 0.5) * 2));
    metaEl.style.pointerEvents = tt > 0.6 ? "auto" : "none";
    prevBtn.disabled = p < 0.5;
    nextBtn.disabled = p > F - 0.5;
  }
  function update() { ticking = false; if (!dragging) render(progress()); }
  const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };

  /* ---- hand-turning: drag a page (or swipe on a phone); release to settle ---- */
  function tweenTo(target) {
    dragging = true;
    const from = lastP, t0 = performance.now(), dur = 420;
    (function step(now) {
      const u = clamp((now - t0) / dur);
      render(from + (target - from) * (1 - Math.pow(1 - u, 3)));
      if (u < 1) return requestAnimationFrame(step);
      scrollTo({ top: scrollForP(target), behavior: "instant" });   // scrolling carries on from the page you left on
      dragging = false; stageEl.classList.remove("is-dragging");
      render(target);
    })(t0);
  }
  function onDown(e) {
    if (e.button > 0 || !e.isPrimary || dragging) return;
    const leafEl = e.target.closest(".leaf");
    if (!leafEl) return;
    const k = +leafEl.dataset.k;
    const rect = spreadEl.getBoundingClientRect();
    const half = rect.width / 2, cx = rect.left + half;
    const t0 = k === 0 ? openT(lastP) : ease(clamp((clamp(lastP - k) - 0.12) / 0.76));
    const useEdge = !phone && k >= 1;                                  // wide view: the page's edge follows the cursor
    const edge0 = cx + half * Math.cos(t0 * Math.PI);
    drag = { k, cx, half, useEdge, t0, off: e.clientX - edge0, x0: e.clientX, lastX: e.clientX, v: 0, moved: false, tt: t0, range: Math.max(280, G.pw * (k === 0 ? 1.1 : 0.8)) };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
  }
  function onMove(e) {
    if (!drag) return;
    drag.v = e.clientX - drag.lastX; drag.lastX = e.clientX;
    if (!drag.moved) {
      if (Math.abs(e.clientX - drag.x0) < (e.pointerType === "touch" ? 14 : 6)) return;   // a wobbly tap is still a tap
      drag.moved = true; dragging = true; stageEl.classList.add("is-dragging");
    }
    let tt;
    if (drag.useEdge) tt = Math.acos(clamp((e.clientX - drag.off - drag.cx) / drag.half, -1, 1)) / Math.PI;
    else tt = clamp(drag.t0 + (drag.x0 - e.clientX) / drag.range);
    drag.tt = tt;
    const raw = tt < 0.003 ? 0 : tt > 0.997 ? 1 : 0.12 + 0.76 * invEase(tt);
    render(drag.k + raw);
  }
  function onUp() {
    removeEventListener("pointermove", onMove);
    removeEventListener("pointerup", onUp);
    removeEventListener("pointercancel", onUp);
    const d = drag; drag = null;
    if (!d || !d.moved) return;
    justDragged = true; setTimeout(() => (justDragged = false), 0);
    const forward = Math.abs(d.v) > 5 ? d.v < 0 : d.tt > 0.5;           // a flick wins; otherwise whichever side it is closer to
    tweenTo(d.k + (forward ? 1 : 0));
  }

  /* nav/hash links to a case study turn to its page */
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || !G) return;
    const k = data.findIndex((d) => "#" + d.id === a.getAttribute("href"));
    if (k < 0) return;
    e.preventDefault();
    scrollTo({ top: scrollForP(k + 1), behavior: "smooth" });
  });

  let resizeTimer;
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const [w, h, ph] = built.split("|");
      if (Math.abs(innerWidth - +w) > 10 || Math.abs(innerHeight - +h) > 150 || (innerWidth < 760) !== (ph === "true")) build(); else request();
    }, 150);
  });
  addEventListener("scroll", request, { passive: true });
  build();
})();

/* Linked boxes (MagIC GUI): the first lights up, the line draws down, then the second lights up */
(() => {
  const chain = document.querySelector(".chain");
  if (!chain) return;
  const [first, second] = chain.querySelectorAll(".hmw__card");
  const line = chain.querySelector(".chain__line");
  const mid = (e) => { const r = e.getBoundingClientRect(); return r.top + r.height / 2; };
  let ticking = false;

  function update() {
    ticking = false;
    chain.classList.add("chain--live");
    const probe = innerHeight * 0.62;                       // the "reading line"
    const a = mid(first), b = mid(second);
    const p = Math.min(1, Math.max(0, (probe - a) / (b - a)));
    line.style.setProperty("--p", p.toFixed(3));
    first.classList.toggle("is-lit", probe >= a);
    second.classList.toggle("is-lit", probe >= b);
  }

  const queue = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  update();
})();

/* videos marked data-speed play faster */
document.querySelectorAll("video[data-speed]").forEach((video) => {
  const rate = Number(video.dataset.speed);
  video.defaultPlaybackRate = rate;                         // survives the file (re)loading
  video.playbackRate = rate;
});

/* ===== For Fun gallery: click a page to see it bigger ===== */
(() => {
  const box = document.querySelector(".lightbox");
  if (!box || !box.showModal) return;
  const img = box.querySelector("img");
  document.querySelectorAll(".snap__btn").forEach((b) => b.addEventListener("click", () => {
    const small = b.querySelector("img");
    img.src = small.src; img.alt = small.alt;
    box.showModal();
  }));
  box.addEventListener("click", (e) => { if (e.target === box) box.close(); });   // click outside the picture
})();

/* ===== Phone navbar: logo + menu button, links in a panel underneath ===== */
(() => {
  const nav = document.querySelector(".nav");
  const inner = nav && nav.querySelector(".nav__inner");
  if (!inner) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "nav__burger";
  btn.setAttribute("aria-label", "Menu");
  btn.innerHTML = "<span></span><span></span><span></span>";
  const set = (open) => { nav.classList.toggle("menu-open", open); btn.setAttribute("aria-expanded", String(open)); if (!open) setOpen(false); };
  set(false);
  inner.prepend(btn);                       // first in the tab order, so the links follow it
  nav.classList.add("has-burger");          // without script the links simply stay in the bar
  btn.addEventListener("click", (e) => { e.stopPropagation(); set(!nav.classList.contains("menu-open")); });
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
  document.addEventListener("click", (e) => { if (!nav.contains(e.target)) set(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("menu-open")) { set(false); btn.focus(); } });
  matchMedia("(max-width: 600px)").addEventListener("change", () => set(false));
})();

/* ===== Case study title: the first section's picture moves up into it.
   Wide screens: beside My Role + Impact. Phone and tablet: right under the page title. ===== */
(() => {
  const grid = document.querySelector(".cs-title .role-grid");
  const split = document.querySelector(".cs-title + .cs-section .split");
  const figs = split && split.querySelector(".figs");
  const title = document.querySelector(".cs-title__h1");
  if (!grid || !figs || !title) return;
  figs.classList.add("title-art");
  split.classList.add("split--noart");          // that section is text only from here on
  const row = document.createElement("div");
  row.className = "title-split";
  grid.before(row);
  row.append(grid);
  const wide = matchMedia("(min-width: 861px)");
  const place = () => {
    if (wide.matches) row.append(figs); else title.after(figs);
    row.classList.toggle("title-split--on", wide.matches);
  };
  place();
  wide.addEventListener("change", place);
})();
