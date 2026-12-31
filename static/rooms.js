/* The jobs and japa lists: filters, dates worked out for today, and a short list on phones. */
(function () {
  "use strict";
  const phone = matchMedia("(max-width: 43rem)").matches;
  const d = new Date(), today = new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const nice = (iso) => new Date(iso + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  document.querySelectorAll("[data-list]").forEach((part) => {
    const list = part.querySelector(".rows"), rows = [...list.children], chips = [...part.querySelectorAll(".chips button")];
    const more = part.querySelector(".more"), shown = part.querySelector(".shown"), short = Number(part.dataset.list);
    let want = chips[0].id, every = !phone;

    const dated = rows.filter((row) => row.dataset.dates);
    dated.forEach((row) => {
      const next = row.dataset.dates.split(" ").map((w) => w.split(",")).find((w) => w[1] >= today), when = row.querySelector(".when");
      if (!next) { when.textContent = "Dates not known yet."; row.dataset.order = "9"; return; }
      const [opens, closes, sure] = next, open = opens <= today, soft = sure === "1" ? "" : ", expected";
      when.textContent = open ? `Open now, closes ${nice(closes)}${soft}.` : `Opens ${nice(opens)}, closes ${nice(closes)}${soft}.`;
      row.dataset.order = (open ? "0" : "1") + closes;
      if (open && sure === "1") row.dataset.is += " open-now";
    });
    if (dated.length) { rows.sort((a, b) => (a.dataset.order < b.dataset.order ? -1 : 1)); list.append(...rows); }

    function draw() {
      const fits = rows.filter((row) => want === chips[0].id || row.dataset.is.split(" ").includes(want));
      rows.forEach((row) => { row.hidden = true; });
      const now = every ? fits : fits.slice(0, short);
      now.forEach((row) => { row.hidden = false; });
      chips.forEach((chip) => chip.setAttribute("aria-pressed", String(chip.id === want)));
      shown.textContent = !fits.length ? "Nothing here today. Try another one." : now.length < fits.length ? `Showing ${now.length} of ${fits.length}` : `Showing ${fits.length}`;
      more.hidden = now.length === fits.length;
      more.firstElementChild.textContent = `Show all ${fits.length}`;
    }
    chips.forEach((chip) => { chip.onclick = () => { want = chip.id; draw(); }; });
    more.firstElementChild.onclick = () => { const from = rows.filter((r) => !r.hidden).length; every = true; draw(); rows.filter((r) => !r.hidden)[from].querySelector("a").focus({ preventScroll: true }); };
    // A link such as rolepadi.html#data opens the list on that path
    const ask = location.hash.slice(1);
    if (chips.some((chip) => chip.id === ask)) { want = ask; requestAnimationFrame(() => part.scrollIntoView()); }
    draw();
  });
})();
