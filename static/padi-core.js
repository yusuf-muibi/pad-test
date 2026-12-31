// RolePadi's thinking, with no page in it. It runs on the person's own device and uses no AI.
// The word rules come from the same place as the ones that read the openings, see engine/export.py.
(function (root) {
  "use strict";
  const DEGREES = ["none", "diploma", "bachelor", "master", "doctorate"], LEVELS = { strong: 1, working: 0.8, learning: 0.4 };
  const REACH = { nigeria: 1, open: 1, check: 0.5 };
  const ROLES = { backend_engineer: "Software and backend", frontend_engineer: "Front end and web", data_analyst: "Data analyst", data_scientist: "Data scientist",
    ai_engineer: "AI engineer", business_analyst: "Business analyst", project_manager: "Project manager", product_manager: "Product manager",
    it_support: "IT support", it_administrator: "IT administrator", entry_level: "Graduate trainee and first jobs" };
  const FIELDS = { backend_engineer: "software engineering", frontend_engineer: "front end development", data_analyst: "data analysis", data_scientist: "data science",
    ai_engineer: "AI engineering", business_analyst: "business analysis", project_manager: "project management", product_manager: "product management",
    it_support: "IT support", it_administrator: "IT administration", entry_level: "" };
  const squash = (text) => String(text || "").replace(/\s+/g, " ").trim();
  const listing = (words) => words.length < 2 ? words.join("") : words.slice(0, -1).join(", ") + " and " + words[words.length - 1];
  const inWords = (years) => {
    if (years < 0.75) return "less than a year";
    const whole = Math.floor(years), rest = years - whole;
    if (rest >= 0.75) return "almost " + (whole ? `${whole + 1} years` : "a year");
    const number = whole === 1 ? (rest ? "a year" : "1 year") : `${whole} years`;
    return rest ? `more than ${number}` : number;
  };

  function make(rules) {
    // An old browser that cannot read one rule goes on without it.
    const build = (parts) => parts.map(([p, f]) => { try { return new RegExp(p, f); } catch { return null; } }).filter(Boolean);
    const test = (list, text) => list.some((r) => r.test(text));
    const say = {}, skills = {}, kinds = {};
    Object.entries(rules.say).forEach(([name, parts]) => { say[name] = build(parts); });
    Object.entries(rules.skills).forEach(([name, [kind, parts]]) => { skills[name] = build(parts); kinds[name] = kind; });
    const degrees = rules.degrees.map(([name, parts]) => [name, build(parts)]), titles = rules.title_years.map(([parts, y]) => [build(parts), y]);
    const pieces = build([["(?<=[a-z)\\d]\\.) +(?=[A-Z])|; *|, +(?=ideally\\b|preferably\\b)", ""]])[0] || /; */;
    const every = (list, text) => list.flatMap((r) => [...text.matchAll(new RegExp(r.source, r.flags + "g"))]);
    const byLower = Object.fromEntries(Object.keys(skills).map((n) => [n.toLowerCase(), n]));

    function skillsIn(line) {
      const found = {};
      for (const name in skills) {
        const at = skills[name].map((r) => line.search(r)).filter((n) => n >= 0);
        if (at.length) found[name] = Math.min(...at);
      }
      if ("SQL Server" in found && "SQL" in found && !/\bsql\b(?! server)/i.test(line)) delete found.SQL;
      rules.families.filter((f) => f in found).forEach((f) => { if (Object.keys(found).some((n) => (rules.implies[n] || []).includes(f))) delete found[f]; });
      return Object.keys(found).sort((a, b) => found[a] - found[b]);
    }

    const nameWords = (name) => name.toLowerCase().match(/[a-z0-9]+/g) || [];
    function aboutThem(line, company) {
      if (test(say.ABOUT_THEM, line)) return true;
      const about = line.match(/^\W*(?:about|what is)\s+(.+?)\W*$/i), names = nameWords(company);
      return Boolean(about && names.length && nameWords(about[1])[0] === names[0]);
    }

    // Each sentence, and whether it is required or only a wish
    function linesOf(text, company) {
      const out = [];
      let wishes = false, ignored = false, theirs = false;
      for (let line of text.split("\n")) {
        line = line.trim();
        if (!line) continue;
        if (line.length <= 60 && line.split(/\s+/).length <= 7 && !line.endsWith(".") && (!skillsIn(line).length || /^[\w ]+:/.test(line))) {
          if (aboutThem(line, company)) { theirs = true; ignored = wishes = false; continue; }
          if (test(say.NOT_ASKED, line)) ignored = true;
          else if (test(say.OPTIONAL, line.split(":")[0])) { wishes = true; ignored = theirs = false; }
          else if (test(say.HEADING, line)) wishes = ignored = theirs = false;
          else if (!wishes && line.endsWith(":")) { const asked = test(say.ASKED, line); ignored = ignored && !asked; theirs = theirs && !asked; }
        }
        theirs = theirs && !test(say.TO_APPLICANT, line);
        if (ignored || theirs) continue;
        for (let part of line.split(pieces)) {
          if (test(say.NOT_NEEDED, part)) continue;
          for (const [aside] of every(say.ASIDE, part).filter((m) => test(say.OPTIONAL, m[0]))) {
            const rest = part.split(aside).join(" ");
            if (!test(say.OPTIONAL, rest) && rest.trim().split(/\s+/).length > 3) { out.push([aside.replace(/^[()]+|[()]+$/g, ""), false]); part = rest.trim(); }
          }
          out.push([part, !(wishes || test(say.OPTIONAL, part))]);
        }
      }
      return out;
    }

    function needsOf(title, lines) {
      const found = new Map();
      for (const [line, required] of [[title, true], ...lines]) {
        let names = skillsIn(line);
        if (degrees.some(([, p]) => test(p, line))) names = names.filter((n) => n !== "Statistics");
        const choice = test(say.CHOICE, line.replace(/ci ?\/ ?cd|tcp ?\/ ?ip|and\/or/gi, " ")), groups = {};
        names.forEach((n) => { (groups[kinds[n]] = groups[kinds[n]] || []).push(n); });
        for (const group of Object.values(groups)) {
          for (const pick of group.length > 1 && choice ? [[...group].sort()] : group.map((n) => [n])) {
            const id = pick.join("\n");
            found.set(id, found.get(id) || required);
          }
        }
      }
      const kept = [...found].map(([id, required]) => [id.split("\n"), required])
        .filter(([pick, required]) => pick.length === 1 || !pick.some((n) => found.has(n) && Number(found.get(n)) >= Number(required)));
      return [...kept.filter((n) => n[1]), ...kept.filter((n) => !n[1])];
    }

    const number = (text) => rules.words[text.toLowerCase()] || parseInt(text, 10);
    function yearsOf(title, lines) {
      const asked = [];
      for (const [line, required] of lines) {
        if (!required || test(say.EMPLOYER, line)) continue;
        for (const m of every(say.YEARS, line)) {
          const around = line.slice(Math.max(0, m.index - 40), m.index + m[0].length + 80);
          if (/\bexperience\b|\bminimum\b|\bat least\b|\byou have\b|\bworking (?:with|in|as)\b/i.test(around) || test(say.OWN_YEARS, line)) {
            const low = number(m[1]);
            if (low <= (m.index > 3 ? 15 : 30)) asked.push(low);
          }
        }
      }
      if (asked.length) return [Math.max(...asked), "stated in the advert"];
      const guess = titles.find(([p]) => test(p, title));
      return guess ? [guess[1], "guessed from the job title"] : [null, ""];
    }

    // An advert that somebody pasted. Unlike the openings, names it does not know are not listed.
    function readAdvert(title, text, company) {
      company = company || "";
      if (company && skillsIn(company).length) {
        const name = new RegExp(company.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
        title = title.replace(name, "the company"); text = text.replace(name, "the company");
      }
      const lines = linesOf(text, company), [years, from] = yearsOf(title, lines);
      const named = degrees.filter(([, p]) => lines.some(([line, required]) => required && test(p, line))).map(([n]) => n);
      return { needs: needsOf(title, lines), years, years_from: from, degree: named.length ? named.sort((a, b) => DEGREES.indexOf(a) - DEGREES.indexOf(b))[0] : null, unknown: [] };
    }

    function levelOf(profile, skill) {
      let best = [profile.skills[skill] || null, profile.skills[skill] ? skill : ""];
      for (const [name, level] of Object.entries(profile.skills)) if ((rules.implies[name] || []).includes(skill) && LEVELS[level] > (LEVELS[best[0]] || 0)) best = [level, name];
      return best;
    }
    const inRoles = (job, roles) => roles.filter((r) => r.name === job.role || (r.name === "entry_level" && job.entry));

    // Out of 100: skills 50, experience 25, role 10, reach 10, degree 5
    function score(job, profile) {
      const part = (name, share, of, why) => ({ name, points: Math.floor(of * share + 0.5), of, why });
      const has = [], gaps = [], unknown = job.unknown || [];
      let got = 0, total = 0;
      job.needs.forEach(([names, required]) => {
        const weight = required ? 1 : 0.5;
        total += weight;
        const [level, by, skill] = names.map((s) => [...levelOf(profile, s), s]).reduce((a, b) => ((LEVELS[b[0]] || 0) > (LEVELS[a[0]] || 0) ? b : a));
        if (!level) { gaps.push({ skill: names.join(" or "), names, required }); return; }
        got += weight * LEVELS[level];
        has.push({ skill, level, by, required });
      });
      const known = Math.min(1, total / 4);
      let share = (total ? got / total : 0) * known + 0.5 * (1 - known);
      if (total) share = Math.min(share, (share * total + 0.5 * unknown.length) / (total + unknown.length));
      const why = !job.needs.length ? "The advert names no skill we know" : `You have ${has.length} of the ${job.needs.length} skills named` + (known < 1 ? ". Few are named, so this stays near the middle" : "");
      const fits = inRoles(job, profile.roles), role = fits.length ? fits.reduce((a, b) => (b.years > a.years ? b : a)) : null;
      const place = role ? profile.roles.findIndex((r) => r.name === fits[0].name) : 0;
      const experience = !role ? part("Experience", 0, 25, "This kind of job is not in your profile")
        : job.years === null ? part("Experience", 0.5, 25, "The advert does not say how many years it wants")
          : part("Experience", role.years >= job.years ? 1 : role.years / job.years, 25, `Wants ${job.years ? inWords(job.years) : "no experience"} (${job.years_from}), you have ${inWords(role.years)}`);
      const parts = [part("Skills", share, 50, why), experience,
        part("Kind of job", role ? 1 - 0.1 * place : 0, 10, role ? `Number ${place + 1} on your list` : "Not on your list"),
        part("Open to Nigeria", REACH[job.reach], 10, job.reach === "check" ? "Remote, but the advert does not say if Nigeria is allowed" : "Yes"),
        job.degree ? part("Degree", Number(DEGREES.indexOf(profile.degree) >= DEGREES.indexOf(job.degree)), 5, `Asks for: ${job.degree}`) : part("Degree", 1, 5, "None is asked for")];
      const doubts = [];
      if (job.needs.length < 4) doubts.push("it names few skills");
      if (job.years === null) doubts.push("it does not say how many years it wants");
      if (unknown.length && unknown.length >= (job.needs.length + unknown.length) / 3) doubts.push("it asks for things we do not know");
      return { score: parts.reduce((n, p) => n + p.points, 0), parts, has, gaps, unknown, doubts,
        far: Boolean(role && job.years !== null && role.years < job.years / 2) };
    }

    // "Built a payments API" becomes "built a payments API" after "I". Names such as SQL keep their capitals.
    const small = (text) => { const t = squash(text).replace(/\.+$/, "").replace(/^I (?=[a-z])/, ""); return /^[A-Z][a-z]+\b/.test(t) && !skillsIn(t.split(" ")[0]).length ? t[0].toLowerCase() + t.slice(1) : t; };
    const big = (text) => { const t = squash(text).replace(/\.+$/, ""); return t.charAt(0).toUpperCase() + t.slice(1); };
    const worth = (fact, needs) => { const shows = skillsIn(fact); return needs.reduce((n, [names, required]) => n + (names.some((s) => shows.includes(s)) ? (required ? 2 : 1) : 0), 0); };
    const places = (profile) => [...profile.work.map((p) => ({ ...p, job: true })), ...profile.projects].filter((p) => p.facts.length);

    // Every claim is one of the person's own lines. A gap is never claimed.
    function draft(job, profile) {
      let open = [...job.needs];
      const left = places(profile).flatMap((place, p) => place.facts.map((fact, f) => ({ place, fact, order: p * 1000 + f }))), chosen = [];
      while (left.length && chosen.length < 4) {
        const best = left.reduce((a, b) => (worth(b.fact, open) > worth(a.fact, open) ? b : a));
        if (!worth(best.fact, open)) break;
        left.splice(left.indexOf(best), 1); chosen.push(best);
        const shows = skillsIn(best.fact);
        open = open.filter(([names]) => !names.some((n) => shows.includes(n)));
      }
      const relevant = chosen.length > 0;
      if (!relevant) chosen.push(...left.slice(0, 2));
      const match = score(job, profile), paragraphs = (facts) => {
        const out = []; let last = null, again = 0;
        [...facts].sort((a, b) => a.order - b.order).forEach(({ place, fact }) => {
          if (place === last) { again += 1; out[out.length - 1] += again % 2 ? ` I also ${small(fact)}.` : ` On top of that, I ${small(fact)}.`; return; }
          again = 0; last = place;
          out.push(place.job ? `In my work as ${place.title}${place.company ? ` at ${place.company}` : ""}, I ${small(fact)}.` : `In my project ${place.name}, I ${small(fact)}.${place.link ? ` You can see it at ${place.link}.` : ""}`);
        });
        return out;
      };
      const role = profile.roles.find((r) => r.name === job.role), school = profile.education[0], company = job.company || "your company";
      const have = [role && role.years >= 1 && FIELDS[job.role] ? `have ${inWords(role.years)} of experience in ${FIELDS[job.role]}` : "", school ? `hold a ${school.award}${school.school ? ` from ${school.school}` : ""}` : ""].filter(Boolean).join(" and ");
      const first = `I am applying for the ${job.title} position at ${company}.${have ? ` I ${have}.` : ""}`;
      const uniq = (want) => [...new Set(match.has.filter((h) => (h.level === "learning") === want).map((h) => h.by))];
      const know = uniq(false).slice(0, 8), learn = uniq(true).slice(0, 4);
      const skill = [know.length ? `Of what your advert asks for, I have worked with ${listing(know)}.` : "", learn.length ? `I am currently learning ${listing(learn)}.` : ""].filter(Boolean).join(" ");
      const sign = ["Kind regards,", profile.name, ...profile.contact].filter(Boolean).join("\n"), join = (parts) => parts.filter(Boolean).join("\n\n");
      const checks = [];
      if (!chosen.length) checks.push("Your profile has no work or project yet, so this says little about you. Add one first.");
      else if (!relevant) checks.push("None of your lines shows a skill this advert names, so your first ones were used.");
      if (match.gaps.length) checks.push(`Not claimed, because your profile does not have them: ${match.gaps.map((g) => g.skill).join(", ")}.`);
      if (match.unknown.length) checks.push(`It also asks for these, which we do not know: ${match.unknown.join(", ")}.`);
      if (!profile.name) checks.push("Your name is missing.");
      return { subject: `Application for ${job.title}${profile.name ? `: ${profile.name}` : ""}`, checks,
        email: join(["Dear Hiring Team,", first, ...paragraphs(chosen.slice(0, 2)), skill, "My CV is attached. I would welcome the chance to talk about the role and how I can help your team.", sign]),
        letter: join(["Dear Hiring Team,", first, ...paragraphs(chosen), skill, "I would welcome the chance to talk about how I can help your team. Thank you for your time.", sign]) };
    }

    // What goes on a CV. A skill is named when a chosen line shows it, or the person said they could be tested on it today.
    function cv(profile, job, off) {
      const needs = job ? job.needs : [], hidden = new Set(off || []), wants = (s) => needs.some(([names]) => [s, ...(rules.implies[s] || [])].some((n) => names.includes(n)));
      const lines = (place, id) => place.facts.map((fact, i) => ({ id: `${id}-${i}`, text: big(fact), fits: worth(fact, needs) })).sort((a, b) => b.fits - a.fits).map((l) => ({ ...l, on: !hidden.has(l.id) }));
      const work = profile.work.map((p, i) => ({ ...p, lines: lines(p, `w${i}`) })), projects = profile.projects.map((p, i) => ({ ...p, lines: lines(p, `p${i}`) }))
        .sort((a, b) => Math.max(0, ...b.lines.map((l) => l.fits)) - Math.max(0, ...a.lines.map((l) => l.fits)));
      const shown = [...work, ...projects].flatMap((p) => p.lines.filter((l) => l.on)), shows = new Set(shown.flatMap((l) => skillsIn(l.text)));
      const order = (a, b) => wants(b) - wants(a) || LEVELS[profile.skills[b]] - LEVELS[profile.skills[a]], names = Object.keys(profile.skills).filter((s) => profile.skills[s] !== "learning");
      const skills = names.filter((s) => profile.skills[s] === "strong" || shows.has(s)).sort(order).slice(0, 18), out = names.filter((s) => !skills.includes(s)).sort(order);
      const notes = [], undated = work.filter((p) => p.lines.some((l) => l.on) && !p.when).map((p) => p.company || p.title);
      if (!shown.length) notes.push("It says nothing you did yet. Add work or a project to your profile.");
      if (undated.length) notes.push(`There are no dates for ${undated.join(", ")}. Employers look for them first.`);
      if (!profile.contact.some((c) => c.includes("@"))) notes.push("There is no email address on it.");
      if (shown.length >= 3 && !shown.some((l) => /\d/.test(l.text))) notes.push("No line has a number in it. How many, how fast or how often makes a line easier to believe.");
      if (out.length) notes.push(`Left out, because no line shows them: ${out.slice(0, 6).join(", ")}. Write a line that does, or set the skill to "Test me on it" if that is true.`);
      if (needs.length && shown.length && !shown.some((l) => l.fits)) notes.push("No line shows anything this advert names.");
      return { name: profile.name, contact: profile.contact, about: profile.about, skills, work: work.filter((p) => p.lines.length || p.title), projects: projects.filter((p) => p.name), education: profile.education, notes };
    }

    const followUp = (app, profile, nice) => `Dear Hiring Team,\n\nI applied for the ${app.title} position at ${app.company || "your company"} on ${nice(app.sent)}. I am still interested and would like to ask if there is any news. Please tell me if you need anything else from me.\n\n${["Kind regards,", profile.name, ...profile.contact].filter(Boolean).join("\n")}`;
    return { skillsIn, readAdvert, levelOf, score, draft, cv, followUp, names: Object.keys(skills), byLower };
  }

  // Applications: where each status can go, and the words on the button
  const STEPS = {
    saved: { applied: "I applied", withdrawn: "Drop it" },
    applied: { interview: "Got an interview", offer: "Got an offer", rejected: "Turned down", no_answer: "No answer, close it", withdrawn: "Withdraw" },
    interview: { offer: "Got an offer", rejected: "Turned down", no_answer: "No answer, close it", withdrawn: "Withdraw" },
    offer: { withdrawn: "Say no to it" }, no_answer: { interview: "Got an interview", rejected: "Turned down", applied: "Still waiting" },
    rejected: { applied: "Still waiting" }, withdrawn: { saved: "Start again" },
  };
  const days = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5);
  function move(app, status, on) {
    if (!STEPS[app.status][status]) return app;
    return { ...app, status, last: on, sent: status === "applied" && !app.sent ? on : app.sent };
  }
  // After a week, at most twice. Two weeks after the second, it is time to let go.
  function next(app, on) {
    if (app.status !== "applied" && app.status !== "interview") return "";
    const wait = days(app.last, on);
    if (app.follows >= 2) return wait >= 14 ? "let go" : "";
    return wait >= 7 ? "follow up" : "";
  }

  // Whatever was stored or brought in is cleaned before use: right shapes, sensible lengths, nothing extra.
  const has = (table, key) => typeof key === "string" && Object.prototype.hasOwnProperty.call(table, key);
  function tidy(raw) {
    const o = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}, p = o.profile && typeof o.profile === "object" ? o.profile : {};
    const s = (v, most) => (typeof v === "string" ? v.slice(0, most || 300) : ""), list = (v, most) => (Array.isArray(v) ? v.slice(0, most) : []), one = (v) => (v && typeof v === "object" ? v : {});
    const day = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) ? v : ""), web = (v) => (/^https?:\/\/[^\s]+$/i.test(v) ? v.slice(0, 600) : "");
    const facts = (v) => list(v, 20).map((f) => s(f, 400)).filter((f) => f.trim());
    const roles = list(p.roles, 3).map(one).filter((r) => has(ROLES, r.name)).map((r) => ({ name: r.name, years: Math.min(50, Math.max(0, Number(r.years) || 0)) }));
    const skills = Object.fromEntries(Object.entries(one(p.skills)).filter(([n, l]) => n !== "__proto__" && has(LEVELS, l)).slice(0, 200));
    const jobs = {};
    Object.entries(one(o.mine)).slice(0, 200).forEach(([id, j]) => {
      j = one(j);
      if (!/^mine-[a-z0-9-]+$/.test(id) || !s(j.title)) return;
      jobs[id] = { id, title: s(j.title, 160), company: s(j.company, 160), url: web(s(j.url, 600)), text: s(j.text, 20000), role: has(ROLES, j.role) ? j.role : "", entry: j.entry === true, reach: has(REACH, j.reach) ? j.reach : "check" };
    });
    return {
      profile: { name: s(p.name, 120), contact: list(p.contact, 6).map((c) => s(c, 200)).filter(Boolean), about: s(p.about, 800), degree: DEGREES.includes(p.degree) ? p.degree : "bachelor",
        roles: roles.filter((r, i) => roles.findIndex((x) => x.name === r.name) === i), skills,
        work: list(p.work, 12).map(one).map((w) => ({ title: s(w.title, 160), company: s(w.company, 160), when: s(w.when, 80), facts: facts(w.facts) })),
        projects: list(p.projects, 12).map(one).map((w) => ({ name: s(w.name, 160), link: s(w.link, 300), facts: facts(w.facts) })),
        education: list(p.education, 6).map(one).map((e) => ({ award: s(e.award, 160), school: s(e.school, 160) })).filter((e) => e.award || e.school) },
      answers: list(o.answers, 40).map(one).map((a) => ({ ask: s(a.ask, 200), say: s(a.say, 2000) })).filter((a) => a.ask || a.say), mine: jobs,
      apps: list(o.apps, 500).map(one).filter((a) => s(a.id) && s(a.title) && has(STEPS, a.status) && day(a.last)).map((a) => ({ id: s(a.id, 100), title: s(a.title, 160), company: s(a.company, 160), url: web(s(a.url, 600)),
        status: a.status, last: day(a.last), sent: day(a.sent), follows: Math.min(2, Math.max(0, Math.floor(Number(a.follows)) || 0)), note: s(a.note, 500) })),
    };
  }
  const ready = (profile) => profile.roles.length > 0 && Object.keys(profile.skills).length > 0;

  const api = { make, ROLES, LEVELS, DEGREES, STEPS, move, next, tidy, ready, days, inWords };
  if (typeof module === "object" && module.exports) module.exports = api; else root.PadiCore = api;
})(typeof window === "object" ? window : globalThis);
