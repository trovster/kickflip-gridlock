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

## Edit skater

Select **Edit skater** on the home screen. Drag the preview or use the left and right arrows to rotate the skater. Choose a T-shirt and bottoms. Select **Helmet** or **Deck** to move in for a closer look while the skater holds the board. Select **Full skater** for the whole outfit. **Save** keeps the look across cities and on this device. **Reset** restores the blue helmet, white T-shirt, denim jeans and Screaming Hand deck. Close with × or Escape to discard changes.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Steer | A and D or left and right arrows | Hold either arrow |
| Speed up | Hold W or up arrow | Hold the double up arrow |
| Ollie | Space | Tap Jump |
| Spin | Steer in the air | Hold either steering arrow in the air |
| Trick | X or Space in mid-air | Tap Trick |
| Duck | Hold S or down arrow | Hold Duck |
| Pause | P or Escape | Tap pause |

Follow the yellow chevrons to find a gap at each crossing. A flashing parked car is about to open a door. Holding forward adds up to 18 km/h. Release to coast. When the trailer appears, keep near the middle and hold duck until you are clear.

Ride up the ramp to launch automatically. Steer early in a jump to spin the rider and board together. Keep steering off the ramp for a second rotation. You can add a board trick during a spin. Tap a trick with the steering released for a kickflip, hold left for a heelflip or right for a 360 shove-it. Tricks slow the whole street. Tap again when the board finishes rotating to chain tricks.

Each metre is worth 5 points. A landed trick is worth 500 points, the next in the same jump adds 1,000, and each successive trick adds another 500 to the previous trick's value. Clearing the ramp and slipping under the trailer each earn 1,000. Passing within 55 cm of an open door on the ground earns 250 points. Jumping a car earns 500 points per car when you land safely, including cars cleared on a ramp jump. A bail costs 250 points and retrying restores your last checkpoint. The best completed score is stored on the device.

After a collision, press Enter or Space to skip the fall and go straight to the retry screen. The game skips the fall automatically when reduced motion is enabled on your device.

## Run locally

Use Node.js 24 or newer. Run `npm ci`, then `npm run dev`. Open the Vite address in a browser with WebGL 2. Append `?touch=1` to show the thumb controls on desktop.

- `npm test` checks the route, collisions, scoring, skater poses and haptics.
- `npm run build` type-checks the game and builds the site in `dist/`.
- `npm run portable` also creates a standalone `kickflip-gridlock.html` that opens without a server.
- `npm run startup` generates the iOS startup artwork with Pillow. The Pages workflow runs this step before building.
- `npm run preview` serves the production build. The service worker caches the game after its first load on HTTPS or localhost.

The routes are defined in [src/courses.ts](src/courses.ts) and traffic in [src/run.ts](src/run.ts). The buildings, vehicles, rider and distant bay are all procedural. See [the artwork guide](docs/artwork.md) for the title and sharing assets.
