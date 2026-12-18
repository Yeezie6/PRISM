(() => {
  const film = document.getElementById('research-film');
  const failure = document.getElementById('film-error');
  if (!film || !failure) return;

  film.addEventListener('play', () => film.classList.add('film-started'), {once: true});

  let resumeAt = 0;
  film.addEventListener('loadedmetadata', () => {
    if (resumeAt && resumeAt < film.duration) film.currentTime = resumeAt;
    resumeAt = 0;
  });

  failure.querySelector('.hero-film-retry')?.addEventListener('click', () => {
    resumeAt = film.currentTime || resumeAt;
    failure.hidden = true;
    film.load();
    film.focus({preventScroll: true});
    film.play().catch(error => {
      if (error.name === 'NotSupportedError' || film.error) failure.hidden = false;
    });
  });
})();

;
;(() => {
  'use strict';
  const root = document.querySelector('#in-motion');
  if (!root?.querySelector('#wall-video')) return;
  const get = selector => root.querySelector(selector);
  const tabs = [...root.querySelectorAll('.showcase-modes button[data-mode]')];
  const panels = tabs.map(tab => get('#' + tab.dataset.mode));
  const wall = get('#wall'), video = get('#wall-video'), toggle = get('#wall-toggle');
  const media = window.methorMedia;
  let manual = false;
  const small = matchMedia('(max-width: 720px) and (orientation: portrait)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const automatic = () => !reduced.matches && !navigator.connection?.saveData;
  let wanted = automatic(), mode;

  // One muted decoder for the whole grid. Never compete with another player.
  function control() {
    const icon = video.error ? 'reset' : video.paused ? 'playIcon' : 'pauseIcon';
    toggle.querySelector('use').setAttribute('href', '#' + icon);
    toggle.title = (video.error ? 'Retry' : video.paused ? 'Play' : 'Pause') + ' gallery';
    toggle.setAttribute('aria-label', toggle.title);
  }
  function inView() {
    const box = wall.getBoundingClientRect();
    const top = document.querySelector('.site-head')?.getBoundingClientRect().bottom || 0;
    const visible = Math.min(box.bottom, innerHeight) - Math.max(top, box.top);
    return box.width > 0 && visible >= .35 * Math.min(box.height, innerHeight - top);
  }
  function sync() {
    if (!wanted || document.querySelector('#film-start[data-pending]') || mode !== 'wall' || document.hidden || video.error ||
        !inView() || document.querySelector('dialog[open]') ||
        [...document.querySelectorAll('video')].some(v => v !== video && !v.paused && !v.ended)) {
      if (!video.paused) video.pause();
    } else if (video.paused) {
      if (!manual && media && !media.ready(video, sync, 2.3)) return;
      manual = false;
      video.play().catch(error => {
        if (error.name !== 'AbortError') wanted = false;
        control();
      });
    }
  }
  function source() {
    const file = small.matches ? 'assets/wall-mobile' : 'assets/wall';
    video.poster = media?.stream(file + '.webp') ?? file + '.webp';
    video.src = media?.stream(file + '.mp4') ?? file + '.mp4';
    video.muted = true;
    sync();
  }
  toggle.onclick = () => {
    wanted = video.paused || !!video.error;
    manual = wanted;
    if (video.error) video.load();
    if (wanted) {
      if (!inView()) root.scrollIntoView({block:'start', behavior:'instant'});
      for (const v of document.querySelectorAll('video')) if (v !== video && !v.paused) v.pause();
    }
    sync();
  };
  for (const event of ['play', 'pause', 'error', 'emptied']) video.addEventListener(event, control);
  document.addEventListener('play', e => {
    if (e.target !== video && e.target instanceof HTMLVideoElement && !e.target.paused) video.pause();
  }, true);
  document.addEventListener('pause', e => {
    if (e.target !== video && e.target instanceof HTMLVideoElement) requestAnimationFrame(sync);
  }, true);
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('close', () => requestAnimationFrame(sync), true);
  window.addEventListener('pagehide', () => video.pause());
  window.addEventListener('pageshow', sync);
  reduced.addEventListener('change', () => { wanted = automatic(); sync(); });
  small.addEventListener('change', source);
  if (window.IntersectionObserver) {
    new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio > .08 && scrollY > 150 && mode === 'wall' &&
          automatic() && document.getElementById('research-film')?.paused &&
          !document.querySelector('#film-start[data-pending]')) video.preload = 'auto';
      sync();
    }, {threshold: [0, .1, .2, .25, .35, .5, 1], rootMargin: '-58px 0px 0px'}).observe(wall);
  } else window.addEventListener('scroll', sync, {passive:true});
  window.addEventListener('scrollend', sync);

  function select(next) {
    if (next === mode) return;
    mode = next;
    panels.forEach((panel, i) => {
      const current = panel.id === mode;
      if (!current) for (const v of panel.querySelectorAll('video')) if (!v.paused) v.pause();
      panel.classList.toggle('other-view', !current);
      tabs[i].setAttribute('aria-pressed', String(current));
    });
    toggle.hidden = mode !== 'wall';
  }
  function target(hash) {
    let el;
    try { el = document.getElementById(decodeURIComponent(hash.slice(1))); } catch { return; }
    return el === root ? wall : panels.find(panel => panel.contains(el));
  }
  // Reveal a deep link before the browser measures it. page.js selects the inner view.
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href^="#"]');
    const panel = link && target(link.hash);
    if (panel) select(panel.id);
  }, true);
  window.addEventListener('hashchange', () => {
    const panel = target(location.hash);
    if (!panel) return;
    const changed = panel.id !== mode;
    select(panel.id);
    if (location.hash === '#' + panel.id) {
      const first = panel.querySelector('[data-views] button[data-panel]');
      if (first?.getAttribute('aria-pressed') === 'false') first.click();
    }
    if (changed) document.querySelector(':target')?.scrollIntoView({block:'start', behavior:'instant'});
  });
  function remember(id) {
    // A mode switch does not need a new Back entry for each tab click.
    const nested = get('#' + id + ' [data-panel][aria-pressed=true]')?.dataset.panel;
    let name = id === 'wall' ? root.id : id;
    if (nested && !['demo', 'overlays'].includes(nested)) name = nested;
    try { history.replaceState(history.state, '', '#' + name); } catch {}
  }
  for (const group of root.querySelectorAll('[data-views]')) {
    group.addEventListener('click', event => {
      if (event.target.closest('button[data-panel]')) remember(mode);
    });
  }
  function open(id, tile) {
    select(id);
    const bar = get('.showcase-bar').getBoundingClientRect();
    if (bar.top < 48 || bar.bottom > innerHeight * .28)
      root.scrollIntoView({block:'start', behavior:'instant'});
    if (tile) {
      get('[data-mode="' + id + '"]').focus({preventScroll:true});
      if (id === 'hands') {
        if (get('[data-mc-ready]')) get('.motion-choice[data-id="' + tile + '"]')?.click();
      } else if (id === 'compare') {
        get('[data-panel="demo"]').click();
        get('[data-clip="' + tile + '"]').click();
      } else if (tile === 'fabric') {
        get('[data-panel="overlays"]').click();
        get('[data-ov-scene="fabric"]').click();
      } else {
        get('[data-panel="fig-a10"]').click();
        get('#factory-mode').click();
        const button = get('[data-figure="' + tile + '"]').parentElement.querySelector('.factory-open');
        button?.click();
        if (automatic()) document.querySelector('#factory-viewer[open] video')?.play().catch(() => {});
      }
    }
    remember(id);
    sync();
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => open(tab.dataset.mode);
    tab.onkeydown = event => {
      const index = {ArrowLeft:i - 1, ArrowRight:i + 1, Home:0, End:tabs.length - 1}[event.key];
      if (index === undefined) return;
      event.preventDefault();
      const next = tabs[(index + tabs.length) % tabs.length];
      next.focus({preventScroll:true});
      next.click();
    };
  });
  for (const tile of wall.querySelectorAll('[data-tile]'))
    tile.onclick = () => open(tile.getAttribute('aria-controls'), tile.dataset.tile);
  get('.showcase-bar').hidden = wall.hidden = false;
  select(target(location.hash)?.id || 'wall');
  source();
  control();
})();

;
// Hand off to the silent gallery only after the film has left the viewport.
// Keep the reader's position, including when a subtitle track is active.
(() => {
  const film=document.getElementById('research-film');
  if (!film || !window.IntersectionObserver) return;
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting || film.paused || document.fullscreenElement ||
        film.webkitDisplayingFullscreen || document.pictureInPictureElement === film) return;
    film.pause();
  }, {rootMargin:'-50px 0px 0px'}).observe(film);
})();
