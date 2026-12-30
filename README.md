![Kickflip Gridlock with the skater carving towards the Golden Gate Bridge](public/assets/img/og-image.jpg)

# Kickflip Gridlock

> **Bomb the hill. Beat the traffic.**

[![Play Kickflip Gridlock](play-the-game.svg)](https://kickflip-gridlock.games.trovster.com)

Start in London or choose another city on the home screen, then select **Drop in**. The skater drops the board and pushes off before the distance counter starts. Checkpoint retries resume on the board. Each downhill route has its own traffic, slopes, weather and best score. Clear an intersection and land to bank a checkpoint. The game remembers your last city on this device.

| City | Route | Landmark | Weather |
| --- | ---: | --- | --- |
| London | 705 m | Tower Bridge | River fog |
| Paris | 765 m | Eiffel Tower | Sunset |
| San Francisco | 780 m | Golden Gate Bridge | Afternoon sun |
| Rio de Janeiro | 790 m | Start at Christ the Redeemer | Tropical sunrise |
| Sydney | 810 m | Sydney Opera House | Clear skies |
| Tokyo | 875 m | Tokyo Tower | Evening rain |
| Cape Town | 900 m | Table Mountain | Coastal wind |
| Shanghai | 930 m | Oriental Pearl Tower | Blue hour |

The routes are fictional downhill courses inspired by each city. Open a particular level with `?course=london`, `paris`, `sf`, `rio`, `sydney`, `tokyo`, `cape` or `shanghai`.

Each city has its own colour grade. Buildings and trees cast shadows through the haze, from the cool fog in London to the golden light in Paris. In Tokyo, neon signs, car lights and their reflections glow on the wet street. Motion blur follows the chase camera and keeps the skater in focus. Crossing vehicles stay sharp up to 65 km/h, then gradually blur as you accelerate. Turn on reduced motion on your device to disable the blur.

## Comic book mode

Switch on **Comic book** beside the sound button on the home screen for brighter colours, low-poly scenery and sharp shadows. **Bang!** marks a collision and **Crash!** appears when the skater hits the road. With reduced motion enabled, the wipeout screen shows a static illustration. The game remembers your choice on this device across all eight cities.

## Edit skater

Select **Edit skater** on the home screen. Drag the preview or use the left and right arrows to rotate the skater. Choose a T-shirt and bottoms. Select **Helmet** or **Deck** to move in for a closer look while the skater holds the board. Select **Full skater** for the whole outfit. **Save** keeps the look across cities and on this device. **Reset** restores the Cobalt helmet, plain white T-shirt, denim jeans and Screaming Hand deck. Close with × or Escape to discard changes.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Steer | A and D or left and right arrows | Hold either arrow |
| Speed up | Hold W or up arrow | Hold the double up arrow |
| Ollie | Space | Tap Jump |
| Spin | Press left or right in the air | Tap either steering arrow in the air |
| Trick | X or Space in mid-air | Tap Trick |
| Lie flat | Hold S or down arrow | Hold Duck |
| Handstand | Hold ↓ or S and press Space | Hold Duck and tap Jump |
| End handstand | Release and press ↓ or S again | Release and tap Down again |
| Christ Air | Press ↑ or W on the ramp or in the big jump | Tap ▲ on the ramp or in the big jump |
| Backflip | Press ↓ or S on the ramp or in the big jump | Tap Flip on the ramp or in the big jump |
| Pause | P or Escape | Tap pause |

Follow the yellow chevrons to find a gap at each crossing. A flashing parked car is about to open a door. Holding forward adds up to 18 km/h. Release to coast. When the trailer appears, keep near the middle and hold duck until you are clear.

Lie back on the board to clear the trailer feet first. To land a handstand, tap Down again before the three-second timer runs out. The rider wobbles and the timer turns red in the final second. A successful handstand earns 500 points.

Ride up the ramp to launch automatically. Press up or down on the incline to queue a Christ Air or backflip, or press during the jump while there is time to land. If you already held up for speed, release and press again to start a Christ Air.

Aim before takeoff. Spinning keeps the rider in the same lane until touchdown. Hold left or right off the ramp for a second rotation. You can add a board trick during a spin. Tap a trick with the steering released for a kickflip, hold left for a heelflip or right for a 360 shove-it. Tricks slow the whole street. Tap again when the board finishes rotating to chain tricks.

Each metre is worth 5 points. A landed trick is worth 500 points, the next in the same jump adds 1,000, and each successive trick adds another 500 to the previous trick's value. Clearing the ramp and slipping under the trailer each earn 1,000. Passing within 55 cm of an open door on the ground earns 250 points. Jumping a car earns 500 points per car when you land safely, including cars cleared on a ramp jump. A bail costs 250 points and retrying restores your last checkpoint. The best completed score is stored on the device.

After a collision, press Enter or Space to skip the fall and go straight to the retry screen. The game skips the fall automatically when reduced motion is enabled on your device.

Once you’ve ridden for more than five seconds, choose **Rewind** on the wipeout screen to go back about four seconds. The ride plays backwards in black and white. Colour returns for **3, 2, 1**, then you start skating on **Go!** You can hold a direction during the countdown to steer as soon as you set off. Your points and checkpoint roll back with the ride, and the bail still counts. With reduced motion enabled, the game jumps straight to the countdown.

## Run locally

Use Node.js 24 or newer. Run `npm ci`, then `npm run dev`. Open the Vite address in a browser with WebGL 2. Append `?touch=1` to show the thumb controls on desktop.

- `npm test` checks the route, collisions, rewinds, scoring, skater poses, camera effects and haptics.
- `npm run build` type-checks the game and builds the site in `dist/`.
- `npm run portable` also creates a standalone `kickflip-gridlock.html` that opens without a server.
- `npm run startup` generates the iOS startup artwork with Pillow. The Pages workflow runs this step before building.
- `npm run preview` serves the production build. The service worker caches the game after its first load on HTTPS or localhost.

The routes are defined in [src/courses.ts](src/courses.ts) and traffic in [src/run.ts](src/run.ts). The buildings, vehicles and distant bay are procedural. See [the artwork guide](docs/artwork.md) for the rider, title and sharing assets.

## Rider and helmet credits

The game uses an adaptation of [Skater](https://skfb.ly/6VCWK) by SpatialNeglect (Mateusz Woliński), supplied under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). The game retargets the skeleton, separates and recolours the clothes, adds shorts and wind animation, replaces the hat and board, and compresses the textures.

[Sim Bytes_SB Lime Splash Helmet](https://skfb.ly/pRMXN) by SimBytes is licensed under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). The game fits its shell and straps to the rider and uses the nine original game designs.
