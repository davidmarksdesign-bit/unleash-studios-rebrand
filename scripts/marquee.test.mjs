import test from 'node:test';
import assert from 'node:assert/strict';
import { marqueeCycle, marqueeSpeed, phaseForOffset, offscreenPanelCycle, mountMarquees } from '../src/marquee.mjs';

const velocity = ({ duration, offsets }) => (offsets[1] - offsets[0]) * 1000 / duration;

test('both lanes use the same rendered speed and move in opposite directions', () => {
  for (const viewport of [360, 430, 560, 800, 1440, 1920]) {
    const imageCycle = marqueeCycle(viewport * 2.66, viewport, 1, 120);
    const textCycle = marqueeCycle(viewport * 1.56, viewport, -1, 60);
    assert.ok(Math.abs(velocity(imageCycle) - marqueeSpeed(viewport)) < 1e-10);
    assert.ok(Math.abs(velocity(textCycle) + marqueeSpeed(viewport)) < 1e-10);
    assert.notEqual(imageCycle.duration, textCycle.duration);
  }
  assert.equal(marqueeSpeed(320), 55);
  assert.equal(marqueeSpeed(430), 68.8);
  assert.equal(marqueeSpeed(1440), 100);
});

test('clones cover the viewport throughout both seamless loops', () => {
  for (const direction of [-1, 1]) {
    for (const width of [125, 276.7, 800, 1220]) {
      const { repeatCount, offsets, phase } = marqueeCycle(width, 800, direction, 75);
      assert.equal(Math.abs(offsets[1] - offsets[0]), width);
      assert.ok((repeatCount - 1) * width >= 800);
      const initialX = offsets[0] + phase * (offsets[1] - offsets[0]);
      assert.ok(Math.abs(initialX + 75) < 1e-10);
      assert.equal(marqueeCycle(width * 1.2, 960, direction, 75, .37).phase, .37);
    }
  }
});

test('mount synchronizes both lanes, keeps resize phase, and hides duplicated panels from assistive technology', () => {
  const resizeCallbacks = [], intersectionCallbacks = [];
  const events = new Map();
  globalThis.document = {
    hidden: false,
    fonts: { ready: { then() {} } },
    addEventListener(event, callback) { events.set(event, callback); }
  };
  globalThis.getComputedStyle = () => ({ transform: 'matrix(1, 0, 0, 1, -75, 0)' });
  globalThis.DOMMatrixReadOnly = class { m41 = -75; };
  globalThis.ResizeObserver = class {
    constructor(callback) { resizeCallbacks.push(callback); }
    observe() {}
  };
  globalThis.IntersectionObserver = class {
    constructor(callback) { intersectionCallbacks.push(callback); }
    observe() {}
  };
  const element = width => ({
    attrs: new Map(),
    width,
    getBoundingClientRect() { return { width: this.width }; },
    cloneNode() { return element(this.width); },
    setAttribute(key, value) { this.attrs.set(key, value); }
  });
  const track = width => ({
    children: [element(width)],
    get firstElementChild() { return this.children[0]; },
    get lastElementChild() { return { remove: () => this.children.pop() }; },
    append(child) { this.children.push(child); },
    animate(keyframes, timing) {
      return this.animation = {
        keyframes, timing,
        play() { this.state = 'playing'; },
        pause() { this.state = 'paused'; },
        cancel() { this.state = 'canceled'; }
      };
    }
  });
  const word = track(718), projects = track(2736), hero = { clientWidth: 1440 };
  const button = { hidden: true, attrs: new Map(),
    addEventListener(event, callback) { events.set(event, callback); },
    setAttribute(key, value) { this.attrs.set(key, value); }
  };
  const motion = mountMarquees({ hero, word, projects, button });
  assert.equal(button.hidden, false);
  assert.equal(word.animation.state, 'playing');
  assert.equal(projects.animation.state, 'playing');
  assert.ok(projects.children.length >= 3);
  assert.ok(projects.children.slice(1).every(clone => clone.attrs.get('aria-hidden') === 'true'));

  events.get('click')();
  assert.equal(motion.paused, true);
  assert.equal(button.attrs.get('aria-label'), 'Resume motion');
  assert.equal(projects.animation.state, 'paused');
  assert.equal(word.animation.state, 'paused');
  projects.animation.currentTime = projects.animation.timing.duration * .75;
  hero.clientWidth = 430;
  projects.firstElementChild.width = 2392;
  resizeCallbacks[0]();
  assert.ok(Math.abs(projects.animation.currentTime / projects.animation.timing.duration - (1 - 684/2392)) < 1e-10);
  assert.equal(projects.animation.state, 'paused');

  events.get('click')();
  intersectionCallbacks[0]([{ isIntersecting: false }]);
  assert.equal(word.animation.state, 'paused');
  intersectionCallbacks[0]([{ isIntersecting: true }]);
  assert.equal(word.animation.state, 'playing');
  document.hidden = true;
  events.get('visibilitychange')();
  assert.equal(projects.animation.state, 'paused');
});


test('resized and wrapped tiles retain the same CSS-pixel offset', () => {
  for (const direction of [-1, 1]) {
    for (const [width, x] of [[713, -171.75], [455, -1000.5], [607, -607], [600, -599.25]]) {
      const phase = phaseForOffset(width, direction, x);
      const next = direction > 0 ? (phase-1)*width : -phase*width;
      const tiles = (next-x)/width;
      assert.ok(Math.abs(tiles-Math.round(tiles)) < 1e-10);
    }
  }
});


test('individual text tiles recycle entirely outside the viewport while the visible lane continues', () => {
  for (const [width,viewport] of [[565,320],[573,440],[420,1363],[1540,1348],[140,390]]) {
    const count = Math.ceil(viewport/width)+2;
    const positions = [];
    for(let i=0;i<count;i++){
      const tile=offscreenPanelCycle(width,viewport,count,i,-27,-1);
      assert.ok(tile.offsets[0]+i*width>viewport);
      assert.ok(tile.offsets[1]+i*width+width<0);
      assert.ok(Math.abs(velocity(tile)+marqueeSpeed(viewport))<1e-9);
      positions.push(i*width+tile.offsets[0]+(tile.offsets[1]-tile.offsets[0])*tile.phase);
    }
    positions.sort((a,b)=>a-b);
    assert.ok(positions[0]<=0);
    assert.ok(positions.at(-1)+width>=viewport);
    for(let i=1;i<positions.length;i++){
      assert.ok(Math.abs(positions[i]-positions[i-1]-width)<1e-9);
    }
  }
});

test('right-moving artwork resets beyond both edges, even with fractional card widths', () => {
  for (const [width,viewport] of [[2508,440],[2861.625,760],[3112.48,1363],[4000.5,1920]]) {
    const count = Math.ceil(viewport/width)+2;
    for(const offset of [-viewport*.27,-width*.49,-width+.5,0]){
      const pos = [];
      for(let i=0;i<count;i++){
        const panel=offscreenPanelCycle(width,viewport,count,i,offset,1);
        assert.ok(panel.offsets[0]+i*width+width<0);
        assert.ok(panel.offsets[1]+i*width>viewport);
        assert.ok(Math.abs(velocity(panel)-marqueeSpeed(viewport))<1e-9);
        pos.push(i*width+panel.offsets[0]+(panel.offsets[1]-panel.offsets[0])*panel.phase);
      }
      pos.sort((a,b)=>a-b);
      assert.ok(pos[0]<=0 && pos.at(-1)+width>=viewport);
      for(let i=1;i<pos.length;i++)assert.ok(Math.abs(pos[i]-pos[i-1]-width)<1e-8);
    }
  }
});
