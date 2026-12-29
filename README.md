# BURROW

[Play BURROW on GitHub Pages](https://tbenitz.github.io/Diggers-Game/)

Choose a drilling truck and make a passage through a mountain. Drive, explore on foot, collect specimens, build a garage underground, or run a recovery line when you get stuck. There are no required missions.

## First trip

1. Select a truck in the vehicle bay. Drag to rotate, scroll to zoom and use **Test systems** to try the auger, rear gate, suspension and winch. **Tab** hides or restores the interface.
2. Choose **Creative sandbox** and press **Start digging**. Press **F** to engage the auger and hold **W** toward the mountain. Leave the boom centered for a level passage.
3. Watch the load gauge rise as you enter the rock. A chamber with fluorite and a waterfall opens ahead. Brake with **Space** near the first marked crystal and press **C** to collect it.
4. Press **G** to leave through the rear gate. Walk with **WASD** and drag to turn. Approach the rig and press **G** again to return. You can keep drilling through the opposite wall.
5. Open **M** to inspect the tunnel. Drag to rotate the survey, switch to pan, or scroll to zoom. Lower the elevation cut to see beneath the surface. **Region travel** takes the rig to one of ten surface clearings in the same world.

## Controls

| Input | Action |
| --- | --- |
| WASD / Shift / Space | Drive or walk / boost or sprint / brake or jump |
| Left Ctrl | Crouch |
| Drag / wheel | Look around / zoom |
| F / R / P | Toggle drill / change head / change power |
| Q / E / X | Angle down / angle up / center the drill |
| J / K | Sweep left / right |
| U / I | Lower / lift the mount |
| [ / ] | Retract / extend |
| O | Expand or contract the reamer |
| G / C | Enter or leave / collect or operate a station |
| T / Y / N | Handle winch line / reel in / pay out |
| B / Z | Equipment and construction / repeat last tool |
| 1 / H | Workshop and cargo / detailed instruments |
| M / V / L | Map / camera / lights |
| 0 | Toggle drone. Use Q and E to descend and ascend |
| Backspace | Recover to the current region's landing |
| Tab / Esc / slash | Hide interface / pause / field guide |

Use **Settings** to rebind the keyboard, change quality, adjust sound or speed up head exchanges. A standard gamepad supports movement, look, brake or jump, the drill, entry and exit, camera changes, boost and pause.

## Things to try

- **Recovery.** Start at the mountain clearing, exit and choose the rear spool with **T**. Walk toward the striped post at the right rear. Press **T** when prompted, then hold **Y** and watch the line pull the truck. Press **T** again to release it. You can also place an anchor or try a jack or traction boards.
- **Tunnels.** Tap **Q** to begin a shallow descent. Use **X** to level out. The micro drill makes a passage for walking. The wide cone, twin augers and industrial borer leave more room for turns. The boulder crusher, hammer and industrial head clear large rock outcrops.
- **Fieldwork.** Open **B** to dig by hand, drill a vertical shaft, smooth ground, grade a road, backfill a hole or place a marker. Aim by facing the placement site. Use **C** near a light, gate, storage crate, workbench or service station. Stations must be close to the rig to service it.
- **Progression.** In Expedition, sell cargo with **1** and buy heads, rig upgrades or another truck. The first truck is free. Survival adds fuel use, wear and cable failure. Treasure Hunter extends detection and triples specimen rewards. Tunnel Builder tracks a 250 m goal. Relaxed Exploration increases grip and lowers speed. Creative, Relaxed and Builder have unlimited credits.
- **Photography.** Hide the interface, choose a camera, or use the survey drone within 55 m. In finite-credit modes, install the drone in the workshop first.

## Saves and performance

The game saves each mode separately in this browser on this device. IndexedDB holds the seed, brush history, rig position, workshop purchases, cargo, survey, discoveries and construction. OPFS mirrors saves when available. Returning to a save puts you in the cab. Active winch lines, loose particles and transient animations reset. Progress does not sync across devices. Clearing the site's storage removes it. **Esc → Save now** lets you confirm a save before closing.

The renderer attempts WebGPU and falls back to WebGL 2. For a low-power machine, try **Economy** with adaptive resolution enabled. [Force WebGL 2 for this session](https://tbenitz.github.io/Diggers-Game/?webgl). The game loads its scripts, geometry and fonts from this repository. No account, API key, npm install or remote inference service is needed. Use the hosted page or a static HTTP server because module workers require an HTTP origin.

## Implementation

- `src/field.js` generates ten geological regions, 30 principal chambers, side passages, shafts and arches. `src/volume.js` indexes edits and samples a 0.5 m lattice. `src/mesher.js` creates surface nets. A worker prioritizes edited 12 m tiles, using overlapping borders and a lower-resolution surface in the distance. Collision probes read the edited field immediately while the worker updates the visible mesh.
- `src/simulation.js` advances the rig in substeps up to 1/60 s. Wheel contact samples, body probes, steering, slip, spring travel, bit load and a damped tension model drive movement. The excavation radius includes rock fractured around a rotating head.
- `models/` contains the articulated truck, 15 cutting assemblies, explorer, vegetation, recovery hardware and water. The drive coupling and recovery pylon were generated with [BOB](https://github.com/Bndrwe/bob). Their source programs and conversion scripts are included. Other parts use custom generated mesh assemblies. Rebuild the two BOB parts from the models directory with `python3 build-yoke.py /path/to/bob` and `python3 scenery-pack.py /path/to/bob`.
- `src/scenery.js`, `shaders/geology.js`, `src/effects.js` and `src/view.js` handle streamed scenery, procedural material maps, instanced debris, Web Audio and cameras. `src/map.js` projects visited routes, sampled chamber geometry and brush locations into a rotatable survey.

### Scope of this release

The graphics are stylized real-time 3D with physically based materials, generated HDR lighting, shadow maps, contact shading, crystal lights and water reflection probes. Photorealism, full global illumination, screen-space reflections, temporal antialiasing and motion blur remain outside this build. Water uses animated surfaces and fixed water levels. The nearest cave water and two nearby work lights are active. The chassis uses assisted contact physics, without full rigid-body rollovers, simulated rock collapse or a cable that wraps around obstacles. Some scenery is decorative. The map samples explored areas and is not an exact mesh viewer. Survival, Treasure Hunter and Tunnel Builder are variations on one sandbox. There is no mandatory campaign.

### Verification and publishing

Run `node --test tests/*.mjs` on Node 22.15+ or Node 24. Tests use the vendored renderer modules. The suite covers traversable tunnels, replay, all heads and starter trucks, both winches, walking, terrain seams, shafts, all construction tools and the regional clearings. Browser checks used Chromium software graphics. Frame rate on a physical Chromebook remains unmeasured.

GitHub Pages publishes the root of `gh-pages`. Release by fast-forwarding that branch to the tested commit on `main`. Keep the branches aligned. No generated bundle is required.

Three.js r180 is distributed under its [MIT license](vendor/THREE-LICENSE). Barlow and Barlow Condensed are distributed under the [SIL Open Font License](fonts/barlow-OFL.txt).
