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

function fakeDom() {
  const el = (extra = {}) => ({ textContent: '', style: {}, hidden: false, classList: { add: jest.fn() }, addEventListener: jest.fn(), ...extra });
  const nodes = { 'loading-screen': el(), 'loading-text': el(), 'loading-bar-fill': el() };
  return { nodes, document: { getElementById: id => nodes[id] || null } };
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
    const canvas = { classList: { add: jest.fn() } };
    const ls = new LoadingScreen({ document, images: [] }).track();
    ls.finish(canvas);
    expect(canvas.classList.add).toHaveBeenCalledWith('is-ready');
    expect(nodes['loading-screen'].classList.add).toHaveBeenCalledWith('is-done');
    expect(nodes['loading-text'].textContent).toBe('Ready!');
    jest.advanceTimersByTime(700);
    expect(nodes['loading-screen'].hidden).toBe(true);
  });

  test('is idempotent and ignores late progress', () => {
    const { nodes, document } = fakeDom();
    const img = fakeImg(false);
    const ls = new LoadingScreen({ document, images: [img] }).track();
    ls.finish(null);
    ls.finish(null);
    img.fire('load');
    expect(nodes['loading-text'].textContent).toBe('Ready!');
    expect(nodes['loading-screen'].classList.add).toHaveBeenCalledTimes(1);
  });

  test('works without the markup (tests, old cached HTML)', () => {
    const ls = new LoadingScreen({ document: { getElementById: () => null }, images: [] }).track();
    const canvas = { classList: { add: jest.fn() } };
    expect(() => ls.finish(canvas)).not.toThrow();
    expect(canvas.classList.add).toHaveBeenCalledWith('is-ready');
  });
});
