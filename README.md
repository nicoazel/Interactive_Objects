# Field Studies

Open index.html in a browser. No build, network or dependencies required. The original p5 sketches are preserved for reference. The original HTML entry redirects to this version.

The attractor moves automatically until the pointer enters the field. Move away to resume automatic motion. Click to scatter the swarm or plant a tree in Forest. Planted trees resist the current clearing until it moves off them. Space pauses or resumes when focus is on the page body. Switching modes restarts the simulation with its defaults.

## Activity

Each chart shows up to 60 simulated seconds, sampled four times per second. Newest samples appear on the right. Each vertical axis starts at zero and scales independently. Hover to see its range. Distances use the 1000 × 660 simulation coordinate system.

- Swarm tracks average speed, the percentage of agents with a neighbor closer than 10 pixels, and alignment (length of the average unit heading as a percentage).
- Forest tracks average plant health, the percentage currently exposed to clearing, and the percentage regrowing.
- Ecosystem tracks average speed, average plant health and the percentage being grazed. An agent within 18 pixels of a plant triggers grazing at the configured rate. Multiple grazers do not compound the rate. Vegetation recovers outside grazing areas. Agents follow a moving target and local currents independently of plant health.

This is a generative sketch. All rates and units are illustrative.

## The Amber Delta

The three modes share a seeded, procedurally drawn watershed. Recursive branches form tree crowns and town streets. Altitude determines where towns and initial forest stands appear. The terrain is illustrative and agents can cross water.

A 200 × 132 Gray–Scott simulation runs at 30 iterations per simulated second. Reaction feed sets the replenishment coefficient in thousandths (36 means 0.036). Try changing it while following the paired contours. Gold and turquoise show the same field over land and water. The attractor and a sample of the swarm seed the field. Local gradients steer the swarm in turn. Village centers brighten with local concentration. Street layouts stay fixed.

The graphs retain their original measures. The reaction field affects movement and grazing indirectly. Reset restores the initial chemical pattern and generates a new population.
