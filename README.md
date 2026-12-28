# Ridge Rush

[Play Kamen Pass in your browser](https://djordje3002.github.io/RidgeRush/)

A single-stage 3D gravel rally. Take the #27 hatch through 3.48 km of mountain roads, forest switchbacks, mud and four jumps. **Race** starts you in sixth place against five computer-controlled drivers. Watch your position and the distance to the next car under the clock. The drivers plan braking points, choose passing lanes and make contact on the same loose surfaces as your car. **Time Trial** gives you a clear road and a cyan replay of your best solo run. Each mode keeps its own best time and three splits in this browser.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Start | Enter or W | Start race or Start stage |
| Accelerate | W or ↑ | Hold Gas |
| Steer | A / D or ← / → | Left / right |
| Brake | S or ↓ | Brake |
| Rotate the rear | Space | Slide |
| Chase / cockpit | C | Camera |
| Sound | M | Speaker |
| Pause | Esc or P | Pause |

Brake before a hairpin, tap the handbrake as you turn in, then countersteer and accelerate out. Hard braking reduces the grip available for steering. Wet ruts and gravel shoulders are slippery. A higher pace-note number means a gentler bend. The co-driver uses the English speech voices available in your browser. Visual pace notes work without speech. On a phone, landscape gives more room for the controls.

## Scenery

Select the mountain icon in the menu to switch between Kamen and [Alpine](https://djordje3002.github.io/RidgeRush/?scenery=alpine). The stage, times and ghost are shared across both views.

## Run locally

Serve the project root over HTTP with `python3 -m http.server 8000` and visit [localhost:8000](http://localhost:8000). Use a browser with WebGL 2 enabled. No build step or account required. Run `node tests/stage.mjs` with Node 22+ for three simulated full-stage drives, split checks and ghost playback tests. Run `node tests/race.mjs` for full six-car races, contact checks, passing and finish order.

The terrain, gravel shader, vehicles and cockpit are built in JavaScript. Audio uses Web Audio synthesis and Web Speech. The default Kamen panorama, granite and tree textures are AI-generated for Ridge Rush. The Alpine option uses copies of the four AI-generated textures from [Velora](https://github.com/Djordje3002/Velora). Three.js is bundled under the [MIT license](vendor/THREE-LICENSE.txt).
