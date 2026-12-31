// Small helpers every page shares. Text only ever goes in as text, never as HTML.
(function () {
  "use strict";
  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    Object.entries(props || {}).forEach(([name, value]) => {
      if (value === false || value == null) return;
      if (name in node && typeof value !== "string") node[name] = value; else node.setAttribute(name, value);
    });
    node.append(...children.filter((c) => c != null));
    return node;
  }
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  window.PlanDom = { el, today };
})();
