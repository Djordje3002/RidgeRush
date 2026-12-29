# Ridge Rush

[Race Knife Ridge](https://djordje3002.github.io/RidgeRush/?stage=knife) · [Drive Kamen Pass](https://djordje3002.github.io/RidgeRush/?stage=pass)

| Stage | Distance | Hairpins | Jumps |
| --- | --- | --- | --- |
| Kamen Pass · Classic | 3.48 km | 4 | 4 |
| Knife Ridge · Expert | 4.56 km | 10 | 4 |

Knife Ridge climbs above the tree line and descends through linked bends and tight switchbacks. Look for the 100 m and 50 m boards and aim for the orange posts on the inside. The co-driver panel shows a recommended entry speed for tight corners. Its braking cue accounts for speed, slope and mud.


**Race** starts you in sixth place against five computer-controlled drivers. Watch your position and the distance to the next car under the clock. The drivers plan braking points, choose passing lanes and make contact on the same loose surfaces as your car. **Time Trial** gives you a clear road and a cyan replay of your best solo run. Each stage and mode keeps its own best time and three splits in this browser.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Start | Enter or W | Start race or Start stage |
| Accelerate | W or ↑ | Hold Gas |
| Steer | A / D or ← / → | Left / right |
| Brake | S or ↓ | Brake |
| Rotate the rear | Space | Slide |
| Cycle cameras | C | Camera |
| Low chase, cockpit, hood, bumper, high chase | 1–5 | Tap Camera to cycle |
| Look back | Hold Q | Hold mirror |
| Sound | M | Speaker |
| Pause | Esc or P | Pause |

Brake before a hairpin, tap the handbrake as you turn in, then countersteer and accelerate out. Hard braking reduces the grip available for steering. Wet ruts and gravel shoulders are slippery. A higher pace-note number means a gentler bend. The co-driver uses the English speech voices available in your browser. Visual pace notes work without speech. On a phone, landscape gives more room for the controls.

## Scenery

Select the mountain icon in the menu to switch between Autumn and [Alpine](https://djordje3002.github.io/RidgeRush/?scenery=alpine). The stage, times and ghost are shared across both views.

## Run locally

Serve the project root over HTTP with `python3 -m http.server 8000` and visit [localhost:8000](http://localhost:8000). Use a browser with WebGL 2 enabled. No build step or account required. Run `node tests/check.mjs` with Node 22+ to check both stages, including solo runs, six-car races, contact, handling, camera framing, simulated inputs, timing and ghost playback.

The terrain, gravel shader, vehicles and cockpit are built in JavaScript. Audio uses Web Audio synthesis and Web Speech. The default Kamen panorama, granite and tree textures are AI-generated for Ridge Rush. The Alpine option uses copies of the four AI-generated textures from [Velora](https://github.com/Djordje3002/Velora). Three.js is bundled under the [MIT license](vendor/THREE-LICENSE.txt).
