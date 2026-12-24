// A seeded watershed. Domain-warped fractal noise sets altitude and relief.
function watershed(W, H) {
  const { sin, cos, abs, floor, min, max, PI } = Math;
  let seed = 1986;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function layer(w = W, h = H) {
    const el = document.createElement("canvas");
    el.width = w;
    el.height = h;
    return el.getContext("2d");
  }
  const lut = Float32Array.from({ length: 65536 }, () => rand() - 0.5);
  const mix = (a, b, t) => a + (b - a) * t;
  function noise(x, y) {
    let X = floor(x),
      Y = floor(y),
      i = X + Y * 256;
    x -= X;
    y -= Y;
    x *= x * (3 - 2 * x);
    y *= y * (3 - 2 * y);
    return mix(
      mix(lut[i & 65535], lut[(i + 1) & 65535], x),
      mix(lut[(i + 256) & 65535], lut[(i + 257) & 65535], x),
      y,
    );
  }
  function fbm(x, y) {
    let v = 0,
      s = 1;
    for (let j = 0; j < 7; j++) {
      v += s * noise(x, y);
      const u = x * 1.65 - y * 1.2;
      y = y * 1.65 + x * 1.2;
      x = u;
      s *= 0.55;
    }
    return v;
  }
  const palette = [
    [-200, 11, 37, 66],
    [-75, 16, 63, 91],
    [-30, 24, 121, 138],
    [-6, 83, 189, 174],
    [-1, 196, 230, 184],
    [1, 255, 221, 146],
    [7, 195, 177, 99],
    [23, 124, 155, 74],
    [62, 62, 118, 70],
    [105, 23, 80, 67],
    [150, 15, 60, 62],
    [220, 47, 91, 91],
    [500, 104, 137, 132],
  ];
  function dot(c, x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, PI * 2);
    c.fill();
  }
  // Fractal canopies, lit from the northwest.
  function crown(k) {
    const c = layer(100, 100);
    function branch(x, y, r, n) {
      dot(c, x + 4, y + 6, r, "#0a3436a8");
      dot(c, x, y, r, ["#17483d", "#255644", "#427238", "#718e3b"][k]);
      if (n)
        for (let i = 0; i < 5; i++) {
          const a = i * 1.257 + rand() * 0.6;
          branch(
            x + r * 0.74 * cos(a) - 1,
            y + r * 0.74 * sin(a) - 1,
            r * (0.47 + rand() * 0.14),
            n - 1,
          );
        }
      else {
        dot(
          c,
          x - 1,
          y - 2,
          r * 0.84,
          ["#508953", "#82a941", "#b4c852", "#eabe56"][k],
        );
        dot(c, x - 1, y - 3, r * 0.48, "#fff6959a");
      }
    }
    branch(48, 48, 21, 3);
    return c.canvas;
  }
  const crowns = [0, 1, 2, 3].map(crown);
  const w = 125,
    h = 83,
    n = w * h,
    grid = () => new Float32Array(n),
    clamp = (x) => max(0, min(1, x));
  // Irregular waypoints inside each cell break the grid bias of uniform links.
  const east = grid(),
    south = grid();
  for (let i = 0; i < n; i++) {
    east[i] = (i % w) * 8 + 4 + lut[i] * 3.6;
    south[i] = min(H - 1, floor(i / w) * 8 + 4 + lut[i + n] * 3.6);
  }
  const X = (i) => east[i],
    Y = (i) => south[i];

  const cell = (x, y) =>
    min(w - 1, max(0, floor(x / 8))) + w * min(h - 1, max(0, floor(y / 8)));
  const elevation = grid(),
    bed = grid(),
    z = grid(),
    wet = grid(),
    trees = grid(),
    trail = grid(),
    built = grid(),
    traffic = grid(),
    cost = grid(),
    change = grid(),
    water = grid(),
    grain = grid(),
    fertility = grid(),
    visits = grid(),
    activity = grid(),
    original = grid(),
    patch = grid(),
    reserve = grid(),
    seedBank = grid();
  const near = Array.from({ length: n }, (_, i) =>
    [
      i - 1,
      i + 1,
      i - w,
      i + w,
      i - w - 1,
      i - w + 1,
      i + w - 1,
      i + w + 1,
    ].filter((j) => j >= 0 && j < n && abs((i % w) - (j % w)) <= 1),
  );
  const cross = near.map((list, i) =>
    list.filter((j) => abs(j - i) === 1 || abs(j - i) === w),
  );
  const dist = (a, b) => Math.hypot(X(a) - X(b), Y(a) - Y(b));
  const lengths = new Float32Array(9 * n);
  const link = (i, j) =>
    9 * i + 3 * (floor(j / w) - floor(i / w)) + (j % w) - (i % w) + 4;
  for (let i = 0; i < n; i++)
    for (const j of near[i]) lengths[link(i, j)] = dist(i, j) / 8;
  for (let i = 0; i < n; i++) {
    const x = X(i),
      y = Y(i),
      d = fbm(x / 180, y / 180);
    const bend = 470 + 0.58 * (y - 330) + 121 * sin(y * 0.012 + 1.8);
    elevation[i] =
      abs(x - bend + 100 * d) -
      88 -
      58 * cos(y * 0.009) +
      60 * fbm(x / 67 + d, y / 67) -
      26 * sin(x * 0.021 + y * 0.018);
    grain[i] = rand();
    patch[i] = fbm(x / 93 + 11, y / 93 + 23);
    seedBank[i] = clamp(0.5 + 1.25 * fbm(x / 64 - 5, y / 64 + 3));
    fertility[i] = clamp(0.65 + 0.58 * fbm(x / 80, y / 80));
  }
  original.set(fertility);
  const goals = [],
    people = [],
    edges = new Map();
  let pin, dirty, stats, clock, protectedCell;
  let forestClock, extraSteps;
  function succession(i, s, spread, land, pressure) {
    // A stand recruits across its perimeter. Dense stands slowly deplete
    // their local reserve, allowing glades to open and recover.
    const density = trees[i];
    const neighbors = clamp(density + spread / cross[i].length);
    const growth = (s.growth ?? 80) / 80;
    // A slow, spatially correlated shift in growing conditions. Sample a
    // drifting moisture front rather than giving each stem its own timer.
    const front = noise(
      X(i) / 87 - forestClock / 1550 + patch[i] * 0.48,
      Y(i) / 85 - forestClock / 3800,
    );
    const habitat = clamp(
      0.225 +
        0.77 * front +
        0.43 * fertility[i] +
        0.29 * wet[i] +
        0.23 * patch[i] -
        0.63 * trail[i] -
        0.85 * built[i],
    );
    const vigor = habitat + 0.75 * reserve[i] - 0.91;
    const recruitment =
      (neighbors * 0.13 + seedBank[i] ** 5 * 0.005) * clamp(vigor * 3);
    const loss =
      0.008 + 0.14 * clamp(-vigor * 3) + 0.05 * trail[i] + 0.06 * built[i];
    const next = !land
      ? 0
      : clamp(
          density +
            growth * recruitment * (1 - density) -
            density * loss -
            pressure,
        );
    reserve[i] = clamp(
      reserve[i] + 0.0042 * (1 - density) * (0.55 + wet[i]) - 0.005 * density,
    );
    return next;
  }
  // Distribute extra succession passes between landscape updates. Use the
  // same stable time step and apply footfall and clearing only at 4 Hz.
  function advanceForest(s) {
    extraSteps += s.pace - 1;
    if (extraSteps < 15) return;
    extraSteps -= 15;
    forestClock += 15;
    for (let i = 0; i < n; i++) {
      let spread = 0;
      for (const j of cross[i]) spread += trees[j] - trees[i];
      changeTree[i] = succession(i, s, spread, z[i] > 0, 0);
    }
    trees.set(changeTree);
  }
  // Update moisture, bank erosion, vegetation and occupation together at 4 Hz.
  function landscape(s, m, p) {
    let dry = 0,
      cover = 0,
      houses = 0,
      lost = 0,
      roads = 0;
    const radius = s.radius || 0;
    for (let i = 0; i < n; i++) {
      let social = 0,
        flux = 0,
        diff = 0,
        spread = 0;
      for (const j of cross[i]) {
        social += visits[j] - visits[i];
        flux += (bed[j] - bed[i]) * (1 - 0.7 * max(trees[i], trees[j]));
        diff += wet[j] - wet[i];
        spread += trees[j] - trees[i];
      }
      activity[i] = clamp(visits[i] * 0.975 + 0.13 * social);
      const bank = clamp(1 - abs(z[i]) / 58);
      change[i] =
        s.diffusion *
        0.01 *
        (flux * (0.00017 + 0.0016 * bank) +
          bank * (trees[i] * 0.021 - 0.014 - 0.018 * trail[i]));
      // Saturated shores spread into nearby soil. Construction accelerates runoff.
      water[i] = clamp(
        wet[i] +
          0.07 * diff +
          0.027 * (clamp(0.78 - z[i] / 115) - wet[i]) -
          0.009 * built[i] +
          0.002 * trees[i],
      );
      const land = z[i] > 0;
      const clearing =
        p && m === 1 && (p.x - X(i)) ** 2 + (p.y - Y(i)) ** 2 < radius ** 2;
      if (i === protectedCell && !clearing) protectedCell = -1;
      const pressure =
        clearing && i !== protectedCell
          ? s.impact * 0.001
          : traffic[i] * (s.grazing ?? 90) * 0.00032;
      changeTree[i] = m === 0 ? 0 : succession(i, s, spread, land, pressure);
      if (pressure > 0 && land) lost++;
      const use = traffic[i];
      trail[i] = land ? clamp(trail[i] * 0.996 + use * 0.062) : 0;
      const demand = land
        ? clamp(
            (visits[i] - 0.025) * 3.8 +
              max(0, trail[i] - 0.75) * fertility[i] * 0.61,
          ) *
          (0.35 + wet[i]) *
          (1 - 0.65 * trees[i])
        : 0;
      built[i] = clamp(built[i] + (demand - built[i]) * (land ? 0.012 : 0.13));
      traffic[i] = 0;
      if (land) {
        dry++;
        cover += changeTree[i];
        if (built[i] > 0.18) houses++;
        if (trail[i] > 0.22) roads++;
      }
    }
    for (let i = 0; i < n; i++) {
      visits[i] = activity[i];
      wet[i] = water[i];
      bed[i] += change[i];
      trees[i] = changeTree[i];
      z[i] = bed[i] - wet[i] * 10;
      cost[i] =
        z[i] < 0
          ? 8 + min(22, -z[i] * 0.4)
          : (1 + trees[i] * 1.8 + wet[i] * 0.65 + max(0, z[i] - 90) * 0.004) *
            (1 - 0.42 * trail[i]);
    }
    for (const [key, v] of edges) {
      if (v < 0.03) edges.delete(key);
      else edges.set(key, v * 0.995);
    }
    stats = {
      cover: (100 * cover) / max(1, dry),
      houses,
      roads,
      lost: (100 * lost) / max(1, dry),
      water: 100 * (1 - dry / n),
    };
    dirty = true;
  }
  const changeTree = grid();
  // Travel time includes both endpoints, grade, and diagonal distance.
  function weight(i, j) {
    const slope =
      abs(z[i] - z[j]) * 0.044 * (1 - 0.52 * min(trail[i], trail[j]));
    return ((cost[i] + cost[j]) * 0.5 + slope) * lengths[link(i, j)];
  }
  // Multi-directional relaxation of a cost-to-go field shared by travelers.
  function route(goal) {
    const d = goal.d;
    d.fill(1e7);
    d[goal.i] = 0;
    for (let pass = 0; pass < 6; pass++) {
      let changed = false;
      for (let k = 0; k < n; k++) {
        let i = pass % 2 ? n - 1 - k : k;
        for (const j of near[i]) {
          if (d[j] >= d[i]) continue;
          const v = d[j] + weight(i, j);
          if (v < d[i] - 0.0001) {
            d[i] = v;
            changed = true;
          }
        }
      }
      if (!changed) break;
    }
  }
  function site(skip) {
    let best = -1,
      score = -1;
    for (let k = 0; k < 430; k++) {
      const i = floor(rand() * n);
      if (z[i] < 6 || z[i] > 300) continue;
      const spacing = goals.reduce(
        (a, g) => (g === skip ? a : min(a, dist(i, g.i))),
        160,
      );
      const value =
        (0.46 * wet[i] + fertility[i] + built[i] * 2 + 0.28 * rand()) *
        min(1, spacing / 155);
      if (value > score) {
        score = value;
        best = i;
      }
    }
    return best < 0 ? z.findIndex((v) => v > 0) : best;
  }
  function choose(a) {
    let best = -1;
    for (const g of goals) {
      if (g === a.goal || g.i === a.i) continue;
      const score =
        ((0.15 + rand() ** 2) * (1 + 1.5 * built[g.i] + wet[g.i])) /
        (60 + g.d[a.i]);
      if (score > best) {
        best = score;
        a.target = g;
      }
    }
    a.goal = a.target;
  }
  function spawn() {
    const home = goals[floor(rand() * goals.length)];
    let i = home.i;
    for (let k = 0; k < 5; k++) {
      let j = cell(
        X(home.i) + rand() * 130 - 65,
        Y(home.i) + rand() * 130 - 65,
      );
      if (z[j] > 0) {
        i = j;
        break;
      }
    }
    const a = {
      i,
      x: X(i),
      y: Y(i),
      goal: home,
      pace: 0.76 + rand() * 0.48,
      rest: 0,
      next: i,
      tx: X(i),
      ty: Y(i),
    };
    choose(a);
    return a;
  }
  function walk(a, s) {
    if (a.rest > 0) {
      a.rest--;
      return 0;
    }
    if (a.next === a.i) {
      if (a.i === a.goal.i) {
        visits[a.i] = min(1, visits[a.i] + 0.55);
        traffic[a.i] += 1;
        a.rest = 30 + floor(rand() * 170);
        choose(a);
        return 0;
      }
      let best = Infinity;
      const d = a.goal.d;
      for (const j of near[a.i]) {
        const v =
          d[j] +
          weight(a.i, j) * (0.7 + rand() * 0.6) +
          traffic[j] * (s.space ?? 100) * 0.004;
        if (v < best) {
          best = v;
          a.next = j;
        }
      }
      a.tx = X(a.next) + rand() * 4 - 2;
      a.ty = min(H - 1, Y(a.next) + rand() * 4 - 2);
    }
    const dx = a.tx - a.x,
      dy = a.ty - a.y,
      len = Math.hypot(dx, dy);
    const stride = min(
      len,
      (0.51 * a.pace) /
        max(1.05, weight(a.i, a.next) / lengths[link(a.i, a.next)]),
    );
    if (len > 0) {
      a.x += (dx * stride) / len;
      a.y += (dy * stride) / len;
    }
    if (len <= stride + 0.00001) {
      const key = min(a.i, a.next) * n + max(a.i, a.next);
      edges.set(key, min(12, (edges.get(key) || 0) + 1));
      a.i = a.next;
      traffic[a.i]++;
    }
    return stride;
  }
  function reset(s, m) {
    clock = forestClock = extraSteps = 0;
    pin = null;
    protectedCell = -1;
    people.length = goals.length = 0;
    edges.clear();
    fertility.set(original);
    visits.fill(0);
    bed.set(elevation);
    z.set(bed);
    trail.fill(0);
    traffic.fill(0);
    built.fill(0);
    for (let i = 0; i < n; i++) {
      wet[i] = clamp(0.75 - bed[i] / 128);
      reserve[i] = clamp(0.58 + 0.47 * patch[i] - 0.3 * seedBank[i]);
      trees[i] =
        m === 0 || bed[i] < 9
          ? 0
          : clamp(
              (seedBank[i] + 0.35 * fertility[i] + 0.18 * wet[i] - 0.76) * 3,
            );
    }
    landscape(s, m, null);
    if (m !== 1)
      for (let k = 0; k < 17; k++) {
        let g = { i: site(), d: grid() };
        route(g);
        goals.push(g);
      }
  }
  function advance(s, m, p) {
    clock++;
    if (m !== 0) advanceForest(s);
    if (clock % 15 === 0) {
      forestClock += 15;
      landscape(s, m, p);
    }
    if (m !== 1 && clock % 30 === 0) {
      const g = goals[(clock / 30) % goals.length];
      if (
        g !== pin &&
        (z[g.i] < 1 || (clock > 1200 && clock % 150 === 0 && built[g.i] < 0.15))
      )
        g.i = site(g);
      route(g);
    }
    const count = s.population || 0;
    while (people.length < count) people.push(spawn());
    people.length = count;
    let distance = 0;
    for (const a of people) distance += walk(a, s);
    const speed = (distance * 60) / max(1, count);
    return m === 1
      ? [stats.cover, stats.lost, stats.water]
      : m === 0
        ? [speed, stats.roads, stats.houses]
        : [speed, stats.cover, stats.houses];
  }
  function act(p, m) {
    let i = cell(p.x, p.y);
    if (z[i] <= 0) {
      let best = Infinity;
      for (let j = 0; j < n; j++)
        if (z[j] > 0 && dist(j, i) < best) {
          best = dist(j, i);
          protectedCell = j;
        }
      i = protectedCell;
    }
    if (m === 1) {
      protectedCell = i;
      reserve[i] = 1;
      trees[i] = 1;
      fertility[i] = 1;
      for (const j of near[i]) if (z[j] > 0) trees[j] = 0.9;
    } else {
      if (!pin) {
        pin = { i, d: grid() };
        goals.push(pin);
      }
      pin.i = i;
      route(pin);
      for (const a of people) if (rand() < 0.36) a.goal = pin;
    }
    dirty = true;
  }
  // Render the same evolving elevation grid used for routing. Subcell texture
  // is stable across redraws so slow bank movement remains legible.
  const terrain = layer(),
    map = terrain.createImageData(W, H),
    texture = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++)
    texture[i] = rand() * 14 - 7 + noise((i % W) / 8, floor(i / W) / 6) * 17;
  function paint() {
    for (let y = 0; y < H; y++) {
      const gy = max(0, (y - 4) / 8),
        row = floor(gy) * w,
        dy = gy % 1;
      for (let x = 0; x < W; x++) {
        const gx = min(w - 1.001, max(0, (x - 4) / 8)),
          i = row + floor(gx),
          dx = gx % 1,
          j = y * W + x;
        const u = mix(z[i], z[i + 1], dx),
          v = mix(z[i + w], z[i + w + 1], dx);
        const a = mix(u, v, dy) + texture[j] * 0.34;
        let k = 1;
        while (k < palette.length - 1 && a > palette[k][0]) k++;
        const lo = palette[k - 1],
          hi = palette[k],
          f = clamp((a - lo[0]) / (hi[0] - lo[0]));
        const shade =
          a < 0
            ? 1
            : max(
                0.6,
                min(
                  1.38,
                  1 +
                    0.014 *
                      (v -
                        u +
                        mix(z[i + 1] - z[i], z[i + w + 1] - z[i + w], dy)),
                ),
              );
        const ink =
          texture[j] +
          (a > 28 && a % 24 < 1.5 ? 19 : 0) +
          (a < 0 && a > -52 && abs(a % 11) < 0.9 ? 25 : 0);
        for (let c = 0; c < 3; c++)
          map.data[4 * j + c] = mix(lo[c + 1], hi[c + 1], f) * shade + ink;
        map.data[4 * j + 3] = 255;
      }
    }
    terrain.putImageData(map, 0, 0);
    for (let i = 0; i < n; i++) {
      const r = grain[i],
        x = X(i) + (grain[(i + 77) % n] - 0.5) * 10,
        y = Y(i) + (grain[(i + 213) % n] - 0.5) * 10;
      if (z[i] <= 0) {
        if (r < 0.3) {
          terrain.fillStyle = "#c2ffff75";
          terrain.fillRect(x + sin(clock * 0.01 + i) * 2, y, 2 + 16 * r, 0.8);
        }
      } else if (trees[i] > 0.025) {
        // Permanent, scattered stem locations. Vary occupancy, never diameter.
        const crown =
          crowns[min(3, floor(2.45 * fertility[i] + 0.65 * wet[i] + r * 0.55))];
        for (let k = 0; k < 3; k++) {
          const j = (i + k * 1031) % n;
          const alpha = clamp((trees[i] - (k + grain[j] * 0.72) * 0.29) * 5);
          if (!alpha) continue;
          terrain.globalAlpha = alpha;
          terrain.drawImage(
            crown,
            X(i) + (grain[(j + 72) % n] - 0.5) * 12 - 7,
            Y(i) + (grain[(j + 809) % n] - 0.5) * 12 - 7,
            14,
            14,
          );
        }
        terrain.globalAlpha = 1;
      }
    }
    terrain.lineCap = "round";
    for (let pass = 0; pass < 2; pass++)
      for (const [key, use] of edges) {
        if (use < 0.4) continue;
        let i = floor(key / n),
          j = key % n;
        if (z[i] < 0 || z[j] < 0) continue;
        terrain.strokeStyle = pass ? "#ffe3a3" : "#633d28";
        terrain.globalAlpha = min(0.95, use * 0.24) * (pass ? 1 : 0.7);
        terrain.lineWidth = 0.57 + min(3, use * 0.24) + (pass ? 0 : 1.5);
        terrain.beginPath();
        terrain.moveTo(X(i), Y(i));
        terrain.lineTo(X(j), Y(j));
        terrain.stroke();
      }
    terrain.globalAlpha = 1;
    for (let i = 0; i < n; i++)
      if (built[i] > 0.18 && z[i] > 0) {
        const x = X(i),
          y = Y(i),
          r = grain[i];
        terrain.save();
        terrain.translate(x, y);
        terrain.rotate((r - 0.5) * 1.1);
        for (let k = 0; k < min(3, floor(built[i] * 4) + 1); k++) {
          terrain.rotate(PI / 2);
          terrain.fillStyle = "#27342f";
          terrain.fillRect(3, 4, 6, 5);
          terrain.fillStyle = r > 0.4 ? "#cf5837" : "#ffde9b";
          terrain.fillRect(2, 2, 6, 5);
          terrain.fillStyle = "#fff4cd";
          terrain.fillRect(2, 2, 6, 1.6);
        }
        terrain.restore();
      }
    dirty = false;
  }
  function draw(c, m, p, s) {
    if (dirty) paint();
    c.drawImage(terrain.canvas, 0, 0);
    for (let a of people) {
      if (a.rest) continue;
      dot(c, a.x + 0.8, a.y + 1, 3.35, "#23132cbc");
      dot(c, a.x, a.y, 2.65, z[a.i] < 0 ? "#b7f9ff" : "#ff6922");
      dot(c, a.x - 0.4, a.y - 0.7, 1.65, "#fffacc");
    }
    if (pin || (m === 1 && p)) {
      const x = pin ? X(pin.i) : p.x,
        y = pin ? Y(pin.i) : p.y;
      c.strokeStyle = "#fffde1";
      c.lineWidth = 1.4;
      c.beginPath();
      c.arc(x, y, pin ? 12 + sin(clock / 24) * 3 : s.radius, 0, 2 * PI);
      c.stroke();
    }
  }
  return { reset, advance, act, draw };
}
