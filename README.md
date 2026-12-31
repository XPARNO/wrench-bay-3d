# Wrench Bay 3D

Car mechanic simulator, three.js r188, plain ES modules, no build step.

| File | Job |
| --- | --- |
| js/data.js | Part table, bolts included: ids, tools, prices, mounting positions, dependencies. No meshes. |
| js/state.js | Career rules, jobs, inventory, saving. No rendering. |
| js/parts.js | Meshes, removal animations and visible wear for each part id. |
| js/brakes.js | Calipers, brackets, pads, pins, shields, sensors, hoses, lines, booster, master cylinder, reservoir and ABS module. |
| js/suspension.js | Front strut suspension, steering and rear multilink models. |
| js/stations.js | Spring compressor and bench press. |
| js/vehicle.js | Car body: paint, glass, hinged panels, engine bay, underbody. |
| js/garage.js | Room, lights, lift posts, equipment, walking obstacles. |
| js/lift.js | The vehicle lift as a machine: power unit, controls, hydraulics, safety locks. |
| js/picker.js | Finds the component under a touch with rays against the 3D meshes; solid parts in front always win. |
| js/rig.js | Gloved hands, held tool, and the timeline of every operation, sounds included. |
| js/hand.js | One skinned hand: finger poses, glove, sleeve. |
| js/tools.js | Impact wrench, ratchet, torque wrench, line wrench, piston press, vacuum bleeder, fluid bottle, syringe. |
| js/player.js | Walking, work camera, touch and keyboard input. |
| js/pipeline.js | 4x MSAA HDR render, ambient occlusion, tone mapping, contact shadows, quality levels. |
| js/assets.js, ui.js, audio.js, main.js | Loading, interface, sounds, game loop. |
| tools/optimize.mjs | Offline: source models to assets/*.glb. |
| tools/playtest.py | End-to-end play test: gestures, picking, brakes, career, saves. |
| tools/test_brakes.py | A full brake job by touch: hook, piston press, choosing parts, hose change, bleeding, fluid change. |
| tools/test_lift.py | The lift: walking up, hold and let go, locks, interlocks, sounds in step, saves. |
| tools/test_all_parts.py | Every part and fastener of the car off and on by touch, plus both stations. |
| tools/build_single.mjs | Packs the game into one HTML file (needs esbuild). |
| tools/harness.py | Shared by the browser tests: private web server, headless browser, helpers. |
| tools/test_rules.mjs | Rules only: assemblies, save migration, every complaint to payment. |

## Rule for workshop equipment

Machines are operated at the machine. A new machine gets its controls as `control: true, machine: true` parts in data.js with their own `region`, is built with `userData.machine` set, and carries its interlocks in state.js. The player walks up, taps a control to select it, taps again to work it. No machine gets a button on the screen.

## Tests

Everything the tests need is in `tools/`. Playwright is the only thing to install:

    pip install playwright && playwright install chromium
    python3 tools/test_brakes.py
    python3 tools/playtest.py
    python3 tools/test_lift.py
    python3 tools/test_all_parts.py
    node tools/test_rules.mjs

The tests start their own server, need no internet, write pictures to `tools/screenshots/` and exit with an error if a check fails.
They draw on the processor, not a graphics card, so they say nothing about speed on a phone.

## Running

Run locally with any web server, for example `python3 -m http.server`, then open the address it prints. Opening index.html directly from disk does not work, browsers block modules there.
