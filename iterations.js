// Each archive uses its own engine, with the same page furniture and CSS.
(async function () {
  const entries = [
    [
      "Origins",
      "The two original sketches",
      [
        "interact_skratch_sketch_01.js",
        "interact_sketch.js",
        "origins.js",
        "field.js",
      ],
    ],
    ["First ecosystem", "Trails and grazing", ["iterations/02/field.js"]],
    [
      "Amber Delta",
      "Reaction–diffusion",
      ["iterations/03/delta.js", "iterations/03/field.js"],
    ],
    [
      "Settlements",
      "Paths and terrain",
      ["iterations/04/delta.js", "iterations/04/field.js"],
    ],
    [
      "Shifting groves",
      "Forest succession",
      ["iterations/05/delta.js", "iterations/05/field.js"],
    ],
    [
      "Forest rhythms",
      "Adjustable pace",
      ["iterations/06/delta.js", "iterations/06/field.js"],
    ],
    [
      "Thresholds",
      "Cellular settlement",
      ["iterations/07/delta.js", "iterations/07/field.js"],
    ],
    [
      "Local rules",
      "Model explorer",
      [
        "iterations/08/delta.js",
        "iterations/08/field.js",
        "iterations/08/model.js",
      ],
    ],
    [
      "Agent Hive",
      "Forest feedback",
      [
        "iterations/09/delta.js",
        "iterations/09/field.js",
        "iterations/09/model.js",
      ],
    ],
    [
      "Desire paths",
      "Traces of migration",
      [
        "iterations/10/delta.js",
        "iterations/10/field.js",
        "iterations/10/model.js",
      ],
    ],
    ["Passages", "Waves and ground", ["delta.js", "field.js", "model.js"]],
  ];
  const params = new URLSearchParams(location.search);
  const num = (i) => String(i + 1).padStart(2, "0");
  let index = entries.findIndex((_, i) => num(i) === params.get("v"));
  if (index < 0) index = entries.length - 1;
  const modes = ["swarm", "forest", "ecosystem"];
  const requested = modes.indexOf(params.get("mode"));
  const active =
    requested < 0
      ? index === 0
        ? 0
        : 2
      : index === 0 && requested === 2
        ? 0
        : requested;
  const links = entries.map(([name, description], i) => {
    const a = document.createElement("a");
    a.innerHTML =
      "<small>" +
      num(i) +
      "</small><span>" +
      name +
      "<em>" +
      description +
      "</em></span>";
    if (i === index) a.setAttribute("aria-current", "page");
    document.querySelector("#editions").append(a);
    return a;
  });
  function linkModes(m) {
    links.forEach(
      (a, i) =>
        (a.href =
          "?v=" + num(i) + "&mode=" + modes[i === 0 && m === 2 ? 0 : m]),
    );
  }
  linkModes(active);
  document.title = entries[index][0] + " · Field Studies";
  document.querySelector("#atlas").textContent =
    num(index) + "  /  " + entries[index][0];
  document.body.classList.toggle("origins", index === 0);
  try {
    for (const src of entries[index][2]) {
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = src;
        script.onload = resolve;
        script.onerror = reject;
        document.body.append(script);
      });
    }
    if (active !== mode) setMode(active);
    document.querySelectorAll("nav button").forEach((b, m) =>
      b.addEventListener("click", () => {
        linkModes(m);
        if (location.protocol !== "file:")
          window.history.replaceState(
            null,
            "",
            "?v=" + num(index) + "&mode=" + modes[m],
          );
      }),
    );
  } catch (err) {
    document.querySelector("#status").textContent =
      "Could not load this edition";
    console.error(err);
  }
})();
