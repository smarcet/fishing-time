const KEY_ARROW_UP = 'ArrowUp';
const KEY_ARROW_DOWN = 'ArrowDown';
const KEY_ARROW_LEFT = 'ArrowLeft';
const KEY_ARROW_RIGHT = 'ArrowRight';
const KEY_SPACE = ' ';
const AllowedKeys = [KEY_ARROW_UP,  KEY_ARROW_DOWN, KEY_ARROW_LEFT, KEY_ARROW_RIGHT, KEY_SPACE];

const ANIM_BOB_AMPLITUDE   = 12;     // px - vertical sine wave height
const ANIM_BOB_SPEED       = 0.08;   // rad/tick - phase advance per frame (~1.3s period at 60fps)
const ANIM_MAX_TILT_ANGLE  = 0.1745; // rad - max rock angle (~10 deg)
const ANIM_STAGGER_SLOW    = 6;      // ticks per sprite frame (bottle, octopus)
const DRIFT_SPEED_SLOW     = 0.6;    // px/tick (trash/bottle)
const DRIFT_SPEED_DEFAULT  = 1.5;    // px/tick (fish, octopus default)

const HOOK_PIVOT_X_OFFSET      = 45;   // px - rod-tip x offset from player left edge (idle)
const HOOK_PIVOT_Y_FACTOR      = 0.6;  // fraction of player height - rod-tip y (idle)
const HOOK_CAST_PIVOT_X_OFFSET = 12;   // px - rod-tip x offset from player left edge (cast/catch)
const HOOK_CAST_PIVOT_Y_FACTOR = 0.65; // fraction of player height - rod-tip y (cast/catch)
const HOOK_REST_LENGTH      = 60;     // px - rope length while idle
const HOOK_MAX_SWING_ANGLE  = 0.5236; // rad - max pendulum angle from vertical (~30 deg)
const HOOK_SWING_SPEED      = 0.04;   // rad/tick - swing phase advance (~2.6s period at 60fps)
const HOOK_CAST_SPEED       = 5;      // px/tick - rope extension speed while casting
const HOOK_REEL_SPEED       = 5;      // px/tick - rope retraction speed while reeling (empty hook)
const HOOK_CATCH_REEL_SPEED = 3;      // px/tick - rope retraction speed while reeling a catch (slower for animation)
const HOOK_MAX_DEPTH_FACTOR = 0.95;   // fraction of canvas height - deepest the hook can descend

const WATER_SURFACE_Y = 300;  // px - y of the water surface; entities spawn at or below this line

const CRAB_DRIFT_SPEED       = 4.0;   // px/tick - 2.5x fish speed, hardest enemy to catch
const CRAB_SEABED_FACTOR     = 0.85;  // canvas-height fraction for spawn Y (seabed)
const LOBSTER_DRIFT_SPEED           = 5.0;   // px/tick - fastest in game (swordfish=4.5, crab=4.0)
const CHEST_WITH_JEWELS_DRIFT_SPEED = 5.25;   // px/tick - ties Lobster (muy muy rápida)
const ANGLER_FLISH_DRIFT_SPEED      = 5.6;   // px/tick - fastest premium bottom-lane catch
const LOBSTER_TRAFFIC_OFFSET_Y = 24;  // px - pushes the lobster onto the seabed (clamped to the canvas bottom)
const OCTOPUS_SPAWN_Y_FACTOR = 0.65;  // canvas-height fraction for spawn Y (mid-deep)
// Premium catch highlight (PremiumCatchableFish) - rim glint + sparkles, gold/amber, no shadowBlur
const PREMIUM_PULSE_SPEED         = 0.105;                     // rad/frame ~= 1.0s cycle @60fps
const PREMIUM_GLINT_COLOR_CORE    = 'rgba(255, 200, 90, 1)';   // gold/amber core (opaque)
const PREMIUM_GLINT_COLOR_EDGE    = 'rgba(255, 200, 90, 0)';   // fully transparent edge
const PREMIUM_GLINT_RADIUS_FACTOR = 0.62;                      // x max(w,h); <1 hugs sprite
const PREMIUM_GLINT_ALPHA_MIN     = 0.30;
const PREMIUM_GLINT_ALPHA_MAX     = 0.65;
const PREMIUM_SPARKLE_COLOR       = 'rgba(255, 246, 208, 1)';  // #FFF6D0 white-gold
const PREMIUM_SPARKLE_SIZE_FACTOR = 0.16;                      // x max(w,h) = peak outer radius
const PREMIUM_SPARKLE_MAX_RADIUS = 32;                       // px cap so boss-sized sprites don't get giant stars - TUNE
const PREMIUM_SPARKLE_PERIOD      = 96;                        // frames/cycle (~1.6s @60fps)
const PREMIUM_SPARKLE_DUTY        = 0.40;                      // visible fraction; spacing<window -> ~2 overlap
// 5 anchors, phase spacing 19, active window ceil(96*0.40)=39 -- ~2 sparkles visible simultaneously
const PREMIUM_SPARKLE_ANCHORS     = [
  { ox:  0.42, oy: -0.34, phase: 0  },
  { ox: -0.38, oy: -0.20, phase: 19 },
  { ox: -0.40, oy:  0.30, phase: 38 },
  { ox:  0.18, oy:  0.40, phase: 57 },
  { ox:  0.38, oy:  0.12, phase: 76 },
];

const LION_FISH_DRIFT_SPEED      = 2.0;  // px/tick
const HAMMERHEAD_SHARK_DRIFT_SPEED = 3.5;  // px/tick
const SHARK_DRIFT_SPEED          = 4.0;  // px/tick
const SWORDFISH_DRIFT_SPEED      = 4.5;  // px/tick
const BARRACUDA_DRIFT_SPEED      = 5.5;  // px/tick
const SQUID_DRIFT_SPEED          = 5.6;  // px/tick - ties AnglerFlish for fastest swim speed
const TUNA_DRIFT_SPEED           = 4.0;  // px/tick
const CLOWN_FISH_DRIFT_SPEED     = 1.5;  // px/tick
const JELLY_FISH_DRIFT_SPEED     = 0.8;  // px/tick
const PUFFER_FISH_DRIFT_SPEED    = 1.5;  // px/tick

const PLAYER_ANIM_STAGGER      = 5;   // ticks per sprite frame (boat idle/cast)
const PLAYER_CATCH_MAX_FRAME_X = 3;   // 0-indexed: 4 columns in catch spritesheet
const PLAYER_CATCH_MAX_FRAME_Y = 6;   // 0-indexed: 7 rows in catch spritesheet (28 frames)

const PARALLAX_GAME_SPEED = 5;         // px/tick base speed for parallax layers

// Capture animation timing/geometry
const CAPTURE_GLOW_SPEED = 0.12;       // rad/tick for sin-driven glow pulse (~0.87 s period at 60 fps)
const CAPTURE_ESCAPE_PARTICLES = 20;   // number of red particles on escape

// Struggle tunables - search "TUNE" to find all knobs
const HOOK_STRUGGLE_REEL_POWER      = 20;    // escape_progress reduction per Space press - TUNE
const HOOK_STRUGGLE_MAX_ESCAPE      = 100;   // ceiling; fish breaks free at this value - TUNE
const HOOK_REEL_DISTANCE_PER_PRESS  = 15;    // rope shrink (px) per Space press - TUNE
const STRUGGLE_DANGER_FACTOR        = 2.0;   // amplitude multiplier per unit escape danger - TUNE
const STRUGGLE_DANGER_SPEED_FACTOR  = 2.0;   // frequency multiplier per unit escape danger - TUNE

// Game event names
const EVENT_ENEMY_CAPTURED   = 'enemyCaptured';
const EVENT_ENEMY_ESCAPED    = 'enemyEscaped';
const EVENT_ENEMY_EVADED     = 'enemyEvaded';
const EVENT_ENEMY_HOOKED     = 'enemyHooked';
const EVENT_ROD_CASTED       = 'rodCasted';
const EVENT_REEL_RETRIEVING  = 'reelRetrieving';
const EVENT_HOOK_IDLE        = 'hookIdle';
const EVENT_REEL_POWER_CHANGED = 'reelPowerChanged';
const EVENT_TIMER_TIMEUP       = 'timerTimeUp';
const EVENT_CAST_REQUESTED     = 'castRequested';
const EVENT_REEL_TAP           = 'reelTap';
const EVENT_REEL_START         = 'reelStart';
const EVENT_REEL_STOP          = 'reelStop';
const EVENT_TIME_BONUS         = 'timeBonus';
const EVENT_BOSS_APPEARED      = 'bossAppeared';
const EVENT_HELM_COMPLETED     = 'helmCompleted';
const EVENT_BONUS_POINTS       = 'bonusPoints';  // { points, x, y, label }
const EVENT_BONUS_TIME         = 'bonusTime';    // { seconds, x, y }
const EVENT_COMBO_CHANGED      = 'comboChanged'; // { multiplier, previous } (ADR-0054)
const EVENT_MUTE_CHANGED       = 'muteChanged';  // { muted } (ADR-0056)
const TOUCH_REEL_STOP_DELAY_MS = 80;
const TOUCH_DUPLICATE_TAP_GUARD_MS = 30;

// Combo multiplier (ADR-0044): consecutive positive catches raise the multiplier
// one level every COMBO_CATCHES_PER_LEVEL catches, capped at COMBO_MAX_MULTIPLIER.
// Trash, hazards and escapes reset the streak.
const COMBO_CATCHES_PER_LEVEL = 3; // TUNE
const COMBO_MAX_MULTIPLIER    = 3; // TUNE

// Capture impact feedback (ADR-0045): hit-stop + screen shake on big catches,
// chosen by the fish's *base* score (combo multiplier ignored). Highest tier first.
const IMPACT_TIERS = Object.freeze([
  Object.freeze({ minScore: 1000, hitStopFrames: 6, shakeAmplitude: 12, shakeFrames: 24 }), // TUNE
  Object.freeze({ minScore: 300,  hitStopFrames: 3, shakeAmplitude: 6,  shakeFrames: 16 }), // TUNE
]);

// Helm meter (ADR-0047): every big catch (base score >= HELM_MIN_SCORE) lights one
// slot of the ship's wheel; filling all slots grants HELM_BONUS_SECONDS and empties it.
const HELM_SLOTS          = 4;   // TUNE
const HELM_MIN_SCORE      = 100; // TUNE - octopus and up
const HELM_BONUS_SECONDS  = 15;  // TUNE

// Message bottle prizes (ADR-0049): one is picked at random, by weight.
const MESSAGE_BOTTLE_PRIZES = Object.freeze([
  Object.freeze({ kind: 'points', amount: 300, weight: 2 }), // TUNE
  Object.freeze({ kind: 'time',   amount: 10,  weight: 1 }), // TUNE
]);

// Telescope aim guide (ADR-0050)
const TELESCOPE_DURATION_FRAMES = 600; // 10 s at 60 fps - TUNE

// Net power-up (ADR-0062): on the armed cast's hook, every scoreable fish within
// this radius of the hook (px at spriteScale 1) is caught at once.
const NET_RADIUS = 170;   // TUNE

const GAME_NEEDED_SCORE = 2000; // points to win a 120s round - TUNE (see ADR-0043)

// Live-tunable balance values (ADR-0053). Defaults mirror the constants above;
// gameplay code reads these at use time, so the ?tune=1 panel can change them.
// Not frozen on purpose. Never persisted outside ?tune=1.
// Round length in seconds. TimerSystem's default and TUNING both read this, so
// pasting a tuned value here changes normal rounds (ADR-0053).
const ROUND_DURATION_SECONDS = 120;   // TUNE
// Each level after the first raises the goal by this much (ADR-0058).
const GOAL_STEP_PER_LEVEL = 500;      // TUNE
// Depth darkness strength (ADR-0061): 0 = off, 1 = default look.
const DEPTH_DARKNESS = 1;             // TUNE

const TUNING_DEFAULTS = Object.freeze({
  goalScore:         GAME_NEEDED_SCORE,
  goalStep:          GOAL_STEP_PER_LEVEL,
  roundSeconds:      ROUND_DURATION_SECONDS,
  comboPerLevel:     COMBO_CATCHES_PER_LEVEL,
  comboMax:          COMBO_MAX_MULTIPLIER,
  helmSlots:         HELM_SLOTS,
  helmMinScore:      HELM_MIN_SCORE,
  helmBonusSeconds:  HELM_BONUS_SECONDS,
  reelPower:         HOOK_STRUGGLE_REEL_POWER,
  telescopeSeconds:  TELESCOPE_DURATION_FRAMES / 60,
  depthDarkness:     DEPTH_DARKNESS,
});
const TUNING = Object.assign({}, TUNING_DEFAULTS);

// Hook status string constants
const HOOK_STATUS_IDLE             = 'IDLE';
const HOOK_STATUS_CAST             = 'CAST';
const HOOK_STATUS_HOOKED           = 'HOOKED';
const HOOK_STATUS_RETRIEVING_EMPTY = 'RETRIEVING_EMPTY';
const HOOK_STATUS_CAPTURE_LAUNCH   = 'CAPTURE_LAUNCH';

// Capture launch timing - TUNE
const CAPTURE_LAUNCH_DURATION_MS = 400; // ms - total time for the capture-launch arc

const CAPTURE_POOF_COLOR        = 'rgba(255,210,40,1)';  // warm gold starburst ray color
const CAPTURE_LAUNCH_GLOW_COLOR = 'rgba(255,160,0,1)';   // vivid orange silhouette glow
// Enemy type constants
const ENEMY_TYPE_BUTTERFLY_FISH    = 'butterfly_fish';
const ENEMY_TYPE_LION_FISH         = 'lion_fish';
const ENEMY_TYPE_HAMMERHEAD_SHARK  = 'hammerhead_shark';
const ENEMY_TYPE_SWORDFISH         = 'sword_fish';
const ENEMY_TYPE_TUNA              = 'tuna';
const ENEMY_TYPE_CLOWN_FISH        = 'clown_fish';
const ENEMY_TYPE_DISCARDED_BOTTLE  = 'discarded_bottle';
const ENEMY_TYPE_OCTOPUS           = 'octopus';
const ENEMY_TYPE_CRAB              = 'crab';
const ENEMY_TYPE_SHARK             = 'shark';
const ENEMY_TYPE_RED_APPLE         = 'red_apple';
const ENEMY_TYPE_JELLY_FISH        = 'jelly_fish';
const ENEMY_TYPE_WHEEL             = 'wheel';
const ENEMY_TYPE_PUFFER_FISH       = 'puffer_fish';
const ENEMY_TYPE_SHOE              = 'shoe';
const ENEMY_TYPE_FISH_BONE         = 'fish_bone';
const ENEMY_TYPE_CHEST_WITH_JEWELS = 'chest_with_jewels';
const ENEMY_TYPE_CLOCK             = 'clock';
const ENEMY_TYPE_LOBSTER           = 'lobster';
const ENEMY_TYPE_ANGLER_FLISH      = 'angler_flish';
const ENEMY_TYPE_BARRACUDA         = 'barracuda';
const ENEMY_TYPE_SQUID             = 'squid';
const ENEMY_TYPE_MESSAGE_BOTTLE    = 'messageBottle';
const ENEMY_TYPE_TELESCOPE         = 'telescope';
const ENEMY_TYPE_NET               = 'net';

const FISH_RARITY_COMMON    = 'common';
const FISH_RARITY_UNCOMMON  = 'uncommon';
const FISH_RARITY_RARE      = 'rare';
const FISH_RARITY_EPIC      = 'epic';
const FISH_RARITY_LEGENDARY = 'legendary';

const FISH_LANE_SURFACE = 'surface';
const FISH_LANE_UPPER   = 'upper';
const FISH_LANE_MIDDLE  = 'middle';
const FISH_LANE_DEEP    = 'deep';
const FISH_LANE_BOTTOM  = 'bottom';

const FISH_CLASS_BUTTERFLY_FISH   = 'ButterflyFish';
const FISH_CLASS_LION_FISH        = 'LionFish';
const FISH_CLASS_HAMMERHEAD_SHARK = 'HammerHeadShark';
const FISH_CLASS_SWORDFISH        = 'SwordFish';
const FISH_CLASS_TUNA             = 'Tuna';
const FISH_CLASS_CLOWN_FISH       = 'ClownFish';
const FISH_CLASS_DISCARDED_BOTTLE = 'DiscardedBottle';
const FISH_CLASS_OCTOPUS          = 'Octopus';
const FISH_CLASS_CRAB             = 'Crab';
const FISH_CLASS_SHARK            = 'Shark';
const FISH_CLASS_RED_APPLE        = 'RedApple';
const FISH_CLASS_JELLY_FISH       = 'JellyFish';
const FISH_CLASS_WHEEL            = 'Wheel';
const FISH_CLASS_PUFFER_FISH      = 'PufferFish';
const FISH_CLASS_SHOE             = 'Shoe';
const FISH_CLASS_FISH_BONE        = 'FishBone';
const FISH_CLASS_CHEST_WITH_JEWELS = 'ChestWithJewels';
const FISH_CLASS_CLOCK            = 'Clock';
const FISH_CLASS_LOBSTER          = 'Lobster';
const FISH_CLASS_ANGLER_FLISH     = 'AnglerFlish';
const FISH_CLASS_BARRACUDA        = 'Barracuda';
const FISH_CLASS_SQUID            = 'Squid';
const FISH_CLASS_MESSAGE_BOTTLE   = 'MessageBottle';
const FISH_CLASS_TELESCOPE        = 'Telescope';
const FISH_CLASS_NET              = 'Net';
const CLOCK_TIME_BONUS_SECONDS    = 10;

const FISH_TRAFFIC_DIRECTION_RIGHT = 1;
const FISH_TRAFFIC_DIRECTION_LEFT  = -1;
const FISH_TRAFFIC_DEFAULT_PRESEED_PER_LANE = 2;
const FISH_TRAFFIC_SEED_X_MIN_FACTOR = 0.2;
const FISH_TRAFFIC_SEED_X_RANGE_FACTOR = 0.6;
const FISH_TRAFFIC_MIN_TIMER_JITTER = 1;
const FISH_TRAFFIC_COOLDOWN_READY = 0;
const FISH_TRAFFIC_QUEUE_START_INDEX = 0;
const FISH_TRAFFIC_TIMER_TICK = 1;
const FISH_TRAFFIC_LAST_INDEX_OFFSET = 1;
const FISH_TRAFFIC_WEIGHT_THRESHOLD = 0;
const FISH_TRAFFIC_MAX_ACTIVE_ONE = 1;
const MOBILE_SHORT_EDGE_MAX = 820;

const FISH_SCHOOL_CHANCE          = 0.30;
const FISH_SCHOOL_SIZE_MIN        = 2;
const FISH_SCHOOL_SIZE_MAX        = 3;
const FISH_SCHOOL_X_SPACING_FACTOR = 0.35;
const FISH_SCHOOL_Y_JITTER_FACTOR  = 0.6;
const FISH_SCHOOL_SPEED_JITTER     = 0.12;

const FISH_LANES = {
  [FISH_LANE_SURFACE]: { yMin: 0.34, yMax: 0.44, direction: FISH_TRAFFIC_DIRECTION_RIGHT, spawnInterval: 90 },
  [FISH_LANE_UPPER]:   { yMin: 0.44, yMax: 0.56, direction: FISH_TRAFFIC_DIRECTION_LEFT,  spawnInterval: 120 },
  [FISH_LANE_MIDDLE]:  { yMin: 0.56, yMax: 0.68, direction: FISH_TRAFFIC_DIRECTION_RIGHT, spawnInterval: 150 },
  [FISH_LANE_DEEP]:    { yMin: 0.68, yMax: 0.82, direction: FISH_TRAFFIC_DIRECTION_LEFT,  spawnInterval: 210 },
  [FISH_LANE_BOTTOM]:  { yMin: 0.82, yMax: 0.95, direction: FISH_TRAFFIC_DIRECTION_RIGHT, spawnInterval: 270 },
};

// Single source of truth for all per-species data (gameplay + render geometry).
// EnemyFactory reads domId/display*/frame*/maxFrame*/dieFrame*/maxFrames to build specs.
// FishSpawner reads id/lanes/rarity/score/strength/escapeRate/speed*/spawnWeight/spawnFrequency/trafficOffsetY.
const FISH_DEFINITIONS = [
  {
    id: ENEMY_TYPE_CLOWN_FISH,
    className: FISH_CLASS_CLOWN_FISH,
    domId: 'clown_fish_sprite',
    displayH: 114,  displayW: 107,
    frameH: 321,    frameW: 342,
    maxFrameX: 10,  maxFrameY: 1,
    dieFrameX: 0,   dieFrameY: 1,
    rarity: FISH_RARITY_COMMON,
    lanes: [FISH_LANE_SURFACE, FISH_LANE_UPPER, FISH_LANE_MIDDLE],
    score: 5,
    strength: 5,
    escapeRate: 1.2,
    speedMin: 1.2,
    speedMax: CLOWN_FISH_DRIFT_SPEED,
    spawnWeight: 10,
    spawnFrequency: 80,
    schoolable: true,
    captureRotation: 80,
    captureOffsetX: 0,
    captureOffsetY: 0,
    struggleSpeed: 0.15,
    struggleRotationAmplitude: 8,
    struggleOffsetAmplitude: 3,
  },
  {
    id: ENEMY_TYPE_JELLY_FISH,
    className: FISH_CLASS_JELLY_FISH,
    domId: 'jelly_fish_sprite',
    displayH: 106,  displayW: 80,
    frameH: 294,    frameW: 221,
    maxFrameX: 10,  maxFrameY: 1,
    dieFrameX: 0,   dieFrameY: 1,
    rarity: FISH_RARITY_COMMON,
    lanes: [FISH_LANE_SURFACE, FISH_LANE_UPPER, FISH_LANE_MIDDLE],
    score: -25,
    strength: 5,
    escapeRate: 1.0,
    speedMin: 0.5,
    speedMax: JELLY_FISH_DRIFT_SPEED,
    spawnWeight: 3,
    spawnFrequency: 750,
    schoolable: true,
    captureRotation: 75,
    captureOffsetX: 0,
    captureOffsetY: 0,
    struggleSpeed: 0.12,
    struggleRotationAmplitude: 6,
    struggleOffsetAmplitude: 2,
  },
  {
    id: ENEMY_TYPE_BUTTERFLY_FISH,
    className: FISH_CLASS_BUTTERFLY_FISH,
    domId: 'butterfly_fish_sprite',
    displayH: 82,  displayW: 100,
    frameH: 82,    frameW: 100,
    maxFrameX: 10, maxFrameY: 1,
    dieFrameX: 0,  dieFrameY: 0,   // die frame on swim row (no separate die row)
    rarity: FISH_RARITY_COMMON,
    lanes: [FISH_LANE_SURFACE, FISH_LANE_UPPER, FISH_LANE_MIDDLE],
    score: 10,
    strength: 5,
    escapeRate: 1.5,
    speedMin: 1.2,
    speedMax: DRIFT_SPEED_DEFAULT,
    spawnWeight: 8,
    spawnFrequency: 95,
    schoolable: true,
    captureRotation: 75,
    captureOffsetX: 0,
    captureOffsetY: 0,
    struggleSpeed: 0.15,
    struggleRotationAmplitude: 8,
    struggleOffsetAmplitude: 3,
  },
  {
    id: ENEMY_TYPE_RED_APPLE,
    className: FISH_CLASS_RED_APPLE,
    domId: 'red_apple_sprite',
    displayH: 60,  displayW: 35,
    maxFrames: 1,
    rarity: FISH_RARITY_COMMON,
    lanes: [FISH_LANE_SURFACE, FISH_LANE_BOTTOM],
    score: -5,
    strength: 0,
    escapeRate: 0,
    speedMin: 0.4,
    speedMax: DRIFT_SPEED_SLOW,
    spawnWeight: 2,
    spawnFrequency: 900,
    captureRotation: 0,
    captureOffsetX: 0,
    captureOffsetY: 0,
  },
  {
    id: ENEMY_TYPE_DISCARDED_BOTTLE,
    className: FISH_CLASS_DISCARDED_BOTTLE,
    domId: 'bottle_1_sprite',
    displayH: 92,  displayW: 76,
    maxFrames: 10,
    rarity: FISH_RARITY_COMMON,
    lanes: [FISH_LANE_SURFACE, FISH_LANE_UPPER, FISH_LANE_MIDDLE, FISH_LANE_BOTTOM],
    score: -5,
    strength: 0,
    escapeRate: 0,
    speedMin: 0.4,
    speedMax: DRIFT_SPEED_SLOW,
    spawnWeight: 2,
    spawnFrequency: 1200,
    captureRotation: 0,
    captureOffsetX: 0,
    captureOffsetY: 0,
  },
  {
    id: ENEMY_TYPE_FISH_BONE,
    className: FISH_CLASS_FISH_BONE,
    domId: 'fish_bone_sprite',
    displayH: 40,  displayW: 100,
    maxFrames: 2,
    rarity: FISH_RARITY_COMMON,
    lanes: [FISH_LANE_SURFACE, FISH_LANE_UPPER],
    score: -5,
    strength: 0,
    escapeRate: 0,
    speedMin: 0.4,
    speedMax: DRIFT_SPEED_SLOW,
    spawnWeight: 2,
    spawnFrequency: 800,
    captureRotation: 0,
    captureOffsetX: 0,
    captureOffsetY: 0,
  },
  {
    id: ENEMY_TYPE_WHEEL,
    className: FISH_CLASS_WHEEL,
    domId: 'wheel_sprite',
    displayH: 76,  displayW: 84,
    maxFrames: 1,
    rarity: FISH_RARITY_COMMON,
    lanes: [FISH_LANE_SURFACE],
    score: -5,
    strength: 0,
    escapeRate: 0,
    speedMin: 0.4,
    speedMax: DRIFT_SPEED_SLOW,
    spawnWeight: 2,
    spawnFrequency: 800,
    captureRotation: 0,
    captureOffsetX: 0,
    captureOffsetY: 0,
  },
  {
    id: ENEMY_TYPE_SHOE,
    className: FISH_CLASS_SHOE,
    domId: 'shoe_sprite',
    displayH: 55,  displayW: 84,
    maxFrames: 1,
    rarity: FISH_RARITY_COMMON,
    lanes: [FISH_LANE_SURFACE, FISH_LANE_BOTTOM],
    score: -5,
    strength: 0,
    escapeRate: 0,
    speedMin: 0.4,
    speedMax: DRIFT_SPEED_SLOW,
    spawnWeight: 2,
    spawnFrequency: 800,
    captureRotation: 0,
    captureOffsetX: 0,
    captureOffsetY: 0,
  },
  {
    id: ENEMY_TYPE_CLOCK,
    className: FISH_CLASS_CLOCK,
    domId: 'clock_sprite',
    displayH: 85,  displayW: 110,
    maxFrames: 1,
    rarity: FISH_RARITY_UNCOMMON,
    lanes: [FISH_LANE_SURFACE],
    score: 50,
    strength: 0,
    escapeRate: 0,
    speedMin: 0.4,
    speedMax: DRIFT_SPEED_SLOW,
    spawnWeight: 2,
    spawnFrequency: 1200,
    bubble: true,   // ADR-0062: time bonus floats in a bubble
    captureRotation: 0,
    captureOffsetX: 0,
    captureOffsetY: 0,
  },
  {
    // Mystery pickup (ADR-0049): base score 0 so combo/helm/coins/shake ignore it;
    // MessageBottleReward grants a random prize on capture. Label shows "?".
    id: ENEMY_TYPE_MESSAGE_BOTTLE,
    className: FISH_CLASS_MESSAGE_BOTTLE,
    domId: 'message_bottle_sprite',
    displayH: 72,  displayW: 72,
    maxFrames: 1,
    rarity: FISH_RARITY_RARE,
    lanes: [FISH_LANE_SURFACE, FISH_LANE_UPPER],
    score: 0,
    mystery: true,
    bubble: true,   // ADR-0062: pickups float in bubbles
    strength: 0,
    escapeRate: 0,
    speedMin: 0.4,
    speedMax: DRIFT_SPEED_SLOW,
    spawnWeight: 1,
    spawnFrequency: 1500,
    maxActive: FISH_TRAFFIC_MAX_ACTIVE_ONE,
    captureRotation: 0,
    captureOffsetX: 0,
    captureOffsetY: 0,
  },
  {
    // Power-up (ADR-0050): base score 0 (neutral like the bottle); catching it
    // turns on the aim guide for TELESCOPE_DURATION_FRAMES. Label shows "AIM".
    id: ENEMY_TYPE_TELESCOPE,
    className: FISH_CLASS_TELESCOPE,
    domId: 'telescope_sprite',
    displayH: 72,  displayW: 72,
    maxFrames: 1,
    rarity: FISH_RARITY_RARE,
    lanes: [FISH_LANE_SURFACE],
    score: 0,
    label: 'AIM',
    bubble: true,
    strength: 0,
    escapeRate: 0,
    speedMin: 0.4,
    speedMax: DRIFT_SPEED_SLOW,
    spawnWeight: 1,
    spawnFrequency: 1800,
    maxActive: FISH_TRAFFIC_MAX_ACTIVE_ONE,
    captureRotation: 0,
    captureOffsetX: 0,
    captureOffsetY: 0,
  },
  {
    // Power-up (ADR-0062): arms the net for the next hook; neutral 0 score.
    id: ENEMY_TYPE_NET,
    className: FISH_CLASS_NET,
    domId: 'net_sprite',
    displayH: 72,  displayW: 72,
    maxFrames: 1,
    rarity: FISH_RARITY_RARE,
    lanes: [FISH_LANE_UPPER, FISH_LANE_MIDDLE],
    score: 0,
    label: 'NET',
    bubble: true,
    strength: 0,
    escapeRate: 0,
    speedMin: 0.4,
    speedMax: DRIFT_SPEED_SLOW,
    spawnWeight: 1,
    spawnFrequency: 2100,
    maxActive: FISH_TRAFFIC_MAX_ACTIVE_ONE,
    captureRotation: 0,
    captureOffsetX: 0,
    captureOffsetY: 0,
  },
  {
    id: ENEMY_TYPE_PUFFER_FISH,
    className: FISH_CLASS_PUFFER_FISH,
    domId: 'puffer_fish_sprite',
    displayH: 152,  displayW: 179,
    frameH: 305,    frameW: 358,
    maxFrameX: 10,  maxFrameY: 1,
    dieFrameX: 0,   dieFrameY: 1,
    rarity: FISH_RARITY_UNCOMMON,
    lanes: [FISH_LANE_SURFACE, FISH_LANE_UPPER, FISH_LANE_MIDDLE],
    score: 25,
    strength: 30,
    escapeRate: 2.2,
    speedMin: 1.2,
    speedMax: PUFFER_FISH_DRIFT_SPEED,
    spawnWeight: 4,
    spawnFrequency: 190,
    schoolable: true,
    captureRotation: 75,
    captureOffsetX: 0,
    captureOffsetY: 0,
    struggleSpeed: 0.10,
    struggleRotationAmplitude: 6,
    struggleOffsetAmplitude: 3,
  },
  {
    id: ENEMY_TYPE_CRAB,
    className: FISH_CLASS_CRAB,
    domId: 'crab_sprite',
    displayH: 98,   displayW: 204,
    frameH: 197,    frameW: 408,
    maxFrameX: 10,  maxFrameY: 1,
    dieFrameX: 0,   dieFrameY: 1,
    rarity: FISH_RARITY_UNCOMMON,
    lanes: [FISH_LANE_BOTTOM],
    score: 300,
    strength: 40,
    escapeRate: 2.2,
    speedMin: 3.0,
    speedMax: CRAB_DRIFT_SPEED,
    spawnWeight: 2,
    spawnFrequency: 600,
    maxActive: FISH_TRAFFIC_MAX_ACTIVE_ONE,
    captureRotation: 0,
    captureOffsetX: 0,
    captureOffsetY: 0,
    struggleSpeed: 0.05,
    struggleRotationAmplitude: 4,
    struggleOffsetAmplitude: 2,
  },
  {
    id:        ENEMY_TYPE_LOBSTER,
    className: FISH_CLASS_LOBSTER,
    domId:     'lobster_sprite',
    // Boss size (ADR-0046): the biggest creature in the sea, just above the
    // Hammerhead (600x348 box). Keeps the 808x384 frame aspect ratio.
    displayH:  304,  displayW: 640,
    frameH:    384,  frameW:  808,
    maxFrameX: 6,    maxFrameY: 6,
    dieFrameX: 0,    dieFrameY: 0,
    rarity:         FISH_RARITY_EPIC,
    lanes:          [FISH_LANE_BOTTOM],
    score:          1200,
    strength:       50,
    escapeRate:     2.8,
    speedMin:       3.0,
    speedMax:       LOBSTER_DRIFT_SPEED,
    trafficOffsetY: LOBSTER_TRAFFIC_OFFSET_Y,
    spawnWeight:    1,
    spawnFrequency: 3600,
    maxActive:      FISH_TRAFFIC_MAX_ACTIVE_ONE,
    captureRotation:  0,
    captureOffsetX:   0,
    captureOffsetY:   0,
    struggleSpeed:             0.08,
    struggleRotationAmplitude: 8,
    struggleOffsetAmplitude:   3,
  },
  {
    id:        ENEMY_TYPE_ANGLER_FLISH,
    className: FISH_CLASS_ANGLER_FLISH,
    domId:     'angler_fish_sprite',
    displayH:  115,  displayW: 190,
    frameH:    160,  frameW:  264,
    maxFrameX: 4,    maxFrameY: 1,
    dieFrameX: 0,    dieFrameY: 0,
    rarity:         FISH_RARITY_EPIC,
    lanes:          [FISH_LANE_BOTTOM],
    score:          400,
    strength:       40,
    escapeRate:     2.2,
    speedMin:       5.0,
    speedMax:       ANGLER_FLISH_DRIFT_SPEED,
    spawnWeight:    1,
    spawnFrequency: 1800,
    maxActive:      FISH_TRAFFIC_MAX_ACTIVE_ONE,
    captureRotation: 0,
    captureOffsetX:  0,
    captureOffsetY:  0,
    struggleSpeed:             0.08,
    struggleRotationAmplitude: 8,
    struggleOffsetAmplitude:   3,
  },
  {
    id: ENEMY_TYPE_LION_FISH,
    className: FISH_CLASS_LION_FISH,
    domId: 'lion_fish_sprite',
    displayH: 124,  displayW: 124,
    frameH: 437,    frameW: 452,
    maxFrameX: 10,  maxFrameY: 1,
    dieFrameX: 0,   dieFrameY: 1,
    rarity: FISH_RARITY_UNCOMMON,
    lanes: [FISH_LANE_UPPER, FISH_LANE_MIDDLE, FISH_LANE_DEEP],
    score: 15,
    strength: 15,
    escapeRate: 2.5,
    speedMin: 1.5,
    speedMax: LION_FISH_DRIFT_SPEED,
    spawnWeight: 4,
    spawnFrequency: 220,
    schoolable: true,
    captureRotation: 75,
    captureOffsetX: 0,
    captureOffsetY: 0,
    struggleSpeed: 0.10,
    struggleRotationAmplitude: 10,
    struggleOffsetAmplitude: 4,
  },
  {
    id: ENEMY_TYPE_TUNA,
    className: FISH_CLASS_TUNA,
    domId: 'tuna_sprite',
    displayH: 191,  displayW: 326,
    frameH: 300,    frameW: 512,
    maxFrameX: 8,   maxFrameY: 1,
    dieFrameX: 0,   dieFrameY: 1,
    rarity: FISH_RARITY_UNCOMMON,
    lanes: [FISH_LANE_MIDDLE, FISH_LANE_DEEP],
    score: 250,
    strength: 60,
    escapeRate: 3.0,
    speedMin: 3.0,
    speedMax: TUNA_DRIFT_SPEED,
    spawnWeight: 3,
    spawnFrequency: 260,
    captureRotation: -15,
    captureOffsetX: 0,
    captureOffsetY: 0,
    struggleSpeed: 0.08,
    struggleRotationAmplitude: 12,
    struggleOffsetAmplitude: 5,
  },
  {
    id: ENEMY_TYPE_OCTOPUS,
    className: FISH_CLASS_OCTOPUS,
    domId: 'octopus_sprite',
    displayH: 244.75,  displayW: 198.75,
    frameH: 489.5,     frameW: 397.5,
    maxFrameX: 4,      maxFrameY: 4,
    dieFrameX: 1,      dieFrameY: 1,
    rarity: FISH_RARITY_RARE,
    lanes: [FISH_LANE_DEEP, FISH_LANE_BOTTOM],
    score: 100,
    strength: 20,
    escapeRate: 1.8,
    speedMin: 1.0,
    speedMax: DRIFT_SPEED_DEFAULT,
    spawnWeight: 2,
    spawnFrequency: 360,
    captureRotation: 0,
    captureOffsetX: 0,
    captureOffsetY: 0,
    struggleSpeed: 0.06,
    struggleRotationAmplitude: 5,
    struggleOffsetAmplitude: 2,
  },
  {
    id: ENEMY_TYPE_SWORDFISH,
    className: FISH_CLASS_SWORDFISH,
    domId: 'swordfish_sprite',
    displayH: 187.5,  displayW: 465,
    frameH: 416,      frameW: 1033,
    maxFrameX: 16,    maxFrameY: 1,
    dieFrameX: 0,     dieFrameY: 1,
    rarity: FISH_RARITY_RARE,
    lanes: [FISH_LANE_DEEP, FISH_LANE_BOTTOM],
    score: 150,
    strength: 50,
    escapeRate: 2.0,
    speedMin: 3.5,
    speedMax: SWORDFISH_DRIFT_SPEED,
    spawnWeight: 2,
    spawnFrequency: 390,
    captureRotation: -15,
    captureOffsetX: 0,
    captureOffsetY: 0,
    struggleSpeed: 0.08,
    struggleRotationAmplitude: 14,
    struggleOffsetAmplitude: 6,
  },
  {
    id: ENEMY_TYPE_BARRACUDA,
    className: FISH_CLASS_BARRACUDA,
    domId: 'barracuda_sprite',
    displayH: 90,    displayW: 360,
    frameH: 128,     frameW: 512,
    maxFrameX: 4,    maxFrameY: 1,
    dieFrameX: 0,    dieFrameY: 1,
    rarity: FISH_RARITY_RARE,
    lanes: [FISH_LANE_DEEP],
    score: -100,
    strength: 55,
    escapeRate: 2,
    speedMin: 3.5,
    speedMax: BARRACUDA_DRIFT_SPEED,
    spawnWeight: 2,
    spawnFrequency: 390,
    captureRotation: -15,
    captureOffsetX: 0,
    captureOffsetY: 0,
    struggleSpeed: 0.08,
    struggleRotationAmplitude: 14,
    struggleOffsetAmplitude: 6,
  },
  {
    id: ENEMY_TYPE_SHARK,
    className: FISH_CLASS_SHARK,
    domId: 'shark_sprite',
    displayH: 256,  displayW: 530,
    frameH: 512,    frameW: 1060,
    maxFrameX: 10,  maxFrameY: 1,
    dieFrameX: 0,   dieFrameY: 1,
    rarity: FISH_RARITY_EPIC,
    lanes: [FISH_LANE_BOTTOM],
    score: 500,
    strength: 60,
    escapeRate: 2.0,
    speedMin: 3.0,
    speedMax: SHARK_DRIFT_SPEED,
    spawnWeight: 1,
    spawnFrequency: 600,
    captureRotation: -15,
    captureOffsetX: 0,
    captureOffsetY: 0,
    struggleSpeed: 0.06,
    struggleRotationAmplitude: 12,
    struggleOffsetAmplitude: 5,
  },
  {
    id: ENEMY_TYPE_HAMMERHEAD_SHARK,
    className: FISH_CLASS_HAMMERHEAD_SHARK,
    domId: 'hammerhead_shark_sprite',
    displayH: 348,  displayW: 600,
    frameH: 463,    frameW: 798,
    maxFrameX: 10,  maxFrameY: 1,
    dieFrameX: 0,   dieFrameY: 1,
    rarity: FISH_RARITY_LEGENDARY,
    lanes: [FISH_LANE_BOTTOM],
    score: 700,
    strength: 50,
    escapeRate: 2.0,
    speedMin: 2.8,
    speedMax: HAMMERHEAD_SHARK_DRIFT_SPEED,
    spawnWeight: 0.5,
    spawnFrequency: 900,
    captureRotation: -15,
    captureOffsetX: 0,
    captureOffsetY: 0,
    struggleSpeed: 0.07,
    struggleRotationAmplitude: 12,
    struggleOffsetAmplitude: 5,
  },
  {
    id:        ENEMY_TYPE_CHEST_WITH_JEWELS,
    className: FISH_CLASS_CHEST_WITH_JEWELS,
    domId:     'chest_with_jewels_sprite',
    displayH:  173,  displayW: 258,
    maxFrames: 1,
    rarity:         FISH_RARITY_EPIC,
    lanes:          [FISH_LANE_BOTTOM],
    score:          600,
    strength:       0,
    escapeRate:     0,
    speedMin:       3.75,
    speedMax:       CHEST_WITH_JEWELS_DRIFT_SPEED,
    spawnWeight:    1,
    spawnFrequency: 1800,
    maxActive:      FISH_TRAFFIC_MAX_ACTIVE_ONE,
    bubble:         true,   // ADR-0062: treasure floats in a bubble
    captureRotation: 0,
    captureOffsetX:  0,
    captureOffsetY:  0,
  },
  {
    id: ENEMY_TYPE_SQUID,
    className: FISH_CLASS_SQUID,
    domId: 'squid_sprite',
    displayH: 58,    displayW: 240,
    frameH: 222,     frameW: 910,
    maxFrameX: 3,    maxFrameY: 1,
    dieFrameX: 0,    dieFrameY: 1,
    rarity: FISH_RARITY_RARE,
    lanes: [FISH_LANE_DEEP],
    score: 50,
    strength: 2,
    escapeRate: 1.0,
    speedMin: 5.0,
    speedMax: SQUID_DRIFT_SPEED,
    spawnWeight: 2,
    spawnFrequency: 390,
    captureRotation: -15,
    captureOffsetX: 0,
    captureOffsetY: 0,
    struggleSpeed: 0.06,
    struggleRotationAmplitude: 8,
    struggleOffsetAmplitude: 3,
  },
];


const FISH_SCORE_MAP = Object.freeze(
  FISH_DEFINITIONS.reduce((scores, def) => {
    scores[def.className] = def.score;
    return scores;
  }, {})
);

// Boss entrance (ADR-0046): spawning one of these species triggers a dimmed-water
// spotlight, a banner and the rare-fish sting. Frames at 60 fps.
const BOSS_ENEMY_TYPES           = Object.freeze([ENEMY_TYPE_LOBSTER]);
const BOSS_ANNOUNCE_FRAMES       = 180; // total length (3 s) - TUNE
const BOSS_ANNOUNCE_FADE_IN      = 20;  // TUNE
const BOSS_ANNOUNCE_FADE_OUT     = 40;  // TUNE
const BOSS_ANNOUNCE_DIM_ALPHA    = 0.45; // darkness outside the spotlight - TUNE
const BOSS_ANNOUNCE_TITLE        = 'THE KING LOBSTER APPROACHES';

const ENEMY_ESCAPE_SPEED_MULTIPLIER = 3;  // sprint speed after breaking free - TUNE

// Enemy / capture status string constants
const ENEMY_STATUS_CAPTURED = 'CAPTURED';

const BUBBLE_DIE_DURATION      = 30;   // frames for ring explosion (~0.5 s at 60 fps)
const BUBBLE_DIE_THRESHOLD_Y   = 380;  // px - y at which bubble starts dying (~80 px below water surface)
const BUBBLE_BATCH_SIZE        = 15;   // bubbles spawned per batch
const BUBBLE_SPEED_Y           = 0.5;  // px/frame - rise speed
const BUBBLE_SIZE_MIN          = 16;   // px - minimum bubble diameter
const BUBBLE_SIZE_MAX          = 64;   // px - maximum bubble diameter
const BUBBLE_SPAWN_X_MIN       = 200;  // px - minimum x spawn position
const BUBBLE_RING_COUNT        = 3;    // number of expanding rings in death animation
const BUBBLE_RING_STAGGER      = 0.15; // fractional delay between successive rings (0-1)

const GAMEPLAY_PROFILE_DESKTOP = Object.freeze({
  name: 'desktop',
  isMobile: false,
  preseedPerLane: FISH_TRAFFIC_DEFAULT_PRESEED_PER_LANE,
  spawnIntervalMultiplier: 1,
  densityMultiplier: 1,
  spriteScale: 1,
  playerScale: 1,
  hudScale: 1,
  playerYOffset: 0,
  bubbleSizeScale: 1,
  bubbleDieThresholdFactor: null,
  waterSurfaceFactor: null,
  bubbleBatchSize: BUBBLE_BATCH_SIZE,
  maxActiveTraffic: Infinity,
  maxActiveLargeFish: Infinity,
  speciesCooldownMultipliers: Object.freeze({}),
  guaranteedSpeciesIntervals: Object.freeze({ [ENEMY_TYPE_LOBSTER]: 3600, [ENEMY_TYPE_CHEST_WITH_JEWELS]: 1800, [ENEMY_TYPE_ANGLER_FLISH]: 1800 }),
  guaranteedSpeciesInitialOffsets: Object.freeze({ [ENEMY_TYPE_LOBSTER]: 1800, [ENEMY_TYPE_CHEST_WITH_JEWELS]: 900, [ENEMY_TYPE_ANGLER_FLISH]: 1800 }),
});

const GAMEPLAY_PROFILE_MOBILE = Object.freeze({
  name: 'mobile',
  isMobile: true,
  preseedPerLane: 1,
  spawnIntervalMultiplier: 1.55,
  densityMultiplier: 0.72,
  spriteScale: 0.48,
  playerScale: 0.62,
  hudScale: 0.42,
  playerYOffset: -44,
  playerYOffsetShortEdgeBase: 390,
  playerYOffsetShortEdgeSlope: 0.24,
  playerYOffsetMax: 112,
  bubbleSizeScale: 0.45,
  bubbleDieThresholdFactor: 0.42,
  waterSurfaceFactor: 0.28,
  bubbleBatchSize: Math.max(1, Math.floor(BUBBLE_BATCH_SIZE * 0.35)),
  maxActiveTraffic: 8,
  maxActiveLargeFish: 3,
  speciesCooldownMultipliers: Object.freeze({
    [ENEMY_TYPE_CRAB]: 0.35,
    [ENEMY_TYPE_HAMMERHEAD_SHARK]: 0.60,
    [ENEMY_TYPE_SHARK]: 0.60,
  }),
  guaranteedSpeciesIntervals: Object.freeze({
    [ENEMY_TYPE_CRAB]: 600,
    [ENEMY_TYPE_HAMMERHEAD_SHARK]: 1200,
    [ENEMY_TYPE_SHARK]: 1200,
    [ENEMY_TYPE_LOBSTER]: 3600,
    [ENEMY_TYPE_CHEST_WITH_JEWELS]: 1800,
    [ENEMY_TYPE_ANGLER_FLISH]: 1800,
  }),
  guaranteedSpeciesInitialOffsets: Object.freeze({
    [ENEMY_TYPE_CRAB]: 600,
    [ENEMY_TYPE_HAMMERHEAD_SHARK]: 300,
    [ENEMY_TYPE_SHARK]: 900,
    [ENEMY_TYPE_LOBSTER]: 1800,
    [ENEMY_TYPE_CHEST_WITH_JEWELS]: 900,
    [ENEMY_TYPE_ANGLER_FLISH]: 1800,
  }),
});

// ADR-0063: phone held upright. Same tuning as landscape mobile, plus the boat
// rides on the waterline (a fraction of the tall canvas) and the tension bar
// moves under the top HUD row so it doesn't cover the timer.
const GAMEPLAY_PROFILE_MOBILE_PORTRAIT = Object.freeze({
  ...GAMEPLAY_PROFILE_MOBILE,
  name: 'mobile-portrait',
  isPortrait: true,
  playerWaterlineFactor: 0.30,   // hull bottom at 30% of the screen height
  reelBarTop: 84,
  reelBarScale: 0.8,
  bubbleDieThresholdFactor: 0.30,  // bubbles pop at the (higher) waterline
  // ADR-0064: the sea keeps the landscape 16:9 shape; the screen is a window
  // that follows the boat. A wider sea needs more fish to keep the window busy.
  worldAspect: 16 / 9,
  preseedPerLane: 2,
  spawnIntervalMultiplier: 0.8,
  maxActiveTraffic: 16,
  maxActiveLargeFish: 5,
});

// Player state string constants
const PLAYER_STATE_IDLE     = 'IDLE';
const PLAYER_STATE_MOVING_R = 'MOVING_R';
const PLAYER_STATE_MOVING_L = 'MOVING_L';
const PLAYER_STATE_CAST     = 'CAST';
const PLAYER_STATE_REEL     = 'REEL';

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    KEY_ARROW_UP, KEY_ARROW_DOWN, KEY_ARROW_LEFT, KEY_ARROW_RIGHT, KEY_SPACE, AllowedKeys,
    ANIM_BOB_AMPLITUDE, ANIM_BOB_SPEED, ANIM_MAX_TILT_ANGLE, ANIM_STAGGER_SLOW,
    DRIFT_SPEED_SLOW, DRIFT_SPEED_DEFAULT,
    HOOK_PIVOT_X_OFFSET, HOOK_PIVOT_Y_FACTOR, HOOK_CAST_PIVOT_X_OFFSET, HOOK_CAST_PIVOT_Y_FACTOR,
    HOOK_REST_LENGTH, HOOK_MAX_SWING_ANGLE, HOOK_SWING_SPEED, HOOK_CAST_SPEED,
    HOOK_REEL_SPEED, HOOK_CATCH_REEL_SPEED, HOOK_MAX_DEPTH_FACTOR,
    WATER_SURFACE_Y,
    CRAB_DRIFT_SPEED, CRAB_SEABED_FACTOR, OCTOPUS_SPAWN_Y_FACTOR,
    LOBSTER_DRIFT_SPEED, LOBSTER_TRAFFIC_OFFSET_Y, CHEST_WITH_JEWELS_DRIFT_SPEED,
    ANGLER_FLISH_DRIFT_SPEED,
    PREMIUM_PULSE_SPEED,
    PREMIUM_GLINT_COLOR_CORE, PREMIUM_GLINT_COLOR_EDGE,
    PREMIUM_GLINT_RADIUS_FACTOR, PREMIUM_GLINT_ALPHA_MIN, PREMIUM_GLINT_ALPHA_MAX,
    PREMIUM_SPARKLE_COLOR, PREMIUM_SPARKLE_SIZE_FACTOR, PREMIUM_SPARKLE_MAX_RADIUS,
    PREMIUM_SPARKLE_PERIOD, PREMIUM_SPARKLE_DUTY, PREMIUM_SPARKLE_ANCHORS,
    LION_FISH_DRIFT_SPEED, HAMMERHEAD_SHARK_DRIFT_SPEED, SHARK_DRIFT_SPEED,
    SWORDFISH_DRIFT_SPEED, BARRACUDA_DRIFT_SPEED, SQUID_DRIFT_SPEED, TUNA_DRIFT_SPEED, CLOWN_FISH_DRIFT_SPEED,
    JELLY_FISH_DRIFT_SPEED, PUFFER_FISH_DRIFT_SPEED,
    PLAYER_ANIM_STAGGER, PLAYER_CATCH_MAX_FRAME_X, PLAYER_CATCH_MAX_FRAME_Y,
    PARALLAX_GAME_SPEED,
    CAPTURE_GLOW_SPEED, CAPTURE_ESCAPE_PARTICLES,
    HOOK_STRUGGLE_REEL_POWER, HOOK_STRUGGLE_MAX_ESCAPE, HOOK_REEL_DISTANCE_PER_PRESS, STRUGGLE_DANGER_FACTOR, STRUGGLE_DANGER_SPEED_FACTOR,
    HOOK_STATUS_IDLE, HOOK_STATUS_CAST, HOOK_STATUS_HOOKED, HOOK_STATUS_RETRIEVING_EMPTY, HOOK_STATUS_CAPTURE_LAUNCH,
    CAPTURE_LAUNCH_DURATION_MS, CAPTURE_POOF_COLOR, CAPTURE_LAUNCH_GLOW_COLOR,
    ENEMY_TYPE_BUTTERFLY_FISH, ENEMY_TYPE_LION_FISH, ENEMY_TYPE_HAMMERHEAD_SHARK, ENEMY_TYPE_SWORDFISH, ENEMY_TYPE_TUNA, ENEMY_TYPE_CLOWN_FISH, ENEMY_TYPE_DISCARDED_BOTTLE, ENEMY_TYPE_OCTOPUS, ENEMY_TYPE_CRAB, ENEMY_TYPE_SHARK, ENEMY_TYPE_RED_APPLE, ENEMY_TYPE_JELLY_FISH, ENEMY_TYPE_WHEEL, ENEMY_TYPE_PUFFER_FISH, ENEMY_TYPE_SHOE, ENEMY_TYPE_FISH_BONE, ENEMY_TYPE_CHEST_WITH_JEWELS, ENEMY_TYPE_CLOCK, ENEMY_TYPE_LOBSTER, ENEMY_TYPE_ANGLER_FLISH, ENEMY_TYPE_BARRACUDA, ENEMY_TYPE_SQUID, ENEMY_TYPE_MESSAGE_BOTTLE, ENEMY_TYPE_TELESCOPE, ENEMY_TYPE_NET,
    FISH_RARITY_COMMON, FISH_RARITY_UNCOMMON, FISH_RARITY_RARE, FISH_RARITY_EPIC, FISH_RARITY_LEGENDARY,
    FISH_LANE_SURFACE, FISH_LANE_UPPER, FISH_LANE_MIDDLE, FISH_LANE_DEEP, FISH_LANE_BOTTOM,
    FISH_CLASS_BUTTERFLY_FISH, FISH_CLASS_LION_FISH, FISH_CLASS_HAMMERHEAD_SHARK,
    FISH_CLASS_SWORDFISH, FISH_CLASS_TUNA, FISH_CLASS_CLOWN_FISH,
    FISH_CLASS_DISCARDED_BOTTLE, FISH_CLASS_OCTOPUS, FISH_CLASS_CRAB,
    FISH_CLASS_SHARK, FISH_CLASS_RED_APPLE, FISH_CLASS_JELLY_FISH,
    FISH_CLASS_WHEEL, FISH_CLASS_PUFFER_FISH, FISH_CLASS_SHOE, FISH_CLASS_FISH_BONE, FISH_CLASS_CHEST_WITH_JEWELS, FISH_CLASS_CLOCK, FISH_CLASS_LOBSTER, FISH_CLASS_ANGLER_FLISH, FISH_CLASS_BARRACUDA, FISH_CLASS_SQUID, FISH_CLASS_MESSAGE_BOTTLE, FISH_CLASS_TELESCOPE, FISH_CLASS_NET,
    CLOCK_TIME_BONUS_SECONDS,
    FISH_TRAFFIC_DIRECTION_RIGHT, FISH_TRAFFIC_DIRECTION_LEFT,
    FISH_TRAFFIC_DEFAULT_PRESEED_PER_LANE, FISH_TRAFFIC_SEED_X_MIN_FACTOR,
    FISH_TRAFFIC_SEED_X_RANGE_FACTOR, FISH_TRAFFIC_MIN_TIMER_JITTER,
    FISH_TRAFFIC_COOLDOWN_READY, FISH_TRAFFIC_QUEUE_START_INDEX,
    FISH_TRAFFIC_TIMER_TICK, FISH_TRAFFIC_LAST_INDEX_OFFSET,
    FISH_TRAFFIC_WEIGHT_THRESHOLD, FISH_TRAFFIC_MAX_ACTIVE_ONE,
    FISH_SCHOOL_CHANCE, FISH_SCHOOL_SIZE_MIN, FISH_SCHOOL_SIZE_MAX,
    FISH_SCHOOL_X_SPACING_FACTOR, FISH_SCHOOL_Y_JITTER_FACTOR, FISH_SCHOOL_SPEED_JITTER,
    MOBILE_SHORT_EDGE_MAX, GAMEPLAY_PROFILE_DESKTOP, GAMEPLAY_PROFILE_MOBILE, GAMEPLAY_PROFILE_MOBILE_PORTRAIT,
    FISH_LANES, FISH_DEFINITIONS, FISH_SCORE_MAP,
    ENEMY_ESCAPE_SPEED_MULTIPLIER, ENEMY_STATUS_CAPTURED,
    PLAYER_STATE_IDLE, PLAYER_STATE_MOVING_R, PLAYER_STATE_MOVING_L,
    PLAYER_STATE_CAST, PLAYER_STATE_REEL,
    BUBBLE_DIE_DURATION, BUBBLE_DIE_THRESHOLD_Y, BUBBLE_BATCH_SIZE,
    BUBBLE_SPEED_Y, BUBBLE_SIZE_MIN, BUBBLE_SIZE_MAX, BUBBLE_SPAWN_X_MIN,
    BUBBLE_RING_COUNT, BUBBLE_RING_STAGGER,
    EVENT_ENEMY_CAPTURED, EVENT_ENEMY_ESCAPED, EVENT_ENEMY_EVADED,
    EVENT_ENEMY_HOOKED, EVENT_ROD_CASTED, EVENT_REEL_RETRIEVING, EVENT_HOOK_IDLE, EVENT_REEL_POWER_CHANGED, EVENT_TIMER_TIMEUP,
    EVENT_CAST_REQUESTED, EVENT_REEL_TAP, EVENT_REEL_START, EVENT_REEL_STOP, EVENT_TIME_BONUS, EVENT_BOSS_APPEARED, EVENT_HELM_COMPLETED, EVENT_BONUS_POINTS, EVENT_BONUS_TIME, EVENT_COMBO_CHANGED, EVENT_MUTE_CHANGED,
    TOUCH_REEL_STOP_DELAY_MS, TOUCH_DUPLICATE_TAP_GUARD_MS,
    GAME_NEEDED_SCORE,
    COMBO_CATCHES_PER_LEVEL, COMBO_MAX_MULTIPLIER, IMPACT_TIERS,
    BOSS_ENEMY_TYPES, BOSS_ANNOUNCE_FRAMES, BOSS_ANNOUNCE_FADE_IN, BOSS_ANNOUNCE_FADE_OUT,
    BOSS_ANNOUNCE_DIM_ALPHA, BOSS_ANNOUNCE_TITLE,
    HELM_SLOTS, HELM_MIN_SCORE, HELM_BONUS_SECONDS, MESSAGE_BOTTLE_PRIZES, TELESCOPE_DURATION_FRAMES, NET_RADIUS,
    TUNING, TUNING_DEFAULTS, ROUND_DURATION_SECONDS, GOAL_STEP_PER_LEVEL, DEPTH_DARKNESS,
  };
}
