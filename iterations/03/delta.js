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
  const terrain = layer(),
    city = layer(),
    cloud = layer(),
    alt = new Float32Array(W * H);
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
  const at = (x, y) => alt[floor(y) * W + floor(x)] ?? -1;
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
  const map = terrain.createImageData(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x,
        d = fbm(x / 170, y / 170),
        f = fbm(x / 55 + d, y / 55);
      const bend = 470 + 0.58 * (y - 330) + 121 * sin(y * 0.012 + 1.8);
      const z = (alt[i] =
        abs(x - bend + 100 * d) -
        75 -
        74 * cos(y * 0.009) +
        48 * f -
        26 * sin(x * 0.021 + y * 0.018));
      let k = 1;
      while (k < palette.length - 1 && z > palette[k][0]) k++;
      const a = palette[k - 1],
        b = palette[k],
        t = max(0, min(1, (z - a[0]) / (b[0] - a[0])));
      let slope = z - (alt[i - W - 1] ?? z);
      let light =
        z > 0
          ? min(1.45, max(0.56, 1 + slope * 0.077))
          : 0.94 + 0.1 * noise(x / 12, y / 2);
      let ink = rand() * 12 - 6 + (z > 0 ? d * 26 + f * 24 : 0);
      if (z < 0 && z > -48 && abs(z % 10) < 1.1) ink += 29;
      if (z > 45 && z % 26 < 1.5) ink += 15;
      for (let j = 0; j < 3; j++)
        map.data[i * 4 + j] = mix(a[j + 1], b[j + 1], t) * light + ink;
      map.data[i * 4 + 3] = 255;
    }
  terrain.putImageData(map, 0, 0);
  function dot(c, x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, PI * 2);
    c.fill();
  }
  // Small fields, flecks of reflected light and stands of conifers.
  for (let i = 0; i < 23000; i++) {
    const x = rand() * W,
      y = rand() * H,
      z = at(x, y);
    if (z < 0) {
      if (rand() < 0.24) {
        terrain.fillStyle = rand() < 0.1 ? "#ffffd490" : "#91f4ea47";
        terrain.fillRect(x, y, 1 + rand() * 7, 0.65);
      }
    } else if (z > 85 && noise(x / 90, y / 90) > 0.05) {
      const r = rand() * 3 + 1;
      dot(terrain, x + 2, y + 2, r, "#062b35aa");
      dot(terrain, x, y, r, "#255947");
      dot(terrain, x - 1, y - 1, r * 0.7, rand() < 0.5 ? "#91ab54" : "#5c9256");
    } else if (z < 77 && z > 15 && rand() < 0.08) {
      terrain.save();
      terrain.translate(x, y);
      terrain.rotate(noise(x / 120, y / 120) * 2);
      terrain.fillStyle = rand() < 0.5 ? "#efc46570" : "#aebc6770";
      terrain.fillRect(-6, -4, 13, 8);
      terrain.restore();
    }
  }
  // Recursive streets with parcels perpendicular to their parent road.
  const towns = [];
  function street(x, y, a, len, depth, town) {
    const dx = cos(a),
      dy = sin(a);
    for (let i = 0; i < len; i += 6) {
      if (at(x + dx * 6, y + dy * 6) < 5) return;
      city.save();
      city.translate(x, y);
      city.rotate(a);
      city.fillStyle = "#e9c681";
      city.fillRect(0, -0.7, 6.4, depth * 0.46 + 0.6);
      for (let s of [-1, 1])
        if (rand() < 0.74) {
          const v = s * (4 + rand() * 3);
          city.fillStyle = "#2d393bc9";
          city.fillRect(1, v, 5, 5);
          city.fillStyle = rand() < 0.54 ? "#ce613c" : "#f6ddb0";
          city.fillRect(0, v - 1, 5, 4);
          city.fillStyle = "#fff0b4";
          city.fillRect(0, v - 1, 5, 1.2);
        }
      city.restore();
      if (depth && i % 24 === 12)
        street(
          x,
          y,
          a + (rand() < 0.5 ? -1 : 1) * 1.49,
          len * 0.53,
          depth - 1,
          town,
        );
      x += dx * 6;
      y += dy * 6;
    }
  }
  for (let i = 0; i < 900 && towns.length < 11; i++) {
    const x = rand() * 920 + 40,
      y = rand() * 580 + 40;
    if (
      at(x, y) < 18 ||
      at(x, y) > 99 ||
      towns.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < 17000)
    )
      continue;
    const town = { x, y, power: 0 };
    towns.push(town);
    const a = rand() * PI;
    for (let j = 0; j < 5; j++)
      street(x, y, a + j * 1.257, 45 + rand() * 56, 2, town);
    dot(city, x + 2, y + 2, 9, "#35494a");
    dot(city, x, y, 8, "#ffe3a5");
    dot(city, x, y, 5, "#b55038");
    dot(city, x - 1, y - 1, 3, "#fff4db");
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
  // High cumulus clusters with cool undersides.
  function puff(x, y, r, n) {
    dot(cloud, x, y, r, "#abc6c7cc");
    dot(cloud, x - 2, y - r * 0.22, r * 0.93, "#f7edd6");
    if (n)
      for (let j = 0; j < 6; j++) {
        let a = rand() * 6.28;
        puff(
          x + r * 0.83 * cos(a),
          y + r * 0.68 * sin(a),
          r * (0.38 + rand() * 0.26),
          n - 1,
        );
      }
    else dot(cloud, x - 2, y - 3, r * 0.87, "#fff9e6");
  }
  for (const [x, y, r] of [
    [33, 120, 56],
    [110, 94, 32],
    [170, 80, 13],
    [930, 607, 64],
    [855, 620, 30],
    [785, 594, 16],
    [1000, 485, 29],
    [35, 540, 18],
    [820, -12, 39],
  ])
    puff(x, y, r, 3);

  // Gray–Scott reaction-diffusion with reflecting boundaries.
  const w = 200,
    h = 132,
    N = w * h,
    buffer = () => new Float32Array(N);
  let u = buffer(),
    v = buffer(),
    U = buffer(),
    V = buffer();
  const glow = layer(w, h),
    pixels = glow.createImageData(w, h);
  function evolve(feed) {
    for (let i = 0; i < N; i++) {
      const l = i % w ? i - 1 : i,
        r = i % w === w - 1 ? i : i + 1,
        t = i < w ? i : i - w,
        b = i >= N - w ? i : i + w;
      const a = u[i],
        c = v[i],
        reaction = a * c * c;
      U[i] =
        a +
        0.16 * (u[l] + u[r] + u[t] + u[b] - 4 * a) -
        reaction +
        feed * (1 - a);
      V[i] =
        c +
        0.08 * (v[l] + v[r] + v[t] + v[b] - 4 * c) +
        reaction -
        (feed + 0.061) * c;
    }
    [u, U] = [U, u];
    [v, V] = [V, v];
  }
  u.fill(1);
  for (let j = 0; j < 100; j++) {
    const p = 2 + floor(rand() * (w - 5)) + (2 + floor(rand() * (h - 5))) * w;
    for (let i = -2; i <= 2; i++)
      for (let k = -2; k <= 2; k++) {
        v[p + i * w + k] = 0.28 + rand() * 0.2;
        u[p + i * w + k] = 0.45;
      }
  }
  for (let i = 0; i < 540; i++) evolve(0.036);
  const initialU = u.slice(),
    initialV = v.slice();
  // Trace the moving fronts on a full-resolution layer using marching squares.
  const contours = layer();
  function update() {
    contours.clearRect(0, 0, W, H);
    for (const level of [0.14, 0.26]) {
      contours.beginPath();
      for (let y = 0; y < h - 1; y++)
        for (let x = 0; x < w - 1; x++) {
          const i = y * w + x,
            a = v[i],
            b = v[i + 1],
            d = v[i + w],
            c = v[i + w + 1];
          let count = 0;
          const point = (dx, dy) => {
            const X = (x + dx + 0.5) * 5,
              Y = (y + dy + 0.5) * 5;
            if (count++ % 2) contours.lineTo(X, Y);
            else contours.moveTo(X, Y);
          };
          if (a < level !== b < level) point((level - a) / (b - a), 0);
          if (b < level !== c < level) point(1, (level - b) / (c - b));
          if (d < level !== c < level) point((level - d) / (c - d), 1);
          if (a < level !== d < level) point(0, (level - a) / (d - a));
        }
      contours.strokeStyle = level < 0.2 ? "#fff6b78a" : "#f7ffff57";
      contours.lineWidth = level < 0.2 ? 1 : 0.65;
      contours.stroke();
    }
    for (let i = 0; i < N; i++) {
      const c = v[i],
        water = alt[(i % w) * 5 + floor(i / w) * 5 * W] < 0;
      const edge = Math.exp(-((c - 0.21) ** 2) * 280);
      const j = i * 4;
      pixels.data[j] = water ? 71 : 255;
      pixels.data[j + 1] = water ? 245 : 212;
      pixels.data[j + 2] = water ? 225 : 93;
      pixels.data[j + 3] = edge * 120 + c * 80;
    }
    glow.putImageData(pixels, 0, 0);
  }
  function reset() {
    u.set(initialU);
    v.set(initialV);
    update();
    for (const p of towns) p.power = 0;
  }
  const cell = (x, y) =>
    min(w - 1, max(0, floor(x / 5))) + w * min(h - 1, max(0, floor(y / 5)));
  function advance(agents, x, y, feed, tick) {
    if (tick % 2) return;
    for (let i = 0; i < agents.length; i += 4) {
      const a = agents[i],
        j = cell(a.x, a.y);
      v[j] = min(0.48, v[j] + 0.035);
    }
    const j = cell(x, y);
    v[j] = 0.55;
    u[j] = 0.36;
    evolve(feed / 1000);
    for (const p of towns)
      p.power += 0.05 * (min(1, v[cell(p.x, p.y)] * 3) - p.power);
    if (tick % 6 === 0) update();
  }
  function overlay(c, t) {
    c.globalCompositeOperation = "screen";
    c.drawImage(glow.canvas, 0, 0, W, H);
    c.globalCompositeOperation = "source-over";
    c.drawImage(contours.canvas, 0, 0);
    c.drawImage(city.canvas, 0, 0);
    for (let p of towns) {
      const a = p.power;
      if (a < 0.04) continue;
      const r = 12 + 42 * a,
        light = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      light.addColorStop(0, "#fff8a4");
      light.addColorStop(1, "#ff8a2700");
      c.fillStyle = light;
      c.fillRect(p.x - r, p.y - r, r * 2, r * 2);
      c.strokeStyle = "rgba(255,232,154," + a + ")";
      c.beginPath();
      c.arc(p.x, p.y, 12 + ((t * 9) % 34), 0, PI * 2);
      c.stroke();
    }
  }
  function sky(c, t) {
    c.globalAlpha = 0.79;
    c.drawImage(cloud.canvas, 24 * sin(t * 0.12), 8 * cos(t * 0.14));
    c.globalAlpha = 1;
  }
  return {
    terrain: terrain.canvas,
    at,
    crowns,
    advance,
    reset,
    overlay,
    sky,
    signal: (x, y) => v[cell(x, y)],
  };
}
