// The inspector observes the same arrays that drive the map. It never advances
// the simulation unless the user explicitly requests a generation.
(() => {
  const toggle = document.createElement("button");
  toggle.id = "equations";
  toggle.textContent = "Equations";
  $("#rates").before(toggle);
  const panel = document.createElement("aside");
  panel.id = "model";
  panel.hidden = true;
  panel.innerHTML = `<div class="heading"><h2>Cell equations</h2><button aria-label="Close equations">×</button></div>
 <p>Select a cell on the map to follow it. Selection leaves the landscape unchanged.</p>
 <div id="cellTools"><strong></strong><button>Step +1</button></div>
 <div id="readout"></div>
 <a href="delta.js" target="_blank" rel="noopener">View full algorithm ↗</a>`;
  $("main").append(panel);
  const marker = document.createElement("div");
  marker.id = "selection";
  marker.hidden = true;
  $(".frame").append(marker);
  let selected = { x: 660, y: 390 };
  function show(open) {
    toggle.setAttribute("aria-pressed", open);
    $("aside").hidden = open;
    panel.hidden = marker.hidden = !open;
    pointer = null;
    probe();
    update();
  }
  toggle.onclick = () => show(panel.hidden);
  $("#model button").onclick = () => show(false);
  $("#cellTools button").onclick = () => {
    play(true);
    acc = 0;
    const interval = mode === 1 ? 15 : 10;
    do {
      step();
    } while (tick % interval !== 0);
    render();
    chart();
    update();
  };
  const normalMove = field.onpointermove,
    normalDown = field.onpointerdown;
  field.onpointermove = (e) => {
    if (panel.hidden) normalMove(e);
  };
  field.onpointerdown = (e) => {
    if (panel.hidden) return normalDown(e);
    point(e);
    selected = pointer;
    pointer = null;
    update();
  };
  const fmt = (x) => x.toFixed(3);
  const row = (title, rule, value, note = "") =>
    "<article><b>" +
    title +
    "</b><code>" +
    rule +
    "</code><output>" +
    value +
    "</output>" +
    note +
    "</article>";
  function update() {
    if (panel.hidden) return;
    const d = delta.ledger(selected);
    marker.style.left = ((d.col * 8 + 4) / W) * 100 + "%";
    marker.style.top = (Math.min(H - 3, d.row * 8 + 4) / H) * 100 + "%";
    $("#hint").textContent = "Select a cell to inspect";
    $("#cellTools strong").textContent =
      "Cell " +
      d.col +
      ", " +
      d.row +
      " · " +
      (mode === 1 ? Math.floor(tick / 15) : d.generation);
    const rows = [];
    if (mode !== 1 && d.generation) {
      const incoming = Math.max(0, d.after - d.before + d.out);
      const state = d.settled
        ? "Settled"
        : d.streak
          ? "Gathering"
          : d.after > 0.01
            ? "Roaming"
            : "Open";
      rows.push(
        row(
          "Population",
          "P′ = P + in − out",
          fmt(d.after) +
            " ≈ " +
            fmt(d.before) +
            " + " +
            fmt(incoming) +
            " − " +
            fmt(d.out),
          "Flow to each neighbor is proportional to exp(score). Resources, terrain, crowding and incoming momentum set the score.",
        ),
      );
      rows.push(
        row(
          "Settlement · " + state,
          "100P ≥ " +
            Math.round(100 * d.gates.density) +
            " and R ≥ " +
            Math.round(100 * d.gates.resources) +
            "%",
          "Density " +
            (100 * d.before).toFixed(1) +
            " · R " +
            (100 * d.stock).toFixed(1) +
            "% · " +
            d.streak +
            "/" +
            d.entrySteps,
          "Entry needs " +
            d.entrySteps +
            " consecutive dry updates. Flooding, density below " +
            (d.gates.density * 100 * d.exitDensity).toFixed(1) +
            " or resources below " +
            (d.gates.resources * 100 * d.exitResource).toFixed(1) +
            "% releases a settlement.",
        ),
      );
      rows.push(
        row(
          "Resources",
          "R′ = R + .018(K − R) − cP′",
          "K " +
            fmt(d.capacity) +
            " · c " +
            (d.settled ? ".010" : ".003") +
            " · R′ " +
            fmt(d.resources),
          "K includes nearby woodland (" +
            fmt(d.woodland) +
            "). Harvest pressure " +
            fmt(d.extraction) +
            ".",
        ),
      );
    }
    if (mode !== 0)
      rows.push(
        row(
          "Canopy · " + (d.resting ? "Resting" : "Active"),
          "C′ = C + growth − loss − pressure",
          fmt(d.prevTrees) +
            " → " +
            fmt(d.trees) +
            " · reserve " +
            fmt(d.reserve),
          "Neighboring groves seed gaps. Reserves below 0.23 trigger rest. Recovery above 0.58 enables growth.",
        ),
      );
    rows.push(
      row(
        "Soil water",
        "W′ = W + diffusion + flow + recharge",
        "W " + fmt(d.prevWet) + " → " + fmt(d.wet) + " · flow " + fmt(d.runoff),
      ),
    );
    rows.push(
      row(
        "Terrain",
        "height = bed − 10W − 3T",
        "Bed " +
          fmt(d.prevBed) +
          " → " +
          fmt(d.bed) +
          " · " +
          (d.dry ? "land" : "water"),
      ),
    );
    if (mode !== 1)
      rows.push(
        row(
          "Occupation",
          "B′ = B + rate × (demand − B)",
          "Built " + fmt(d.built) + " · trail " + fmt(d.trail),
        ),
      );
    if (mode !== 1)
      rows.unshift(
        row(
          "Migration · " +
            (d.phase >= 25 ? "Wave" : d.phase ? "Recovery" : "Building"),
          "T = strongest adjacent path",
          "Wear " + fmt(d.trail) + " · pressure " + fmt(d.charge),
          "A wave starts above 0.46 pressure with local mass above 0.04. Ground wear attracts later movement.",
        ),
      );
    $("#readout").innerHTML = rows.join("");
  }
  setInterval(update, 150);
  show(false);
})();
