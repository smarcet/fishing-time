'use strict';

const { LoadingScreen } = require('../src/LoadingScreen');

function fakeImg(complete) {
  const listeners = {};
  return {
    complete,
    addEventListener: jest.fn((t, f) => { listeners[t] = f; }),
    fire: (t) => listeners[t] && listeners[t](),
  };
}

function classList() {
  const set = new Set();
  return {
    add: jest.fn(c => set.add(c)),
    remove: jest.fn(c => set.delete(c)),
    contains: c => set.has(c),
  };
}

function fakeDom() {
  const el = (extra = {}) => {
    const listeners = {};
    return {
      textContent: '', style: {}, hidden: false, classList: classList(), listeners,
      addEventListener: jest.fn((t, f) => { listeners[t] = f; }),
      removeEventListener: jest.fn((t, f) => { if (listeners[t] === f) delete listeners[t]; }),
      ...extra,
    };
  };
  const nodes = {
    'loading-screen': el(), 'loading-text': el(), 'loading-bar-fill': el(),
    'start-button': el({ hidden: true }), 'start-hint': el({ hidden: true }),
  };
  const selectors = { '.loading-title': el({ textContent: 'Fishing Time!' }), '.loading-bar': el() };
  return {
    nodes, selectors,
    document: { getElementById: id => nodes[id] || null, querySelector: q => selectors[q] || null },
  };
}

function fakeWindow() {
  const listeners = {};
  return {
    listeners,
    addEventListener: jest.fn((t, f) => { listeners[t] = f; }),
    removeEventListener: jest.fn((t, f) => { if (listeners[t] === f) delete listeners[t]; }),
  };
}

describe('LoadingScreen progress', () => {
  test('counts already-loaded images and updates the text and bar', () => {
    const { nodes, document } = fakeDom();
    const ls = new LoadingScreen({ document, images: [fakeImg(true), fakeImg(false), fakeImg(false), fakeImg(true)] }).track();
    expect(ls.getProgress()).toBe(0.5);
    expect(nodes['loading-text'].textContent).toBe('Loading... 50%');
    expect(nodes['loading-bar-fill'].style.width).toBe('50%');
  });

  test('load and error events both advance the bar', () => {
    const { nodes, document } = fakeDom();
    const a = fakeImg(false), b = fakeImg(false);
    const ls = new LoadingScreen({ document, images: [a, b] }).track();
    a.fire('load');
    expect(nodes['loading-text'].textContent).toBe('Loading... 50%');
    b.fire('error');
    expect(ls.getProgress()).toBe(1);
    expect(nodes['loading-text'].textContent).toBe('Loading... 100%');
  });

  test('no images means done', () => {
    const { document } = fakeDom();
    expect(new LoadingScreen({ document, images: [] }).track().getProgress()).toBe(1);
  });
});

describe('LoadingScreen finish', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('reveals the canvas, fades the screen and then removes it', () => {
    const { nodes, document } = fakeDom();
    const canvas = { classList: classList() };
    new LoadingScreen({ document, images: [], window: fakeWindow() }).track().finish(canvas);
    expect(canvas.classList.add).toHaveBeenCalledWith('is-ready');
    expect(nodes['loading-screen'].classList.contains('is-done')).toBe(true);
    jest.advanceTimersByTime(700);
    expect(nodes['loading-screen'].hidden).toBe(true);
  });

  test('ignores progress once finished', () => {
    const { nodes, document } = fakeDom();
    const img = fakeImg(false);
    const ls = new LoadingScreen({ document, images: [img], window: fakeWindow() }).track();
    ls.finish(null);
    const text = nodes['loading-text'].textContent;
    img.fire('load');
    expect(nodes['loading-text'].textContent).toBe(text);
  });

  test('works without the markup (tests, old cached HTML)', () => {
    const ls = new LoadingScreen({ document: { getElementById: () => null }, images: [], window: fakeWindow() }).track();
    const canvas = { classList: classList() };
    expect(() => ls.finish(canvas)).not.toThrow();
    expect(canvas.classList.add).toHaveBeenCalledWith('is-ready');
  });
});

describe('Title screen: tap to play (ADR-0052)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  function setup() {
    const dom = fakeDom();
    const win = fakeWindow();
    const ls = new LoadingScreen({ document: dom.document, images: [], window: win }).track();
    return { ...dom, win, ls };
  }

  test('ready() swaps the bar for the start button and waits', () => {
    const { nodes, selectors, ls } = setup();
    const onStart = jest.fn();
    ls.ready({ classList: classList() }, onStart);
    expect(selectors['.loading-bar'].hidden).toBe(true);
    expect(nodes['start-button'].hidden).toBe(false);
    expect(nodes['start-button'].textContent).toBe('Tap to play');
    expect(nodes['start-hint'].hidden).toBe(false);
    expect(ls.isWaiting()).toBe(true);
    expect(onStart).not.toHaveBeenCalled();
    expect(nodes['loading-screen'].classList.contains('is-done')).toBe(false);
  });

  test('a tap starts the game once and fades the screen', () => {
    const { nodes, ls } = setup();
    const onStart = jest.fn();
    ls.ready(null, onStart);
    const click = nodes['loading-screen'].listeners.click;
    click({ type: 'click', preventDefault: jest.fn() });
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(ls.isWaiting()).toBe(false);
    expect(nodes['loading-screen'].listeners.click).toBeUndefined();
    expect(nodes['loading-screen'].classList.contains('is-done')).toBe(true);
  });

  test('Space or Enter start it; other keys do not', () => {
    const { win, ls } = setup();
    const onStart = jest.fn();
    ls.ready(null, onStart);
    win.listeners.keydown({ type: 'keydown', key: 'ArrowLeft', preventDefault: jest.fn() });
    expect(onStart).not.toHaveBeenCalled();
    const ev = { type: 'keydown', key: ' ', preventDefault: jest.fn(), stopPropagation: jest.fn() };
    win.listeners.keydown(ev);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(ev.preventDefault).toHaveBeenCalled();
    expect(ev.stopPropagation).toHaveBeenCalled();
    expect(win.listeners.keydown).toBeUndefined();
    expect(win.addEventListener).toHaveBeenCalledWith('keydown', expect.any(Function), true);
  });

  test('a pause shown before the old fade timer fires is not hidden by it', () => {
    const { nodes, ls } = setup();
    ls.ready(null, jest.fn());
    nodes['loading-screen'].listeners.click({ type: 'click' });   // starts the 600 ms hide timer
    jest.advanceTimersByTime(200);                                  // tab hidden quickly
    ls.showPause(jest.fn());
    jest.advanceTimersByTime(600);                                  // past the original deadline
    expect(nodes['loading-screen'].hidden).toBe(false);
  });

  test('showPause() brings the screen back as "Paused" and resumes on tap', () => {
    const { nodes, selectors, ls } = setup();
    ls.ready(null, jest.fn());
    nodes['loading-screen'].listeners.click({ type: 'click' });
    jest.advanceTimersByTime(700);
    expect(nodes['loading-screen'].hidden).toBe(true);

    const onResume = jest.fn();
    ls.showPause(onResume);
    expect(nodes['loading-screen'].hidden).toBe(false);
    expect(nodes['loading-screen'].classList.contains('is-done')).toBe(false);
    expect(selectors['.loading-title'].textContent).toBe('Paused');
    expect(nodes['start-button'].textContent).toBe('Tap to continue');
    // The fade-out timer from the first dismissal must not hide the pause screen.
    jest.advanceTimersByTime(700);
    expect(nodes['loading-screen'].hidden).toBe(false);
    nodes['loading-screen'].listeners.click({ type: 'click' });
    expect(onResume).toHaveBeenCalledTimes(1);
  });
});
