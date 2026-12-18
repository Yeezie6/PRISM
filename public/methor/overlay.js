;(() => {
  'use strict';
  const root = document.getElementById('overlays');
  if (!root || root.hasAttribute('data-ov-ready')) return;
  const get = s => root.querySelector(s);
  const player = get('.ov-player'), video = get('#ov-video'), picture = get('.ov-picture');
  const seek = get('#ov-seek'), clock = get('output'), speed = get('select');
  const toggle = get('.ov-toggle'), full = get('.ov-full'), error = get('.ov-error');
  const scenes = [...root.querySelectorAll('[data-ov-scene]')];
  const baselines = [...root.querySelectorAll('.ov-baselines button')];
  const narrow = matchMedia('(max-width:680px)'), reduced = matchMedia('(prefers-reduced-motion:reduce)');
  if (!video?.canPlayType('video/mp4') || !('IntersectionObserver' in window)) return;
  const canvas = get('#ov-pair'), ctx = canvas.getContext('2d'), poster = new Image();
  if (!ctx) return;
  const fps = 30;
  const media = window.methorMedia;
  const movieURL = i => {
    const original = 'assets/models-' + scenes[i].dataset.ovScene + '.mp4';
    return media?.stream(original) ?? original;
  };
  // Only the two small Factory comparisons are looped. Cache the alternate
  // while this one plays so a switch doesn't have to start a network round trip.
  const cached = new Map();
  let pending;
  function prepareNext() {
    if (!media || media.save || scenes.length !== 2 || video.paused || document.hidden) return;
    const next = 1 - scene;
    if (cached.has(next) || pending || !window.fetch) return;
    const job = new AbortController();
    pending = job;
    fetch(movieURL(next),{signal:job.signal, priority:'low'})
      .then(response => { if (!response.ok) throw new Error(); return response.blob(); })
      .then(blob => {
        if (blob.size && !job.signal.aborted) cached.set(next, URL.createObjectURL(blob));
      })
      .catch(() => {}) // A normal media request still works if prefetch was declined.
      .finally(() => { if (pending === job) pending = null; });
  }
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    pending?.abort();
    for (const src of cached.values()) URL.revokeObjectURL(src);
    cached.clear();
  });
  const others = () => [...document.querySelectorAll('video')].filter(v => v !== video && !v.paused && !v.ended);
  const fullscreen = () => document.fullscreenElement === player || video.webkitDisplayingFullscreen;
  let scene = 0, baseline = 0, pendingFrame = null, touchSeek = null, anim = 0, wait = 0;
  let wanted = !video.paused || (!reduced.matches && !navigator.connection?.saveData && !video.played.length);
  function label(button, text) {
    button.title = text;
    button.setAttribute('aria-label', text);
  }
  // Both panels are cut from the same decoded video frame, including while paused.
  function renderPair() {
    if (!narrow.matches) return;
    const source = video.readyState >= 2 ? video : poster;
    const width = (source.videoWidth || source.naturalWidth) / 3;
    const height = source.videoHeight || source.naturalHeight;
    if (!width || !height) return;
    ctx.drawImage(source, 0, 0, width, height, 0, 0, 576, 576);
    ctx.drawImage(source, (baseline + 1) * width, 0, width, height, 576, 0, 576, 576);
  }
  function layout() {
    root.toggleAttribute('data-ov-pair', narrow.matches);
    const action = scene ? 'Picking up a part' : 'Aligning fabric';
    const names = narrow.matches ? 'MetHoR and ' + baselines[baseline].textContent : 'MetHoR, HaWoR and WiLoR';
    video.setAttribute('aria-label', action + '. Hand meshes from ' + names + ', from left to right.');
    if (narrow.matches && poster.src !== video.poster) poster.src = video.poster;
    renderPair();
  }
  function position() {
    const frames = Math.round((video.duration || (scene ? 2 : 3.8)) * fps);
    const preview = touchSeek?.axis === 'x' ? touchSeek.frame : null;
    const frame = preview ?? pendingFrame ?? Math.min(frames - 1, Math.floor(video.currentTime * fps + .001));
    const time = (frame / fps).toFixed(1) + ' / ' + (frames / fps).toFixed(1) + ' s';
    if (+seek.max !== frames - 1) seek.max = frames - 1;
    if (clock.value !== time) clock.value = time;
    if (+seek.value !== frame) seek.value = frame;
    seek.setAttribute('aria-valuetext', 'Frame ' + (frame + 1) + ' of ' + frames);
    seek.style.setProperty('--ov-time', (100 * frame / (frames - 1)) + '%');
    renderPair();
  }
  function tick() {
    position();
    anim = video.paused || document.hidden ? 0 : requestAnimationFrame(tick);
  }
  function controls() {
    label(toggle, video.error ? 'Retry comparison' : video.paused ? 'Play comparison' : 'Pause comparison');
    toggle.querySelector('use').setAttribute('href', video.error ? '#reset' : video.paused ? '#playIcon' : '#pauseIcon');
    cancelAnimationFrame(anim);
    tick();
    clearTimeout(wait);
    get('.ov-wait').hidden = true;
    if (!video.paused && video.readyState < 3) wait = setTimeout(() => { get('.ov-wait').hidden = false; }, 600);
  }
  function inView() {
    const r = picture.getBoundingClientRect();
    const top = document.querySelector('.site-head')?.getBoundingClientRect().bottom || 0;
    return r.width > 0 && Math.min(r.bottom,innerHeight) - Math.max(r.top,top) >= .4 * Math.min(r.height,innerHeight-top);
  }
  function refresh(explicit = false) {
    if (document.hidden || !wanted || (!fullscreen() && !explicit && !inView()) || document.querySelector('dialog[open]')) {
      if (!video.paused) video.pause();
      return;
    }
    if (!video.paused || video.error) return;
    const playing = others();
    if (playing.length && !explicit) return;
    playing.forEach(v => v.pause());
    if (!explicit && media && !cached.has(scene) && !media.ready(video, refresh, 1.45)) return;
    video.play().catch(e => {
      if (e.name !== 'AbortError' && video.paused) wanted = false;
      controls();
    });
  }
  function playPause() {
    wanted = video.paused || !!video.error;
    if (video.error) {
      error.hidden = true;
      seek.disabled = false;
      video.load();
    }
    refresh(true);
  }
  function applySeek() {
    if (pendingFrame === null || !video.readyState) return;
    video.currentTime = (pendingFrame + .1) / fps;
    pendingFrame = null;
  }
  function commit(frame) {
    wanted = false;
    video.pause();
    pendingFrame = frame;
    if (!video.readyState) {
      video.preload = 'auto';
      if (video.networkState !== video.NETWORK_LOADING) video.load();
    } else applySeek();
    position();
  }
  // Native range inputs can dispatch input before a vertical scroll cancels
  // the pointer. Commit taps and horizontal drags only once the finger lifts.
  seek.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || e.pointerType !== 'touch') return;
    touchSeek = {id:e.pointerId, x:e.clientX, y:e.clientY, scene, wanted, time:video.currentTime, frame:null};
  });
  window.addEventListener('pointermove', e => {
    const g = touchSeek;
    if (!g || g.id !== e.pointerId || g.axis) return;
    const dx = Math.abs(e.clientX-g.x), dy = Math.abs(e.clientY-g.y);
    if (Math.max(dx,dy) >= 6) g.axis = dx > dy ? 'x' : 'y';
  }, {passive:true});
  for (const type of ['pointerup','pointercancel']) window.addEventListener(type, e => {
    const g = touchSeek;
    if (!g || g.id !== e.pointerId) return;
    touchSeek = null;
    if (type === 'pointerup' && g.axis !== 'y' && g.frame !== null &&
        g.scene === scene && g.wanted === wanted && (wanted || g.time === video.currentTime)) commit(g.frame);
    else position();
  });
  seek.addEventListener('input', () => {
    if (!touchSeek) { commit(+seek.value); return; }
    touchSeek.frame = +seek.value;
    position();
  });
  seek.addEventListener('keydown', e => {
    if (e.key === ' ') { e.preventDefault(); if (!e.repeat) playPause(); }
  });
  speed.onchange = () => { video.defaultPlaybackRate = video.playbackRate = +speed.value; };
  video.loop = false;
  function showScene(i, explicit) {
    const button = scenes[i];
    if (i === scene) return;
    touchSeek = null;
    scene = i;
    scenes.forEach(b => b.setAttribute('aria-pressed', b === button));
    video.pause();
    pendingFrame = null;
    error.hidden = true;
    seek.disabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const path = 'assets/models-' + button.dataset.ovScene;
    get('.ov-error a').href = path + '.mp4';
    pending?.abort();
    pending = null;
    video.src = cached.get(i) || movieURL(i);
    video.poster = path + '.webp';
    video.load();
    layout();
    controls();
    refresh(explicit);
  }
  scenes.forEach((button, i) => { button.onclick = () => showScene(i, true); });
  video.addEventListener('ended', () => {
    if (wanted && video.ended && scenes.length > 1) showScene((scene + 1) % scenes.length, false);
  });
  for (const [i, button] of baselines.entries()) button.onclick = () => {
    baseline = i;
    baselines.forEach(b => b.setAttribute('aria-pressed', b === button));
    layout();
  };
  picture.onclick = toggle.onclick = get('.ov-error button').onclick = playPause;
  if (document.fullscreenEnabled || video.webkitEnterFullscreen) {
    full.hidden = false;
    full.onclick = async () => {
      try {
        if (document.fullscreenElement === player) await document.exitFullscreen();
        else if (document.fullscreenEnabled) await player.requestFullscreen();
        else video.webkitEnterFullscreen();
      } catch { error.hidden = false; }
    };
    document.addEventListener('fullscreenchange', () => {
      label(full, fullscreen() ? 'Exit full screen' : 'Full screen');
      layout();
    });
  }
  video.addEventListener('loadedmetadata', () => { applySeek(); position(); });
  for (const event of ['loadeddata','seeked','timeupdate']) video.addEventListener(event, position);
  for (const event of ['play','playing','pause','waiting','canplay']) video.addEventListener(event, controls);
  video.addEventListener('error', () => {
    if (!video.error) return;
    wanted = false;
    pendingFrame = null;
    video.pause();
    error.hidden = false;
    seek.disabled = true;
    controls();
  });
  document.addEventListener('play', e => {
    if (e.target instanceof HTMLVideoElement && e.target !== video && !e.target.paused) video.pause();
  }, true);
  document.addEventListener('pause', e => {
    if (e.target !== video && e.target instanceof HTMLVideoElement) requestAnimationFrame(() => refresh());
  }, true);
  document.addEventListener('visibilitychange', () => refresh());
  window.addEventListener('pagehide', () => video.pause());
  window.addEventListener('pageshow', () => refresh());
  reduced.addEventListener('change', () => {
    if (reduced.matches) { wanted = false; video.pause(); }
  });
  narrow.addEventListener('change', layout);
  // An anchor jump can cross multiple thresholds before the callback runs.
  // Use current geometry for playback and for pauses from neighboring videos.
  new IntersectionObserver(() => refresh(), {threshold:[0,.25,.4,.75,1], rootMargin:'-58px 0px 0px'}).observe(picture);
  window.addEventListener('scrollend', () => refresh());
  poster.onload = renderPair;
  if (media) video.src = movieURL(scene);
  media?.near(picture, () => { if (wanted) video.preload = 'auto'; }, 450);
  video.addEventListener('playing', prepareNext);
  video.controls = false;
  video.muted = true;
  get('.ov-controls').hidden = get('.ov-scenes').hidden = false;
  get('.ov-files').hidden = true;
  root.setAttribute('data-ov-ready', '');
  layout();
  controls();
})();
