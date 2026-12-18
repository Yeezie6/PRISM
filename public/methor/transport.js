// Preserve the original player and keyboard handlers. Only the timeline moves.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const players = [
    ['.mc-player', '.mc-picture', '.mc-controls', '.mc-toggle'],
    ['#border-motion', '.bs-frame', '.bs-controls', '.bs-play'],
    ['#player', '.screens', '.controls', '#toggle'],
    ['#mp-movies .mp-card', '.mp-view', 'figcaption', '.mp-play'],
    ['.ov-player', '.ov-frame', '.ov-controls', '.ov-toggle'],
    ['#architecture-motion', '.ar-feed', '.ar-tape', '.ar-toggle', 'System overview playback'],
    ['.dx-demo', '.dx-frame', '.dx-toolbar', '.dx-toggle', 'Robot hand demonstration playback']
  ];
  function mount(root, frameSelector, groupSelector, toggleSelector, split) {
    const frame = root.querySelector(frameSelector);
    const group = root.querySelector(groupSelector);
    const play = group?.querySelector(toggleSelector);
    const seek = group?.querySelector('input[type=range]');
    if (!frame || !play || !seek) return;

    let bar = group;
    if (split) {
      // Keep dataset and method navigation available when playback fades away.
      bar = document.createElement('div');
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', split);
      bar.append(play, seek);
      // The overview feed also responds to a click anywhere in its canvas.
      bar.addEventListener('click', event => event.stopPropagation());
      frame.append(bar);
      bar.className = 'film-mini';
      group.classList.add('film-options');
      const sync = () => { bar.hidden = group.hidden; };
      new MutationObserver(sync).observe(group, {attributes: true, attributeFilter: ['hidden']});
      sync();
    } else {
      // Some frames also handle taps, 3D orbit or a mesh divider. Keep the
      // control group outside that event path, aligned with the picture only.
      if (getComputedStyle(root).position === 'static') root.classList.add('film-host');
      const align = () => {
        const box = frame.getBoundingClientRect();
        if (!box.width || !box.height) return;
        const parent = root.getBoundingClientRect();
        const style = getComputedStyle(frame);
        bar.style.setProperty('--film-x', (box.left - parent.left - root.clientLeft) + 'px');
        bar.style.setProperty('--film-y', (box.bottom - parent.top - root.clientTop) + 'px');
        bar.style.setProperty('--film-w', box.width + 'px');
        bar.style.setProperty('--film-r', style.borderBottomLeftRadius);
      };
      const resize = new ResizeObserver(align);
      resize.observe(frame);
      resize.observe(root);
      document.addEventListener('fullscreenchange', align);
      align();
    }
    bar.classList.add('film-transport');
    let timer;
    let over = false;
    const running = () => /^Pause/i.test(play.getAttribute('aria-label') || '');
    function reveal() {
      clearTimeout(timer);
      bar.classList.remove('film-idle');
      if (running() && !reduced.matches && !over) {
        timer = setTimeout(() => {
          if (running() && !bar.querySelector(':focus-visible')) bar.classList.add('film-idle');
        }, 1900);
      }
    }
    // Filter repeated writes of the same accessibility label on animation frames.
    let wasPlaying = running();
    new MutationObserver(() => {
      if (wasPlaying === running()) return;
      wasPlaying = running();
      reveal();
    }).observe(play, {attributes: true, attributeFilter: ['aria-label']});
    frame.addEventListener('pointermove', reveal, {passive: true});
    frame.addEventListener('pointerdown', reveal, {passive: true});
    bar.addEventListener('pointerenter', event => { over = event.pointerType === 'mouse'; reveal(); });
    bar.addEventListener('pointerleave', () => { over = false; reveal(); });
    for (const event of ['input', 'focusin', 'focusout', 'click']) bar.addEventListener(event, reveal);
    document.addEventListener('fullscreenchange', reveal);
    reduced.addEventListener('change', reveal);
    if (seek.classList.contains('mp-time')) {
      const tick = () => seek.style.setProperty('--done', 100 * Number(seek.value) / (Number(seek.max) || 1) + '%');
      frame.querySelector('video').addEventListener('timeupdate', tick);
      seek.addEventListener('input', tick);
      tick();
    }
    reveal();
  }
  for (const [selector, ...args] of players) {
    for (const root of document.querySelectorAll(selector)) mount(root, ...args);
  }
})();
