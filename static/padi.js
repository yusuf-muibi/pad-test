/* RolePadi's pages: profile, one job, pasted adverts, CV and applications. Everything stays in this browser. */
(function () {
  "use strict";
  const { el, today } = window.PlanDom, C = window.PadiCore, { jobs, checked, rules } = window.PADI, KEY = "plan-anb-jobs";
  const brain = C.make(rules), $ = (id) => document.getElementById(id), place = document.querySelector("[data-room]"), room = place && place.dataset.room;
  const nice = (iso) => new Date(iso + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const STATUS = { saved: "Not sent yet", applied: "Applied", interview: "Interview", offer: "Offer", rejected: "Turned down", no_answer: "No answer", withdrawn: "Dropped" };
  const LEVEL = { strong: "Test me on it today", working: "I have used it", learning: "Still learning it" };
  const QUESTIONS = ["Notice period", "Expected salary", "Where do you live?", "NYSC status", "LinkedIn", "Why do you want to work here?"];

  let state = read(), blocked = false;
  function read() { try { return C.tidy(JSON.parse(localStorage.getItem(KEY))); } catch { return C.tidy(null); } }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); blocked = false; } catch { blocked = true; }
    const said = $("saved"); if (said) said.textContent = blocked ? "Your browser is not letting this page remember anything. Turn off private browsing and try again." : "Saved in this browser.";
  }
  // Another tab changed something, so this one must not write old words over it.
  addEventListener("storage", (e) => { if (e.key === KEY) { state = read(); if (room !== "profile" && room !== "add") draw(); } });

  const section = (title, ...parts) => el("section", { class: "prose edge" }, el("h2", {}, title), el("div", {}, ...parts));
  const p = (...words) => el("p", {}, ...words), link = (href, words, style) => el("a", { href, class: style }, words);
  const outside = (href, words, style) => el("a", { href, class: style, rel: "noopener noreferrer", target: "_blank" }, words);
  const press = (words, does, style) => el("button", { type: "button", class: style || "quiet", onclick: does }, words);
  const list = (items) => el("ul", { class: "checks" }, ...items.map((i) => el("li", {}, i)));
  let count = 0;
  function field(words, value, change, more) {
    const { rows, note, pick, ...rest } = more || {}, id = `f${count += 1}`;
    const box = pick ? el("select", { id }, ...pick.map(([v, t]) => el("option", { value: v, selected: v === value }, t))) : rows ? el("textarea", { id, rows: String(rows), ...rest }) : el("input", { id, type: "text", ...rest });
    if (!pick) box.value = value;
    if (note) box.setAttribute("aria-describedby", `${id}-n`);
    box.addEventListener(pick ? "change" : "input", () => change(box.value, box));
    return el("div", { class: "field" }, el("label", { for: id }, words), note ? el("p", { class: "source", id: `${id}-n` }, note) : null, box);
  }
  async function copy(text, button) {
    const before = button.dataset.words || (button.dataset.words = button.textContent);
    try { await navigator.clipboard.writeText(text); button.textContent = "Copied"; } catch { button.textContent = "Could not copy. Select it by hand"; }
    setTimeout(() => { button.textContent = before; }, 2000);
  }
  const copier = (words, text) => press(words, (e) => copy(typeof text === "function" ? text() : text, e.currentTarget));
  const opening = (title, ...rest) => el("div", { class: "opening" }, (() => { const c = el("canvas", { "aria-hidden": "true" }); c.dataset.beams = "quiet"; return c; })(), el("h1", { tabindex: "-1" }, title), ...rest);
  const tags = (words, style) => el("ul", { class: `tags ${style || ""}` }, ...words.map((w) => el("li", {}, w)));

  function find(id) {
    const own = Object.hasOwn(state.mine, id) ? state.mine[id] : null;
    return own ? { ...own, ...brain.readAdvert(own.title, own.text, own.company) } : jobs.find((j) => j.id === id);
  }
  const tracked = (id) => state.apps.find((a) => a.id === id);
  function put(app) { state.apps = state.apps.some((a) => a.id === app.id) ? state.apps.map((a) => (a.id === app.id ? app : a)) : [app, ...state.apps]; save(); }
  const start = (job) => ({ id: job.id, title: job.title, company: job.company, url: job.url, status: "saved", last: today(), sent: "", follows: 0, note: "" });
  const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const already = (job) => state.apps.find((a) => a.id !== job.id && a.sent && job.company && same(a.company, job.company) && C.days(a.sent, today()) <= 180);
  const status = (app, after) => el("div", { class: "row-of" }, ...Object.entries(C.STEPS[app.status]).map(([to, words]) => press(words, () => { put(C.move(tracked(app.id) || app, to, today())); after(); })));

  /* The list of openings: best fit first, once there is a profile */
  function openings() {
    const rows = document.querySelector("#openings .rows"), ready = C.ready(state.profile), told = $("scored");
    const scored = [...rows.children].map((row, order) => {
      const job = jobs.find((j) => j.id === row.dataset.id), a = row.querySelector("a");
      a.href = `job.html#${job.id}`; a.removeAttribute("rel");
      const app = tracked(job.id), n = ready ? brain.score(job, state.profile).score : 0, title = row.querySelector("strong");
      if (ready) title.after(el("span", { class: "score" }, el("b", {}, String(n)), " out of 100"));
      if (app) row.querySelector("a > span:last-child").append(` ${STATUS[app.status]}.`);
      return { row, n, order };
    });
    if (ready) { scored.sort((a, b) => b.n - a.n || a.order - b.order); rows.append(...scored.map((s) => s.row)); }
    told.replaceChildren(...(ready ? ["Best fit for you first. ", link("profile.html", "Change your profile")] : [link("profile.html", "Fill in your profile"), " and each job gets a score with the reasons."]));
  }

  /* Profile */
  function profile() {
    const me = state.profile;
    const change = (key) => (value) => { me[key] = value; save(); };
    const lines = (value) => value.split("\n").map((l) => l.trim()).filter(Boolean);

    const roles = el("div", { class: "stack" });
    function drawRoles() {
      const words = ["First choice", "Second choice", "Third choice"];
      roles.replaceChildren(...words.slice(0, Math.min(3, me.roles.length + 1)).map((label, i) => {
        const now = me.roles[i], left = Object.entries(C.ROLES).filter(([id]) => (now && now.name === id) || !me.roles.some((r) => r.name === id));
        const pick = field(label, now ? now.name : "", (v) => { if (!v) me.roles.splice(i, 1); else if (now) now.name = v; else me.roles.push({ name: v, years: 0 }); save(); drawRoles(); drawAsked(); roles.querySelectorAll("select")[Math.min(i, me.roles.length)].focus(); }, { pick: [["", i ? "None" : "Choose one"], ...left] });
        return el("div", { class: "pair" }, pick, now ? field("Years you have done it", String(now.years), (v) => { now.years = Math.min(50, Math.max(0, Number(v) || 0)); save(); }, { type: "number", min: "0", max: "50", step: "0.5", inputmode: "decimal" }) : null);
      }));
    }

    const have = el("ul", { class: "skills" }), asked = el("div"), found = el("p", { role: "status" });
    const add = (names, level) => { names.forEach((n) => { if (!me.skills[n]) me.skills[n] = level; }); save(); drawSkills(); drawAsked(); };
    function drawSkills() {
      const names = Object.keys(me.skills).filter((n) => brain.names.includes(n));
      have.replaceChildren(...names.map((name) => {
        const pick = el("select", { "aria-label": `How well you know ${name}` }, ...Object.entries(LEVEL).map(([v, t]) => el("option", { value: v, selected: me.skills[name] === v }, t)));
        pick.onchange = () => { me.skills[name] = pick.value; save(); };
        const gone = press("Remove", () => { delete me.skills[name]; save(); drawSkills(); drawAsked(); $("skill-box").querySelector("input").focus(); }); gone.setAttribute("aria-label", `Remove ${name}`);
        return el("li", {}, el("strong", {}, name), pick, gone);
      }));
      if (!names.length) have.replaceChildren(el("li", {}, "No skills yet."));
    }
    function drawAsked() {
      const wanted = me.roles.map((r) => r.name), fits = jobs.filter((j) => wanted.includes(j.role) || (j.entry && wanted.includes("entry_level"))), times = {};
      fits.forEach((j) => new Set(j.needs.flatMap(([names]) => names)).forEach((n) => { if (!brain.levelOf(me, n)[0]) times[n] = (times[n] || 0) + 1; }));
      const top = Object.entries(times).sort((a, b) => b[1] - a[1]).slice(0, 12);
      asked.replaceChildren(...(top.length ? [el("h3", {}, "Asked for most, and not on your list"), p("Tap one only if you know it. If you do not, this is what to learn next."),
        el("div", { class: "chips" }, ...top.map(([n, t]) => press(`${n}, ${t} ${t === 1 ? "job" : "jobs"}`, () => { add([n], "working"); found.textContent = `${n} added. Set how well you know it.`; })))] : []));
    }
    const one = field("Add a skill", "", () => {}, { list: "known", autocomplete: "off" }), box = one.querySelector("input");
    const addOne = () => {
      const name = brain.byLower[box.value.trim().toLowerCase()] || brain.skillsIn(box.value)[0];
      if (!box.value.trim()) return;
      if (!name) { found.textContent = "We do not know that one yet. Write it into a line about your work instead."; return; }
      found.textContent = me.skills[name] ? `${name} is already there.` : `${name} added. Set how well you know it.`; box.value = ""; add([name], "working"); box.focus();
    };
    box.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); addOne(); } });
    const paste = field("Or paste your CV here", "", () => {}, { rows: 4, note: "We look for skills in it on your device. The text itself is not kept." }), cv = paste.querySelector("textarea");
    const look = press("Find my skills", () => {
      const names = [...new Set(cv.value.split("\n").flatMap(brain.skillsIn))], fresh = names.filter((n) => !me.skills[n]);
      found.textContent = !names.length ? "We found no skill we know in that text." : `Found ${names.length}, ${fresh.length} of them new. Check each one and remove what you cannot defend.`;
      add(fresh, "working"); cv.value = "";
    });

    // Jobs, projects and schools: the same block again and again
    function many(key, words, blank, fields) {
      const box = el("div", { class: "stack" });
      function fill() {
        box.replaceChildren(...me[key].map((item, i) => el("fieldset", { class: "block" }, el("legend", {}, `${words} ${i + 1}`),
          ...fields.map(([name, label, more]) => field(label, name === "facts" ? item.facts.join("\n") : item[name], (v) => { item[name] = name === "facts" ? lines(v) : v; save(); }, more)),
          press(`Remove ${words.toLowerCase()} ${i + 1}`, () => { me[key].splice(i, 1); save(); fill(); box.lastElementChild.focus(); }))),
        press(me[key].length ? `Add another ${words.toLowerCase()}` : `Add a ${words.toLowerCase()}`, () => { me[key].push({ ...blank, ...(blank.facts ? { facts: [] } : {}) }); fill(); box.children[me[key].length - 1].querySelector("input").focus(); }));
      }
      fill(); return box;
    }
    const did = { rows: 4, note: "One line for each thing you did. Start with the action, and give a number if you have one: Fixed 30 laptops a month for two branches." };

    const answers = el("div", { class: "stack" });
    function drawAnswers() {
      const left = QUESTIONS.filter((q) => !state.answers.some((a) => a.ask === q));
      answers.replaceChildren(...state.answers.map((a, i) => el("fieldset", { class: "block" }, el("legend", {}, `Answer ${i + 1}`),
        field("Question", a.ask, (v) => { a.ask = v; save(); }), field("Your answer", a.say, (v) => { a.say = v; save(); }, { rows: 2 }),
        el("div", { class: "row-of" }, copier("Copy the answer", () => a.say), press("Remove", () => { state.answers.splice(i, 1); save(); drawAnswers(); answers.querySelector("button").focus(); })))),
      el("div", { class: "chips" }, ...[...left, "Another question"].map((q) => press(q, () => { state.answers.push({ ask: q === "Another question" ? "" : q, say: "" }); save(); drawAnswers(); const f = [...answers.querySelectorAll("fieldset")].pop(); f.querySelector(q === "Another question" ? "input" : "textarea").focus(); }))));
    }

    const file = el("input", { type: "file", accept: "application/json,.json", id: "bring" }), told = el("p", { role: "status" });
    file.onchange = async () => {
      try {
        const got = file.files[0], raw = got && got.size < 3e6 ? JSON.parse(await got.text()) : null;
        if (!raw || raw.kind !== KEY) throw new Error("other");
        state = C.tidy(raw); save(); draw(); $("told-copy").textContent = "Your copy is back."; $("told-copy").scrollIntoView({ block: "center" });
      } catch { told.textContent = "That is not a copy from this page, so nothing was changed."; file.value = ""; }
    };
    told.id = "told-copy";

    drawRoles(); drawSkills(); drawAsked(); drawAnswers();
    const skillBox = el("div", { id: "skill-box" }, one, press("Add", addOne), paste, look, found, have, asked, el("datalist", { id: "known" }, ...brain.names.map((n) => el("option", { value: n }))));
    return [section("The jobs you want", p("Up to three, the one you like best first. Years can be 0."), roles, field("Highest degree you have", me.degree, change("degree"), { pick: [["none", "None yet"], ["diploma", "OND or diploma"], ["bachelor", "BSc, BTech or HND"], ["master", "Master's"], ["doctorate", "PhD"]] })),
      section("Your skills", skillBox),
      section("About you", p("This goes on your CV and at the end of your drafts."), field("Full name", me.name, change("name"), { autocomplete: "name" }), field("Email, phone and links, one per line", me.contact.join("\n"), (v) => { me.contact = lines(v).slice(0, 6); save(); }, { rows: 3 }), field("Two sentences about you, if you like", me.about, change("about"), { rows: 3 })),
      section("Work", p("Paid jobs, internships, SIWES, NYSC and volunteering all count. Latest first."), many("work", "Job", { title: "", company: "", when: "", facts: [] }, [["title", "What you were"], ["company", "Where"], ["when", "From and to"], ["facts", "What you did", did]])),
      section("Projects", many("projects", "Project", { name: "", link: "", facts: [] }, [["name", "Name"], ["link", "Link, if it has one"], ["facts", "What you did", did]])),
      section("School", many("education", "School", { award: "", school: "" }, [["award", "Award, such as BSc in Computer Science"], ["school", "School"]])),
      section("Answers forms always ask for", p("Write each one once, then copy it when a form asks."), answers),
      section("Keep a copy", p("Your profile lives only in this browser. Save a copy, because it goes if you clear your browser or change phone. The file holds your details, so keep it private."),
        el("div", { class: "row-of" }, press("Save a copy", () => {
          const at = URL.createObjectURL(new Blob([JSON.stringify({ kind: KEY, ...state }, null, 1)], { type: "application/json" })), a = el("a", { href: at, download: `rolepadi-${today()}.json` });
          document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(at), 5000);
        }), el("label", { for: "bring", class: "quiet pick-file" }, "Bring a copy back"), file), p("Bringing a copy back replaces what is here now."), told, p(link("privacy.html#delete", "Delete everything"))),
      el("section", { class: "edge done-bar" }, link("rolepadi.html#openings", "See my matches", "button"), link("cv.html", "See my CV", "quiet"))];
  }

  /* One job: the score and why, the draft, and where it stands */
  function jobPage() {
    const id = decodeURIComponent(location.hash.slice(1)), job = find(id), app = tracked(id), me = state.profile;
    if (!job) return [opening(app ? app.title : "This opening is no longer on our list", el("p", { class: "lead" }, app ? `${app.company}. It has left our list, so it may have closed.` : "It may have closed. The other openings are still here."),
      el("div", { class: "row-of" }, app && app.url ? outside(app.url, "Open the advert", "button") : null, link("rolepadi.html#openings", "See the openings", app ? "quiet" : "button"))), app ? section("Where it stands", p(STATUS[app.status]), status(app, draw)) : null];
    document.title = `${job.title} | Plan AnB`;
    const facts = [job.company, job.place, job.posted ? `Posted ${nice(job.posted)}` : ""].filter(Boolean).join(". ");
    const out = [opening(job.title, el("p", { class: "lead" }, `${facts}.`), el("div", { class: "row-of" }, job.url ? outside(job.url, "Open the advert", "button") : null, app ? null : press("Keep it on my list", () => { put(start(job)); draw(); $("stands").focus({ preventScroll: true }); $("said").textContent = "It is on your list now."; })), el("p", { role: "status", id: "said" }))];
    const before = already(job);
    if (before) out.push(el("p", { class: "unchecked" }, `You applied to ${before.company} for ${before.title} on ${nice(before.sent)}. Two applications to one company at once can look careless.`));

    if (!C.ready(me)) {
      out.push(section("What it asks for", job.needs.length ? tags(job.needs.map(([n, r]) => n.join(" or ") + (r ? "" : ", a plus"))) : p("The advert names no skill we know. Read it before you decide."), job.years !== null ? p(`Experience: ${job.years ? C.inWords(job.years) : "none needed"}, ${job.years_from}.`) : null,
        p("Tell us the jobs you want and your skills to see your score and a draft."), p(link("profile.html", "Fill in your profile", "button"))));
    } else {
      const m = brain.score(job, me), d = brain.draft(job, me);
      out.push(el("section", { class: "prose edge match" }, el("div", {}, el("h2", {}, "Your match"), el("p", { class: "big-score" }, el("b", {}, String(m.score)), " out of 100"), m.doubts.length ? p(`Take this as a guess, because ${m.doubts.join(" and ")}.`) : null, m.far ? p("It asks for more than twice your years. You can still try, but put your time into closer ones first.") : null),
        el("div", {}, m.has.length ? el("h3", {}, "You have") : null, m.has.length ? tags(m.has.map((h) => h.skill + (h.level === "learning" ? ", still learning" : h.by !== h.skill ? `, shown by ${h.by}` : "")), "has") : null,
          m.gaps.length ? el("h3", {}, "It also asks for") : null, m.gaps.length ? tags(m.gaps.map((g) => g.skill + (g.required ? "" : ", a plus"))) : null,
          m.unknown.length ? el("h3", {}, "Check these yourself") : null, m.unknown.length ? tags(m.unknown) : null,
          el("details", { class: "why" }, el("summary", {}, "How the score adds up"), el("dl", {}, ...m.parts.flatMap((x) => [el("dt", {}, `${x.name}, ${x.points} of ${x.of}`), el("dd", {}, x.why)])), p("The score compares words in the advert with your profile. It is not the employer's view.")))));
      const subject = field("Subject", d.subject, () => {}), email = field("Email", d.email, () => {}, { rows: 14 }), letter = field("Cover letter", d.letter, () => {}, { rows: 16 }), value = (f) => f.querySelector("input, textarea").value;
      const mail = link("#", "Open in my email app", "quiet"); mail.onclick = () => { mail.href = `mailto:?subject=${encodeURIComponent(value(subject))}&body=${encodeURIComponent(value(email).replace(/\n/g, "\r\n"))}`; };
      out.push(section("Your draft", p("Put together from your own lines. Read it, change what does not sound like you, then send it yourself. Changes here are not kept."), d.checks.length ? list(d.checks) : null, subject, email, el("div", { class: "row-of" }, copier("Copy the email", () => value(email)), mail),
        el("details", { class: "why" }, el("summary", {}, "Cover letter"), letter, copier("Copy the letter", () => value(letter)))),
      section("Your CV for this job", p("Your lines that fit this advert come first. Choose what stays, then save it as a PDF."), p(link(`cv.html#${encodeURIComponent(job.id)}`, "Make the CV", "button"))));
      if (state.answers.some((a) => a.say)) out.push(section("Your saved answers", el("ul", { class: "saved-answers" }, ...state.answers.filter((a) => a.say).map((a) => el("li", {}, el("strong", {}, a.ask), el("span", {}, a.say), copier("Copy", a.say))))));
    }
    out.push(section("Where it stands", el("p", { id: "stands", tabindex: "-1" }, app ? `${STATUS[app.status]}${app.sent ? `, sent ${nice(app.sent)}` : ""}.` : "Not on your list yet."), status(app || start(job), () => { draw(); $("stands").focus({ preventScroll: true }); }), p(link("applications.html", "See all my applications"))));
    return out;
  }

  /* An advert from anywhere else */
  function addPage() {
    const it = { title: "", company: "", url: "", text: "", role: "", reach: "check" }, wrong = el("p", { class: "problem", role: "alert" }), set = (key) => (v) => { it[key] = v; };
    const go = () => {
      if (!it.title.trim() || it.text.trim().length < 80) { wrong.textContent = "Add the job title and the words of the advert, not only the link."; return; }
      const url = /^https?:\/\//i.test(it.url.trim()) ? it.url.trim() : "", id = `mine-${Date.now().toString(36)}`;
      const job = { ...it, id, title: it.title.trim(), company: it.company.trim(), url, entry: it.role === "entry_level" || /\b(trainee|intern|graduate|nysc|entry.level|junior)\b/i.test(it.title) };
      state = C.tidy({ ...state, mine: { ...state.mine, [id]: job } }); put(start(state.mine[id])); if (blocked) { wrong.textContent = "Your browser is not letting this page remember anything. Turn off private browsing and try again."; return; }
      location.href = `job.html#${id}`;
    };
    return [el("section", { class: "prose edge" }, el("h2", {}, "The advert"), el("div", {}, field("Job title", "", set("title")), field("Company", "", set("company")), field("Kind of job", "", set("role"), { pick: [["", "Something else"], ...Object.entries(C.ROLES)] }),
      field("Can people in Nigeria apply?", "check", set("reach"), { pick: [["nigeria", "Yes"], ["check", "It does not say"]] }), field("Words of the advert", "", set("text"), { rows: 10, note: "Open the job, select all of it, copy, then paste here. We cannot read a link by itself yet." }), field("Link, if you have it", "", set("url"), { type: "url", inputmode: "url" }), wrong, press("See how well it fits", go, "button")))];
  }

  /* CV, printed or saved as a PDF by the browser */
  const off = new Set();
  function cvPage() {
    const id = decodeURIComponent(location.hash.slice(1)), job = id ? find(id) : null, me = state.profile;
    if (!me.name && !me.work.length && !me.projects.length) return [opening("Your CV", el("p", { class: "lead" }, "There is nothing to put on it yet."), el("p", {}, link("profile.html", "Fill in your profile", "button")))];
    const s = brain.cv(me, job, off), part = (title, ...rest) => el("section", {}, el("h3", {}, title), ...rest);
    const web = (words) => (/^https:\/\//.test(words) ? el("a", { href: words, rel: "noopener noreferrer" }, words.replace(/^https:\/\/(www\.)?/, "")) : words);
    const facts = (x) => el("ul", {}, ...x.lines.filter((l) => l.on).map((l) => el("li", {}, l.text)));
    const contact = el("p", { class: "contact" }); s.contact.forEach((c, i) => contact.append(i ? " | " : "", web(c)));
    const sheet = el("article", { class: "sheet", "aria-label": "Your CV" }, el("h2", {}, s.name || "Your name"), contact, s.about ? p(s.about) : null,
      s.skills.length ? part("Skills", p(s.skills.join(", "))) : null,
      s.work.length ? part("Experience", ...s.work.map((w) => el("div", { class: "job" }, el("h4", {}, [w.title, w.company].filter(Boolean).join(", ")), w.when ? el("p", { class: "when" }, w.when) : null, facts(w)))) : null,
      s.projects.length ? part("Projects", ...s.projects.map((w) => el("div", { class: "job" }, el("h4", {}, w.name), w.link ? el("p", { class: "when" }, web(w.link)) : null, facts(w)))) : null,
      s.education.length ? part("Education", ...s.education.map((e) => p([e.award, e.school].filter(Boolean).join(", ")))) : null);
    const ticks = [...s.work, ...s.projects].flatMap((w) => w.lines).map((l) => { const c = el("input", { type: "checkbox", checked: l.on }); c.onchange = () => { if (c.checked) off.delete(l.id); else off.add(l.id); const at = scrollY; draw(true); scrollTo({ top: at, behavior: "instant" }); const again = document.querySelector(`[data-line="${l.id}"]`); if (again) again.focus({ preventScroll: true }); }; c.dataset.line = l.id; return el("label", { class: "tick" }, c, el("span", {}, l.text)); });
    return [opening("Your CV", el("p", { class: "lead" }, job ? `For ${job.title}${job.company ? ` at ${job.company}` : ""}.` : "Every word on it is yours."), el("div", { class: "row-of" }, press("Save as PDF or print", () => { const was = document.title; document.title = `${s.name || "My"} CV`; print(); document.title = was; }, "button"), job ? link(`job.html#${encodeURIComponent(job.id)}`, "Back to the job", "quiet") : link("profile.html", "Change my profile", "quiet")), el("p", { class: "source" }, "On the print screen, choose Save as PDF.")),
      el("div", { class: "cv edge" }, sheet, el("div", { class: "screen" }, s.notes.length ? el("h2", {}, "Look at these first") : null, s.notes.length ? list(s.notes) : null, ticks.length ? el("h2", {}, "Lines to show") : null, ...ticks))];
  }

  /* Applications */
  function applications() {
    const on = today(), rank = (a) => (C.next(a, on) ? 0 : ["interview", "offer", "saved", "applied", "no_answer", "rejected", "withdrawn"].indexOf(a.status) + 1);
    const apps = [...state.apps].sort((a, b) => rank(a) - rank(b) || (a.last < b.last ? 1 : -1)), sent = apps.filter((a) => a.sent).length, of = (s) => apps.filter((a) => a.status === s).length;
    if (!apps.length) return [section("Nothing here yet", p("Keep an opening on your list, or add one you found somewhere else. We will tell you when it is time to ask for news."), el("div", { class: "row-of" }, link("rolepadi.html#openings", "See the openings", "button"), link("add.html", "Add an advert", "quiet")))];
    return [el("section", { class: "edge done-bar" }, el("p", { class: "tally", id: "tally", tabindex: "-1" }, `${sent} sent, ${of("interview")} at interview, ${of("offer")} ${of("offer") === 1 ? "offer" : "offers"}`), link("add.html", "Add an advert", "quiet")),
      el("ul", { class: "apps" }, ...apps.map((a) => {
        const next = C.next(a, on), again = (e) => { draw(); const here = [...document.querySelectorAll(".apps summary")].find((x) => x.dataset.id === a.id); if (here) { here.parentElement.open = true; here.focus({ preventScroll: true }); } return e; };
        const head = el("summary", {}, el("strong", {}, a.title), el("span", {}, `${a.company ? `${a.company}. ` : ""}${STATUS[a.status]}${a.sent ? `, sent ${nice(a.sent)}` : ""}.`), next ? el("span", { class: "tag" }, next === "follow up" ? "Ask for news" : "Time to let go") : null); head.dataset.id = a.id;
        const sure = press("Remove from my list", () => { if (sure.dataset.sure) { state.apps = state.apps.filter((x) => x.id !== a.id); delete state.mine[a.id]; save(); draw(); const t = $("tally") || document.querySelector("h1"); t.focus({ preventScroll: true }); } else { sure.dataset.sure = "1"; sure.textContent = "Tap again to remove it for good"; } });
        return el("li", {}, el("details", {}, head, el("div", {}, 
          next === "follow up" ? el("div", {}, p(a.follows ? "Two weeks of silence is normal. One more message is fine, then leave it." : "It has been a week. A short, polite message is fine."), copier("Copy a message", brain.followUp(a, state.profile, nice)), " ", press("I sent it", () => { put({ ...a, follows: a.follows + 1, last: on }); again(); })) : null,
          next === "let go" ? p("You asked twice and nobody answered. Close it and put your time into the next one.") : null,
          status(a, again), field("Note to yourself", a.note, (v) => { a.note = v; put(a); }, { rows: 2 }), el("div", { class: "row-of" }, link(`job.html#${encodeURIComponent(a.id)}`, "Open the job", "quiet"), sure))));
      }))];
  }

  const rooms = { profile, job: jobPage, add: addPage, cv: cvPage, applications };
  function draw(quietly) {
    if (room === "openings") { location.reload(); return; }
    count = 0; place.replaceChildren(...rooms[room]().filter(Boolean));
    if (window.PlanMotion && !quietly) window.PlanMotion.scan(place);
  }
  if (room === "openings") openings(); else if (room) { draw(true); addEventListener("hashchange", () => { draw(); scrollTo({ top: 0, behavior: "instant" }); }); }
  if ($("checked")) $("checked").textContent = nice(checked);
})();
