// Run with node tests/rules.cjs. Only sprite drawing needs a canvas stub.
const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const document = {
  createElement: () => ({
    getContext: () => new Proxy({}, { get: () => () => {} }),
  }),
};
const source = fs.readFileSync(require.resolve("../delta.js"), "utf8");
const model = vm.runInNewContext(source + "\nwatershed(1000,660)", {
  document,
});
const settings = {
  growth: 80,
  pace: 4,
  population: 480,
  density: 35,
  resources: 55,
  diffusion: 100,
};
function simulate() {
  model.reset(settings, 2);
  const result = [];
  for (let t = 1; t <= 360; t++) {
    if (t === 105) model.act({ x: 550, y: 130 }, 2);
    const metrics = model.advance(settings, 2, null);
    if (t % 60) continue;
    let mass = 0,
      settled = 0;
    for (let x = 0; x < 1000; x += 8)
      for (let y = 0; y < 660; y += 8) {
        const c = model.ledger({ x, y });
        assert(c.after >= 0);
        assert(c.out <= c.before);
        for (const v of [c.resources, c.reserve, c.trees, c.built, c.wet])
          assert(v >= 0 && v <= 1);
        if (c.settled) {
          assert.equal(c.streak, 9);
          settled++;
        }
        const expected = Math.max(
          0,
          Math.min(
            1,
            c.stock +
              0.018 * (c.capacity - c.stock) -
              c.after * (c.settled ? 0.01 : 0.003),
          ),
        );
        assert(Math.abs(expected - c.resources) < 1e-6);
        mass += c.after;
      }
    assert(Math.abs(mass - settings.population) < 1e-7);
    assert.equal(metrics[1], settled);
    result.push([...metrics]);
  }
  return result;
}
const first = simulate();
assert.equal(first[0][1], 0);
assert(first.at(-1)[1] > 0);
assert.deepEqual(first, simulate());
console.log(
  "Passed: conservation, bounds, resource balance, settlement delay and repeatable replay",
);

// Rendering a sampled journey must not create a second population.
const hive = vm.runInNewContext(
  fs.readFileSync(require.resolve("../iterations/09/delta.js"), "utf8") +
    "\nwatershed(1000,660)",
  { document },
);
const archived = vm.runInNewContext(
  fs.readFileSync(require.resolve("../iterations/10/delta.js"), "utf8") +
    "\nwatershed(1000,660)",
  { document },
);
const options = { ...settings, memory: 2 };
for (const engine of [hive, archived]) engine.reset(options, 2);
for (let t = 0; t < 180; t++) {
  if (t === 50) options.population = 160;
  if (t === 110) {
    options.population = 640;
    options.memory = 40;
  }
  assert.deepEqual(
    [...archived.advance(options, 2, null)],
    [...hive.advance(options, 2, null)],
  );
}
console.log(
  "Passed: population and trail sliders preserve Agent Hive outcomes",
);

// A persistent path should change both the ground and the subsequent flow.
function landscapeRun(memory) {
  const cfg = { ...settings, memory };
  model.reset(cfg, 2);
  let peak = 0,
    rest = 0;
  for (let t = 0; t < 360; t++) {
    model.advance(cfg, 2, null);
    if (t % 10 === 9)
      for (let x = 0; x < 1000; x += 16)
        for (let y = 0; y < 660; y += 16) {
          const { phase } = model.ledger({ x, y });
          if (phase >= 25) peak++;
          if (phase > 0 && phase < 25) rest++;
        }
  }
  assert(peak > 0 && rest > 0);
  let wear = 0,
    pop = [];
  for (let x = 0; x < 1000; x += 8)
    for (let y = 0; y < 660; y += 8) {
      const c = model.ledger({ x, y });
      assert(c.trail >= 0 && c.trail <= 1);
      wear += c.trail;
      pop.push(c.after);
    }
  return { wear, pop };
}
const brief = landscapeRun(5),
  long = landscapeRun(120);
assert(long.wear > brief.wear);
assert.notDeepEqual(long.pop, brief.pop);
console.log("Passed: migration waves, recovery, soil wear and route feedback");
