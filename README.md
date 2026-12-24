# Field Studies

Open index.html in a browser. No build, network or dependencies required. The original p5 sketches are preserved for reference. The original HTML entry redirects to this version.

The attractor moves automatically until the pointer enters the field. Move away to resume automatic motion. Click to scatter the swarm or plant a tree in Forest. Planted trees resist the current clearing until it moves off them. Space pauses or resumes when focus is on the page body. Switching modes restarts the simulation with its defaults.

## Activity

Each chart shows up to 60 simulated seconds, sampled four times per second. Newest samples appear on the right. Each vertical axis starts at zero and scales independently. Hover to see its range. Distances use the 1000 × 660 simulation coordinate system.

- Swarm tracks average speed, the percentage of agents with a neighbor closer than 10 pixels, and alignment (length of the average unit heading as a percentage).
- Forest tracks average plant health, the percentage currently exposed to clearing, and the percentage regrowing.
- Ecosystem tracks average speed, average plant health and the percentage being grazed. An agent within 18 pixels of a plant triggers grazing at the configured rate. Multiple grazers do not compound the rate. Vegetation recovers outside grazing areas. Agents follow a moving target and local currents independently of plant health.

This is a generative sketch. All rates and units are illustrative.
