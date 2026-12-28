![Kickflip Gridlock with the skater carving towards the Golden Gate Bridge](public/assets/img/og-image.jpg)

# Kickflip Gridlock

> **Bomb the hill. Beat the traffic.**

[![Play Kickflip Gridlock](play-the-game.svg)](http://kickflip-gridlock.test)

Skate a 740 m hill inspired by San Francisco. Dodge oncoming traffic and swinging doors, launch over Broadway and tuck under a moving semi on Green Street. The six intersections each save a checkpoint after you clear the crossing and land.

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

Follow the yellow chevrons to find a gap at each crossing. A flashing parked car is about to open a door. Holding forward adds up to 18 km/h. Release to coast. At the fourth intersection, keep near the middle and hold duck until you are clear of the trailer.

At the second intersection, ride up the ramp to launch automatically. Steer early in a jump to spin the rider and board together. Keep steering off the ramp for a second rotation. You can add a board trick during a spin. Tap a trick with the steering released for a kickflip, hold left for a heelflip or right for a 360 shove-it. Tricks slow the whole street. Tap again when the board finishes rotating to chain tricks.

Each metre is worth 5 points. A landed trick is worth 500 points, the next in the same jump adds 1,000, and each successive trick adds another 500 to the previous trick's value. Clearing the ramp and slipping under the trailer each earn 1,000. A bail costs 250 points and retrying restores your last checkpoint. The best completed score is stored on the device.

After a collision, press Enter or Space to skip the fall and go straight to the retry screen. The game skips the fall automatically when reduced motion is enabled on your device.

## Run locally

Use Node.js 24 or newer. Run `npm ci`, then `npm run dev`. Open the Vite address in a browser with WebGL 2. Append `?touch=1` to show the thumb controls on desktop.

- `npm test` checks the route, collisions, scoring, skater poses and haptics.
- `npm run build` type-checks the game and builds the site in `dist/`.
- `npm run portable` also creates a standalone `kickflip-gridlock.html` that opens without a server.
- `npm run startup` generates the iOS startup artwork with Pillow. The Pages workflow runs this step before building.
- `npm run preview` serves the production build. The service worker caches the game after its first load on HTTPS or localhost.

The course and traffic are defined in [src/run.ts](src/run.ts). The buildings, vehicles, rider and distant bay are all procedural. See [the artwork guide](docs/artwork.md) for the title and sharing assets.
