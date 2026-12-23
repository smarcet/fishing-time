# Fishing Time!!!

A vanilla-JS browser fishing arcade game. Steer your boat, cast the hook, and reel in enough fish to hit **2000 points** before the 2-minute timer runs out.

## Gameplay

- **Move:** Arrow Left / Arrow Right (keyboard) or the on-screen ‹ › buttons (mobile)
- **Mute:** M key or the 🔊 button (bottom-left); remembered between visits (see ADR-0056).
- **Start:** tap or press Space on the title screen; the sea swims behind it in attract mode (see ADR-0060). Leaving the tab pauses the round (see ADR-0052).
- **Cast / Reel:** Space bar (keyboard) or the reel button (mobile)
- **Vibration:** on Android the phone shakes during the catch fight, harder as the fish is about to escape; short patterns mark hook, catch, escape and the boss. Off when muted or with reduced motion; iPhones don't support it (see ADR-0068)
- **Phone orientation:** play with the phone sideways or upright; upright shows a window onto the sea that follows your boat, with edge arrows for bosses and power-ups out of view (see ADR-0063, ADR-0064, ADR-0065)
- **Round summary:** best catch, catches and trash, max combo, helms and whether you set a new record (see ADR-0057)
- **Levels:** winning moves you to the next level, whose goal is 500 points higher (2000, 2500, 3000…); losing retries the same level. The HUD shows the current goal and level (see ADR-0058)
- **Win:** reach the level's goal (2000 on level 1) before time expires
- **Lose:** timer hits zero below the level's goal

### Scoring

| Species | Points |
|---------|--------|
| Clown Fish | +5 |
| Butterfly Fish | +10 |
| Lion Fish | +15 |
| Puffer Fish | +25 |
| Squid | +50 |
| Clock (also adds time) | +50 |
| Octopus | +100 |
| Swordfish | +150 |
| Tuna | +250 |
| Crab | +300 |
| Angler Fish | +400 |
| Shark | +500 |
| Chest With Jewels | +600 |
| Hammerhead Shark | +700 |
| Lobster | +1200 (boss, crowned and on fire) |
| Message Bottle | ? (random prize: +300 points or +10 s) |
| Telescope | AIM (10 s aim guide: shows where your cast will go) |
| Net | NET (your next catch also scoops up every scoring fish near the hook) |
| Jellyfish | -25 |
| Barracuda | -100 |
| Bottle / Apple / Wheel / Shoe / Fish Bone | -5 |

**Power-ups and treasure float in bubbles** (Message Bottle, Telescope, Net, Clock, Chest With Jewels) so they read as prizes at a glance (see ADR-0062).

Each fish shows its value above it while it swims; labels sit on the visible sprite and never draw on top of each other (see ADR-0043, ADR-0059).

**Combos:** consecutive positive catches raise a score multiplier: catches 4–6 of a streak score x2 and 7+ score x3. Catching trash or a hazard, or letting a fish escape, resets the streak. Penalties are never multiplied (see ADR-0044).

**Valuable catches** (100+ base points) land with a shower of coins and a golden flash, more for bigger fish (see ADR-0048, ADR-0055). **Big catches** (300+ base points) also briefly freeze the action and shake the screen, and the Lobster hits hardest. The shake is disabled when the OS asks for reduced motion (see ADR-0045).

The deep water gets darker toward the seabed, so deep fish read as silhouettes while their values stay bright (see ADR-0061).

**The King Lobster** is the biggest creature in the sea and gets an entrance: the sea dims around it, a banner announces it and a sting plays (see ADR-0046). It wears a crown and burns: a flickering glow, a hot shell and rising embers, all drawn in code on our own sprite (see ADR-0066, ADR-0067).

**Helm meter:** every catch worth 100+ base points lights a slot of the ship's wheel in the top-left corner of the HUD (it fades when the boat sails under it, and so does the round clock). Filling all 4 adds 15 seconds to the clock. Progress is kept for the whole round (see ADR-0047).

Fish that get hooked will struggle — tap Space (or reel button) rapidly to fight them in before they escape.

## Math and Design Principles

Fishing Time uses arcade-style math rather than strict physical simulation. The goal is predictable game feel, readable code, and tunable difficulty.

### Hook Pendulum and Casting

The hook is modeled as a simplified pendulum hanging from the rod tip. Its endpoint is computed from a pivot point, rope length, and angle:

```js
endpointX = pivotX + ropeLength * Math.sin(angle)
endpointY = pivotY + ropeLength * Math.cos(angle)
```

The angle is measured from straight down. Because canvas Y coordinates increase downward, `Math.cos(0)` places the hook directly below the pivot.

While idle, the hook swings with a sine wave:

```js
angle = HOOK_MAX_SWING_ANGLE * Math.sin(swingPhase)
```

This is a harmonic approximation, not a gravity-accurate pendulum. On cast, the current angle is frozen into `_castAngle`, then the rope length grows along that fixed line until the hook reaches the depth limit (`95%` of canvas height) or catches something. This makes casting a timing mechanic: the player must fire when the pendulum points toward the intended target.

### Collision Model

Collisions use axis-aligned bounding boxes (AABB). The hook and each enemy are treated as rectangles, and a catch happens when those rectangles overlap while the hook is in the casting state. This is less precise than pixel-perfect collision, but it is fast, deterministic, and good enough for an arcade fishing game.

### Fish Struggle Model

Catchable fish have a fight specification derived from `FISH_DEFINITIONS`: `strength` and `escapeRate`. During a fight, the hook tracks escape pressure:

```js
escapeProgress += strength * escapeRate * deltaSeconds
```

If `escapeProgress` reaches `HOOK_STRUGGLE_MAX_ESCAPE` (`100`), the fish breaks free. Each reel tap lowers escape progress and shortens the rope:

```js
escapeProgress -= HOOK_STRUGGLE_REEL_POWER
ropeLength -= HOOK_REEL_DISTANCE_PER_PRESS
```

The reel power bar displays a normalized value:

```js
power = 1 - escapeProgress / HOOK_STRUGGLE_MAX_ESCAPE
```

`power = 1` means the fish is safely under control; `power = 0` means it is about to escape.

### Capture Animation

Capture progress is normalized from the rope length:

```js
progress = (catchStartRopeLength - ropeLength) /
           (catchStartRopeLength - HOOK_REST_LENGTH)
```

The animation has two phases:

- **Rising:** the caught enemy rides the hook upward.
- **Throwing:** after `78%` progress, the enemy arcs into the boat, shrinks, and fades.

The throw arc is a linear interpolation toward the boat plus a sine bump:

```js
x = hookX + (targetX - hookX) * t
y = hookY + (targetY - hookY) * t - Math.sin(t * Math.PI) * arcHeight
```

`Math.sin(t * Math.PI)` is `0` at both endpoints and `1` halfway through, which creates a smooth arcade-style arc without extra special cases.

### Fish Traffic and Probability

Fish do not patrol forever. They spawn offscreen, cross the playfield, leave the visible area, and despawn. `FishSpawner` controls this traffic model with:

- horizontal lanes with canvas-relative Y ranges;
- alternating lane directions;
- per-species speed ranges;
- weighted random selection through `spawnWeight`;
- per-species cooldowns through `spawnFrequency`;
- active-count caps for rare or large fish;
- mobile-specific density and sprite scaling through gameplay profiles.

For weighted spawning, each eligible species contributes its `spawnWeight` to the total. A species with weight `10` is roughly twice as likely as a species with weight `5`, assuming both are eligible and off cooldown.

Depth is part of the risk/reward design. Surface and upper lanes contain common fish and trash. Deep and bottom lanes contain stronger, rarer, or more valuable species such as tuna, swordfish, shark, hammerhead shark, crab, and octopus.

### Scoring and Win Condition

Scores also come from `FISH_DEFINITIONS` and are mapped by enemy class. Positive catches increase score and can update the high score. Trash and hazards apply negative score. Escaped positive fish apply a partial penalty, and previously hooked fish that later leave the screen can apply a smaller evade penalty.

A round is won by reaching the current level's goal (`2000` on level 1, +500 per level) before the `120` second timer expires. When time runs out, the final score determines whether the result is `YOU WIN!` or `GAME OVER`.

### Architectural Principles

- **Arcade feel over realism:** sine waves, constant speeds, rectangles, and simple normalized values keep the game responsive and easy to tune.
- **Finite state machines:** hook and player behavior are driven by explicit states such as `IDLE`, `CAST`, `HOOKED`, `RETRIEVING_EMPTY`, and `REEL`.
- **Configuration as source of truth:** every per-species value — score, rarity, strength, escape rate, lanes, speed, cooldown, spawn weight, sprite dimensions, DOM element ID, and frame layout — lives in a single `FISH_DEFINITIONS` entry. `EnemyFactory` and `FishSpawner` both read from it; no per-species code lives outside the entry and the class file.
- **Separation of responsibilities:** `Game` coordinates; `Hook` handles casting and fights; `FishSpawner` handles population; `ScoreSystem` handles scoring; `EnemyWithAnimation` owns capture rendering.
- **Event-driven decoupling:** input, scoring, audio, reel tension, timer expiration, captures, and escapes communicate through custom events instead of direct object coupling.
- **Responsive profiles:** desktop, mobile and mobile-portrait use different gameplay profiles for density, scaling, HUD size, waterline, and active traffic caps.

## Development

**Prerequisites:** Python 3, Node.js, Yarn

```bash
yarn install          # install Jest (only dev dependency)
python3 -m http.server 8081   # start dev server
# open http://localhost:8081/index.html
```

```bash
npm test              # run all 70 test suites (794 tests)
npx jest __tests__/butterflyfish.test.js   # run one file
```

## Balancing

Open the game with `?tune=1` (works on PR previews too) to get a **Tune** panel: change the goal, round length, combo, helm, reel power, telescope and depth darkness values while playing, restart the round, then **Copy as code** to paste the changed constants back into the repo (see ADR-0053).

## Deploy and PR Previews

- **Live site:** every push to `main` publishes the game to the root of the `gh-pages` branch (`.github/workflows/pages.yml`).
- **PR previews:** every PR from this repo is published to `pr-preview/pr-<number>/` on the same branch, and a bot comments the link on the PR (`.github/workflows/pr-preview.yml`). The preview updates on each push and is removed when the PR is closed or merged.
- **One-time setup:** Settings → Pages → Source: *Deploy from a branch*, branch `gh-pages`, folder `/ (root)`.

## Architecture

```
src/           One JS class per file, shared as globals in browser
__tests__/     Jest unit tests (CommonJS via index.js)
images/
  fishes/      PNG spritesheets — row 0 swim, row 1 captured
  items/       Trash spritesheets and pickup/crown art (PNG, SVG)
  backgrounds/ Parallax layers (sky, cloud, ocean, seabed)
sfx/           MP3 sound effects (new mechanics use synthesised Web Audio effects, see ADR-0054)
docs/
  adr/         Architecture Decision Records
  plans/       Feature plan files (generated by /spec)
index.js       CommonJS shim for tests — sets globals + exports
index.html      Production entry point (no build step)
```

**Class hierarchy:**
```
GameObject
  └── Enemy
        └── EnemyWithAnimation
              ├── CatchableFish   (fish with strength/escape-rate fight spec)
              │     └── PremiumCatchableFish (glint + sparkles: Crab, Angler Fish, Lobster)
              └── InertObject     (trash — passive, negative score)
```

All numeric tunables and spawn configuration live in `src/constants.js`. Fish lanes, rarity tiers, and weighted spawn probabilities are declared in `FISH_DEFINITIONS` and `FISH_LANES`.

Mobile and desktop rendering are handled by three gameplay profiles (`GAMEPLAY_PROFILE_DESKTOP` / `GAMEPLAY_PROFILE_MOBILE` / `GAMEPLAY_PROFILE_MOBILE_PORTRAIT`) — no ad-hoc branching in game classes.

## Adding a New Species

Every new species requires changes in five places: a `FISH_DEFINITIONS` entry in `src/constants.js` (with all gameplay and render geometry fields), the class file in `src/`, registration in `index.js`, an `<img>` tag in `index.html`, and a Jest test in `__tests__/`. `EnemyFactory` picks it up automatically from the entry. Set `bubble: true` on the entry for a pickup that should float in a bubble. Finish with an ADR in `docs/adr/`.
