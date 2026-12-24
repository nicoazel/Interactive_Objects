# Field Studies • The Amber Delta

[Open the simulation](https://nicoazel.github.io/Interactive_Objects/) or open index.html locally. No build or dependencies are required. The original p5 sketches are preserved for reference.

## Try an experiment

Leave Ecosystem running for a minute. Watch the first footpaths branch as travelers leave separate groups, then converge at stops. Click to redirect part of the population to a meeting point. Click again to move it. A click in water selects the nearest dry cell. Try 4× speed to follow the slower changes. Restart clears the network and generates new journeys over the same initial watershed.

- **Ecosystem** couples movement, construction, forest growth, soil moisture and erosion. Footfall controls vegetation damage per passage.
- **Swarm** isolates movement and construction on bare terrain. Crowd avoidance penalizes recently busy cells.
- **Forest** removes the travelers. Move the pointer to clear vegetation and click to plant a grove. The central plant is protected from clearing until the pointer moves away.

Land diffusion controls the rate of bed change. Even at zero, soil moisture still spreads and changes the waterline. Space toggles playback with focus on the page body. Changing modes restarts the experiment.

## Model

Fractal noise initializes elevation and soil fertility on a 125 × 83 grid. Every quarter simulated second, adjacent cells exchange moisture and the bed slowly smooths, especially along banks. Root cover resists erosion. Paths accelerate bank loss, built plots shed moisture, and wet soil changes the shoreline and supports regrowth. Flooded cells lose trees, paths and buildings. This is a qualitative landscape model with a simplified water table, without hydrological calibration or a conserved water volume.

Travelers choose among potential stops scored for moisture, fertility, spacing and development. They share periodically refreshed estimates of travel time, choosing individual steps with local variation. Grade, forest, saturation and water slow travel. Water crossings are possible at high cost. Repeated passages reduce travel costs. Arrivals create demand that spreads to neighboring land. Paths and occupation decay when use falls away. The initial conditions contain no roads or buildings.

## Activity

Charts show up to 60 simulated seconds at four samples per second, newest at right. Hover for the vertical scale. Speeds use simulation pixels per second including rests. Canopy health is mean vegetation density on dry cells. Built plots count dry cells above 18% occupation. Worn paths count dry cells above 22% trail strength. Cleared land is the percentage of dry cells under active clearing pressure. Water cover is the flooded share of all cells.
