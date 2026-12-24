const $ = (q) => document.querySelector(q),
  all = (q) => [...document.querySelectorAll(q)];
const field = $("#field"),
  ctx = field.getContext("2d"),
  W = 1000,
  H = 660;
const { sqrt, min, max } = Math;
const gold = "#ffbd71",
  green = "#91efa7",
  blue = "#83ccff";
for (let i = 0; i < 14; i++)
  $("#mark").innerHTML +=
    '<ellipse cy="-9" rx="1.35" ry="7" fill="' +
    green +
    '" transform="rotate(' +
    (i * 360) / 14 +
    ')"/>';

const delta = watershed(W, H);
let mode,
  pointer,
  paused = false,
  speed = 1,
  tick,
  history,
  metrics,
  settings,
  series;
const swarm = () => mode !== 1,
  forest = () => mode !== 0;
const options = {
  count: ["Agents", 10, 200, 90, 5, ""],
  range: ["Clearing radius", 20, 400, 250, 5, " px"],
  diffusion: ["Land diffusion", 0, 200, 100, 5, "%"],
  memory: ["Path half-life", 5, 120, 42, 1, " s"],
  harvest: ["Harvest pressure", 0, 200, 100, 5, "%"],
  population: ["Population", 80, 1200, 480, 20, ""],
  pace: ["Forest pace", 1, 8, 4, 1, "×"],
  growth: ["Regrowth", 0, 200, 80, 5, "%"],
  density: ["Density threshold", 10, 95, 35, 5, ""],
  resources: ["Resource threshold", 20, 95, 55, 5, "%"],
  radius: ["Clearing radius", 25, 200, 110, 5, " px"],
  impact: ["Disturbance", 0, 200, 100, 5, "%"],
};
function setMode(m) {
  mode = m;
  all("nav button").forEach((b, i) => b.setAttribute("aria-pressed", i === m));
  $("#legend").innerHTML =
    (swarm()
      ? '<span><i style="background:' +
        gold +
        '"></i>Migration waves</span><span><i style="background:#fffce4"></i>Gathering</span><span><i style="background:#ef5135"></i>Settled</span>'
      : "") + (m === 1 ? "<span><i></i>Canopy</span>" : "");
  $("#hint").textContent =
    m === 1 ? "Move to clear · Click to plant" : "Click to replenish resources";
  series =
    m === 1
      ? [
          ["Canopy density", green, 100, "%"],
          ["Cleared land", gold, 100, "%"],
          ["Water cover", blue, 100, "%"],
        ]
      : [
          ["Settled population", gold, 100, "%"],
          ["Settled cells", "#ff8269", 100, ""],
          ["Local resources", blue, 100, "%"],
        ];
  if (delta.original) {
    $("#legend").textContent = m ? "Branching trees" : "Cursor swarm";
    $("#hint").textContent = m
      ? "Move to clear · Click to plant"
      : "Move to attract the swarm";
    series = m
      ? [
          ["Branch cover", green, 100, "%"],
          ["Within reach", blue, 50, ""],
          ["Fully pruned", gold, 50, ""],
        ]
      : [
          ["Mean speed", gold, 100, " px/s"],
          ["Mean distance", blue, 300, " px"],
          ["Within 100 px", green, 100, "%"],
        ];
  }
  $("#plots").innerHTML = series
    .map(
      ([name, color]) =>
        "<div><label>" +
        name +
        '<b style="color:' +
        color +
        '"></b></label><canvas width="540" height="130"></canvas></div>',
    )
    .join("");
  settings = {};
  $("#sliders").replaceChildren();
  for (let key of delta.original
    ? [m ? "range" : "count"]
    : [
        ["population", "density", "resources", "memory"],
        ["radius", "impact", "pace", "growth"],
        [
          "population",
          "density",
          "resources",
          "memory",
          "harvest",
          "pace",
          "growth",
        ],
      ][m].concat("diffusion")) {
    const [name, lo, hi, val, step, unit] = options[key],
      label = document.createElement("label");
    label.innerHTML =
      name +
      '<output></output><input type="range" aria-label="' +
      name +
      '" min="' +
      lo +
      '" max="' +
      hi +
      '" value="' +
      val +
      '" step="' +
      step +
      '">';
    const input = label.lastChild;
    input.oninput = () => {
      settings[key] = +input.value;
      label.querySelector("output").textContent = input.value + unit;
    };
    input.oninput();
    $("#sliders").append(label);
  }
  reset();
}
function reset() {
  pointer = null;
  tick = 0;
  history = [];
  delta.reset(settings, mode);
  step();
  render();
  chart();
}
function step() {
  metrics = delta.advance(settings, mode, pointer);
  if (tick++ % 15 === 0) {
    history.push(metrics);
    if (history.length > 241) history.shift();
  }
}
function render() {
  delta.draw(ctx, mode, pointer, settings);
}
function probe() {
  if (document.querySelector("#model:not([hidden])")) {
    $("#hint").textContent = "Select a cell to inspect";
    return;
  }
  if (mode !== 1 && !delta.original)
    $("#hint").textContent = pointer
      ? delta.inspect(pointer) + " · Click to replenish"
      : "Click to replenish resources";
}
function chart() {
  probe();
  $("time").textContent = [Math.floor(tick / 3600), Math.floor(tick / 60) % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  all("#plots canvas").forEach((el, i) => {
    let [, color, limit, unit] = series[i],
      c = el.getContext("2d");
    el.previousSibling.lastChild.textContent = metrics[i].toFixed(1) + unit;
    c.clearRect(0, 0, 540, 130);
    c.strokeStyle = "#344244";
    c.lineWidth = 1;
    for (let y of [6, 65, 124]) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(540, y);
      c.stroke();
    }
    let top = max(limit * 0.2, ...history.map((d) => d[i] * 1.15));
    el.title = "Scale 0 – " + top.toFixed(1) + unit;
    c.beginPath();
    let y;
    history.forEach((d, j) => {
      y = 124 - (118 * d[i]) / top;
      c.lineTo(534 - (history.length - 1 - j) * 2.2, y);
    });
    c.strokeStyle = color;
    c.lineWidth = 3;
    c.stroke();
    c.lineTo(534, 130);
    c.lineTo(534 - (history.length - 1) * 2.2, 130);
    let grad = c.createLinearGradient(0, 0, 0, 130);
    grad.addColorStop(0, color + "66");
    grad.addColorStop(1, color + "02");
    c.fillStyle = grad;
    c.fill();
    c.beginPath();
    c.arc(534, y, 5, 0, 7);
    c.fillStyle = color;
    c.fill();
  });
}
function point(e) {
  const r = field.getBoundingClientRect();
  const scale = Math.min(r.width / field.width, r.height / field.height);
  const sx = delta.original ? scale : r.width / W,
    sy = delta.original ? scale : r.height / H;
  pointer = {
    x: max(
      0,
      min(
        field.width,
        (e.clientX - r.left - r.width / 2) / sx + field.width / 2,
      ),
    ),
    y: max(
      0,
      min(
        field.height,
        (e.clientY - r.top - r.height / 2) / sy + field.height / 2,
      ),
    ),
  };
}
field.onpointermove = (e) => {
  point(e);
  probe();
};
field.onpointerleave = () => {
  pointer = null;
  probe();
};
field.onpointerdown = (e) => {
  point(e);
  delta.act(pointer, mode);
  probe();
  render();
};
function play(stopped) {
  paused = stopped;
  $("#pause").innerHTML = paused
    ? '<svg width="14" height="14" viewBox="0 0 14 14"><path fill="currentColor" d="M2 0L14 7 2 14Z"/></svg>'
    : "Ⅱ";
  $("#pause").ariaLabel = paused ? "Resume" : "Pause";
  $("#status").innerHTML = paused ? "Paused" : "<i></i> Live simulation";
}
$("#pause").onclick = () => play(!paused);
onkeydown = (e) => {
  if (e.code === "Space" && e.target === document.body) {
    e.preventDefault();
    play(!paused);
  }
};
$("#reset").onclick = reset;
$("#defaults").onclick = () =>
  all("input").forEach((el) => {
    el.value = el.defaultValue;
    el.oninput();
  });
all("nav button").forEach((b, i) => (b.onclick = () => setMode(i)));
all("#rates button").forEach(
  (b) =>
    (b.onclick = () => {
      speed = parseFloat(b.textContent);
      all("#rates button").forEach((el) =>
        el.setAttribute("aria-pressed", b === el),
      );
    }),
);
$("#rates button:nth-child(2)").click();
setMode(delta.original ? 0 : 2);
play(false);
let last = performance.now(),
  acc = 0,
  lastChart = 0;
function frame(now) {
  if (!paused) {
    acc += min(100, now - last) * 0.06 * speed;
    if (acc >= 1) {
      while (acc >= 1) {
        step();
        acc--;
      }
      render();
      if (now - lastChart > 100) {
        chart();
        lastChart = now;
      }
    }
  }
  last = now;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
