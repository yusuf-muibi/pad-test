// The thinking, with no page in it, so it can be tested alone.
(function (root) {
  "use strict";

  // Every path with its points and the answers that gave them, best first. The first question breaks a tie.
  function match(content, answers) {
    const scored = content.paths.map((path, order) => ({ id: path.id, points: 0, first: 0, because: [], order }));
    content.questions.forEach((question, number) => {
      const picked = question.options.find((o) => o.id === answers[question.id]);
      if (!picked || !picked.points) return;
      scored.forEach((path) => {
        const points = picked.points[path.id] || 0;
        if (!points) return;
        path.points += points;
        if (number === 0) path.first = points;
        path.because.push({ ask: question.ask, text: picked.text, points });
      });
    });
    return scored.sort((a, b) => b.points - a.points || b.first - a.first || a.order - b.order);
  }

  function complete(content, answers) {
    return content.questions.every((q) => q.options.some((o) => o.id === answers[q.id]));
  }

  // Four weeks of steps. The "both" steps come first, because they are never wasted.
  function plan(content, pathId, answers) {
    const path = content.paths.find((p) => p.id === pathId);
    const slow = answers.hours === "low";
    const order = { both: 0, a: 1, b: 2 };
    const abroad = content.steps.abroad[answers.abroad] || content.steps.abroad.stay;
    const weeks = [0, 1, 2, 3].map((week) =>
      [...path.weeks[week], ...content.steps.everyone[week], ...abroad[week]]
        .map((step, place) => ({ ...step, place }))
        .sort((x, y) => order[x.helps] - order[y.helps] || x.place - y.place)
        // The words name the step, so a tick never moves to another step when the plan changes.
        .map((step) => ({ ...step, id: `${week + 1}:${step.text}` })));
    return { path, weeks, days: slow ? 60 : 30, weekDays: slow ? 14 : 7 };
  }

  function dates(start, plan) {
    const day = (n) => { const d = new Date(`${start}T12:00:00`); d.setDate(d.getDate() + n); return d; };
    return { weeks: plan.weeks.map((_, i) => ({ from: day(i * plan.weekDays), to: day((i + 1) * plan.weekDays - 1) })), end: day(plan.days), ninety: day(90) };
  }

  root.PlanCore = { match, complete, plan, dates };
  if (typeof module !== "undefined") module.exports = root.PlanCore;
})(typeof window === "undefined" ? globalThis : window);
