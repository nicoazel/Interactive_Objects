const $ = (q) => document.querySelector(q),
  all = (q) => [...document.querySelectorAll(q)];
const field = $("#field"),
  ctx = field.getContext("2d"),
  W = 1000,
  H = 660;
const { random, sin, cos, sqrt, min, max, PI } = Math;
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

// Pre-render branching botanical sprites at high resolution.
function leaf(hue, k) {
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 144;
  const c = sprite.getContext("2d");
  c.translate(72, 72);
  for (let j = 0; j < 12; j++) {
    c.rotate(2.4);
    let len = 32 + random() * 34;
    c.strokeStyle = "hsl(" + hue + " 45% 38%)";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, len);
    c.stroke();
    for (let i = 1; i <= 8; i++) {
      for (const side of [-1, 1]) {
        c.fillStyle =
          "hsl(" +
          (hue + i * 1.6) +
          " 58% " +
          (16 + i * 3.7 + random() * 15) +
          "%)";
        c.beginPath();
        c.ellipse(
          side * 4,
          (i * len) / 9,
          k % 2 ? 2.6 : 3.6,
          5 + 3 * sin(i * 0.38),
          -side * 0.8,
          0,
          PI * 2,
        );
        c.fill();
      }
    }
  }
  return sprite;
}
const leaves = [78, 114, 138, 157, 165, 181].map(leaf);
const bg = document.createElement("canvas");
bg.width = W;
bg.height = H;
const g = bg.getContext("2d");
g.fillStyle = "#061114";
g.fillRect(0, 0, W, H);
g.fillStyle = "#203235";
for (let x = 0; x < W; x += 20)
  for (let y = 0; y < H; y += 20) g.fillRect(x, y, 1.4, 1.4);

let mode,
  agents,
  plants,
  pointer,
  burst,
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
  population: ["Agents", 80, 1200, 480, 20, ""],
  pull: ["Attraction", 0, 200, 100, 5, "%"],
  growth: ["Regrowth", 0, 200, 80, 5, "%"],
  space: ["Separation", 0, 200, 100, 5, "%"],
  radius: ["Clearing radius", 25, 200, 110, 5, " px"],
  impact: ["Disturbance", 0, 200, 100, 5, "%"],
  grazing: ["Grazing", 0, 200, 85, 5, "%"],
};
function setMode(m) {
  mode = m;
  all("nav button").forEach((b, i) => b.setAttribute("aria-pressed", i === m));
  $("#legend").innerHTML =
    (swarm()
      ? '<span><i style="background:' + gold + '"></i>Agents</span>'
      : "") + (forest() ? "<span><i></i>Canopy</span>" : "");
  $("#hint").textContent =
    m === 1
      ? "Move to clear · Click to plant"
      : "Move to attract · Click to scatter";
  series = [
    [
      ["Mean speed", gold, 300, " px/s"],
      ["Crowded agents", blue, 100, "%"],
      ["Heading alignment", green, 100, "%"],
    ],
    [
      ["Canopy health", green, 100, "%"],
      ["Disturbed plants", gold, 100, "%"],
      ["Recovering plants", blue, 100, "%"],
    ],
    [
      ["Mean speed", gold, 300, " px/s"],
      ["Canopy health", green, 100, "%"],
      ["Grazed plants", blue, 100, "%"],
    ],
  ][m];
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
  for (let key of [
    ["population", "pull", "space"],
    ["radius", "impact", "growth"],
    ["population", "grazing", "growth"],
  ][m]) {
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
function agent() {
  const x = random() * W,
    y = random() * H,
    a = random() * 6.28;
  return {
    x,
    y,
    u: cos(a) * 2,
    v: sin(a) * 2,
    trail: new Float64Array(20)
      .fill(x)
      .map((v, i) => (i % 2 ? y : v)),
  };
}
function plant(x, y) {
  const richness =
    (sin(x * 0.017 + y * 0.008) +
      cos(y * 0.023 - x * 0.007) +
      sin(x * 0.031 + y * 0.029)) /
    3;
  return {
    x,
    y,
    size: 21 + random() * 33 + richness * 26,
    h: 0.65 + random() * 0.35,
    img: leaves[
      Math.floor((0.5 + 0.28 * richness + 0.42 * (random() - 0.5)) * 6)
    ],
    hit: false,
  };
}
function reset() {
  agents = [];
  plants = [];
  pointer = burst = null;
  tick = 0;
  history = [];
  metrics = [0, 0, 0];
  if (forest())
    for (let x = 0; x < W; x += 23)
      for (let y = 0; y < H; y += 23) {
        let p = plant(x + random() * 22, y + random() * 22);
        if (p.size > 24) plants.push(p);
      }
  step();
  render();
  chart();
}
// Linked lists in 24 px cells. Only neighboring cells can contain a close pair.
const heads = new Int32Array(42 * 28),
  next = new Int32Array(1200);
function step() {
  const t = tick++ / 60;
  let total = 0,
    crowded = 0,
    ux = 0,
    uy = 0,
    health = 0,
    hits = 0,
    recover = 0;
  const tx = pointer?.x ?? 500 + 320 * sin(t * 0.51),
    ty = pointer?.y ?? 330 + 210 * cos(t * 0.77);
  if (swarm()) {
    while (agents.length < settings.population) agents.push(agent());
    agents.length = settings.population;
    heads.fill(-1);
    agents.forEach(({ x, y }, i) => {
      let cell = ((x / 24) | 0) + 42 * ((y / 24) | 0);
      next[i] = heads[cell];
      heads[cell] = i;
    });
    const separation = (settings.space ?? 100) * 0.0018;
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i],
        { x, y } = a;
      let fx = 0,
        fy = 0,
        near = false;
      for (
        let row = max(0, ((y / 24) | 0) - 1);
        row <= min(27, ((y / 24) | 0) + 1);
        row++
      )
        for (
          let col = max(0, ((x / 24) | 0) - 1);
          col <= min(41, ((x / 24) | 0) + 1);
          col++
        )
          for (let j = heads[row * 42 + col]; j >= 0; j = next[j]) {
            if (i === j) continue;
            let b = agents[j],
              dx = x - b.x,
              dy = y - b.y,
              d = dx * dx + dy * dy;
            if (d < 484) {
              const rep = separation * (1 / max(1, sqrt(d)) - 1 / 22);
              fx += rep * dx + 0.008 * (b.u - a.u);
              fy += rep * dy + 0.008 * (b.v - a.v);
              if (d < 100) near = true;
            }
          }
      if (near) crowded++;
      const dx = tx - x,
        dy = ty - y,
        r = sqrt(dx * dx + dy * dy) + 1;
      const pull = (settings.pull ?? 100) * 0.00155 * (1 - 65 / r);
      const flow = sin(0.012 * x + t * 0.72) + cos(0.014 * y - t * 0.53);
      fx += (dx * pull - dy * 0.105) / r + 0.115 * cos(flow * 2);
      fy += (dy * pull + dx * 0.105) / r + 0.115 * sin(flow * 2);
      if (burst) {
        let dx = x - burst.x,
          dy = y - burst.y,
          d = sqrt(dx * dx + dy * dy) + 1;
        let impulse = (max(0, 1 - d / 350) * 1.8) / d;
        fx += dx * impulse;
        fy += dy * impulse;
      }
      a.u = a.u * 0.965 + fx;
      a.v = a.v * 0.965 + fy;
      let v = sqrt(a.u * a.u + a.v * a.v) || 0.001;
      ux += a.u / v;
      uy += a.v / v;
      total += min(v, 5);
      if (v > 5) {
        a.u *= 5 / v;
        a.v *= 5 / v;
      }
    }
    for (const a of agents) {
      a.trail.copyWithin(2, 0, 18);
      a.trail[0] = a.x;
      a.trail[1] = a.y;
      a.x += a.u;
      a.y += a.v;
      if (a.x < 0 || a.x >= W) {
        a.u *= -1;
        a.x = max(0, min(W - 0.01, a.x));
      }
      if (a.y < 0 || a.y >= H) {
        a.v *= -1;
        a.y = max(0, min(H - 0.01, a.y));
      }
    }
    if (burst && !--burst.life) burst = null;
  }
  for (const p of plants) {
    let hit = false;
    if (mode === 1)
      hit =
        (tx - p.x) ** 2 + (ty - p.y) ** 2 < settings.radius ** 2 &&
        settings.impact > 0;
    else if (settings.grazing) {
      for (
        let row = max(0, ((p.y / 24) | 0) - 1);
        !hit && row <= min(27, ((p.y / 24) | 0) + 1);
        row++
      )
        for (
          let col = max(0, ((p.x / 24) | 0) - 1);
          !hit && col <= min(41, ((p.x / 24) | 0) + 1);
          col++
        )
          for (let j = heads[row * 42 + col]; j >= 0; j = next[j]) {
            let a = agents[j];
            if ((p.x - a.trail[0]) ** 2 + (p.y - a.trail[1]) ** 2 < 324) {
              hit = true;
              break;
            }
          }
    }
    if (p.protected) {
      if (!hit) p.protected = false;
      hit = false;
    }
    if (hit) {
      hits++;
      p.h = max(0, p.h - (settings.impact ?? settings.grazing) * 0.00027);
    } else if (p.h < 1 && settings.growth) {
      p.h = min(1, p.h + settings.growth * 0.000032);
      recover++;
    }
    health += p.h;
  }
  const n = agents.length,
    k = 100 / plants.length;
  metrics =
    mode === 0
      ? [
          (60 * total) / n,
          (100 * crowded) / n,
          (100 * sqrt(ux * ux + uy * uy)) / n,
        ]
      : mode === 1
        ? [health * k, hits * k, recover * k]
        : [(60 * total) / n, health * k, hits * k];
  if (tick % 15 === 1) {
    history.push(metrics);
    if (history.length > 241) history.shift();
  }
}
function render() {
  ctx.drawImage(bg, 0, 0);
  for (const p of plants) {
    let s = p.size * (0.06 + 0.94 * p.h);
    ctx.drawImage(p.img, p.x - s / 2, p.y - s / 2, s, s);
  }
  ctx.lineCap = "round";
  for (let j = 3; j >= 0 && agents.length; j--) {
    ctx.beginPath();
    for (let a of agents) {
      const tr = a.trail;
      if (j === 0) {
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(tr[0], tr[1]);
      } else {
        ctx.moveTo(tr[6 * j - 6], tr[6 * j - 5]);
        for (let l = 6 * j - 4; l <= 6 * j; l += 2)
          ctx.lineTo(tr[l], tr[l + 1]);
      }
    }
    ctx.strokeStyle = ["#fff0b7", "#ffa149ed", "#ff762590", "#ff611831"][j];
    ctx.lineWidth = [3.3, 2.65, 1.7, 1][j];
    ctx.stroke();
  }
  const t = (tick - 1) / 60;
  const x = pointer?.x ?? 500 + 320 * sin(t * 0.51),
    y = pointer?.y ?? 330 + 210 * cos(t * 0.77);
  ctx.strokeStyle = "#fff3ceaa";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, settings.radius ?? 10, 0, 2 * PI);
  ctx.stroke();
  ctx.fillStyle = "#fff3ce";
  ctx.fillRect(x - 2, y - 2, 4, 4);
  if (burst) {
    ctx.beginPath();
    ctx.arc(burst.x, burst.y, (24 - burst.life) * 13, 0, 7);
    ctx.stroke();
  }
}
function chart() {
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
  pointer = {
    x: ((e.clientX - r.left) * W) / r.width,
    y: ((e.clientY - r.top) * H) / r.height,
  };
}
field.onpointermove = point;
field.onpointerleave = () => (pointer = null);
field.onpointerdown = (e) => {
  point(e);
  if (swarm()) burst = { ...pointer, life: 24 };
  else plants.push({ ...plant(pointer.x, pointer.y), protected: true, size: 58 });
  render();
};
function play(stopped) {
  paused = stopped;
  $("#pause").textContent = paused ? "▶︎" : "Ⅱ";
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
setMode(2);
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
