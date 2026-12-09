// The two lanes share a real CSS-pixel velocity, not an animation duration.
// Each panel is measured in its own coordinate space with no parent scaling.
export function marqueeSpeed(viewportWidth) {
  return Math.min(100, Math.max(55, viewportWidth * .16));
}

export function marqueeCycle(panelWidth, viewportWidth, direction, initialOffset, phase) {
  const duration = panelWidth / marqueeSpeed(viewportWidth) * 1000;
  const repeatCount = Math.ceil(viewportWidth / panelWidth) + 2;
  const travel = ((initialOffset % panelWidth) + panelWidth) % panelWidth;
  const defaultPhase = direction > 0 ? (1 - travel / panelWidth) % 1 : travel / panelWidth;
  const offsets = direction > 0 ? [-panelWidth, 0] : [0, -panelWidth];

  return { duration, repeatCount, offsets, phase: phase ?? defaultPhase };
}

export function mountMarquees({ hero, word, projects, button }) {
  const lanes = [
    { track: word, direction: -1 },
    { track: projects, direction: 1 }
  ].filter(({ track }) => track?.firstElementChild);
  let paused = false;
  let visible = true;
  const subscribers = new Set();
  const canAnimate = lanes.length > 0 && typeof word?.animate === 'function';
  if (!canAnimate) return { get paused() { return false; }, subscribe: () => () => {} };

  for (const lane of lanes) {
    lane.panel = lane.track.firstElementChild;
    lane.authoredCount = lane.track.children.length;
    const transform = getComputedStyle(lane.track).transform;
    lane.initialOffset = transform === 'none' ? 0 : Math.max(0, -new DOMMatrixReadOnly(transform).m41);
  }

  const sync = () => {
    for (const { animation } of lanes) {
      if (paused || !visible || document.hidden) animation?.pause();
      else animation?.play();
    }
  };
  const build = () => {
    const viewport = hero.clientWidth;
    if (!viewport) return;

    for (const lane of lanes) {
      const { track, panel, direction } = lane;
      const width = panel.getBoundingClientRect().width;
      if (!width || (width === lane.width && viewport === lane.viewport)) continue;

      const phase = lane.animation && lane.duration
        ? (Number(lane.animation.currentTime) || 0) % lane.duration / lane.duration
        : undefined;
      const cycle = marqueeCycle(width, viewport, direction, lane.initialOffset, phase);
      const panelCount = Math.max(cycle.repeatCount, lane.authoredCount);
      while (track.children.length < panelCount) {
        const clone = panel.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        track.append(clone);
      }
      while (track.children.length > panelCount) track.lastElementChild.remove();

      lane.animation?.cancel();
      lane.animation = track.animate(
        cycle.offsets.map(offset => ({ transform: `translateX(${offset}px)` })),
        { duration: cycle.duration, iterations: Infinity, easing: 'linear' }
      );
      lane.animation.currentTime = cycle.phase * cycle.duration;
      lane.duration = cycle.duration;
      lane.width = width;
      lane.viewport = viewport;
    }
    sync();
  };

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(hero);
  document.addEventListener('visibilitychange', sync);
  const resize = new ResizeObserver(build);
  resize.observe(hero);
  for (const { panel } of lanes) resize.observe(panel);
  document.fonts.ready.then(build);

  button.hidden = false;
  button.addEventListener('click', () => {
    paused = !paused;
    const label = paused ? 'Resume motion' : 'Pause motion';
    button.setAttribute('aria-pressed', String(paused));
    button.setAttribute('aria-label', label);
    button.title = label;
    sync();
    for (const listener of subscribers) listener(paused);
  });
  build();

  return {
    get paused() { return paused; },
    subscribe(listener) {
      subscribers.add(listener);
      return () => subscribers.delete(listener);
    }
  };
}
