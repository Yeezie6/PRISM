(() => {
  'use strict';

  const figure = document.getElementById('fig-1');
  const root = figure?.querySelector('#border-motion[data-border-player="scenes"]');
  if (!root || root.dataset.bound) return;

  const frame = root.querySelector('.bs-frame');
  const videos = [...frame.querySelectorAll('video')];
  if (videos.length !== 2 || !videos[0].canPlayType('video/mp4')) return;
  root.dataset.bound = '1';

  const poster = frame.querySelector('.bs-poster');
  const failure = frame.querySelector('.bs-failure');
  const play = root.querySelector('.bs-play');
  const position = root.querySelector('.bs-position');
  const expand = root.querySelector('.bs-expand');
  const strip = root.querySelector('.bs-scenes');
  const buttons = [...strip.querySelectorAll('button')];
  if (!buttons.length) return;
  const title = root.querySelector('.bs-title');
  const dataset = root.querySelector('.bs-dataset');
  const caption = root.querySelector('.bs-meta');
  const context = root.querySelector('.bs-context');
  const media = window.methorMedia;
  const clips = buttons.map(button => ({
    file: media?.stream(button.dataset.file) ?? button.dataset.file,
    start: Number(button.dataset.start),
    frames: Number(button.dataset.frames),
    fps: Number(button.dataset.fps),
    title: button.dataset.title,
    dataset: button.dataset.dataset,
    context: button.dataset.context
  }));
  const slots = videos.map(video => ({video, scene: -1, offset: 0, primed: false, failed: false}));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const saver = !!navigator.connection?.saveData;
  const modes = [...figure.querySelectorAll('[data-border]')];

  let wanted = !reduced.matches && !saver;
  let visible = false;
  let dragging = false;
  let touchSeek = null;
  let current = null;
  let request = null;
  let scene = 0;
  let offset = 0;
  let timer = 0;
  let tick = 0;
  let fallback = false;
  let oldInert = [];

  const upcoming = () => (scene + 1) % clips.length;
  const spare = () => slots.find(slot => slot !== current);
  const allowed = () => !document.hidden && !document.querySelector('dialog[open]') &&
    (visible || figure.classList.contains('bs-full')) && (!document.fullscreenElement || native());
  const other = video => video instanceof HTMLVideoElement && !frame.contains(video) &&
    video.isConnected && !video.paused && !video.ended;

  function label() {
    const view = root.dataset.view === 'inside' ? 'prediction inside the border' : 'full prediction';
    frame.setAttribute('aria-label', clips[scene].title + ', ' + view);
  }

  function mode(value) {
    root.dataset.view = value === 'inside' ? 'inside' : 'all';
    label();
  }

  function reveal(button, immediate = false) {
    if (strip.scrollWidth <= strip.clientWidth + 1) return;
    const item = button.getBoundingClientRect();
    const viewport = strip.getBoundingClientRect();
    const inset = 4;
    if (item.left < viewport.left + inset || item.right > viewport.right - inset) {
      const left = strip.scrollLeft + item.left - viewport.left + (item.width - viewport.width) / 2;
      strip.scrollTo({left, behavior: immediate || reduced.matches ? 'instant' : 'smooth'});
    }
  }

  function followCurrent() {
    if (!strip.matches(':active') && !strip.querySelector(':focus-visible')) reveal(buttons[scene]);
  }

  function update(index, nextOffset, explicit) {
    scene = index;
    root.dataset.scene = String(index);
    buttons.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === index));
      if (i === index) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
    const clip = clips[index];
    caption.setAttribute('aria-live', explicit ? 'polite' : 'off');
    if (title.textContent !== clip.title) title.textContent = clip.title;
    if (dataset.textContent !== clip.dataset) dataset.textContent = clip.dataset;
    if (context.textContent !== clip.context) context.textContent = clip.context;
    position.max = String(clip.frames - 1);
    paintPosition(nextOffset);
    label();
    if (explicit) reveal(buttons[index]);
    else followCurrent();
  }

  function progress() {
    tick = 0;
    if (!current || request || dragging || current.video.seeking) return;
    const clip = clips[scene];
    const passed = current.video.currentTime * clip.fps - clip.start;
    if (passed >= clip.frames || current.video.ended) {
      select(upcoming(), 0);
      return;
    }
    const next = Math.max(0, Math.floor(passed + .0001));
    if (next !== offset) paintPosition(next);
    if (!current.video.paused) tick = requestAnimationFrame(progress);
  }

  function paintPosition(next) {
    offset = next;
    renderPosition(touchSeek?.axis === 'x' ? touchSeek.value ?? offset : offset);
  }

  function renderPosition(frameOffset) {
    const {frames: count, fps} = clips[scene];
    const elapsed = (frameOffset / fps).toFixed(1);
    const duration = (count / fps).toFixed(1);
    position.value = String(frameOffset);
    position.style.setProperty('--pct', (100 * frameOffset / Math.max(1, count - 1)) + '%');
    position.setAttribute('aria-valuetext', elapsed + ' of ' + duration + ' seconds');
  }

  function playbackState() {
    const playing = current && !current.video.paused && !current.video.ended;
    const starting = request && wanted && allowed() && failure.hidden;
    play.classList.toggle('is-on', !!(playing || starting));
    play.title = playing || starting ? 'Pause clip' : 'Play clip';
    play.setAttribute('aria-label', play.title);
    if (playing && !dragging && !request && !tick) tick = requestAnimationFrame(progress);
    if ((!playing || dragging || request) && tick) {
      cancelAnimationFrame(tick);
      tick = 0;
    }
  }

  function disarm() {
    clearTimeout(timer);
    timer = 0;
  }

  function fail(slot) {
    slot.failed = true;
    if (request?.slot !== slot && current !== slot) return;
    disarm();
    slot.video.pause();
    failure.hidden = false;
    playbackState();
  }

  function guard(slot) {
    if (timer || !allowed()) return;
    timer = setTimeout(() => {
      timer = 0;
      if (!allowed()) return;
      if (request?.slot === slot || (current === slot && slot.video.readyState < 3)) fail(slot);
    }, 12000);
  }

  function available(slot) {
    return slot.primed && !slot.failed && !slot.video.seeking && slot.video.readyState >= 2;
  }

  function settle(slot) {
    if (!available(slot) || request?.slot !== slot) return;
    if (wanted && slot.video.readyState < 3) return;
    if (wanted && !request.explicit && media &&
        !media.ready(slot.video, () => settle(slot), 2.35)) return;
    const selection = request;
    request = null;
    disarm();
    failure.hidden = true;
    current?.video.pause();
    slots.forEach(item => item.video.classList.toggle('bs-current', item === slot));
    current = slot;
    poster.hidden = true;
    update(slot.scene, slot.offset, selection.explicit);
    reconcile(selection.explicit);
    warmNext();
  }

  function prepare(slot, index, nextOffset, force = false) {
    const clip = clips[index];
    const target = (clip.start + nextOffset) / clip.fps;
    if (!force && slot.scene === index && slot.offset === nextOffset && !slot.failed &&
        (!slot.primed || Math.abs(slot.video.currentTime - target) <= .001)) {
      settle(slot);
      return;
    }
    const file = clip.file;
    const reload = force || slot.video.getAttribute('src') !== file || slot.failed;
    slot.scene = index;
    slot.offset = nextOffset;
    slot.primed = false;
    slot.failed = false;
    slot.video.preload = 'auto';
    if (reload) {
      slot.video.src = file;
      if (force) slot.video.load();
    } else {
      prime(slot);
    }
  }

  function prime(slot) {
    if (slot.scene < 0 || slot.video.readyState < 1 || slot.failed) return;
    const clip = clips[slot.scene];
    const target = (clip.start + slot.offset) / clip.fps;
    slot.primed = true;
    if (Math.abs(slot.video.currentTime - target) > .001) slot.video.currentTime = target;
    settle(slot);
  }

  function select(index, nextOffset, explicit = false, force = false) {
    touchSeek = null;
    disarm();
    current?.video.pause();
    failure.hidden = true;
    const slot = spare();
    request = {slot, index, offset: nextOffset, explicit};
    prepare(slot, index, nextOffset, force);
    if (request) guard(slot);
    playbackState();
  }

  function warmNext() {
    if (!current || request || clips.length < 2 || saver || !allowed()) return;
    const slot = spare();
    if (!slot.failed || slot.scene !== upcoming()) prepare(slot, upcoming(), 0);
  }

  function reconcile(explicit = false) {
    if (!allowed() || dragging || !wanted || !failure.hidden ||
        (!explicit && [...document.querySelectorAll('video')].some(other))) {
      current?.video.pause();
      if (!wanted) {
        if (request) settle(request.slot);
        if (current && !request) disarm();
      }
      playbackState();
      return;
    }
    if (explicit) [...document.querySelectorAll('video')].filter(other).forEach(video => video.pause());
    if (request) {
      guard(request.slot);
      settle(request.slot);
    } else if (!current) {
      select(scene, offset, explicit);
    } else if (current.video.paused) {
      const active = current;
      active.video.play()?.catch(error => {
        if (current !== active || error.name === 'AbortError' || !active.video.paused) return;
        if (error.name === 'NotAllowedError') {
          wanted = false;
          playbackState();
        } else fail(active);
      });
      warmNext();
    }
    playbackState();
  }

  function retry() {
    const target = request || {index: scene, offset};
    wanted = true;
    visible = true;
    select(target.index, target.offset, true, true);
  }

  function toggle() {
    if (!failure.hidden) return retry();
    wanted = play.getAttribute('aria-label') !== 'Pause clip';
    if (wanted) visible = true;
    reconcile(true);
  }

  function choose(index) {
    visible = true;
    const target = (index + clips.length) % clips.length;
    if (!failure.hidden || (!request && !current) || target !== (request?.index ?? scene)) {
      select(target, 0, true, !failure.hidden);
    }
    reveal(buttons[target], true);
  }

  function finishDrag() {
    if (!dragging) return;
    dragging = false;
    reconcile(true);
    warmNext();
  }

  play.addEventListener('click', toggle);
  frame.addEventListener('click', event => { if (!event.target.closest('.bs-failure')) toggle(); });
  frame.querySelector('.bs-retry').addEventListener('click', retry);
  root.querySelector('.bs-prev').addEventListener('click', () => choose((request?.index ?? scene) - 1));
  root.querySelector('.bs-next').addEventListener('click', () => choose((request?.index ?? scene) + 1));
  buttons.forEach((button, index) => button.addEventListener('click', () => choose(index)));
  strip.addEventListener('focusout', () => requestAnimationFrame(followCurrent));
  if ('ResizeObserver' in window) new ResizeObserver(followCurrent).observe(strip);
  strip.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const index = buttons.indexOf(event.target);
    if (index < 0) return;
    const next = {
      ArrowLeft: (index + buttons.length - 1) % buttons.length,
      ArrowUp: (index + buttons.length - 1) % buttons.length,
      ArrowRight: (index + 1) % buttons.length,
      ArrowDown: (index + 1) % buttons.length,
      Home: 0,
      End: buttons.length - 1
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    buttons[next].focus({preventScroll: true});
    buttons[next].click();
  });
  position.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    if (event.pointerType === 'touch') {
      touchSeek = {id: event.pointerId, x: event.clientX, y: event.clientY, value: null};
      return;
    }
    dragging = true;
    current?.video.pause();
  });
  function seek(next) {
    paintPosition(next);
    if (!current || request) return select(scene, next, true);
    const media = current.video;
    const clip = clips[scene];
    media.currentTime = (clip.start + next) / clip.fps;
    guard(current);
  }
  position.addEventListener('input', () => {
    const next = position.valueAsNumber;
    if (touchSeek) {
      touchSeek.value = next;
      paintPosition(offset);
    } else seek(next);
  });
  window.addEventListener('pointermove', event => {
    if (!touchSeek || touchSeek.id !== event.pointerId || touchSeek.axis) return;
    const dx = Math.abs(event.clientX - touchSeek.x);
    const dy = Math.abs(event.clientY - touchSeek.y);
    if (Math.max(dx, dy) >= 6) touchSeek.axis = dx > dy ? 'x' : 'y';
  }, {passive: true});
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, event => {
    if (touchSeek?.id === event.pointerId) {
      const gesture = touchSeek;
      touchSeek = null;
      if (type === 'pointerup' && gesture.axis !== 'y' && gesture.value !== null) seek(gesture.value);
      else paintPosition(offset);
    }
    finishDrag();
  });
  position.addEventListener('blur', finishDrag);
  position.addEventListener('keydown', event => {
    if (event.key !== ' ') return;
    event.preventDefault();
    if (!event.repeat) toggle();
  });

  for (const slot of slots) {
    const video = slot.video;
    video.muted = true;
    video.addEventListener('loadedmetadata', () => prime(slot));
    for (const event of ['loadeddata', 'canplay', 'seeked']) {
      video.addEventListener(event, () => {
        if (slot === current && !request && !video.seeking && video.readyState >= 2) disarm();
        settle(slot);
        if (slot === current) playbackState();
      });
    }
    for (const event of ['play', 'playing', 'pause']) {
      video.addEventListener(event, () => {
        if (slot === current) playbackState();
      });
    }
    video.addEventListener('ended', () => {
      if (slot === current && !request && wanted && !dragging) select(upcoming(), 0);
    });
    for (const event of ['waiting', 'stalled']) {
      video.addEventListener(event, () => {
        if ((slot === current && !request) || slot === request?.slot) guard(slot);
      });
    }
    video.addEventListener('error', () => { if (video.error) fail(slot); });
    video.addEventListener('playing', () => { if (slot === current) disarm(); });
  }

  modes.forEach(button => button.addEventListener('click', () => mode(button.dataset.border)));
  mode(modes.find(button => button.getAttribute('aria-pressed') === 'true')?.dataset.border);

  document.addEventListener('play', event => {
    if (!other(event.target)) return;
    if (request) request.explicit = false;
    reconcile();
  }, true);
  document.addEventListener('pause', event => {
    if (!frame.contains(event.target) && event.target instanceof HTMLVideoElement && allowed()) {
      requestAnimationFrame(() => reconcile());
    }
  }, true);
  document.addEventListener('visibilitychange', () => reconcile());
  window.addEventListener('pagehide', () => { disarm(); current?.video.pause(); });
  window.addEventListener('pageshow', () => reconcile());
  reduced.addEventListener?.('change', () => {
    if (reduced.matches) {
      wanted = false;
      reconcile();
    }
  });

  const native = () => document.fullscreenElement === figure || document.webkitFullscreenElement === figure;

  function fullscreenState() {
    const on = native() || fallback;
    figure.classList.toggle('bs-full', on);
    expand.classList.toggle('is-on', on);
    expand.title = on ? 'Exit full screen' : 'Full screen';
    expand.setAttribute('aria-label', expand.title);
    if (!on) {
      oldInert.forEach(el => el.inert = false);
      oldInert = [];
    }
    reconcile();
  }

  function overlay() {
    fallback = true;
    for (let el = figure; el && el !== document.body; el = el.parentElement) {
      for (const sibling of el.parentElement.children) {
        if (sibling !== el && !sibling.inert) {
          sibling.inert = true;
          oldInert.push(sibling);
        }
      }
    }
    fullscreenState();
    expand.focus({preventScroll: true});
  }

  function closeOverlay() {
    fallback = false;
    fullscreenState();
    expand.focus({preventScroll: true});
  }

  expand.addEventListener('click', async () => {
    if (fallback) return closeOverlay();
    if (native()) return (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    const enter = figure.requestFullscreen || figure.webkitRequestFullscreen;
    if (!enter) return overlay();
    try { await enter.call(figure); } catch { overlay(); }
  });
  document.addEventListener('keydown', event => {
    if (fallback && event.key === 'Escape') closeOverlay();
  });
  document.addEventListener('fullscreenchange', fullscreenState);
  document.addEventListener('webkitfullscreenchange', fullscreenState);

  root.hidden = false;
  update(0, 0);
  playbackState();
  if ('IntersectionObserver' in window) {
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      if (!saver && !current && !request) prepare(slots[0], 0, 0);
      near.disconnect();
    }, {rootMargin: matchMedia('(max-width: 760px)').matches ? '270px 0px' : '680px 0px'});
    near.observe(frame);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= .20;
      if (!visible) disarm();
      reconcile();
    }, {threshold: [0, .20]}).observe(frame);
  } else {
    visible = true;
    wanted = false;
  }
})();
