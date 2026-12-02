# Hurlinstein3D

A first-person procedural dungeon built with grid raycasting, DDA and PixiJS 8. The world is generated in 16 by 16 cell chunks as the player explores it.

## Run

Play online at **https://juanmagelay.github.io/Hurlinstein3D/**, on a computer, a phone or a tablet. Every push to `main` publishes the new version there (see [Publishing and metrics](#publishing-and-metrics)).

Or open `index.html` directly in Chrome. No installation, build step or development server is required, and the game runs offline. On a phone or a tablet, use the online version and play with the on-screen controls described below. Only the online ranking on the victory and defeat screens needs an internet connection; without one, submitting a score shows an error and the rest of the game keeps working.

## How to play

The main menu offers Start game, Controls and Credits. Each game starts in a new world, in the center of the room of chunk `(0, 0)`, with 10 hit points and a six-round magazine (both editable from the admin panel).

1. Kill the regular enemies of the game, 20 by default. The KILLS counter under the ammo bar shows how many are down out of the total.
2. Once the last one falls, the boss appears in a room next to the player's, out of sight. It is one and a half times the size of a regular enemy, tinted red, takes 5 hits and costs two hit points per contact hit. As its health falls it enters three phases, full, wounded and desperate (above three fifths of its hit points, above one fifth, and the rest), roaring at each change and chasing faster with a deeper red tint, though never faster than the player.
3. Killing the boss wins. Losing every hit point loses.
4. The victory and defeat screens show the kills, the game time and the score: 100 points per regular enemy plus 1000 for the boss. Typing up to three initials and pressing Submit score sends it to the online ranking and shows the top scores. Play again starts a new game in a new world, and Main menu goes back to the menu.

## Controls

### Keyboard and mouse

| Input | Action |
|---|---|
| W or Up arrow | Move forward |
| S or Down arrow | Move backward |
| A | Strafe left |
| D | Strafe right |
| Left arrow | Turn left |
| Right arrow | Turn right |
| Mouse left and right | Turn left and right |
| Mouse up and down | Look up and down, within a limit |
| Space or left click | Fire the shotgun |
| R or right click | Reload the shotgun |
| Esc | Release the mouse |
| M | Mute or unmute the sound |
| P | Open or close the admin panel |

The arrows alone move and turn, like the raycasting games of the nineties; W, A, S and D with the mouse is the later first-person scheme. The first click on the game fires and also captures the mouse (pointer lock), so moving it turns the camera, and moving it up or down looks up or down, about 17 degrees at most either way. The shot follows the crosshair height. While walking, each step bobs the camera and the shotgun, like running. Esc or opening the admin panel releases it, and the next click on the game fires and captures it again. Clicks on the admin panel never fire or reload, and clicks on the menu, victory and defeat screens never capture the mouse, fire or reload. While playing with the mouse free, a hint at the top of the view says that a click captures it. Once captured, the browser shows its own Esc notice, which the page cannot hide.

### Phones and tablets

A screen whose main pointer is a finger (`pointer: coarse`) gets on-screen controls while playing. They never show on a desktop.

| Input | Action |
|---|---|
| Stick up or down, on the left | Move forward or backward |
| Stick left or right | Turn left or right |
| Swipe on the rest of the view | Turn, and look up or down within the limit |
| FIRE button, lower right | Fire the shotgun |
| RELOAD button, up and to the left of FIRE | Reload the shotgun |

The stick is analog: half a push walks and turns at half speed, and a small dead zone in the middle keeps a resting thumb still. Its base jumps under the thumb anywhere on the left half of the view and goes back to the corner when released. A swipe turns like the mouse, with the same sensitivity times 1.5. The stick and the swipe can be used at the same time, and each tap of FIRE or RELOAD is one shot or one reload, like a click.

The game is always landscape. Held sideways it fills the screen as on a desktop; held upright, the whole game turns 90 degrees, so it never asks to turn the device and stays playable with the rotation lock on. Start game also asks for full screen and locks landscape where the browser allows it (Chrome on Android); Safari on iPhone keeps its bars and the turned view. On a phone in landscape the menu shows the logo beside its buttons, and the victory and defeat screens show their buttons beside the score, so every screen fits without scrolling. Sound starts with the first tap, on Start game. There is no admin panel and no M or P key on a touch screen.

The game was checked in Chrome with device emulation at these sizes, upright and sideways: iPhone 16 (393 by 852, also 750 by 340 and 393 by 659 with the Safari bars), Pixel 10 (412 by 915), iPad mini (744 by 1133) and iPad (820 by 1180), plus a MacBook window (1440 by 789) with the desktop view.

The player collides with walls and slides along them. Each shot launches a visible projectile toward the crosshair, with one second between shots. It hits the nearest enemy on its path, or stops at the first wall, so an enemy that steps aside in time dodges it; the minimap shows it as a red-orange dot. A killed enemy leaves play at once and falls where it died with the five death frames of its sprite, lies for 2 seconds and fades out; killing the boss wins, and the victory screen appears once it has fallen. Each hit sprays blood drops from the chest of the enemy, a small particle system moved by an Euler step, and each death leaves a blood stain on the floor of its cell, kept for the whole session and marked on the minimap with a dark red dot. Life, ammo and the KILLS counter are in the upper-left corner, and the minimap in the upper-right corner. Play again, or a new world from the admin panel, starts over with new chunks and enemies, no falling enemies, no stains, no drops and no projectiles in flight.

Each room is a classroom, a laboratory or an office, told apart by the colors of its wall bands, window frames and floor, a wall detail of its own and the tone of its light; corridors keep the shared plaster. A sign beside each room exit reads HACIA and the first room that exit reaches (AULA, LAB, OFICINA or ENFERMERIA), or SALIDA when no single room is confirmed within 32 cells. About one chunk in ten holds an 8 by 8 infirmary with a floating healing kit, also a green dot on the minimap: walking into it restores half of the maximum hit points, never past the maximum, with a short harp cue. At full health it stays where it is, and once used it is gone for the rest of the game.

Enemies patrol a loop of points inside their room. One that spots you chases and warns its neighbours within eight cells, which come to investigate the position it saw; a shot is heard within ten cells of the weapon, walls or not, and whoever hears it comes to investigate the firing position. An enemy that loses sight of you searches the last place it knew you for five seconds and then returns to its route, and a group pressed into a doorway steps aside instead of blocking it forever.

Sound starts with the first click or key, because browsers only start audio after a user gesture. The menu and the arena each have a looping music track that crossfades on every screen change; victory and defeat play a short sting and then the menu track. The shotgun fires, clicks dry on an empty magazine and reloads with sound; enemies growl when they spot the player, grunt when hit and die with a long groan, placed in stereo and quieter with distance (the dot product with the camera plane gives the side, like the zombie radar of the presentation); the player grunts on each contact hit and each foot strike plays a step; the boss roars when it appears and at each of its phases, and uses the enemy sounds slowed down. The menu buttons tick on focus and click when pressed. M mutes everything.

The game fills the browser window on any screen between 4:3 and 21:9, and adapts live when the window is resized, goes full screen or, on a phone or tablet, turns. For the team, moving the mouse to the top edge shows an Open admin panel button. The panel shows live FPS, position, chunk, health, ammo, enemies alive against the game total, active enemies, loaded chunks and the world seed. It edits the regular enemies per game (20 by default, up to 100,000 for stress tests; a new total replaces the live enemies with new ones spread evenly over the rooms of the 4 chunks that share a door with the player's, never where the player can see them, and every time the player enters a chunk the hidden enemies left behind reappear there), the active area (only enemies in the 5 by 5 chunks around the player are updated and drawn; turn it off to compare FPS), the player's hit points (10 by default; an enemy in contact takes one on first contact and one more every second, the boss two), the hit points of the regular enemy (1) and of the boss (5), textures on the walls, floor and ceiling, lighting, the flat color mode, the CRT filter, the magazine size (2 to 20), unlimited or limited reloads, the arrow turn speed (120 degrees per second by default), the mouse sensitivity (20 degrees per 100 px of mouse movement by default), god mode, the vertical look and the footstep bob (both on by default; off, the view is the classic raycaster one), the strip width (1, 2, 4 or 8 px per ray), a fisheye mode that draws walls with the Euclidean distance, rays on the minimap, chunk borders on the minimap, and the master, music and effects volume (80, 60 and 80 out of 100 by default) with sliders, plus the mute, also on M. The Sound box works on every screen. It also refills the ammo, spawns the boss (or brings the live boss next to the player) and starts a new world from a typed seed, or from a random one when the field is empty; the same seed gives the same dungeon on any computer. The Game box, the seed and New world only work while playing. Settings apply right away and are saved in the browser's localStorage; Reset settings restores the defaults. While a panel field has the focus, the game keys do nothing; Enter or a click outside the field gives them back.

## Project map

| File | Responsibility | TDD |
|---|---|---|
| `index.html` | Entry point: loads the libraries and the `js/` files as classic scripts in dependency order, with `main.js` last, and holds the menu, Controls (keyboard and touch lists), Credits, victory and defeat screens, the touch controls, the admin panel markup, the styles, the Lucide icons and the embedded favicon | 6.1, 6.2, 6.3 |
| `lib/pixi.min.js` | Local PixiJS 8.21.0 browser bundle | 6.1, 6.2 |
| `lib/pixi-filters.js` | pixi-filters 6.1.5 browser bundle, MIT, SHA-256 `3bb1830fe730687c9aa24b331b51f8f2263023ac7c91885e50cf9f339cff36ef` | 6.2 |
| `js/config.js` | 720 px tall canvas whose width follows the window in 8 px steps, movement and rendering constants, eye height, vertical look limit and footstep bob sizes, texture and lighting toggles | 3.4, 6.3, 6.5, 6.6 |
| `js/settings.js` | Admin settings: defaults, ranges, clamping and localStorage, with blocked storage falling back to the defaults | 2.3.5 |
| `js/random.js` | Seeded random generator (mulberry32) and the seed of each chunk, mixed from the world seed and the chunk's Cantor key | 4.4 |
| `js/mapgen.js` | Generates a connected room (and often a second one) plus four corridors in each chunk, from the chunk's seeded random, and gives each room its archetype (classroom, laboratory, office, or an 8 by 8 infirmary) | 4.2, 4.3, 4.4 |
| `js/world.js` | Cantor-keyed chunk storage, `getCell`, room lights tuned per archetype, the per-chunk room archetype grid, the first room reached from each room exit, the infirmary healing kits and their pickup, the game's enemies and the boss placed in the rooms next to the player and out of sight, and the per-chunk and per-cell enemy registries | 2.3.1, 2.3.2, 2.3.6, 5.1, 5.2, 6.8 |
| `js/blood.js` | Blood stains, one per cell, stored for the session in a 16 by 16 array per chunk with the Cantor key, and `getStain` for any cell | 2.3.2, 6.8 |
| `js/player.js` | Camera state, keyboard and mouse input with pointer lock, vertical look, movement and strafing, collisions against walls and enemies, footstep bob, the drawing camera (pitch and posZ), health in hit points, ammo and reloads, and the shot alert to nearby enemies | 2.2, 2.3.1, 3.2, 3.4, 6.6, 6.8 |
| `js/raycaster.js` | Camera rays and grid DDA | 3.2, 3.3, 3.4 |
| `js/renderer.js` | One screen row rule with Lode's pitch and posZ for walls, floor, enemies, drops and projectiles, floor and ceiling casting sampled at the strip width, wall strips of any strip width, fisheye mode, the procedural UNAHUR wall, floor and ceiling materials with the colors, windows, wall details and exit signs of each room archetype on the faces that look into the room, point lights on walls, floor and ceiling, ceiling lamps (one in five flickers), enemy sprites standing on the floor with wall occlusion, the boss tinted per phase, the death frames of falling enemies, blood stains on the floor casting, blood drops in a ParticleContainer with wall occlusion, projectiles, and the floating healing kits | 2.3.1, 2.3.2, 2.3.6, 3.4, 6.4, 6.5 |
| `js/enemies.js` | Active area around the player, hidden enemies brought back one door away from the player, enemy state machine (idle, patrol, chase, investigate) with the last known position, DDA line of sight, gunshots heard within ten cells, the sighting shout to neighbours, room patrol loops, bounded local navigation around walls and bodies, doorway jam yields, boss phases, wall sliding, a chase that stops in front of the player, contact hits once per second, the damage of a projectile hit, and the fall of killed enemies (death frames, corpse fade, victory after the boss falls) | 2.3.1, 2.3.2 |
| `js/projectiles.js` | Shotgun projectiles: range from the center ray DDA, the floor and the ceiling, flight at the crosshair height, and hits on the nearest enemy body through the per-cell registry | 2.3.1 |
| `js/particles.js` | Blood spray: a fixed pool of 256 drops, the spray of a hit and of a death, and one Euler step per frame under gravity | 2.3.2, 3.5 |
| `js/minimap.js` | 21 by 21 cell minimap, player position and direction, enemies, projectiles, blood stains, healing kits, and optional rays and chunk borders | 2.3.1, 2.3.5, 6.7 |
| `js/hud.js` | Center crosshair, LIFE and AMMO labels with their bars, reloads left when limited, the KILLS counter, bevel frames for the HUD block and the minimap, red damage flash, defeat overlay | 2.3.3, 6.4 |
| `js/weapon.js` | Shotgun aimed at the crosshair, idle, firing and reload animation, bob with the steps | 2.3.1, 2.3.3, 6.4 |
| `js/enemy-sheet.js` | Embedded enemy sprite, a copy of `assets/enemy-sprites/ZOMBA1.png`, and the strip of its five death frames packed from `ZOMBI0.png` to `ZOMBM0.png` | 2.3.1, 2.3.2, 6.2 |
| `js/weapon-sheet.js` | Embedded shotgun strip generated from `assets/gun-sprites/Sgun.png` | 6.1 |
| `js/logo-sheet.js` | Embedded menu logotype (WebP), made from `assets/logo/logotype.png` | 2.3.4, 6.2 |
| `js/admin.js` | Admin panel: top strip, pinned panel, P key, live info and settings fields; opening it releases the mouse | 2.3.5 |
| `js/game-state.js` | Game states (menu, playing, victory, defeat), kill count and game time | 2.1, 2.3.4 |
| `js/screens.js` | Show and hide the HTML screens, keyboard navigation in menus, and the mouse capture hint | 2.2, 2.3.4 |
| `js/touch.js` | Phones and tablets: the finger as the main pointer, the frame turned to landscape on a device held upright, full screen and landscape lock on Start game, the analog stick, the FIRE and RELOAD buttons and the swipe that turns and looks | 2.2, 6.5 |
| `js/ranking.js` | Score, initials and the remote ranking API, the only `fetch` the game makes itself | 2.3.4, 6.2 |
| `js/analytics.js` | Usage metrics with Umami, only on the published game: loads the Umami script, queues the early events, reports uncaught errors and builds the end of run data | 6.2, 6.9 |
| `js/sound-sheet.js` | Every sound and music track embedded as an M4A (AAC) data URI, copied from `assets/sounds/` | 2.3.7, 6.2 |
| `js/audio.js` | Audio engine: one AudioContext opened on the first click, key or lifted tap, sounds decoded once with `decodeAudioData` (no `fetch`), master, music and effects gains, mute, a track per game state with crossfades and stings, and enemy sounds panned with the dot product and attenuated with the inverse of the distance | 2.3.7, 6.2, 6.4 |
| `js/main.js` | PixiJS application, scene, CRT filter over the 3D view, window resize and turn, and ticker | 2.3.6, 6.4, 6.5 |
| `assets/icons/LICENSE` | License of the Lucide icons embedded in `index.html` | 2.3.5 |
| `assets/enemy-sprites/` | Original enemy front and death frames and their source and license | 2.3.2 |
| `assets/logo/` | Logomark (512 px) and favicon (32 px), cut from the enemy's head, and the menu logotype with a transparent background; the favicon is embedded in `index.html` | 6.2 |
| `assets/sounds/` | The embedded sounds and music tracks, and their sources, licenses and processing | 2.3.7 |
| `assets/gun-sprites/` | `Sgun.png`, the source of the shotgun strip in `js/weapon-sheet.js`, and its source and license | 2.3.1 |
| `assets/ui-bars/` | Source and license of the three HUD bar sheets embedded in `js/hud.js`; the pack itself is not redistributed | 2.3.3 |
| `.github/workflows/deploy-pages.yml` | Publishes the game on GitHub Pages on every push to `main`, after the tests pass | 6.9 |
| `docs/TDD.md` | Technical design document, in Spanish: the contract the code follows | All |
| `docs/BACKLOG.md` | User stories in order, with acceptance criteria and the decisions taken in each one | 7.1 |
| `docs/img/` | Figures of the TDD | 4.2 |
| `tests/` | Node tests for the seeded random, world generation and `getCell`, DDA, movement and collisions, projection, minimap, enemies and the boss, projectiles, blood stains and drops, HUD, weapon and ammo, game states and reset, screens, touch controls and the turned frame, ranking, metrics, audio and admin settings; `tests/load-scripts.js` loads the `js/` files in the `index.html` order | 7.2, 7.3 |

## Tests

The logic that does not draw is tested with the test runner built into Node 21 or newer, with nothing to install. From the repo root:

```
node --test "tests/*.test.js"
```

The quotes let Node expand the pattern instead of the shell. `tests/load-scripts.js` loads the `js/` files in the same order as `index.html` into a single `vm` context, so the tests see the same global functions as the browser. Drawing is checked by hand in Chrome.

## Publishing and metrics

The game is published with GitHub Pages at https://juanmagelay.github.io/Hurlinstein3D/. Every push to `main` runs `.github/workflows/deploy-pages.yml`, which runs the tests and publishes `index.html`, `lib/`, `js/` and `assets/` (for the licenses); `docs/` and `tests/` stay in the repo. A failing test leaves the published version as it was. Progress shows in the Actions tab, and the workflow can also be run by hand from there. The repo setting it needs, once: Settings, Pages, Build and deployment, Source: GitHub Actions.

GitHub Pages lets a browser keep each file for 10 minutes, so the workflow tags every `<script>` with the commit (`js/main.js?v=abc1234`): a new `index.html` always asks for new scripts and never runs with old cached ones.

Usage metrics go to [Umami](https://umami.is), into the same website as the team's portfolio, set in `analyticsWebsiteId` in `js/analytics.js` (empty turns them off). Filter by the URL `/Hurlinstein3D/` to see only the game; a visitor who goes from the portfolio to the game stays one visitor, with the whole path. The Umami script only loads on the published address over https; a double click, a local server or any other address sends nothing. Umami records the visit, browser, OS, device type, country, referrer and the utm parameters of the link. The portfolio shares the domain and the website, so Umami counts it as internal traffic: that is why it links to the game with `utm_source=portfolio`. The game adds these events:

| Event | When | Data |
|---|---|---|
| `menu_viewed` | The main menu opens, on load or after a game | |
| `controls_viewed` | Controls opens | |
| `credits_viewed` | Credits opens | |
| `run_started` | A game starts | `input`: `touch` or `desktop` |
| `run_ended` | A game ends in victory or defeat | `result`, `input`, `kills`, `score`, `seconds`, `average_fps` |
| `score_submitted` | The ranking API took the score | `result`, `score` |
| `score_submit_failed` | The ranking API answered with an error or did not answer | `result`, `message` |
| `js_error` | An uncaught JavaScript error or promise rejection | `message`, with file and line when known |

Started games minus ended games are the abandoned ones. Each page load reports each different error once and at most five, since an error in the ticker would repeat every frame. Umami sets no cookies and the initials never reach it. Ad blockers that use the EasyPrivacy list (uBlock Origin, Brave) block Umami Cloud: those visits are not counted, and the game works the same. To leave your own browser out of the counts, run `localStorage.setItem("umami.disabled", 1)` once in the console on any `juanmagelay.github.io` page.

## Verification

### TDD 7.3 success criteria

- [x] Opening `index.html` directly in Chrome creates a 720 px tall game canvas that fills the window (1280 by 720 on a 16:9 screen).
- [x] The player moves and turns through the procedural world, including across a chunk boundary into negative coordinates, without crossing walls.
- [x] Generated chunks remain cached during the session, so revisiting a chunk returns the same map. Each chunk also comes from a seed mixed from the world seed and its coordinates, so the same seed gives the same world in any exploration order.
- [x] The minimap and first-person view read the same `getCell` world.

### TDD 7.2 risks

- [x] DDA rays stop at `maxRayDistance`; tests cover misses and hits within the limit.
- [x] Cell and chunk conversion uses `Math.floor`; tests cover negative coordinates and chunk edges.
- [x] `getCell` generates missing chunks on demand; Cantor keys are unique over a negative and positive range.
- [x] Every chunk keeps solid borders except its four fixed doors; tests flood-fill each generated chunk to verify door connectivity.
- [x] The player spawns at the generated room center in chunk `(0, 0)`, on an air cell.
- [x] Projection uses perpendicular wall distance; numerical tests cover the expected distance and strip height.
- [x] Pixi objects are created outside the ticker. In flat color mode, wall strips are grouped by face color with one `fill()` per group; with textures, each strip is a sprite from a pool created once. The strip width (1, 2, 4 or 8 px) sets the rays per frame and the floor and ceiling resolution.
- [x] The vertical look is limited to 30 % of the screen height (about 17 degrees either way) and the footstep bob stays small; both can be turned off in the admin panel.
- [x] The required scope stays focused on exploration, movement, collisions and the minimap.

## Credits

- [PixiJS](https://pixijs.com) 8.21.0, MIT license.
- [pixi-filters](https://github.com/pixijs/filters) 6.1.5 browser bundle, MIT license. `lib/pixi-filters.js`, SHA-256 `3bb1830fe730687c9aa24b331b51f8f2263023ac7c91885e50cf9f339cff36ef`. The bundle extends the PixiJS v8 global at `PIXI.filters`.
- [Lucide](https://lucide.dev) icons 1.77.0, ISC license (chevron-down, chevron-up and x derive from Feather, MIT). See `assets/icons/LICENSE`.
- [Husk Mutant](https://opengameart.org/content/husk-mutant) enemy sprite and death frames by HorrorMovieRei, CC0. The logomark and favicon are cropped from it. See `assets/enemy-sprites/LICENSE.md`.
- [FPS Gun Sprites](https://rekkimaru.itch.io/fps-gun-sprites) by Rekkimaru, free for any use (no attribution required). See `assets/gun-sprites/LICENSE.md`.
- [UI BARS](https://guilemus.itch.io/ui-bars) by guilemus, free for commercial use (no redistribution). Only the three bars the HUD draws are in the game, embedded in `js/hud.js`; see `assets/ui-bars/LICENSE.md`.
- Sounds and music, all CC0, processed as described in `assets/sounds/LICENSE.md`:
  - Shot: Winchester Model 12 from [The Free Firearm Sound Library](https://opengameart.org/content/the-free-firearm-sound-library) (freefirearmsfx.com).
  - Dry fire: [Toy Double Barrel Shotgun Sounds](https://opengameart.org/content/toy-double-barrel-shotgun-sounds) by JumboSizedFish.
  - Reload: [Shotgun Reload Sound effects](https://opengameart.org/content/shotgun-reload-sound-effects) by zer0_sol.
  - Enemy hit, death and alert: [Zombies Sound Pack](https://opengameart.org/content/zombies-sound-pack) by artisticdude.
  - Player hit: [15 vocal male strain/hurt/pain/jump sounds](https://opengameart.org/content/15-vocal-male-strainhurtpainjump-sounds) by qubodup.
  - Healing kit: `health_restore.wav` from [Magic Words + Healing Sound Effect](https://opengameart.org/content/magic-words-healing-sound-effect) by Spring Spring.
  - Boss roar: [CC0 Deep Monster Roar](https://opengameart.org/content/cc0-deep-monster-roar) by trazzz123.
  - Footsteps: [Fantozzi's Footsteps](https://opengameart.org/content/fantozzis-footsteps-grasssand-stone) by Fantozzi, packed by qubodup.
  - Menu tick and click: [UI Audio](https://kenney.nl/assets/ui-audio) by Kenney.
  - Victory sting: [Victory Fanfare Short](https://opengameart.org/content/victory-fanfare-short) by cynicmusic.
  - Defeat sting: [Game Over Dark Short Music Clips](https://opengameart.org/content/game-over-dark-short-music-clips) by Robin Lamb.
  - Menu music: [Menacing Otherworld](https://opengameart.org/content/menacing-otherworld) by Ruskerdax.
  - Arena music: [Boss Battle #7 (Metal)](https://opengameart.org/content/boss-battle-7-metal) by nene.
- Hurlinstein3D logotype by Juan Manuel Gelay, made with Google Gemini Pro; background removed for the menu. See `assets/logo/logotype.png`.

## Course

Simulación I, first midterm project, 2026

Licenciatura en Desarrollo de Videojuegos y Simulación

Universidad Nacional de Hurlingham (UNAHUR)

Professor: Facundo Toufick Saiegh

Team: Juan Manuel Gelay and Alejo Hutmacher
