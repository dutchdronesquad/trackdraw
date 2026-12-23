// Review controls for this prototype. Not part of the design.
(() => {
  const bar = document.getElementById("preview-bar"),
    stage = document.getElementById("stage"),
    P = window.PROTOTYPE;
  const sizes = [
    ["Desktop", 0],
    ["Tablet", 820],
    ["Phone", 390],
  ];
  bar.innerHTML =
    sizes
      .map(
        ([l, w]) =>
          `<button class="wide" data-w="${w}" aria-pressed="${!w}">${l}</button>`
      )
      .join("") +
    `<i class="wide"></i><button data-s="none">No results</button><button data-s="missing">Missing page</button><button data-s="hide" aria-label="Hide review controls">Hide</button>`;
  bar.setAttribute("role", "toolbar");
  bar.setAttribute("aria-label", "Prototype review controls");
  bar.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.w) {
      const w = +b.dataset.w;
      stage.className = w ? "framed" : "";
      stage.style.setProperty("--w", w + "px");
      bar
        .querySelectorAll("[data-w]")
        .forEach((x) => x.setAttribute("aria-pressed", x === b));
      P.state.overlay = null;
      P.render({ keep: true });
    }
    if (b.dataset.s === "none") {
      P.open("search");
      P.state.q = "lap timer firmware";
      P.paintOverlay();
    }
    if (b.dataset.s === "missing") P.go("#/docs/race-lines");
    if (b.dataset.s === "hide") bar.remove();
  });
})();
