# Artwork

The source marks in `brand/` are vector paths. The two lines of the title and the tagline use Anton lettering. The app uses Fontsource for local copies of Anton and Barlow Condensed.

The game builds the streets and vehicles locally. The street uses a single texture atlas for shop signs, windows and façades in `src/buildings.ts`. Road surfaces, tracks and the steel ramp are in `src/pavement.ts`. The moving sun shadow and chase camera are in `src/world.ts`, and the distant bridge and clouds are in `src/bay.ts`. The camera adds edge blur during play unless the device requests reduced motion.

The fog shader in `src/atmosphere.ts` samples the directional shadow map along each viewing ray. The fog thins above the street, with warm light in the sun and cooler tones in the shade. Its sample count is lower on touch devices.

The skater uses the same skeleton and clothes in every pose. The editor and start of a run share a standing pose in `src/drop.ts`. The drop ends in the regular riding pose, with the wheels touching down before either shoe lands. The ramp tricks and handstand in `src/tricks.ts` use the same rig. The crash animation in `src/wipeout.ts` starts from that pose and handles the roll, loose board and dust in road coordinates. Vehicle bodies, glass reflections and wheels are in `src/vehicles.ts`. Keep the seat height and the gap under the trailer in sync when editing the models.

Run `sh scripts/marks.sh` with librsvg and ImageMagick to render the four PNG icons and transparent WebP logo. Run `npm run startup` with Python and Pillow to refresh the launch images. The launch and loading background is #171925.

For a new sharing card, start the dev server and run `npm run artwork` in a second terminal. Set ARTWORK_URL to change the dev server URL and CHROME_BIN if Chrome is outside the usual Mac or Playwright locations. The script hides the menu, captures the title scene, then composites the logo and tagline over it. To use a separately rendered 1200 × 630 frame, run `node scripts/artwork.mjs path/to/frame.png`.

The output is `public/assets/img/og-image.jpg`. Keep it under 300 KB. The Pages workflow supplies VITE_SITE_URL for absolute sharing links.

## Skater customisation

`public/assets/skater.glb` is adapted from [Skater](https://skfb.ly/6VCWK) by SpatialNeglect (credited in the source GLB as Mateusz Woliński), supplied under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). The normal build uses the prepared file directly. To regenerate it, put the originals in `concepts/skater/skater.glb` and `concepts/sim_bytes_sb_lime_splash_helmet.glb`, install ImageMagick and run `node scripts/prepare-skater.mjs`. The script removes the baked animation, beanie and board, prepares independent garments, adds calves for shorts and compresses the texture maps. The T-shirt retains the cloth normal map for folds and uses a solid fabric colour.

The helmet is adapted from [Sim Bytes_SB Lime Splash Helmet](https://skfb.ly/pRMXN) by SimBytes, licensed under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). The script separates the shell, webbing and trim, closes two gaps above the ear and fits the straps to the chin. The original UVs carry the normal map. A second UV set wraps the nine game designs around the shell.

`src/rig.ts` maps the joint targets in `src/skater.ts` to the 54 skin joints. A steady pull and a pair of travelling waves deform the T-shirt hem and sleeves. The strength follows speed, and distance sets the phase so the cloth slows down during tricks. Reduced motion disables this effect.

The editor uses the live skater in `src/studio.ts` with a neutral backdrop and lighting. The outfit options and defaults live in `src/gear.ts`. The deck graphics and helmet designs in `src/prints.ts` use inline SVG. The model textures are painted onto full-sized canvases before WebGL upload, independently of the selector thumbnails.

## City levels

The course selector uses WebP captures of the game in `src/previews/`, named after each course ID. The service worker caches these files and the standalone export embeds them in its stylesheet. Frame the local landmark near the centre and leave the lower third clear for text.

Weather and light settings live in `src/climate.ts`. The landmark meshes in `src/landmarks.ts` share a distant skyline layer with the painted hills in `src/bay.ts`. The Corcovado statue stands at the launch. Buildings use a shop atlas generated for the selected city, with trees and street furniture in `src/streetscape.ts`.
