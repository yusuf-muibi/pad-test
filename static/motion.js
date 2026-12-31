// Everything that moves. The site works fully without this file.
(function () {
  "use strict";
  const root = document.documentElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mouse = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const pointer = { x: -999, y: -999, seen: false };
  let stopGlide = () => {};
  // How far to move this frame, so slow and fast screens feel the same
  const ease = (rate, before, now) => 1 - Math.exp(-rate * Math.min(now - before, 100) / 1000);
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

  addEventListener("pointermove", (e) => { pointer.x = e.clientX; pointer.y = e.clientY; pointer.seen = true; }, { passive: true });

  /* The two beams. Each is a bundle of thin strands; light adds up, so where they cross they turn white. */
  function beams(canvas) {
    const ctx = canvas.getContext("2d"), quiet = canvas.dataset.beams === "quiet";
    const strands = innerWidth < 700 ? 16 : 30, points = innerWidth < 700 ? 44 : 84;
    let width = 0, height = 0, shown = true, frame = 0, px = -999, py = -999, last = 0;
    function size() {
      const ratio = Math.min(devicePixelRatio || 1, 1.5), box = canvas.getBoundingClientRect();
      width = box.width; height = box.height;
      canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    function draw(time) {
      const t = time / 1000, box = canvas.getBoundingClientRect();
      px += (pointer.x - box.left - px) * 0.09; py += (pointer.y - box.top - py) * 0.09;
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = "lighter";
      const tall = width < 700, open = clamp(t / 1.6, 0, 1), grow = 1 - Math.pow(1 - open, 3);
      const middle = height * (quiet ? 0.5 : tall ? 0.3 : 0.4), swing = height * (quiet ? 0.22 : tall ? 0.13 : 0.2);
      for (let beam = 0; beam < 2; beam++) {
        const side = beam ? 1 : -1;
        for (let s = 0; s < strands; s++) {
          const place = s / (strands - 1) - 0.5;
          ctx.beginPath();
          for (let i = 0; i <= points; i++) {
            const u = i / points, x = u * width * 1.04 - width * 0.02;
            if (u > (calm ? 1 : grow) + 0.001) break;
            const spread = Math.pow(Math.sin(Math.min(u * 1.35, 1) * Math.PI / 2), 1.4);
            const turn = u * (tall ? 5.2 : 7.4) - t * 0.22;
            let y = middle + side * Math.sin(turn + 0.6) * swing * spread
              + place * (26 + 120 * spread * Math.sqrt(0.05 + Math.pow(Math.cos(turn * 0.72 + beam * 1.3 + t * 0.1), 2))) * (quiet ? 0.6 : 1)
              + Math.sin(u * 13 + t * 0.7 + s * 0.35) * 5 * spread;
            const dx = x - px, dy = y - py, near = Math.exp(-(dx * dx + dy * dy) / 26000);
            y -= dy * near * 0.62;
            if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
          }
          const strength = (0.2 + 0.5 * Math.pow(1 - Math.abs(place) * 2, 2)) * (quiet ? 0.75 : 1);
          ctx.strokeStyle = beam ? `rgba(150,128,255,${strength})` : `rgba(255,96,48,${strength})`;
          ctx.lineWidth = s % 7 === 0 ? 2.1 : 1.05;
          ctx.stroke();
        }
      }
    }
    function loop(time) {
      frame = 0;
      if (time - last > 15) { draw(time); last = time; }
      if (shown && !document.hidden && !calm) frame = requestAnimationFrame(loop);
    }
    const go = () => { if (!frame) frame = requestAnimationFrame(loop); };
    size(); go();
    new ResizeObserver(() => { size(); if (calm) draw(9000); }).observe(canvas);
    if (calm) { draw(9000); return; }
    new IntersectionObserver(([e]) => { shown = e.isIntersecting; if (shown) go(); }).observe(canvas);
    document.addEventListener("visibilitychange", go);
  }

  /* The cursor is Plan A with Plan B behind it. Over anything you can press they become one. */
  function cursor() {
    if (!mouse || calm) return;
    const a = document.createElement("i"), b = document.createElement("i");
    a.className = "cursor cursor-a"; b.className = "cursor cursor-b";
    a.setAttribute("aria-hidden", "true"); b.setAttribute("aria-hidden", "true");
    document.body.append(b, a);
    let bx = 0, by = 0, awake = false, last = 0;
    const pressable = "a, button, label, input, summary, select, textarea";
    function follow(now) {
      const part = ease(14, last, now); last = now;
      bx += (pointer.x - bx) * part; by += (pointer.y - by) * part;
      b.style.transform = `translate(${bx}px, ${by}px)`;
      if (Math.abs(pointer.x - bx) + Math.abs(pointer.y - by) > 0.3) requestAnimationFrame(follow); else awake = false;
    }
    addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      if (!root.classList.contains("has-cursor")) { root.classList.add("has-cursor"); bx = e.clientX; by = e.clientY; }
      a.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      root.classList.toggle("over", !!(e.target.closest && e.target.closest(pressable)));
      if (!awake) { awake = true; last = performance.now(); requestAnimationFrame(follow); }
    }, { passive: true });
    addEventListener("pointerdown", () => root.classList.add("down"));
    addEventListener("pointerup", () => root.classList.remove("down"));
    document.addEventListener("mouseleave", () => root.classList.remove("has-cursor"));
  }

  /* Magnetic buttons, tilting cards and the spotlight all listen in one place, so new parts of the page work too. */
  function hands() {
    if (!mouse || calm) return;
    let magnet = null, card = null;
    const free = (node, names) => { if (node) names.forEach((n) => node.style.removeProperty(n)); };
    addEventListener("pointermove", (e) => {
      const target = e.target.closest ? e.target : document.body;
      let near = null, closest = Infinity;
      document.querySelectorAll("[data-magnet]").forEach((node) => {
        if (node.id === "up" && !node.classList.contains("show")) return;
        const r = node.getBoundingClientRect(), reach = 38, away = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2);
        if (e.clientX > r.left - reach && e.clientX < r.right + reach && e.clientY > r.top - reach && e.clientY < r.bottom + reach && away < closest) { near = node; closest = away; }
      });
      if (magnet && magnet !== near) free(magnet, ["--mx", "--my"]);
      magnet = near;
      if (near) {
        const r = near.getBoundingClientRect();
        const x = parseFloat(near.style.getPropertyValue("--mx")) || 0, y = parseFloat(near.style.getPropertyValue("--my")) || 0;
        near.style.setProperty("--mx", `${clamp((e.clientX - (r.left - x + r.width / 2)) * 0.3, -26, 26)}px`);
        near.style.setProperty("--my", `${clamp((e.clientY - (r.top - y + r.height / 2)) * 0.4, -18, 18)}px`);
      }
      const over = target.closest("[data-tilt]");
      if (card && card !== over) free(card, ["--rx", "--ry"]);
      card = over;
      if (over) {
        const r = over.parentElement.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        over.style.setProperty("--ry", `${(x - 0.5) * 16}deg`); over.style.setProperty("--rx", `${(0.5 - y) * 13}deg`);
        over.style.setProperty("--gx", `${x * 100}%`); over.style.setProperty("--gy", `${y * 100}%`);
      }
    }, { passive: true });
  }

  /* The spotlight follows the cursor, and walks by itself on a phone. */
  function spotlight(section) {
    const place = section.querySelector(".wall") || section;
    const set = (x, y) => { place.style.setProperty("--x", `${x}px`); place.style.setProperty("--y", `${y}px`); };
    const wander = () => {
      const r = place.getBoundingClientRect(), through = clamp((innerHeight - r.top) / (innerHeight + r.height), 0, 1);
      set(r.width * (0.5 + Math.sin(through * 11) * 0.34), r.height * clamp(through * 1.5 - 0.25, 0, 1));
    };
    wander();
    if (mouse) section.addEventListener("pointermove", (e) => { const r = place.getBoundingClientRect(); set(e.clientX - r.left, e.clientY - r.top); }, { passive: true });
    if (!mouse) addEventListener("scroll", wander, { passive: true });
  }

  /* Headings and cards open as they arrive */
  const arriving = "IntersectionObserver" in window && !calm ? new IntersectionObserver((list) => list.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("seen"); arriving.unobserve(e.target); }
  }), { rootMargin: "0px 0px -9% 0px" }) : null;
  /* On a phone, a long part shows only its heading until somebody taps it */
  const phone = matchMedia("(max-width: 43rem)");
  function fold(part) {
    const heading = part.querySelector(":scope > h2, :scope > .week-head h2");
    if (!phone.matches || !heading || heading.querySelector(".fold")) return;
    const button = document.createElement("button");
    button.type = "button"; button.className = "fold";
    const words = document.createElement("span"); words.append(...heading.childNodes);
    const ns = "http://www.w3.org/2000/svg", arrow = document.createElementNS(ns, "svg"), line = document.createElementNS(ns, "path");
    arrow.setAttribute("viewBox", "0 0 12 8"); arrow.setAttribute("aria-hidden", "true");
    [["d", "m1 1 5 5 5-5"], ["fill", "none"], ["stroke", "currentColor"], ["stroke-width", "2"]].forEach(([k, v]) => line.setAttribute(k, v));
    arrow.append(line); button.append(words, arrow); heading.append(button);
    const set = (open) => { part.classList.toggle("shut", !open); button.setAttribute("aria-expanded", String(open)); };
    set(part.dataset.fold === "open");
    button.onclick = () => set(part.classList.contains("shut"));
  }
  function scan(place) {
    place.querySelectorAll("[data-fold]").forEach(fold);
    place.querySelectorAll("[data-reveal]").forEach((node) => arriving ? arriving.observe(node) : node.classList.add("seen"));
    place.querySelectorAll("canvas[data-beams]:not([data-on])").forEach((c) => { c.dataset.on = "1"; beams(c); });
  }

  /* One notch of a mouse wheel glides. Trackpads, touch and keys already move smoothly and are left alone. */
  function glide() {
    if (!mouse || calm) return;
    let goal = 0, moving = false, last = 0;
    const stop = stopGlide = () => { moving = false; };
    function step(now) {
      if (!moving) return;
      const gap = goal - scrollY;
      if (Math.abs(gap) < 1) { moving = false; return; }
      const before = scrollY, part = ease(9, last, now); last = now;
      scrollTo({ top: scrollY + (Math.abs(gap) < 8 ? Math.sign(gap) : gap * part), behavior: "instant" });
      if (scrollY === before && part > 0.02) { moving = false; return; }
      requestAnimationFrame(step);
    }
    addEventListener("wheel", (e) => {
      const notch = Math.abs(e.deltaY) >= 90 && !e.deltaX && Number.isInteger(e.deltaY);
      if (!notch || e.ctrlKey || e.shiftKey || e.defaultPrevented || e.target.closest(".menu, textarea, select")) { stop(); return; }
      e.preventDefault();
      if (!moving) goal = scrollY;
      goal = clamp(goal + e.deltaY * 1.15, 0, root.scrollHeight - innerHeight);
      if (!moving) { moving = true; last = performance.now(); requestAnimationFrame(step); }
    }, { passive: false });
    ["keydown", "pointerdown", "touchstart"].forEach((name) => addEventListener(name, stop, { passive: true }));
  }

  /* The bar, the way back up, and the branches that draw themselves */
  function scrolling() {
    const up = document.getElementById("up"), graphs = document.querySelectorAll("[data-draw]");
    let waiting = false;
    function update() {
      waiting = false;
      const total = root.scrollHeight - innerHeight, done = total > 0 ? clamp(scrollY / total, 0, 1) : 0;
      root.style.setProperty("--read", done);
      root.classList.toggle("moved", scrollY > 24);
      if (up) { const show = scrollY > innerHeight * 0.7; up.classList.toggle("show", show); up.tabIndex = show ? 0 : -1; }
      graphs.forEach((g) => { const r = g.getBoundingClientRect(); g.style.setProperty("--drawn", calm ? 1 : clamp((innerHeight * 0.62 - r.top) / r.height, 0, 1)); });
    }
    const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(update); } };
    addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask);
    if (up) up.onclick = () => { stopGlide(); scrollTo({ top: 0, behavior: calm ? "instant" : "smooth" }); const home = document.querySelector(".logo"); if (home) home.focus({ preventScroll: true }); };
    update();
  }

  /* Menus open by click, by keyboard and, with a mouse, by pointing */
  function menus() {
    const bar = document.querySelector(".bar"), burger = document.getElementById("burger");
    const groups = [...document.querySelectorAll(".group")];
    const set = (group, open) => { group.classList.toggle("open", open); group.querySelector("button").setAttribute("aria-expanded", String(open)); };
    const closeAll = (but) => groups.forEach((g) => { if (g !== but) set(g, false); });
    const wide = () => matchMedia("(min-width: 60rem)").matches;
    groups.forEach((group) => {
      let timer = 0, byPointer = 0;
      group.querySelector("button").onclick = () => {
        if (performance.now() - byPointer < 350) return; // pointing has just opened it, so this click must not close it
        const open = !group.classList.contains("open"); closeAll(group); set(group, open);
      };
      if (mouse) {
        group.addEventListener("pointerenter", () => { if (!wide()) return; clearTimeout(timer); if (!group.classList.contains("open")) byPointer = performance.now(); closeAll(group); set(group, true); });
        group.addEventListener("pointerleave", () => { if (wide()) timer = setTimeout(() => set(group, false), 180); });
      }
      group.addEventListener("focusout", (e) => { if (wide() && e.relatedTarget && !group.contains(e.relatedTarget)) set(group, false); });
    });
    const menu = (open) => { bar.classList.toggle("menu-open", open); burger.setAttribute("aria-expanded", String(open)); burger.textContent = open ? "Close" : "Menu"; root.classList.toggle("locked", open); };
    burger.onclick = () => menu(!bar.classList.contains("menu-open"));
    addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      const open = groups.find((g) => g.classList.contains("open"));
      if (open && wide()) { set(open, false); open.querySelector("button").focus(); }
      else if (bar.classList.contains("menu-open")) { menu(false); burger.focus(); }
    });
    addEventListener("pointerdown", (e) => { if (!e.target.closest(".group")) closeAll(); });
    addEventListener("resize", () => { if (wide() && bar.classList.contains("menu-open")) menu(false); });
  }

  window.PlanMotion = { scan, calm };
  cursor(); hands(); glide(); menus(); scrolling(); scan(document);
  document.querySelectorAll("[data-spotlight]").forEach(spotlight);
})();
