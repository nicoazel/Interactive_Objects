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
    original = grid(),
    patch = grid(),
    reserve = grid(),
    seedBank = grid(),
    woodland = grid(),
    extraction = grid(),
    micro = grid();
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
    micro[i] = fbm(x / 24 + 16, y / 24 - 18);
    patch[i] = fbm(x / 54 + 11, y / 54 + 23);
    seedBank[i] = clamp(0.5 + 1.25 * fbm(x / 35 - 5, y / 35 + 3));
    fertility[i] = clamp(0.65 + 0.58 * fbm(x / 80, y / 80));
  }
  original.set(fertility);
  let dirty, stats, clock, protectedCell;
  let extraSteps;
  const resting = new Uint8Array(n),
    runoff = grid(),
    lastMass = grid(),
    outflow = grid(),
    lastSupply = grid(),
    lastCapacity = grid(),
    lastCover = grid(),
    lastWet = grid(),
    lastBed = grid();
  const gates = { density: 0, resources: 0 };
  const entrySteps = 9,
    exitDensity = 0.38,
    exitResource = 0.45;
  let generation = 0;
  function succession(i, s, spread, land, pressure) {
    // A stand recruits across its perimeter. Dense stands slowly deplete
    // their local reserve, allowing glades to open and recover.
    const density = trees[i];
    const neighbors = clamp(density + spread / cross[i].length);
    const growth = (s.growth ?? 80) / 80;
    // Hysteresis in nutrient availability produces local growth and dieback.
    if (reserve[i] < 0.23) resting[i] = 1;
    else if (reserve[i] > 0.58) resting[i] = 0;
    lastCover[i] = density;
    const habitat = clamp(
      0.32 +
        0.43 * fertility[i] +
        0.29 * wet[i] +
        0.33 * patch[i] +
        0.35 * micro[i] -
        0.63 * trail[i] -
        0.85 * built[i],
    );
    const vigor = resting[i] ? -0.19 : habitat + 0.76 * reserve[i] - 0.81;
    const recruitment =
      (neighbors * 0.105 + seedBank[i] ** 5 * 0.005) * clamp(vigor * 3);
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
      reserve[i] + 0.006 * (1 - density) * (0.55 + wet[i]) - 0.007 * density,
    );
    return next;
  }
  // Distribute extra succession passes between landscape updates. Use the
  // same stable time step and apply footfall and clearing only at 4 Hz.
  function advanceForest(s) {
    extraSteps += s.pace - 1;
    if (extraSteps < 15) return;
    extraSteps -= 15;

    for (let i = 0; i < n; i++) {
      let spread = 0;
      for (const j of cross[i]) spread += trees[j] - trees[i];
      changeTree[i] = succession(i, s, spread, z[i] > 0, 0);
    }
    trees.set(changeTree);
  }
  // Two neighbor rings share harvesting pressure and access to timber.
  const ring = grid(),
    pressureRing = grid();
  function catchments(s, m) {
    if (m !== 2) {
      extraction.fill(0);
      woodland.fill(0);
      return;
    }
    for (let i = 0; i < n; i++) {
      let supply = 0,
        use = 0;
      for (const j of near[i]) {
        supply += trees[j];
        use += built[j] + settled[j] * min(1, pop[j]);
      }
      ring[i] = supply / near[i].length;
      pressureRing[i] = use / near[i].length;
    }
    for (let i = 0; i < n; i++) {
      let supply = 0,
        use = 0;
      for (const j of near[i]) {
        supply += ring[j];
        use += pressureRing[j];
      }
      woodland[i] = 0.55 * ring[i] + (0.45 * supply) / near[i].length;
      extraction[i] = clamp(
        (s.harvest ?? 100) *
          0.01 *
          (0.72 * built[i] +
            0.42 * settled[i] +
            0.55 * pressureRing[i] +
            (0.34 * use) / near[i].length +
            0.17 * trail[i]),
      );
    }
  }
  // Update moisture, bank erosion, vegetation and occupation together at 4 Hz.
  function landscape(s, m, p) {
    catchments(s, m);
    let dry = 0,
      cover = 0,
      lost = 0;
    const radius = s.radius || 0;
    for (let i = 0; i < n; i++) {
      lastWet[i] = wet[i];
      lastBed[i] = bed[i];
      let slopeFlow = 0;
      let flux = 0,
        diff = 0,
        spread = 0;
      for (const j of cross[i]) {
        flux += (bed[j] - bed[i]) * (1 - 0.7 * max(trees[i], trees[j]));
        diff += wet[j] - wet[i];
        // Pairwise transfer from higher to lower soil, bounded by donor water.
        const slope = (bed[j] - bed[i]) / (35 + abs(bed[j] - bed[i]));
        const donor = slope > 0 ? j : i;
        slopeFlow +=
          0.035 *
          slope *
          wet[donor] *
          (1 - 0.5 * trees[donor] + 0.5 * built[donor]);
        spread += trees[j] - trees[i];
      }

      runoff[i] = slopeFlow;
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
          slopeFlow +
          0.027 * (clamp(0.78 - z[i] / 115) - wet[i]) -
          0.009 * built[i] -
          0.006 * trail[i] +
          0.002 * trees[i],
      );
      const land = z[i] > 0;
      const clearing =
        p && m === 1 && (p.x - X(i)) ** 2 + (p.y - Y(i)) ** 2 < radius ** 2;
      if (i === protectedCell && !clearing) protectedCell = -1;
      const pressure =
        clearing && i !== protectedCell
          ? s.impact * 0.001
          : traffic[i] * 0.045 + extraction[i] * (0.055 + 0.36 * trees[i]);
      changeTree[i] = m === 0 ? 0 : succession(i, s, spread, land, pressure);
      if (pressure > 0 && land) lost++;

      const demand = land && settled[i] ? clamp(0.4 + pop[i] * 0.65) : 0;
      built[i] = clamp(
        built[i] + (demand - built[i]) * (land ? (demand ? 0.14 : 0.025) : 0.3),
      );
      traffic[i] = 0;
      if (land) {
        dry++;
        cover += changeTree[i];
      }
    }
    for (let i = 0; i < n; i++) {
      wet[i] = water[i];
      bed[i] += change[i];
      trees[i] = changeTree[i];
      z[i] = bed[i] - wet[i] * 10 - 3 * trail[i];
      cost[i] =
        z[i] < 0
          ? 8 + min(22, -z[i] * 0.4)
          : (1 + trees[i] * 2.35 + wet[i] * 0.65 + max(0, z[i] - 90) * 0.004) *
            (1 - 0.42 * trail[i]);
    }
    stats = {
      cover: (100 * cover) / max(1, dry),

      lost: (100 * lost) / max(1, dry),
      water: 100 * (1 - dry / n),
    };
    dirty = true;
  }
  const changeTree = grid();
  // A continuous cellular automaton. A cell holds population mass, never a
  // list of travelers. Fluxes read one generation and write the next.
  const pop = new Float64Array(n),
    next = new Float64Array(n);
  const supply = grid(),
    appeal = grid(),
    vx = grid(),
    vy = grid(),
    mx = grid(),
    my = grid();
  const settled = new Uint8Array(n),
    streak = new Uint8Array(n);
  const weights = new Float64Array(8);
  let total = 0,
    measures,
    pulse,
    populationChanged;
  function capacity(i) {
    return z[i] > 0
      ? clamp(
          0.13 +
            0.42 * fertility[i] +
            0.3 * wet[i] +
            0.1 * trees[i] +
            0.38 * woodland[i] -
            0.13 * built[i],
        )
      : 0;
  }
  function seedPopulation(s) {
    total = s.population;
    settled.fill(0);
    streak.fill(0);
    pop.fill(0);
    let sum = 0;
    for (let i = 0; i < n; i++) {
      supply[i] = capacity(i);
      vx[i] = vy[i] = 0;
      if (z[i] <= 0) continue;
      // Start from resource-rich catchments. No assigned headings or towns.
      pop[i] = Math.pow(max(0, supply[i] - 0.32), 4) / (1 + cost[i] * 0.3);
      sum += pop[i];
    }
    for (let i = 0; i < n; i++) pop[i] *= total / sum;
    measure();
  }
  function measure() {
    populationChanged = true;
    let fixed = 0,
      stock = 0,
      cells = 0;
    for (let i = 0; i < n; i++) {
      if (settled[i]) {
        fixed += pop[i];
        cells++;
      }
      stock += pop[i] * supply[i];
    }
    measures = [(100 * fixed) / total, cells, (100 * stock) / total];
  }
  // A damped lattice wave translates arrivals, departures and new occupation
  // into a short-lived ripple. It affects the rendering only.
  const ripple = grid(),
    velocity = grid(),
    occupied = grid();
  function rippleStep() {
    for (let i = 0; i < n; i++) {
      let laplace = 0;
      for (const j of cross[i]) laplace += ripple[j] - ripple[i];
      const impulse =
        0.45 * (pop[i] - lastMass[i]) + 0.6 * (settled[i] - occupied[i]);
      velocity[i] =
        0.89 * velocity[i] + 0.18 * laplace - 0.14 * ripple[i] + impulse;
      occupied[i] = settled[i];
    }
    for (let i = 0; i < n; i++) ripple[i] += velocity[i];
  }
  // Follow units of population without adding any mass or changing the CA.
  // Bucket by origin so each tracer samples the exact same transition kernel
  // as its cell, including the probability of remaining in place.
  const travelers = [],
    heads = new Int32Array(n),
    eventAge = grid();
  const mapLayer = layer();
  let pathSeed = 1;
  function sample() {
    pathSeed = (Math.imul(1664525, pathSeed) + 1013904223) >>> 0;
    return pathSeed / 4294967296;
  }
  function syncTravelers() {
    const add = total - travelers.length;
    if (add < 0) {
      // Remove a uniform subset, even though initial tracers are sorted.
      for (let i = travelers.length - 1; i >= total; i--)
        travelers[Math.floor(sample() * (i + 1))] = travelers[i];
      travelers.length = total;
    }
    let i = 0,
      cumulative = pop[0];
    for (let k = 0; k < add; k++) {
      const target = ((k + sample()) * total) / add;
      while (i < n - 1 && target >= cumulative) cumulative += pop[++i];
      travelers.push({
        i,
        route: new Int32Array(11).fill(i),
        glow: 0,
        dx: sample() * 3 - 1.5,
        dy: sample() * 3 - 1.5,
      });
    }
    heads.fill(-1);
    for (let k = 0; k < travelers.length; k++) {
      const t = travelers[k];
      t.next = heads[t.i];
      heads[t.i] = k;
      t.route.copyWithin(1, 0, 10);
    }
  }
  function follow(i, rate, sum) {
    for (let k = heads[i]; k >= 0; k = travelers[k].next) {
      const t = travelers[k];
      t.prevGlow = t.glow;
      t.glow = max(eventAge[i], t.glow * 0.65);
      if (sample() >= rate) continue;
      let r = sample() * sum,
        j = 0;
      while (j < near[i].length - 1 && (r -= weights[j]) > 0) j++;
      t.i = t.route[0] = near[i][j];
    }
  }
  // Store one undirected link per neighboring pair, using the four forward
  // offsets of each cell. Both directions wear the same strip of soil.
  const links = new Float32Array(4 * n),
    crossings = new Float32Array(4 * n);
  const offsets = [1, w - 1, w, w + 1];
  function edge(i, j) {
    const gap = abs(i - j);
    return min(i, j) * 4 + (gap === 1 ? 0 : gap - w + 2);
  }
  const bearingX = new Float32Array(4 * n),
    bearingY = new Float32Array(4 * n),
    distanceCost = new Float32Array(4 * n);
  for (let i = 0; i < n; i++)
    for (const j of near[i])
      if (j > i) {
        const key = edge(i, j),
          dx = X(j) - X(i),
          dy = Y(j) - Y(i),
          length = Math.hypot(dx, dy);
        bearingX[key] = dx / length;
        bearingY[key] = dy / length;
        distanceCost[key] = (length - 8) * 0.083;
      }
  function wear(s) {
    const decay = Math.pow(0.5, 1 / (6 * (s.memory ?? 42)));
    trail.fill(0);
    for (let key = 0; key < links.length; key++) {
      const i = key >> 2,
        j = i + offsets[key % 4];
      if (!links[key] && !crossings[key]) continue;
      const flow = crossings[key];
      // Saturating compaction favors repeated concentrated flow. Flooding
      // erases the path, while forest regrowth speeds up soil recovery.
      const old = links[key] * decay ** (1 + 0.6 * (trees[i] + trees[j]));
      const value =
        z[i] > 0 && z[j] > 0
          ? old + ((1 - old) * 0.083 * flow * flow) / (0.055 + flow * flow)
          : 0;
      links[key] = value;
      trail[i] = max(trail[i], value);
      trail[j] = max(trail[j], value);
    }
    crossings.fill(0);
  }
  // Pressure builds in mobile concentrations. Active neighbors recruit a
  // moving front, followed by a refractory interval before the next release.
  const charge = grid(),
    phase = new Uint8Array(n),
    phaseNext = new Uint8Array(n);
  function mobilize() {
    for (let i = 0; i < n; i++) {
      if (phase[i] || settled[i]) {
        phaseNext[i] = settled[i] ? 0 : phase[i] - 1;
        charge[i] = 0;
        continue;
      }
      let front = 0;
      for (const j of near[i]) if (phase[j] >= 30) front++;
      charge[i] =
        0.92 * charge[i] +
        min(0.35, pop[i]) * (0.34 + 1.2 * front) +
        0.35 * max(0, pop[i] - lastMass[i]);
      phaseNext[i] = charge[i] > 0.46 && pop[i] > 0.04 ? 32 : 0;
    }
    phase.set(phaseNext);
    for (let i = 0; i < n; i++)
      eventAge[i] = phase[i] >= 27 ? 1 : eventAge[i] * 0.52;
  }
  // Cache the luminous envelope of the wave on the same simulation
  // cadence as the migration kernel. Isolated movements stay dim.
  function drawWave(c) {
    c.save();
    c.globalCompositeOperation = "screen";
    for (let i = 0; i < n; i++) {
      if (phase[i] < 25 || pop[i] < 0.01 || settled[i]) continue;
      const r = 14 + clamp(pop[i]) * 10;
      const gradient = c.createRadialGradient(X(i), Y(i), 0, X(i), Y(i), r);
      gradient.addColorStop(0, "#ffa528");
      gradient.addColorStop(1, "#ff781000");
      c.globalAlpha = (clamp(pop[i] * 3) * 0.27 * (phase[i] - 24)) / 8;
      c.fillStyle = gradient;
      c.fillRect(X(i) - r, Y(i) - r, r * 2, r * 2);
    }
    c.restore();
  }
  function drawPaths(c) {
    c.save();
    c.lineCap = "round";
    // Compacted margins, exposed earth, and a pale center on the oldest tracks.
    for (let band = 0; band < 5; band++) {
      c.beginPath();
      for (let key = 0; key < links.length; key++) {
        const wear = links[key];
        if (wear < 0.05 || min(4, floor(wear ** 0.72 * 5)) !== band) continue;
        const i = key >> 2,
          j = i + offsets[key % 4];
        if (z[i] <= 0 || z[j] <= 0) continue;
        c.moveTo(X(i), Y(i));
        c.quadraticCurveTo(
          (X(i) + X(j)) / 2 + grain[i] * 2 - 1,
          (Y(i) + Y(j)) / 2 + grain[j] * 2 - 1,
          X(j),
          Y(j),
        );
      }
      c.globalAlpha = 0.36 + 0.15 * band;
      c.lineWidth = 2.6 + band * 0.8;
      c.strokeStyle = "#49351fac";
      c.stroke();
      c.lineWidth = 1.15 + band * 0.59;
      c.strokeStyle = "#b68b54";
      c.stroke();
      if (band > 0) {
        c.lineWidth = 0.5 + band * 0.35;
        c.strokeStyle = "#f2dba0";
        c.stroke();
      }
    }
    c.restore();
  }
  // Quadratic interpolation through adjacent cell centers smooths each turn.
  function travel(c) {
    const u = (clock % 10) / 10,
      v = 1 - u;
    const a = 0.5 * v * v,
      b = 0.5 + u * v,
      d = 0.5 * u * u;
    c.lineCap = "round";
    c.lineJoin = "round";
    for (const t of travelers) {
      const r = t.route;
      t.x = a * X(r[2]) + b * X(r[1]) + d * X(r[0]) + t.dx;
      t.y = a * Y(r[2]) + b * Y(r[1]) + d * Y(r[0]) + t.dy;
      t.intensity = mix(t.prevGlow || 0, t.glow, u);
      t.visible =
        t.intensity > 0.09 && (!settled[t.i] || r[0] !== r[1] || r[1] !== r[2]);
    }
    for (let band = 3; band >= 0; band--) {
      c.beginPath();
      for (const t of travelers) {
        const r = t.route;
        if (!t.visible || t.intensity < band * 0.22) continue;
        if (band === 0) c.moveTo(t.x, t.y);
        else
          c.moveTo(
            (X(r[2 * band + 1]) + X(r[2 * band + 2])) / 2 + t.dx,
            (Y(r[2 * band + 1]) + Y(r[2 * band + 2])) / 2 + t.dy,
          );
        for (let k = 2 * band + 1; k <= 2 * band + 2; k++) {
          // Clip the first curve at the current substep so it ends at the head.
          const blend = k === 1 ? v * 0.5 : 0;
          c.quadraticCurveTo(
            mix(X(r[k]), X(r[k + 1]), blend) + t.dx,
            mix(Y(r[k]), Y(r[k + 1]), blend) + t.dy,
            (X(r[k]) + X(r[k + 1])) / 2 + t.dx,
            (Y(r[k]) + Y(r[k + 1])) / 2 + t.dy,
          );
        }
      }
      c.lineWidth = [2.3, 1.65, 1.15, 0.85][band];
      c.strokeStyle = ["#ffb43aed", "#ff8a29bb", "#ff802572", "#ffab4636"][
        band
      ];
      c.stroke();
    }
    for (const t of travelers)
      if (t.visible) {
        c.globalAlpha = t.intensity;
        dot(c, t.x, t.y, 3.25, "#311519bc");
        dot(c, t.x, t.y, 2.55, streak[t.i] ? "#fff" : "#ffb734");
        dot(c, t.x - 0.3, t.y - 0.3, 1.6, "#fffbd3");
        c.globalAlpha = 1;
      }
  }
  function migrate(s) {
    const threshold = s.density / 100,
      need = s.resources / 100;
    if (total !== s.population) {
      for (let i = 0; i < n; i++) pop[i] *= s.population / total;
      total = s.population;
    }
    syncTravelers();
    mobilize();
    generation++;
    gates.density = threshold;
    gates.resources = need;
    lastMass.set(pop);
    lastSupply.set(supply);
    outflow.fill(0);
    // Require sustained concentration, then keep a lower exit threshold.
    for (let i = 0; i < n; i++) {
      const mass = pop[i];
      if (settled[i]) {
        if (
          z[i] <= 0 ||
          supply[i] < need * exitResource ||
          mass < threshold * exitDensity
        ) {
          settled[i] = 0;
          streak[i] = 0;
        }
      } else {
        streak[i] =
          z[i] > 0 && mass >= threshold && supply[i] >= need
            ? streak[i] + 1
            : 0;
        if (streak[i] >= entrySteps) settled[i] = 1;
      }
      appeal[i] =
        4.5 * supply[i] +
        2.9 * min(mass, 0.55) -
        3.2 * max(0, mass - 0.62) -
        0.65 * settled[i] +
        0.18 * trail[i] -
        0.32 * cost[i];
    }
    next.fill(0);
    mx.fill(0);
    my.fill(0);
    for (let i = 0; i < n; i++) {
      const mass = pop[i];
      if (mass < 1e-8) {
        next[i] += mass;
        continue;
      }
      const rate = settled[i]
        ? 0.003 + 0.48 * max(0, 1 - 0.74 / mass)
        : min(0.96, (phase[i] >= 25 ? 1.15 : 0.44) / (0.7 + 0.22 * cost[i])) *
          (streak[i] ? 0.38 : 1);
      const moving = mass * rate,
        staying = mass - moving;
      outflow[i] = moving;
      next[i] += staying;
      mx[i] += staying * vx[i];
      my[i] += staying * vy[i];
      let sum = 0,
        k = 0;
      for (const j of near[i]) {
        const key = edge(i, j),
          sign = j > i ? 1 : -1;
        const dir = sign * (bearingX[key] * vx[i] + bearingY[key] * vy[i]);
        const grade = abs(z[i] - z[j]);
        const boundary = near[j].length < 8 ? 0.48 : 0;
        const score =
          appeal[j] +
          1.2 * links[key] +
          2.2 * dir -
          0.052 * grade -
          distanceCost[key] -
          boundary;
        sum += weights[k++] = Math.exp(max(-35, score));
      }
      if (heads[i] >= 0) follow(i, rate, sum);
      k = 0;
      for (const j of near[i]) {
        const amount = (moving * weights[k++]) / sum;
        const key = edge(i, j),
          signed = j > i ? amount : -amount;
        crossings[key] += amount;
        next[j] += amount;
        mx[j] += signed * bearingX[key];
        my[j] += signed * bearingY[key];
      }
      traffic[i] += moving * 0.37 + settled[i] * mass * 0.08;
    }
    for (let i = 0; i < n; i++) {
      const mass = next[i];
      const a = mx[i],
        b = my[i];
      lastCapacity[i] = capacity(i);
      const norm = max(0.54 * mass, Math.sqrt(a * a + b * b), 1e-12);
      vx[i] = a / norm;
      vy[i] = b / norm;
      supply[i] = clamp(
        supply[i] +
          0.018 * (lastCapacity[i] - supply[i]) -
          mass * (settled[i] ? 0.01 : 0.003),
      );
      pop[i] = mass;
    }
    wear(s);
    rippleStep();
    measure();
  }
  function reset(s, m) {
    travelers.length = 0;
    links.fill(0);
    crossings.fill(0);
    charge.fill(0);
    phase.fill(0);
    eventAge.fill(0);
    pathSeed = 1986;
    clock = extraSteps = generation = 0;
    ripple.fill(0);
    velocity.fill(0);
    occupied.fill(0);
    resting.fill(0);
    streak.fill(0);
    supply.fill(0);
    lastCover.fill(0);
    outflow.fill(0);
    lastMass.fill(0);
    lastSupply.fill(0);
    lastCapacity.fill(0);
    pulse = null;
    settled.fill(0);
    pop.fill(0);
    protectedCell = -1;

    fertility.set(original);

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
    if (m !== 1) {
      seedPopulation(s);
      syncTravelers();
    }
  }
  function advance(s, m, p) {
    clock++;
    if (m !== 0) advanceForest(s);
    if (clock % 15 === 0) {
      landscape(s, m, p);
    }
    if (m !== 1 && clock % 10 === 0) migrate(s);
    return m === 1 ? [stats.cover, stats.lost, stats.water] : measures;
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
      pulse = { i, start: clock };
      for (let j = 0; j < n; j++)
        if (z[j] > 0)
          supply[j] = clamp(supply[j] + 0.85 * max(0, 1 - dist(i, j) / 85));
    }
    dirty = true;
  }
  // Render the same evolving elevation grid used for migration. Subcell texture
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
    drawPaths(terrain);
    for (let i = 0; i < n; i++) {
      const r = grain[i],
        x = X(i) + (grain[(i + 77) % n] - 0.5) * 10,
        y = Y(i) + (grain[(i + 213) % n] - 0.5) * 10;
      if (z[i] <= 0) {
        if (r < 0.3) {
          terrain.fillStyle = "#c2ffff75";
          terrain.fillRect(x + runoff[i] * 80, y, 2 + 16 * r, 0.8);
        }
      } else if (trees[i] > 0.025) {
        // Permanent, scattered stem locations. Vary occupancy, never diameter.
        const crown =
          crowns[min(3, floor(2.45 * fertility[i] + 0.65 * wet[i] + r * 0.55))];
        for (let k = 0; k < 4; k++) {
          const j = (i + k * 1031) % n;
          const alpha = clamp((trees[i] - (k + grain[j] * 0.72) * 0.235) * 5);
          if (!alpha) continue;
          terrain.globalAlpha = alpha;
          terrain.drawImage(
            crown,
            X(i) + (grain[(j + 72) % n] - 0.5) * 10 - 4.5,
            Y(i) + (grain[(j + 809) % n] - 0.5) * 10 - 4.5,
            9,
            9,
          );
        }
        terrain.globalAlpha = 1;
      }
    }
    terrain.globalAlpha = 1;
    dirty = false;
  }
  // A shared density surface binds occupied cells into colonies. Splat compact
  // radial kernels and contour the sum, so merging colonies share an edge.
  const bloom = layer(),
    pixels = bloom.createImageData(W, H),
    field = new Float32Array(W * H),
    active = [];
  function hive(c) {
    field.fill(0);
    active.length = 0;
    for (let i = 0; i < n; i++) {
      if (!settled[i] && built[i] < 0.06) continue;
      const x = (i % w) * 8 + 4,
        y = floor(i / w) * 8 + 4;
      const radius = settled[i]
        ? 8 +
          2.8 * clamp(pop[i]) +
          1.2 * supply[i] +
          1.6 * Math.tanh(ripple[i] * 2)
        : 7;
      const strength = settled[i] ? 1 : 0.36 * built[i];
      const u = x + 1.35 * vx[i],
        v = y + 1.35 * vy[i];
      for (let b = max(0, floor(v - radius)); b < min(H, v + radius); b++)
        for (let a = max(0, floor(u - radius)); a < min(W, u + radius); a++) {
          const q = 1 - ((a - u) ** 2 + (b - v) ** 2) / (radius * radius);
          if (q <= 0) continue;
          const j = a + b * W;
          if (!field[j]) active.push(j);
          field[j] += strength * q * q;
        }
    }
    pixels.data.fill(0);
    for (const j of active) {
      const f = field[j],
        a = j % W,
        b = floor(j / W);
      const i = cell(a, b);
      if (z[i] < 0) continue;
      const rim = clamp(1 - abs(f - 0.32) * 8);
      const band =
        0.5 + 0.5 * sin(11 * f + 4 * supply[i] + 1.6 * pop[i] + ripple[i] * 6);
      const k = j * 4;
      pixels.data[k] = 186 + 66 * band + 56 * rim;
      pixels.data[k + 1] = 43 + 50 * band + 121 * rim + 45 * supply[i];
      pixels.data[k + 2] = 54 + 32 * band + 39 * rim;
      pixels.data[k + 3] = 245 * clamp(f * 5);
    }
    bloom.putImageData(pixels, 0, 0);
    c.drawImage(bloom.canvas, 0, 0);
    // Sample the surface on a staggered hexagonal lattice. Warp it with net
    // migration and the change in local stock. The automaton itself stays square.
    for (let row = 0; row * 5.2 < H; row++)
      for (let col = 0; col * 6 < W; col++) {
        const x = col * 6 + (row % 2) * 3,
          y = row * 5.2;
        const i = cell(x, y),
          f = field[floor(y) * W + x];
        if (f < 0.49 || z[i] <= 0) continue;
        const wave = Math.tanh(ripple[i] * 3);
        const r = 2.25 + 0.63 * clamp(f - 0.4) + 0.48 * wave;
        const u = x + 0.65 * vx[i],
          v = y + 0.65 * vy[i] + 1.2 * wave;
        c.beginPath();
        for (let k = 0; k < 6; k++) {
          const angle = ((k + 0.5) * PI) / 3;
          c.lineTo(u + r * cos(angle), v + r * sin(angle));
        }
        c.closePath();
        c.fillStyle =
          "hsl(" +
          (3 + 37 * supply[i]) +
          " 88% " +
          (32 + 18 * clamp(f / 2) + 18 * supply[i] + 11 * wave) +
          "%)";
        c.fill();
        c.strokeStyle = "#ffeeb0";
        c.lineWidth = 0.62;
        c.stroke();
        if (f > 1) dot(c, u, v, 0.45 + clamp(pop[i]) * 0.86, "#fff7c6");
      }
  }
  function draw(c, m, p, s) {
    if (pulse && clock - pulse.start >= 100) {
      pulse = null;
      populationChanged = true;
    }
    if (dirty || populationChanged) {
      populationChanged = false;
      if (dirty) paint();
      mapLayer.drawImage(terrain.canvas, 0, 0);
      if (m !== 1) {
        for (let i = 0; i < n; i++) {
          if (streak[i] && !settled[i])
            dot(mapLayer, X(i), Y(i), 4, "#fffbd987");
        }
        drawWave(mapLayer);
        hive(mapLayer);
      }
    }
    c.drawImage(mapLayer.canvas, 0, 0);
    if (m !== 1) travel(c);
    if ((m === 1 && p) || (m !== 1 && pulse && clock - pulse.start < 100)) {
      c.strokeStyle = "#fffde1";
      c.lineWidth = 1.4;
      c.beginPath();
      if (m === 1) c.arc(p.x, p.y, s.radius, 0, 2 * PI);
      else
        c.arc(
          X(pulse.i),
          Y(pulse.i),
          5 + 0.8 * (clock - pulse.start),
          0,
          2 * PI,
        );
      c.stroke();
    }
  }
  function inspect(p) {
    const i = cell(p.x, p.y);
    return (
      (settled[i]
        ? "Settled"
        : streak[i]
          ? "Gathering"
          : pop[i] > 0.01
            ? "Roaming"
            : "Open") +
      " · Density " +
      (100 * pop[i]).toFixed(0) +
      " · Resources " +
      Math.round(100 * supply[i]) +
      "%"
    );
  }
  function ledger(p) {
    const i = cell(p.x, p.y);
    return {
      i,
      row: floor(i / w),
      col: i % w,
      generation,
      entrySteps,
      exitDensity,
      exitResource,
      gates: { ...gates },
      before: lastMass[i],
      out: outflow[i],
      after: pop[i],
      stock: lastSupply[i],
      capacity: lastCapacity[i],
      resources: supply[i],
      streak: streak[i],
      settled: !!settled[i],
      dry: z[i] > 0,
      trees: trees[i],
      prevTrees: lastCover[i],
      reserve: reserve[i],
      woodland: woodland[i],
      extraction: extraction[i],
      resting: !!resting[i],
      wet: wet[i],
      prevWet: lastWet[i],
      bed: bed[i],
      prevBed: lastBed[i],
      runoff: runoff[i],
      trail: trail[i],
      phase: phase[i],
      charge: charge[i],
      built: built[i],
    };
  }
  return { reset, advance, act, draw, inspect, ledger };
}
