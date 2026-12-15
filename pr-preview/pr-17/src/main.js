if (typeof window !== 'undefined') { window.addEventListener('load', function(){
  const canvas = document.getElementById("canvas1");
  const overlay = document.getElementById("rotate-overlay");
  const touchLeft = document.getElementById("touch-left");
  const touchRight = document.getElementById("touch-right");
  const ctx = canvas.getContext('2d');
  const mobileSystem = new MobileSystem({ window, document, canvas, overlay, navControls: [touchLeft, touchRight] });
  const initialSnapshot = mobileSystem.getSnapshot();
  canvas.width = initialSnapshot.width;
  canvas.height = initialSnapshot.height;
  const inputSystem = initialSnapshot.isMobile
    ? new TouchInputSystem(canvas, { leftControl: touchLeft, rightControl: touchRight })
    : new KeyboardInputSystem(window);
  inputSystem.attach();

  const e2eEnabled = /(?:^|[?&])e2e=1(?:&|$)/.test(window.location.search || '');
  // ADR-0053: ?tune=1 restores saved tuning before the round is built.
  const tuneEnabled = /(?:^|[?&])tune=1(?:&|$)/.test(window.location.search || '');
  if (tuneEnabled && typeof TuningPanel !== 'undefined') TuningPanel.load(window.localStorage);
  const game = new Game(ctx, new Size(canvas.height, canvas.width), {
    inputSystem,
    profile: initialSnapshot.profile,
    waitForStart: !e2eEnabled,   // ADR-0052: title screen; E2E runs start immediately
  });
  mobileSystem.attach(game, inputSystem);
  const e2eHarness = new E2ETestHarness(game, { window });
  e2eHarness.attach();

  function disableAntiAliasing(context) {
    // note: you must factor this into any other context.translate calls in the future
    context.translate(0.5, 0.5);
    context.webkitImageSmoothingEnabled = false;
    context.mozImageSmoothingEnabled = false;
    context.imageSmoothingEnabled = false;
  }

  const loop = new GameLoop(game, { window });

  const restartButton = document.getElementById('restart-button');
  const showRestartButton = () => { restartButton.hidden = false; };
  const handleRestart = () => {
    if (restartButton.hidden || game.isPaused()) return;
    restartButton.hidden = true;
    game.reset();
  };
  const handleRestartKey = (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key !== 'r' && event.key !== 'R') return;
    handleRestart();
  };
  document.addEventListener(EVENT_TIMER_TIMEUP, showRestartButton);
  if (tuneEnabled && typeof TuningPanel !== 'undefined') {
    new TuningPanel({
      document,
      storage: window.localStorage,
      onRestart: () => { restartButton.hidden = true; game.reset(); },
      canRestart: () => !game.isPaused(),          // same rule as the restart button
      onFocus: () => inputSystem.releaseAll(),
    }).mount();
  }
  restartButton.addEventListener('click', handleRestart);
  window.addEventListener('keydown', handleRestartKey);

  // ADR-0056: one mute switch for music + effects, remembered between visits.
  AudioSettings.load(window.localStorage);
  const muteButton = document.getElementById('mute-button');
  const renderMute = () => {
    if (!muteButton) return;
    const muted = AudioSettings.isMuted();
    muteButton.innerHTML = muted ? '&#128263;' : '&#128266;';
    muteButton.setAttribute('aria-pressed', muted ? 'true' : 'false');
    muteButton.setAttribute('aria-label', muted ? 'Unmute sound (M)' : 'Mute sound (M)');
  };
  renderMute();
  if (muteButton) {
    muteButton.addEventListener('click', (e) => { e.stopPropagation(); AudioSettings.toggle(); muteButton.blur(); });
  }
  document.addEventListener(EVENT_MUTE_CHANGED, renderMute);
  const handleMuteKey = (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key !== 'm' && event.key !== 'M') return;
    if (event.target && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName || '')) return;
    AudioSettings.toggle();
  };
  window.addEventListener('keydown', handleMuteKey);

  disableAntiAliasing(ctx)
  const restoreCanvasSettings = () => disableAntiAliasing(ctx);
  window.addEventListener('resize', restoreCanvasSettings);
  window.addEventListener('orientationchange', restoreCanvasSettings);
  window.addEventListener('beforeunload', () => {
    window.removeEventListener('resize', restoreCanvasSettings);
    window.removeEventListener('orientationchange', restoreCanvasSettings);
    document.removeEventListener(EVENT_TIMER_TIMEUP, showRestartButton);
    restartButton.removeEventListener('click', handleRestart);
    window.removeEventListener('keydown', handleRestartKey);
    window.removeEventListener('keydown', handleMuteKey);
    document.removeEventListener('visibilitychange', handleVisibility);
    loop.stop();
    e2eHarness.destroy();
    mobileSystem.destroy();
    game.destroy();
  });
  loop.start();
  // ADR-0051/0052: loaded -> "Tap to play"; the round starts on the player's tap.
  const screen = window.__loadingScreen;
  if (!game.isWaitingToStart()) {
    if (screen) screen.finish(canvas); else canvas.classList.add('is-ready');
  } else if (screen) {
    screen.ready(canvas, () => game.start());
  } else {
    canvas.classList.add('is-ready');
    game.start();
  }

  // Leaving the tab pauses the round behind a "Paused - tap to continue" screen.
  const handleVisibility = () => {
    if (!document.hidden) return;
    if (game.isWaitingToStart() || game.isSuspended() || game.isRoundOver()) return;
    if (!screen) return;   // no screen to resume from: the delta clamp still protects the timer
    game.setSuspended(true);
    screen.showPause(() => game.setSuspended(false));
  };
  document.addEventListener('visibilitychange', handleVisibility);

}); } // end if (typeof window !== 'undefined')
