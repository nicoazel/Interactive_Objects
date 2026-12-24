# Field Studies • The Amber Delta

[Open the simulation](https://nicoazel.github.io/Interactive_Objects/) or open index.html locally. No build or dependencies are required. The original p5 sketches are preserved for reference.

## Iteration index

Choose an edition in the top row to start a fresh run. The index keeps the selected mode where available. Links include both the edition and mode, so they can be bookmarked. The default page runs the newest edition.

| Edition | Source | Available studies |
| --- | --- | --- |
| [01 Origins](https://nicoazel.github.io/Interactive_Objects/?v=01) | c65281b | Cursor swarm and branching trees |
| [02 First ecosystem](https://nicoazel.github.io/Interactive_Objects/?v=02) | d31bff8 | Trails, grazing and regrowth |
| [03 Amber Delta](https://nicoazel.github.io/Interactive_Objects/?v=03) | 6ad0e5d | Gray–Scott reaction–diffusion |
| [04 Settlements](https://nicoazel.github.io/Interactive_Objects/?v=04) | b45afc5 | Terrain, travel and construction |
| [05 Shifting groves](https://nicoazel.github.io/Interactive_Objects/?v=05) | 844aa6d | Forest succession and shifting clearings |
| [06 Forest rhythms](https://nicoazel.github.io/Interactive_Objects/?v=06) | ea32f46 | Independent forest pace |
| [07 Thresholds](https://nicoazel.github.io/Interactive_Objects/?v=07) | 950ab0a | Cellular migration and settlement |
| [08 Local rules](https://nicoazel.github.io/Interactive_Objects/?v=08) | ce0d96b | Coupled equations and cell inspector |
| [09 Agent Hive](https://nicoazel.github.io/Interactive_Objects/?v=09) | 60fb250 | Settlement ripples and forest feedback |
| [10 Desire paths](https://nicoazel.github.io/Interactive_Objects/?v=10) | 57384eb | Individual travelers and lasting routes |
| [11 Passages](https://nicoazel.github.io/Interactive_Objects/?v=11) | Current | Worn ground and migration waves |

Origins runs the original JavaScript classes through a Canvas drawing adapter with playback, responsive sizing and measurements. The forest includes the tree sites inside the original viewport. Editions 02 through 10 use archived simulation scripts with a shared page layout. Earlier editions retain their original tree growth rules.

To add an edition, first copy the current simulation scripts into a numbered directory under iterations. Update their entry in iterations.js to point there and append the new entry. Keep the existing numbers stable.

## Passages

Look for amber waves of movement and the earth-colored paths that remain after they pass. The ground records every population transfer in both directions along a link. Individual travelers sample that flow. Changing **Path half-life** affects future migration, soil and vegetation.

* **Compaction.** At each migration update, combined flow F crosses a link. Its previous wear decays to D = wear × 0.5^((1 + 0.6(C₁ + C₂))/(6 × half-life)), where C₁ and C₂ are endpoint canopy densities. New wear is D + (1 − D) × 0.083F²/(0.055 + F²). Flooding erases the link.
* **Ground.** The strongest incident link defines T. It depresses effective height, increases drainage, inhibits forest recruitment and lowers travel costs. The migration score for each route also receives 1.2 times its own wear. Underlying bed elevation can change separately through erosion.
* **Waves.** Pressure retains 92% of its last value and grows with local population, new arrivals and neighbors in the first three updates of a wave. Above 0.46 pressure and 0.04 population, mobile cells accelerate for eight updates. They recover for 24 updates before pressure can accumulate again. Settling ends the wave. The glow and the tracers show this activity. Ordinary transfers continue between waves.

## Desire paths (edition 10)

The illuminated travelers follow the cellular model. One tracer per population unit samples the same stay and migration probabilities as the mass in its cell. A separate seeded sequence keeps this sampling repeatable. The travelers reveal motion without counting population twice. Individual journeys can differ from local average flows. Travelers fade into settled cells and reappear as they leave.

Each traveler has a short tapered tail. Completed land crossings add one unit of wear to a shared segment, capped at 15. The **Trail half-life** slider sets the number of simulated seconds for that wear to halve. Stronger routes appear wider and brighter. The trail control only changes the visible path history. Terrain and vegetation still respond to the full population flux, as in edition 09.

## Agent Hive

The simulation runs on a square grid. Connected honeycomb shapes visualize the population and occupation fields. Each occupied cell contributes a compact radial kernel. A damped wave gives the boundary and the hexagons a small displacement. No population is created by the visual effect.

For each migration update the ripple velocity follows `v′ = 0.89v + 0.18Σ(hⱼ − h) − 0.14h + 0.45ΔP + 0.6Δsettled`, then `h′ = h + v′`. The last term tracks entry and departure. Supply controls the color of the cells.

In Ecosystem, compare the same run with **Harvest pressure** at 0% and 100%. Occupation, population and trails remove canopy locally. The average demand from adjacent cells and their neighbors extends the effect beyond the built area. The pressure slider scales this removal. Even at zero, physical occupation and foot traffic still affect growth. The resource pool depends on woodland within two steps. Losing that woodland lowers the capacity for settlement. The Equations panel reports both nearby woodland and local pressure as fractions.

## Local rules

Open **Equations**, select a cell and use **Step +1** to pause and advance to the next migration update (or the next landscape update in Forest). In this view selection does not modify the world. The panel shows the latest update of each subsystem, so the time intervals differ. Close the panel to return to the charts and interventions.

The simulation uses the same starting seed and a fixed 60 Hz simulation clock. Time schedules updates. It does not prescribe a path for a settlement or a moisture front. Each generation depends on the preceding state, neighboring cells and any external inputs. Repeatability requires the same settings and interventions at the same ticks. To check this, run `node tests/rules.cjs`.

### Update equations

The notation below uses P for population, R for resource stock, C for canopy, W for soil water, B for occupation, T for trail intensity and F for fertility. Except for P, these quantities are bounded to [0,1]. The [simulation code](delta.js) defines all coefficients and update ordering. They are illustrative modeling choices.

* **Population, 6 Hz.** For a neighboring cell j, the fraction of outgoing mass is exp(scoreⱼ) divided by the sum of those weights over all neighbors. Scores are floored at −35. Each score adds local appeal and 2.35 times heading alignment, subtracts 0.052 times the absolute height difference and subtracts 0.36 for diagonal motion. P′ = P + incoming − outgoing. Velocity comes from retained momentum and the incoming flows.
* **Resource balance, 6 Hz.** Carrying capacity K = clamp(0.13 + 0.42F + 0.30W + 0.10C + 0.38L − 0.13B) on dry land and zero in water. L is 55% average adjacent canopy and 45% average of those adjacent averages. R′ = clamp(R + 0.018(K − R) − cP′), with c = 0.010 in settlements and 0.003 elsewhere.
* **Forest, 4 Hz times forest pace.** Reserve S′ = clamp(S + 0.006(1 − C)(0.55 + W) − 0.007C). S below 0.23 starts dieback. S above 0.58 permits recruitment again. The adjacent canopy and local seed bank supply new growth.
* **Water and terrain, 4 Hz.** W′ = clamp(W + 0.07Σ(Wⱼ − W) + downhill exchange + 0.027(clamp(0.78 − height/115) − W) − 0.009B − 0.006T + 0.002C). Exchange is proportional to donor moisture and signed slope, with roots slowing runoff and construction increasing it. The bed diffuses more slowly under trees. In Passages height is bed elevation minus 10W and 3T.
* **Occupation, 4 Hz.** Demand is clamp(0.4 + 0.65P) on dry settled cells and zero elsewhere. B′ = B + rate × (demand − B). The rate is 0.14 for growth, 0.025 for abandonment and 0.30 when flooded.

## Thresholds

In Ecosystem, amber cells carry roaming population. Pale cells are gathering. A dry cell turns coral after nine consecutive updates (1.5 simulated seconds) above both thresholds. Hover to inspect density and resources. Click to replenish resources around a site. This changes local conditions and never forces settlement. Try raising the resource threshold to 95% and then lowering it to 35%.

A continuous cellular automaton updates six times per simulated second. Each cell transfers a share of its population to the eight adjacent cells. Incoming flow, concentration, terrain, existing paths, crowding and local supplies bias movement. There are no individual travelers or preset destinations. The population slider rescales the entire field. Otherwise transfers conserve total population. One population unit corresponds to 100 density points in a cell.

Settlements hold most of their population and release excess into nearby cells. They consume supplies, clear vegetation, leave foundations and affect runoff. Local resources recover according to soil fertility, moisture, vegetation and construction. A settlement disperses on flooding or when resources fall below 45% of the entry requirement or density falls below 38% of its entry requirement. Separate exit thresholds keep cells from flickering at the boundary.

Swarm isolates the same population rules on bare terrain. Forest removes the population and lets you clear and seed groves. Switching modes restarts the experiment. Space toggles playback when the page body has focus.

## Forest succession

In [Forest mode](https://nicoazel.github.io/Interactive_Objects/?v=09&mode=forest), watch one area for 5–10 simulated seconds. Forest pace defaults to 4× and controls recruitment, loss, local reserves and dieback independently of the simulation speed. Select 1× for the previous pace. Crowns have fixed positions and diameters. New trees fade into gaps near established stands. Nearby cover, a local seed bank, moisture, fertility and soil reserves determine recruitment. Dense patches deplete a local reserve. Gaps replenish it. Trails and occupied ground inhibit recruitment, so groups split, merge and recede around travel corridors.

## Model

Fractal noise initializes elevation and soil fertility on a 125 × 83 grid. Every quarter simulated second, adjacent cells exchange moisture and the bed slowly smooths, especially along banks. Root cover resists erosion. Paths accelerate bank loss, built plots shed moisture, and wet soil changes the shoreline and supports regrowth. Flooded cells lose trees, paths and buildings. This is a qualitative landscape model with a simplified water table, without hydrological calibration or a conserved water volume.

## Activity

The last 60 simulated seconds are sampled four times per second. In Swarm and Ecosystem the graphs track the fraction of population in settled cells, the count of settled cells and population-weighted resource availability. In Forest they track canopy density, land under clearing pressure and water cover.
