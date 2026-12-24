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
