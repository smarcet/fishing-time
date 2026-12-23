// Player sprite geometry
const PLAYER_SPRITE_H        = 315.6;
const PLAYER_SPRITE_W        = 404.75;
const PLAYER_INIT_X          = 100;
const PLAYER_INIT_Y          = -10;
const CAMERA_FOLLOW_LERP     = 0.12;  // ADR-0064: per-frame easing of the portrait camera
const PLAYER_HULL_FACTOR     = 0.89;  // hull bottom, as a fraction of the boat sprite height (ADR-0063)

// Layer parallax speeds (0.0 = static, named only where non-obvious)
const LAYER_SPEED_CLOUD      = 0.1;
const LAYER_SPEED_OCEAN      = 0.2;

// Game result overlay
const RESULT_OVERLAY         = 'rgba(0,0,0,0.55)';
const RESULT_FONT            = 'bold 96px monospace';
const RESULT_TITLE_PX        = 96;    // scaled by hudScale (min 0.5) - ADR-0057
const RESULT_TITLE_Y         = 0.2;   // fraction of canvas height
const RESULT_SUMMARY_PX      = 30;
const RESULT_SUMMARY_COLOR   = '#ffffff';
const RESULT_RECORD_COLOR    = '#ffd700';
const RESULT_STROKE_W        = 5;
const RESULT_WIN_COLOR       = '#00ff44';
const RESULT_LOSE_COLOR      = '#ff2244';
const RESULT_PULSE_MS        = 500;
const RESULT_GLOW_MIN        = 20;
const RESULT_GLOW_MAX        = 60;

class Game extends GameObject{

  constructor(ctx, size, options = {}) {
    super(ctx, size);
    this._profile = options.profile || GAMEPLAY_PROFILE_DESKTOP;
    this._paused = false;           // MobileSystem: portrait block
    // ADR-0052: two more gates, independent of the orientation pause so a
    // rotation can never start or resume the round behind the title screen.
    this._waitingToStart = options.waitForStart === true;
    this._suspended = false;        // tab hidden -> "Paused" screen
    // ADR-0064: the sea (world) can be wider than the screen (view); a camera
    // follows the boat. Same size and camera 0 everywhere but upright phones.
    this._viewSize = this._size;
    this._cameraX = 0;
    const w = this._size.getWidth();
    const h = this._size.getHeight();
    this._layers = [
      new Layer(document.getElementById('sky'),    w, h, 0.0),
      new Layer(document.getElementById('cloud'),  w, h, LAYER_SPEED_CLOUD),
      new Layer(document.getElementById('ocean'),  w, h, LAYER_SPEED_OCEAN),
      new Layer(document.getElementById('ocean1'), w, h, 0.0),
      new Layer(document.getElementById('ocean2'), w, h, 0.0),
      new Layer(document.getElementById('ground'), w, h, 0.0),
      new Layer(document.getElementById('ground2'),w, h, 0.0),
      new Layer(document.getElementById('ground3'),w, h, 0.0),
    ];
    this._enemyFactory = new EnemyFactory(this._profile);

    this._debug = false;
    this._keys = [];

    this._inputHandler = options.inputSystem || new InputHandler(this);
    this._inputSystem = this._inputHandler;
    this._handleTimeUp = () => this._judgeRound();
    if (typeof document !== 'undefined') {
      document.addEventListener(EVENT_TIMER_TIMEUP, this._handleTimeUp);
    }
    this._audioSystem = new AudioSystem();
    this._soundFx = new SoundFx();   // ADR-0054: lives for the whole session, unlocked on "Tap to play" 
    this._progression = options.progression || new Progression();   // ADR-0058: session-wide
    this._depthShading = new DepthShading();   // ADR-0061
    this._haptics = typeof Haptics !== 'undefined' ? new Haptics() : null;   // ADR-0068
    this._music = new MusicSystem();   // ADR-0056: session-wide, started by "Tap to play" 

    this._initRoundState();
    this._applyProfileScales();
  }

  _initRoundState() {
    this._fishSpawner = new FishSpawner(this, this._ctx, this._enemyFactory, {
      profile: this._profile,
      preseedPerLane: this._profile.preseedPerLane,
    });
    this._player = new Player(this, this._ctx, new Size(PLAYER_SPRITE_H, PLAYER_SPRITE_W), new Point(PLAYER_INIT_X, PLAYER_INIT_Y));
    this._enemies = [];
    this._bubbles = [];
    this._scoreSystem = new ScoreSystem();
    this._roundOutcome = null;
    if (this._progression) this._scoreSystem.setGoal(this._progression.getGoal(), this._progression.getLevel());
    this._fishValueLabels = new FishValueLabels();
    this._impactFeedback = new ImpactFeedback();
    this._bossAnnouncement = new BossAnnouncement();
    this._helmMeter = new HelmMeter();
    this._coinBurst = new CoinBurst();
    this._messageBottleReward = new MessageBottleReward();
    this._telescope = new TelescopePowerUp();
    this._net = new NetPowerUp();          // ADR-0062
    this._pickupBubbles = new PickupBubbles();
    this._offscreen = new OffscreenIndicators();   // ADR-0065
    this._roundStats = new RoundStats({ previousBest: this._scoreSystem.getStartingHighScore() });
    this._reelPowerBar = new ReelPowerBar();
    // HUD: sized to the screen, not the sea (ADR-0064) - matters after a restart in portrait.
    this._timerSystem = new TimerSystem(this._ctx, this._viewSize || this._size, TUNING.roundSeconds);
    this._gameResult = null;
    this._resultElapsed = 0;
  }

  _destroyRoundSubsystems() {
    if (this._player && this._player.getHook && this._player.getHook().destroy) {
      this._player.getHook().destroy();
    }
    if (this._scoreSystem && this._scoreSystem.destroy) this._scoreSystem.destroy();
    if (this._timerSystem && this._timerSystem.destroy) this._timerSystem.destroy();
    if (this._reelPowerBar && this._reelPowerBar.destroy) this._reelPowerBar.destroy();
    if (this._impactFeedback && this._impactFeedback.destroy) this._impactFeedback.destroy();
    if (this._bossAnnouncement && this._bossAnnouncement.destroy) this._bossAnnouncement.destroy();
    if (this._helmMeter && this._helmMeter.destroy) this._helmMeter.destroy();
    if (this._coinBurst && this._coinBurst.destroy) this._coinBurst.destroy();
    if (this._messageBottleReward && this._messageBottleReward.destroy) this._messageBottleReward.destroy();
    if (this._telescope && this._telescope.destroy) this._telescope.destroy();
    if (this._net && this._net.destroy) this._net.destroy();
    if (this._roundStats && this._roundStats.destroy) this._roundStats.destroy();
  }

  reset() {
    this._destroyRoundSubsystems();
    this._paused = false;
    this._initRoundState();
    this._applyProfileScales();
    this._updateCamera(true);   // new boat starts at the left: no long camera glide
    if (this._music && !this._waitingToStart) this._music.start();
  }

  forceGameOverForE2E(result = 'lose') {
    if (this._gameResult !== null || this._paused) return;
    this._gameResult = typeof result === 'string' && result.toLowerCase() === 'win' ? 'win' : 'lose';
    this._resultElapsed = 0;
    if (this._timerSystem && this._timerSystem.forceExpire) this._timerSystem.forceExpire();
    if (typeof document !== 'undefined') {
      document.dispatchEvent(new CustomEvent(EVENT_TIMER_TIMEUP));
    }
  }

  isDebug(){
    return this._debug;
  }

  releaseEnemy(enemy) {
    if (!this._enemies.includes(enemy)) {
      this._enemies.push(enemy);
    }
  }

  update(dt = 0){
    super.update();
    if (this._paused || this._suspended) return;
    if (this._waitingToStart) { this._attractUpdate(dt); return; }   // ADR-0060
    if (this._clearInputOnNextUpdate) {
      this._clearInputOnNextUpdate = false;
      this._clearPendingInput();
    }
    if (this._impactFeedback) {
      this._impactFeedback.update();
      // Hit-stop: freeze the whole world (timer included) for a few frames.
      if (this._impactFeedback.consumeHitStop()) return;
    }
    this._timerSystem.update(dt);
    if (this._haptics) this._haptics.update(dt);
    this._scoreSystem.update();
    if (this._gameResult !== null) { this._resultElapsed += dt; return; }
    this._reelPowerBar.update();
    this._layers.forEach(l => l.update());

    // clear dead bubbles and off-screen escaped fish
    this._bubbles = this._bubbles.filter(b => b.isLive());
    this._enemies.forEach(f => {
      if (f.isOffScreen() && !f.isCaptured() && f._hasEscaped && typeof document !== 'undefined') {
        document.dispatchEvent(new CustomEvent(EVENT_ENEMY_EVADED, { detail: { enemyType: f.constructor.name } }));
      }
    });
    this._enemies = this._enemies.filter(f => !f.isCaptured() && !f.isOffScreen() && !f._netted);
    const spawnedEnemies = this._fishSpawner.update(this._enemies, dt);
    if (spawnedEnemies.length) {
      this._enemies.push(...spawnedEnemies);
      this._announceBosses(spawnedEnemies);
    }
    if (this._bossAnnouncement) this._bossAnnouncement.update();
    if (this._coinBurst) this._coinBurst.update();
    if (this._telescope) this._telescope.update();
    if (this._net) this._net.update();
    if (this._pickupBubbles) this._pickupBubbles.update();
    if (this._offscreen) this._offscreen.update();
    if (this._helmMeter) {
      if (this._player && typeof this._player.getPosition === 'function' && typeof this._player.getSize === 'function') {
        const pos = this._player.getPosition();
        const size = this._player.getSize();
        this._helmMeter.setOccluder({ x: pos.getX() - (this._cameraX || 0), y: pos.getY(), w: size.getWidth(), h: size.getHeight() });
      }
      this._helmMeter.update();
    }
    // ADR-0063: the clock fades under the boat too.
    if (this._timerSystem && typeof this._timerSystem.setOccluder === 'function'
      && this._player && typeof this._player.getPosition === 'function' && typeof this._player.getSize === 'function') {
      const pos = this._player.getPosition();
      const size = this._player.getSize();
      this._timerSystem.setOccluder({ x: pos.getX() - (this._cameraX || 0), y: pos.getY(), w: size.getWidth(), h: size.getHeight() });
    }

    this._updateBubbles();

    this._player.update(dt);
    this._updateCamera();

    this._enemies.forEach(e => {
      e.update();
      if(this.checkCollision(this._player.getHook(), e) && this._player.getHook().isCasting())
      {
        console.log(`collision detected`, e);
        this._hookEnemy(e);
      }
    });

  }

  draw(){
    super.draw();
    this._ctx.filter = 'none';
    const view = this._viewSize || this._size;
    const vw = view.getWidth(), vh = view.getHeight();
    this._ctx.clearRect(0, 0, vw, vh);
    // World layer: shaken on big catches (ADR-0045); HUD below stays steady.
    this._ctx.save();
    this._applyShakeTransform();
    if (this._cameraX) this._ctx.translate(-Math.round(this._cameraX), 0);   // ADR-0064 (0/undefined: no camera)
    this._layers.forEach(l => l.draw(this._ctx));
    const w = this._size.getWidth(), h = this._size.getHeight();
    if (this._depthShading) this._depthShading.drawBackground(this._ctx, w, h);

    this._player.draw();
    this._enemies.forEach(e => e.draw());
    if (this._depthShading) this._depthShading.drawForeground(this._ctx, w, h);
    if (this._pickupBubbles) this._pickupBubbles.draw(this._ctx, this._enemies);
    if (this._fishValueLabels) this._fishValueLabels.draw(this._ctx, this._enemies);
    this._bubbles.forEach(e => e.draw());
    if (this._telescope && this._player) this._telescope.drawGuide(this._ctx, this._player.getHook(), this._enemies);
    if (this._coinBurst) this._coinBurst.draw(this._ctx);
    if (this._net) this._net.drawEffect(this._ctx);
    if (this._bossAnnouncement) {
      this._bossAnnouncement.drawWorldOverlay(this._ctx, this._size.getWidth(), this._size.getHeight());
    }
    this._ctx.restore();
    // HUD: screen space (view size).
    this._scoreSystem.draw(this._ctx, vw);
    if (this._helmMeter) this._helmMeter.draw(this._ctx, vw);
    if (this._telescope) this._telescope.drawHud(this._ctx);
    if (this._net) this._net.drawHud(this._ctx);
    this._reelPowerBar.draw(this._ctx);
    if (this._offscreen) this._offscreen.draw(this._ctx, this._enemies, this._cameraX || 0, vw, vh, this._size.getWidth());
    this._timerSystem.draw();
    if (this._bossAnnouncement && this._gameResult === null) {
      this._bossAnnouncement.drawBanner(this._ctx, vw, vh);
    }
    if (this._gameResult !== null) this._drawGameResult();
  }

  // ADR-0046: tell the boss entrance (and audio) when a boss species spawns.
  _announceBosses(spawnedEnemies) {
    if (typeof document === 'undefined') return;
    spawnedEnemies
      .filter(e => e && BOSS_ENEMY_TYPES.includes(e._trafficType))
      .forEach(enemy => {
        document.dispatchEvent(new CustomEvent(EVENT_BOSS_APPEARED, {
          detail: { enemyType: enemy.constructor.name, enemy },
        }));
      });
  }

  _applyShakeTransform() {
    const fx = this._impactFeedback;
    const amp = fx ? fx.getShakeAmplitude() : 0;
    if (amp <= 0) return;
    const view = this._viewSize || this._size;
    const w = view.getWidth();
    const h = view.getHeight();
    const off = fx.getShakeOffset();
    // Overscan just enough that a full-amplitude offset never exposes the edges.
    const zoom = 1 + (2 * amp) / Math.min(w, h);
    this._ctx.translate(w / 2 + off.x, h / 2 + off.y);
    this._ctx.scale(zoom, zoom);
    this._ctx.translate(-w / 2, -h / 2);
  }

  _drawGameResult() {
    const ctx   = this._ctx;
    const view  = this._viewSize || this._size;
    const w     = view.getWidth();
    const h     = view.getHeight();
    const text  = this._gameResult === 'win' ? 'YOU WIN!' : 'GAME OVER';
    const color = this._gameResult === 'win' ? RESULT_WIN_COLOR : RESULT_LOSE_COLOR;
    const pulse = Math.abs(Math.sin(this._resultElapsed / RESULT_PULSE_MS * Math.PI));
    const hud   = this._profile && this._profile.hudScale ? this._profile.hudScale : 1;
    const s     = Math.max(0.5, hud);
    // ADR-0057: title moves up to make room for the round summary.
    const titleY = h * RESULT_TITLE_Y;
    ctx.save();
    ctx.fillStyle = RESULT_OVERLAY;
    ctx.fillRect(0, 0, w, h);
    ctx.font         = `bold ${Math.round(RESULT_TITLE_PX * s)}px monospace`;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth    = RESULT_STROKE_W;
    ctx.strokeStyle  = 'black';
    ctx.shadowColor  = color;
    ctx.shadowBlur   = RESULT_GLOW_MIN + RESULT_GLOW_MAX * pulse;
    ctx.fillStyle    = color;
    ctx.strokeText(text, w / 2, titleY);
    ctx.fillText(text, w / 2, titleY);
    ctx.restore();
    if (this._roundStats && this._scoreSystem) this._drawRoundSummary(w, h, s, titleY);
  }

  _drawRoundSummary(w, h, s, titleY) {
    const ctx = this._ctx;
    const summary = this._roundStats.summary(this._scoreSystem.getScore());
    const lines = RoundStats.lines(summary);
    const next = this._roundOutcome;
    if (next) {
      lines.push({
        text: next.won ? `Next: Level ${next.nextLevel} · Goal ${next.nextGoal}` : `Retry Level ${next.playedLevel} · Goal ${next.nextGoal}`,
        highlight: next.won,
      });
    }
    const px = Math.round(RESULT_SUMMARY_PX * s);
    const gap = px * 1.45;
    let y = titleY + RESULT_TITLE_PX * s * 0.85;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(2, 4 * s);
    ctx.strokeStyle = 'black';
    lines.forEach(line => {
      ctx.font = `bold ${line.highlight ? Math.round(px * 1.25) : px}px monospace`;
      ctx.fillStyle = line.highlight ? RESULT_RECORD_COLOR : RESULT_SUMMARY_COLOR;
      ctx.strokeText(line.text, w / 2, y);
      ctx.fillText(line.text, w / 2, y);
      y += gap;
    });
    ctx.restore();
  }

  getRoundSummary() {
    return this._roundStats && this._scoreSystem ? this._roundStats.summary(this._scoreSystem.getScore()) : null;
  }

  destroy() {
    if (typeof document !== 'undefined') {
      document.removeEventListener(EVENT_TIMER_TIMEUP, this._handleTimeUp);
    }
    this._destroyRoundSubsystems();
    if (this._inputSystem && this._inputSystem.destroy) {
      this._inputSystem.destroy();
    }
    if (this._audioSystem && this._audioSystem.destroy) this._audioSystem.destroy();
    if (this._soundFx && this._soundFx.destroy) this._soundFx.destroy();
    if (this._music && this._music.destroy) this._music.destroy();
    if (this._haptics && this._haptics.destroy) this._haptics.destroy();
  }

  // Time up: win if the score reaches the current level's goal (ADR-0058).
  _judgeRound() {
    if (this._gameResult !== null) return;
    this._gameResult = this._scoreSystem.getScore() >= this._progression.getGoal() ? 'win' : 'lose';
    this._roundOutcome = this._progression.recordResult(this._gameResult);
    if (this._music) this._music.fadeOut();
    if (this._haptics) this._haptics.stop();
  }

  // Title-screen demo (ADR-0060): the sea lives behind "Tap to play" -- layers,
  // bubbles and fish move and spawn -- but nothing that belongs to the round
  // does: no timer, score, player, hook, collisions, boss or announcements.
  _attractUpdate(dt) {
    this._layers.forEach(l => l.update());
    this._bubbles = this._bubbles.filter(b => b.isLive());
    this._enemies = this._enemies.filter(f => !f.isCaptured() && !f.isOffScreen());
    const spawned = this._fishSpawner.update(this._enemies, dt, { attract: true })
      .filter(e => !BOSS_ENEMY_TYPES.includes(e._trafficType));
    if (spawned.length) this._enemies.push(...spawned);
    this._updateBubbles();
    this._enemies.forEach(e => e.update());
  }

  // The hook caught `e`. An armed net (ADR-0062) also scoops every fish around it.
  _hookEnemy(e, at = null) {
    const hook = this._player.getHook();
    hook.setCatch(e);
    if (this._net && this._net.isArmed()) {
      const hp = at || (hook.getPosition ? hook.getPosition() : e.getPosition());
      return this._net.cast(e, this._enemies, hp.getX(), hp.getY());
    }
    return [];
  }

  _updateBubbles() {
    // add bubbles
    if(!this._bubbles.length) {
      const bubbleBatchSize = this._profile.bubbleBatchSize || BUBBLE_BATCH_SIZE;
      const bubbleSizeScale = this._profile.bubbleSizeScale || 1;
      for (let j = 0; j < bubbleBatchSize; j++) {
        let x = Math.random() * (this._size.getWidth() - BUBBLE_SPAWN_X_MIN) + BUBBLE_SPAWN_X_MIN;
        let h = (Math.random() * (BUBBLE_SIZE_MAX - BUBBLE_SIZE_MIN) + BUBBLE_SIZE_MIN) * bubbleSizeScale;
        this._bubbles.push(
          new Bubble
          (
            this,
            this._ctx,
            new Size(h, h),
            new Point(x, this._size.getHeight()),
            document.getElementById('bubble'),
          )
        );
      }
    }

    this._bubbles.forEach(b => {
      b.update();
      if(b.getPosition().getY() <= this._getBubbleDieThresholdY()){
        b.startDying();
      }
    });
  }

  setPaused(paused) {
    this._paused = paused === true;
  }

  // Title screen dismissed (ADR-0052). Drops any cast/reel input that arrived
  // while waiting (the Space that started the game must not also cast).
  // The start/resume tap is the user gesture browsers require for Web Audio.
  unlockAudio() {
    if (this._soundFx && this._soundFx.unlock) this._soundFx.unlock();
  }

  start() {
    this._waitingToStart = false;
    this.unlockAudio();
    if (this._music) this._music.start();
    this._clearPendingInput();
    // Belt and braces: input handlers may still run after start() for the same
    // key/tap, so drop pending input once more on the first live frame.
    this._clearInputOnNextUpdate = true;
  }

  isWaitingToStart() {
    return this._waitingToStart;
  }

  setSuspended(suspended) {
    this._suspended = suspended === true;
    if (this._suspended && this._music) this._music.pause();
    if (this._suspended && this._haptics) this._haptics.stop();
    if (!this._suspended) {
      this.unlockAudio();
      if (this._music && this._gameResult === null) this._music.resume();
      this._clearPendingInput();
      this._clearInputOnNextUpdate = true;
    }
  }

  isSuspended() {
    return this._suspended;
  }

  isRoundOver() {
    return this._gameResult !== null;
  }

  _clearPendingInput() {
    const hook = this._player && typeof this._player.getHook === 'function' ? this._player.getHook() : null;
    if (hook) {
      hook._castRequested = false;
      hook._reelTapCount = 0;
    }
  }

  isPaused() {
    return this._paused;
  }

  resize(size, profile = this._profile, options = {}) {
    this._profile = profile || this._profile;
    // ADR-0064: an upright phone looks at a 16:9 sea through a narrow window.
    const aspect = this._profile && this._profile.worldAspect;
    const worldW = Number.isFinite(aspect)
      ? Math.max(size.getWidth(), Math.round(size.getHeight() * aspect))
      : size.getWidth();
    this._viewSize = size;
    this._size = worldW === size.getWidth() ? size : new Size(size.getHeight(), worldW);
    const world = this._size;
    this._layers.forEach(layer => {
      if (typeof layer.fitTo === 'function') layer.fitTo(world.getWidth(), world.getHeight());
      else { layer.width = world.getWidth(); layer.height = world.getHeight(); }
    });
    if (this._timerSystem && this._timerSystem.resize) this._timerSystem.resize(size);
    if (this._fishSpawner && this._fishSpawner.setProfile) this._fishSpawner.setProfile(this._profile);
    if (this._enemyFactory && this._enemyFactory.setProfile) this._enemyFactory.setProfile(this._profile);
    this._applyProfileScales();
    this._clampPlayerToBounds();
    if (options.resetTraffic) this._resetTrafficForResize();
    this._updateCamera(true);
  }

  getViewSize() { return this._viewSize || this._size; }
  getCameraX() { return this._cameraX; }

  // ADR-0064: keep the boat near the middle of the window, eased, and never
  // show past the ends of the sea. Popups drawn in screen space follow it.
  _updateCamera(snap = false) {
    const view = this._viewSize || this._size;
    const maxX = Math.max(0, this._size.getWidth() - view.getWidth());
    let target = 0;
    if (maxX > 0 && this._player && typeof this._player.getPosition === 'function') {
      const p = this._player.getPosition();
      const pw = typeof this._player.getSize === 'function' ? this._player.getSize().getWidth() : 0;
      target = Math.min(maxX, Math.max(0, p.getX() + pw / 2 - view.getWidth() / 2));
    }
    const current = this._cameraX || 0;
    this._cameraX = snap ? target : current + (target - current) * CAMERA_FOLLOW_LERP;
    if (Math.abs(target - this._cameraX) < 0.5) this._cameraX = target;
    if (this._scoreSystem && typeof this._scoreSystem.setCameraX === 'function') this._scoreSystem.setCameraX(this._cameraX);
    if (this._helmMeter && typeof this._helmMeter.setCameraX === 'function') this._helmMeter.setCameraX(this._cameraX);
  }

  _applyProfileScales() {
    const playerScale = this._profile && this._profile.playerScale ? this._profile.playerScale : 1;
    const hudScale = this._profile && this._profile.hudScale ? this._profile.hudScale : 1;
    if (this._player && typeof this._player.setDisplayScale === 'function') {
      this._player.setDisplayScale(playerScale);
    }
    if (this._player && typeof this._player.setProfileYOffset === 'function') {
      this._player.setProfileYOffset(this._resolvePlayerYOffset());
    }
    if (this._timerSystem && typeof this._timerSystem.setScale === 'function') {
      this._timerSystem.setScale(hudScale);
    }
    if (this._reelPowerBar && typeof this._reelPowerBar.setLayout === 'function') {
      this._reelPowerBar.setLayout({
        top: this._profile && this._profile.reelBarTop,
        scale: this._profile && this._profile.reelBarScale,
      });
    }
    if (this._scoreSystem && typeof this._scoreSystem.setScale === 'function') {
      this._scoreSystem.setScale(hudScale);
    }
    if (this._fishValueLabels && typeof this._fishValueLabels.setScale === 'function') {
      this._fishValueLabels.setScale(hudScale);
    }
    if (this._bossAnnouncement && typeof this._bossAnnouncement.setScale === 'function') {
      this._bossAnnouncement.setScale(hudScale);
    }
    if (this._helmMeter && typeof this._helmMeter.setScale === 'function') {
      this._helmMeter.setScale(hudScale);
    }
    if (this._net && typeof this._net.setScale === 'function') {
      this._net.setScale(this._profile && this._profile.spriteScale ? this._profile.spriteScale : 1, hudScale);
    }
    if (this._offscreen) this._offscreen.setScale(hudScale);
    if (this._telescope && typeof this._telescope.setScale === 'function') {
      this._telescope.setScale(this._profile && this._profile.spriteScale ? this._profile.spriteScale : 1, hudScale);
    }
    if (this._coinBurst && typeof this._coinBurst.setScale === 'function') {
      this._coinBurst.setScale(this._profile && this._profile.spriteScale ? this._profile.spriteScale : 1);
    }
  }

  _resolvePlayerYOffset() {
    if (!this._profile) return 0;
    // ADR-0063: on a tall screen put the hull on the waterline.
    if (Number.isFinite(this._profile.playerWaterlineFactor) && this._size) {
      const playerScale = this._profile.playerScale || 1;
      const hullBottom = PLAYER_INIT_Y + PLAYER_SPRITE_H * playerScale * PLAYER_HULL_FACTOR;
      return Math.round(this._size.getHeight() * this._profile.playerWaterlineFactor - hullBottom);
    }
    const baseOffset = this._profile.playerYOffset || 0;
    const shortEdgeBase = this._profile.playerYOffsetShortEdgeBase;
    const shortEdgeSlope = this._profile.playerYOffsetShortEdgeSlope;
    const maxOffset = this._profile.playerYOffsetMax;
    if (
      Number.isFinite(shortEdgeBase) &&
      Number.isFinite(shortEdgeSlope)
    ) {
      const shortEdge = Math.min(this._size.getWidth(), this._size.getHeight());
      const responsiveOffset = baseOffset + Math.max(0, shortEdge - shortEdgeBase) * shortEdgeSlope;
      return Math.round(Number.isFinite(maxOffset)
        ? Math.min(maxOffset, responsiveOffset)
        : responsiveOffset);
    }
    return baseOffset;
  }

  _clampPlayerToBounds() {
    if (!this._player || !this._player._position || !this._player.getSize) return;
    const playerWidth = this._player.getSize().getWidth();
    const maxX = Math.max(0, this._size.getWidth() - playerWidth);
    const x = Math.min(maxX, Math.max(0, this._player._position.getX()));
    this._player._position = new Point(x, this._player._position.getY());
  }

  _resetTrafficForResize() {
    this._enemies = this._enemies.filter(enemy => typeof enemy.isCaptured === 'function' && enemy.isCaptured());
    this._bubbles = [];
  }

  _getBubbleDieThresholdY() {
    if (this._profile && this._profile.bubbleDieThresholdFactor) {
      return this._size.getHeight() * this._profile.bubbleDieThresholdFactor;
    }
    return BUBBLE_DIE_THRESHOLD_Y;
  }

  getRuntimeStats() {
    const largeFishIds = new Set(
      FISH_DEFINITIONS
        .filter(def => [FISH_RARITY_RARE, FISH_RARITY_EPIC, FISH_RARITY_LEGENDARY].includes(def.rarity))
        .map(def => def.id)
    );
    const activeLargeFish = this._enemies.filter(
      enemy => enemy._trafficType && largeFishIds.has(enemy._trafficType)
    ).length;
    return {
      profileName: this._profile ? this._profile.name : 'unknown',
      paused: this._paused === true,
      waitingToStart: this._waitingToStart === true,
      suspended: this._suspended === true,
      activeTraffic: this._enemies.length,
      activeLargeFish,
      activeTrafficTypes: this._enemies.map(enemy => enemy._trafficType).filter(Boolean),
      bubbles: this._bubbles.length,
      playerX: this._player && this._player.getPosition ? this._player.getPosition().getX() : undefined,
      playerY: this._player && this._player.getPosition ? this._player.getPosition().getY() : undefined,
      canvasWidth: (this._viewSize || this._size).getWidth(),
      canvasHeight: (this._viewSize || this._size).getHeight(),
      worldWidth: this._size.getWidth(),
      cameraX: this._cameraX,
      maxActiveTraffic: this._profile ? this._profile.maxActiveTraffic : undefined,
      maxActiveLargeFish: this._profile ? this._profile.maxActiveLargeFish : undefined,
      spriteScale: this._profile ? this._profile.spriteScale : undefined,
      playerScale: this._profile ? this._profile.playerScale : undefined,
      hudScale: this._profile ? this._profile.hudScale : undefined,
      playerYOffset: this._profile ? this._profile.playerYOffset : undefined,
      bubbleSizeScale: this._profile ? this._profile.bubbleSizeScale : undefined,
      bubbleDieThresholdY: this._getBubbleDieThresholdY(),
      guaranteedSpeciesIntervals: this._profile ? this._profile.guaranteedSpeciesIntervals : undefined,
      hookStatus: this._player && this._player.getHook ? this._player.getHook().getStatus() : undefined,
      captureTrailParticles: this._player && this._player.getHook ? this._player.getHook().getCaptureTrailCount() : undefined,
    };
  }

  // E2E only (ADR-0062): arm the net and hook the fish with the most scoreable
  // neighbours, through the same _hookEnemy() path the game loop uses.
  forceNetCastForE2E() {
    if (!this._net) return null;
    this._net.arm();
    const centre = f => new Point(f.getPosition().getX() + f.getSize().getWidth() / 2, f.getPosition().getY() + f.getSize().getHeight() / 2);
    let best = null, bestCount = -1;
    this._enemies.forEach(f => {
      if (f.isCaptured() || !(FISH_SCORE_MAP[f.constructor.name] > 0) || BOSS_ENEMY_TYPES.includes(f._trafficType)) return;
      const c = centre(f);
      const n = this._net.pick(f, this._enemies, c.getX(), c.getY()).length;
      if (n > bestCount) { best = f; bestCount = n; }
    });
    if (!best) return null;
    const netted = this._hookEnemy(best, centre(best));
    return { hooked: best.constructor.name, netted: netted.map(f => f.constructor.name) };
  }

  forceHookedFishForE2E(enemyType = ENEMY_TYPE_CLOWN_FISH) {
    const hook = this._player.getHook();
    const enemy = this._enemyFactory.createEnemy(enemyType, this, this._ctx);
    if (!hook || !enemy) {
      return { hooked: false, enemyType: null, runtimeStats: this.getRuntimeStats() };
    }
    hook._ropeLength = Math.max(hook._ropeLength, HOOK_REST_LENGTH + 220);
    hook.setCatch(enemy);
    return {
      hooked: hook.isHooked(),
      enemyType: enemy.constructor.name,
      runtimeStats: this.getRuntimeStats(),
    };
  }

  addKey(key){
    if(this._keys.indexOf(key) === -1)
      this._keys.push(key);
  }

  removeKey(key){
    if(this._keys.indexOf(key) > -1)
      this._keys.splice(this._keys.indexOf(key) , 1);
  }

  hasKey(key){
    if (this._inputSystem && this._inputSystem.hasKey) return this._inputSystem.hasKey(key);
    return this._keys.indexOf(key) > -1;
  }

  checkCollision(obj1, obj2){
    let res = (
        obj1.getPosition().getX() < obj2.getPosition().getX() + obj2.getSize().getWidth() &&
        obj1.getPosition().getX() + obj1.getSize().getWidth() > obj2.getPosition().getX() &&
        obj1.getPosition().getY() < obj2.getPosition().getY() + obj2.getSize().getHeight() &&
        obj1.getPosition().getY() + obj1.getSize().getHeight() > obj2.getPosition().getY()
    );
    return res;
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { Game };
}
