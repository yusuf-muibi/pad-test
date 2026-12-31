(function () {
  "use strict";
  const content = window.PLAN_CONTENT, core = window.PlanCore, KEY = "plan-anb";
  const $ = (id) => document.getElementById(id);
  let blocked = false;

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
  }
  function save(change) {
    const next = { ...load(), ...change };
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { blocked = true; }
    return next;
  }
  // Text only ever goes in as text, never as HTML.
  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    Object.entries(props || {}).forEach(([name, value]) => {
      if (value === false || value == null) return;
      if (name in node && typeof value !== "string") node[name] = value; else node.setAttribute(name, value);
    });
    node.append(...children.filter((c) => c != null));
    return node;
  }
  const helpsText = { a: "Helps Plan A", b: "Helps Plan B", both: "Helps both" };
  const nice = (date) => date.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };

  const canvas = () => { const c = el("canvas", { "aria-hidden": "true" }); c.dataset.beams = "quiet"; return c; };
  const wake = (place) => { if (window.PlanMotion) window.PlanMotion.scan(place); };
  const pull = (node) => { node.dataset.magnet = ""; return node; };

  // The nine questions, one after another on the same page. A tap on an answer glides to the next one.
  function questions() {
    const form = $("questions"), all = content.questions, steady = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let answers = load().answers || {};
    all.forEach((q) => { if (!q.options.some((o) => o.id === answers[q.id])) delete answers[q.id]; });
    const meet = el("div", { class: "meet", "aria-hidden": "true" });
    const status = el("h2", { role: "status" }), problem = el("p", { class: "problem", role: "alert" });
    const left = () => all.filter((q) => !answers[q.id]);
    const update = () => {
      const rest = left().length;
      meet.style.setProperty("--done", String((all.length - rest) / all.length)); meet.classList.toggle("full", !rest);
      status.textContent = rest ? `${rest} ${rest === 1 ? "answer" : "answers"} to go` : "That is all we need";
    };
    const goTo = (id) => $(id).scrollIntoView({ behavior: steady ? "auto" : "smooth", block: "start" });
    let byHand = false;
    const sections = all.map((q, i) => el("section", { class: "ask", id: `ask-${q.id}`, role: "radiogroup", "aria-labelledby": `q-${q.id}` },
      el("div", {}, el("h2", { id: `q-${q.id}` }, q.ask), q.note ? el("p", { class: "source" }, q.note) : null),
      el("div", { class: "options" }, ...q.options.map((o) => el("label", { class: "option" },
        el("input", { type: "radio", name: q.id, value: o.id, checked: answers[q.id] === o.id,
          // Arrow keys also change the answer, so only a real tap or click moves the page.
          onclick: () => { if (byHand) setTimeout(() => goTo(i + 1 < all.length ? `ask-${all[i + 1].id}` : "finish"), steady ? 0 : 320); byHand = false; },
          onchange: () => { answers = { ...answers, [q.id]: o.id }; save({ answers }); problem.textContent = blocked ? "Your browser is not letting this page remember anything. Turn off private browsing and try again." : ""; update(); } }),
        el("span", {}, o.text))))));
    form.addEventListener("pointerdown", () => { byHand = true; });
    form.addEventListener("keydown", () => { byHand = false; });
    form.onsubmit = (event) => {
      event.preventDefault();
      const next = left()[0];
      if (blocked) return;
      if (!next) { location.href = "plan.html"; return; }
      problem.textContent = "One of the questions still needs an answer. Close enough is fine.";
      goTo(`ask-${next.id}`);
      $(`ask-${next.id}`).querySelector("input").focus({ preventScroll: true });
    };
    form.replaceChildren(meet, ...sections, el("section", { class: "finish", id: "finish" }, status, problem, pull(el("button", { type: "submit", class: "button" }, "Show my two paths"))));
    update();
  }

  // Two paths to try, then a choice
  function choose(state) {
    const ranked = core.match(content, state.answers), tried = state.tried || {};
    const two = ranked.slice(0, 2);
    const card = (result, i) => {
      const path = content.paths.find((p) => p.id === result.id);
      const best = [...result.because].sort((a, b) => b.points - a.points).slice(0, 2);
      return el("section", { class: `try flood ${i ? "flood-b" : "flood-a"}` },
        el("h2", {}, path.name), el("p", { class: "lead" }, path.line),
        best.length ? el("p", { class: "big" }, "Because you chose: " + best.map((b) => b.text.replace(/[“”]/g, "").replace(/\.$/, "")).join("; ") + ".")
          : el("p", {}, "Your answers did not point here strongly, but it was the next closest."),
        el("h3", {}, "Try it for about three hours"), el("p", {}, path.tryout.name + "."),
        el("p", {}, el("a", { href: `path-${path.id}.html#try` }, `See the steps for ${path.name}`)),
        el("fieldset", { class: "felt" }, el("legend", {}, path.tryout.ask), el("div", { class: "options" },
          ...[["yes", "I forgot the time"], ["ok", "It was fine"], ["no", "I kept checking the clock"]].map(([value, text]) =>
            el("label", { class: "option" },
              el("input", { type: "radio", name: `felt-${path.id}`, value, checked: tried[path.id] === value,
                onchange: () => { save({ tried: { ...(load().tried || {}), [path.id]: value } }); hint(); } }), el("span", {}, text))))),
        pull(el("button", { type: "button", class: "button", onclick: () => pick(path.id) }, "Choose this path")));
    };
    const pick = (id) => { save({ path: id, start: today(), done: [] }); draw(true); };
    const advice = el("p", { class: "lead", role: "status" });
    function hint() {
      const felt = load().tried || {}, both = two.map((r) => felt[r.id]);
      advice.textContent = both.every((f) => f === "no") ? "Neither felt right, and that is useful to know. Try one of the other paths below before you choose."
        : both.every(Boolean) ? "You have tried both. Choose the one you would do again tomorrow." : "Try both before you choose. It takes two afternoons.";
    }
    hint();
    return [el("div", { class: "opening" }, canvas(), el("h1", { tabindex: "-1" }, "Your two paths to try"),
        el("p", { class: "lead big" }, "These are the closest to your answers. They are a starting point, not a verdict about you."), advice),
      el("div", { class: "versus" }, ...two.map(card)),
      el("section", { class: "section" }, el("h2", { class: "edge" }, "Did we miss something?"),
        el("p", { class: "lead edge" }, "You can choose any path. These are the other four."),
        el("ul", { class: "cards edge" }, ...ranked.slice(2).map((r) => { const p = content.paths.find((x) => x.id === r.id);
          const link = el("a", { class: "card", href: `path-${p.id}.html` }, el("h3", {}, p.name), el("p", {}, p.line)); link.dataset.tilt = "";
          return el("li", {}, link, el("button", { type: "button", class: "quiet", "aria-label": `Choose ${p.name}`, onclick: () => pick(p.id) }, "Choose this path")); }))),
      footer()];
  }

  const lifeNotes = {
    computer: {
      borrow: "You share a computer. Book fixed times for it now, two or three a week, and do the reading on your phone.",
      phone: "You only have a phone, and most of these steps need a computer. Before week one, find one you can use twice a week: a school lab, a church or mosque office, a friend or a cyber cafe.",
    },
    stage: {
      final: "You are still in school. Your final project can be your proof, so try to choose one that fits this path.",
      nysc: "NYSC can count. Ask for a posting where you can do this work, and if you do not get one, offer to solve one small problem where you are.",
      done: "Months without a job are easier to explain when you can show what you did with them. Start your work log now.",
    },
    hours: { high: "You have more time than this plan needs. Use the extra hours to do the same steps better, not to add a second path." },
  };

  function thePlan(state) {
    const { answers } = state, plan = core.plan(content, state.path, answers), when = core.dates(state.start, plan);
    const all = plan.weeks.flat(), done = new Set((state.done || []).filter((id) => all.some((s) => s.id === id)));
    const proof = plan.path.proof[0].toLowerCase() + plan.path.proof.slice(1);
    const count = el("p", { class: "count", role: "status" });
    const finished = el("p", { class: "finished", hidden: true });
    const update = () => {
      count.textContent = `${done.size} of ${all.length} steps done`;
      finished.hidden = done.size !== all.length;
      finished.textContent = `You did it. You now have ${proof} Next, start on the 90-day goal below.`;
    };
    const step = (s) => { const id = `s-${all.indexOf(s)}`; return el("li", { class: `step step-${s.helps}` },
      el("input", { type: "checkbox", id, checked: done.has(s.id),
        onchange: (e) => { if (e.target.checked) done.add(s.id); else done.delete(s.id); save({ done: [...done] }); update(); } }),
      el("label", { for: id }, `${s.text}.`),
      el("p", {}, `${helpsText[s.helps]}, about ${s.hours < 1 ? "half an hour" : s.hours === 1 ? "1 hour" : s.hours + " hours"}`,
        s.url ? ". " : null, s.url ? el("a", { href: s.url, rel: "noopener noreferrer" }, s.site) : null)); };
    // Phones open only the first week that still has something to do
    const now = Math.max(0, plan.weeks.findIndex((w) => w.some((s) => !done.has(s.id))));
    const folding = (node, open) => { node.dataset.fold = open ? "open" : ""; return node; };
    const notes = Object.entries(lifeNotes).map(([k, v]) => v[answers[k]]).filter(Boolean);
    update();
    return [
      el("div", { class: "opening" }, canvas(), el("h1", { tabindex: "-1" }, `Your ${plan.days} days in ${plan.path.name}`),
        el("p", { class: "lead" }, `Finish every step by ${nice(when.end)}, and you will have ${proof}`),
        el("p", { class: "big" }, plan.days === 60 ? plan.path.promise_text.replace("Thirty days", "Sixty days at this pace").replace("After this month", "After these two months") : plan.path.promise_text),
        plan.days === 60 ? el("p", {}, "You have about 5 hours a week, so each part takes two weeks. The work is the same, only slower.") : null,
        el("div", { class: "planbar screen" }, count, el("button", { type: "button", class: "quiet", onclick: () => window.print() }, "Print or save as PDF"))),
      finished,
      answers.income === "yes" ? el("section", { class: "survive flood flood-b" }, el("h2", {}, "You need money soon"),
        el("div", {}, el("p", {}, "Take work that pays, even if it is not on your path. There is no shame in it. Choose one that leaves you some evenings, and write down the date you will review it, no later than ", el("strong", {}, nice(when.ninety)), "."),
          el("p", {}, el("a", { href: "career-or-job.html" }, "Three questions to ask before you say yes")))) : null,
      notes.length ? el("ul", { class: "notes" }, ...notes.map((n) => el("li", {}, n))) : null,
      ...plan.weeks.map((steps, i) => folding(el("section", { class: "week" },
        el("div", { class: "week-head" }, el("h2", {}, plan.days === 60 ? `Weeks ${i * 2 + 1} and ${i * 2 + 2}` : `Week ${i + 1}`), el("p", {}, `${nice(when.weeks[i].from)} to ${nice(when.weeks[i].to)}`)),
        el("ol", { class: "steps" }, ...steps.map(step))), i === now)),
      el("div", { class: "halves thirds" }, folding(el("section", { class: "leaf" }, el("h2", {}, "Not now"), el("p", {}, plan.path.not_now))),
        folding(el("section", { class: "ink" }, el("h2", {}, `By ${nice(when.ninety)}`), el("p", {}, plan.path.ninety))),
        folding(el("section", { class: "leaf" }, el("h2", {}, "If it feels wrong"), el("p", {}, "Give it two weeks. If you still dread it, change path. That is what the 30 days are for."),
          el("button", { type: "button", class: "quiet screen", onclick: () => { if (confirm("Choose another path? Your ticks on this plan will be cleared.")) { save({ path: null, start: null, done: [] }); draw(true); } } }, "Choose another path")))),
      footer()];
  }

  function footer() {
    return el("p", { class: "screen stored" }, "This is saved only in this browser. ", el("a", { href: "start.html" }, "Change my answers"), " or ",
      el("a", { href: "privacy.html#delete" }, "delete everything"), ".");
  }

  function draw(focus) {
    const state = load(), place = $("plan");
    const ready = state.answers && core.complete(content, state.answers);
    const known = content.paths.some((p) => p.id === state.path);
    place.replaceChildren(...(!ready ? [el("div", { class: "opening" }, canvas(), el("h1", { tabindex: "-1" }, "You do not have a plan yet"),
      el("p", { class: "lead" }, "Answer nine short questions and you will get two paths to try."), el("p", {}, pull(el("a", { class: "button", href: "start.html" }, "Answer the questions"))))]
      : known && state.start ? thePlan(state) : choose(state)).filter(Boolean));
    if (place.dataset.drawn) wake(place);
    place.dataset.drawn = "1";
    if (focus) { window.scrollTo({ top: 0, behavior: "instant" }); place.querySelector("h1").focus(); }
  }

  if ($("questions")) questions();
  if ($("plan")) draw(false);
  if ($("delete-all")) $("delete-all").onclick = () => {
    let gone = true;
    try { localStorage.removeItem(KEY); } catch { gone = false; }
    $("deleted").textContent = gone ? "Deleted. Nothing about you is left in this browser." : "Your browser did not allow it. Clear this site's data in your browser's settings.";
  };
})();
