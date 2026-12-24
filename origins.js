// Minimal drawing bridge for the two original global-mode p5 classes.
// The archived movement, separation, branching and pruning methods run as written.
let mouseX = 300,
  mouseY = 300;
function sq(x) {
  return x * x;
}
function dist(x, y, u, v) {
  return Math.hypot(x - u, y - v);
}
function random(a, b) {
  return a + Math.random() * (b - a);
}
function color(h, s, b) {
  const l = b * (1 - s / 200);
  return (
    "hsl(" +
    h +
    " " +
    (l ? (100 * (b - l)) / Math.min(l, 100 - l) : 0) +
    "% " +
    l +
    "%)"
  );
}
function fill(...values) {
  ctx.fillStyle = values.length === 1 ? values[0] : color(...values);
}
function ellipse(x, y, d) {
  ctx.beginPath();
  ctx.arc(x, y, d / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function watershed() {
  const add = (x, y, size, count) => {
    const t = new Tree(x, y, size, count, 1200);
    t.populate();
    trees.push(t);
  };
  function reset(s, m) {
    field.width = m ? 800 : 600;
    field.height = m ? 900 : 600;
    mouseX = field.width / 2;
    mouseY = field.height / 2;
    trees.length = 0;
    lil_guys.length = 0;
    if (m)
      for (let x = 40; x < 800; x += 80)
        for (let y = 40; y < 900; y += 180)
          add(x, y, random(20, 40), random(8, 12));
  }
  function advance(s, m, p) {
    if (p) {
      mouseX = p.x;
      mouseY = p.y;
    }
    if (m) {
      let total = 0,
        inside = 0,
        empty = 0;
      for (const t of trees) {
        t.occ_test(s.range);
        total += (t.sizes.length - 2) / (Math.ceil(t.num) - 2);
        inside += dist(t.Start_x, t.Start_y, mouseX, mouseY) < s.range;
        empty += t.sizes.length === 2;
      }
      return [(100 * total) / trees.length, inside, empty];
    }
    while (lil_guys.length < s.count)
      lil_guys.push(new lil_guy(random(0, 600), random(0, 600), 6, 3, 1));
    lil_guys.length = s.count;
    let speed = 0,
      radius = 0,
      close = 0;
    for (const a of lil_guys) {
      const x = a.x,
        y = a.y;
      if (x !== mouseX || y !== mouseY) a.move();
      const r = dist(a.x, a.y, mouseX, mouseY);
      speed += dist(x, y, a.x, a.y);
      radius += r;
      close += r < 100;
    }
    return [(60 * speed) / s.count, radius / s.count, (100 * close) / s.count];
  }
  function draw(c, m, p, s) {
    c.fillStyle = m ? "rgba(0,0,0,.25)" : color(265, 16, 32);
    c.fillRect(0, 0, field.width, field.height);
    if (m) {
      fill(0, 0, 7);
      ellipse(mouseX, mouseY, s.range);
      for (const t of trees) t.display();
    } else for (const a of lil_guys) a.display();
  }
  function act(p, m) {
    if (m) add(p.x, p.y, 20, 80);
  }
  return { reset, advance, draw, act, original: true };
}
