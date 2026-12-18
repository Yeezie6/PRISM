// Playback uses the same timeline and audio at either resolution. Keep the
// original MP4 in the markup for downloads and browsers without scripting.
(() => {
  'use strict';
  const connection = navigator.connection;
  const save = !!connection?.saveData;
  const constrained = save || /2g|3g/.test(connection?.effectiveType || '') ||
    (connection?.downlink > 0 && connection.downlink < 5.4);
  const compact = constrained || matchMedia('(max-width: 760px)').matches;
  const versions = {
    "compare-h2o.mp4": "283d1a9178",
    "compare-oak.mp4": "a0de17135f",
    "dexwla-aoe.mp4": "101a49e946",
    "dexwla-ice.mp4": "9ca394b537",
    "mix-ego10k-02.mp4": "e5d9e0b8ee",
    "mix-ego10k-03.mp4": "fd4e662d5c",
    "mix-egodex-04.mp4": "e79db068c8",
    "mix-eidon-03.mp4": "cfe9a36d2e",
    "mix-native-epic-03.mp4": "35a59b0e6a",
    "mix-native-epic-08.mp4": "d37ce35b32",
    "mix-openaoe-09.mp4": "8d88b71549",
    "models-fabric.mp4": "793438445d",
    "models-parts.mp4": "e77f86017d",
    "motion-assembly.mp4": "91b147a5ad",
    "motion-beads.mp4": "1157a13c32",
    "motion-box.mp4": "8c57a6cc2b",
    "motion-caps.mp4": "cc82ed9095",
    "motion-carton.mp4": "f9edb0ebc9",
    "motion-casing.mp4": "34b24d7b6e",
    "motion-eggs.mp4": "0fca37704f",
    "motion-lotion.mp4": "8993b57b0a",
    "motion-pitcher.mp4": "d3c5ab8890",
    "motion-sketch.mp4": "5e7046972a",
    "motion-tubes.mp4": "03c50c9e07",
    "outside.mp4": "e99d9e0ded",
    "stable-01.mp4": "6530c08764",
    "twin-h2o-10.mp4": "c050cd0d2b",
    "twin-h2o-12.mp4": "27ab251b39",
    "twin-oakink2-09.mp4": "632cb45a9e",
    "twin-oakink2-13.mp4": "f1b9104168",
    "wall-mobile.mp4": "a14c885588",
    "wall-mobile.webp": "a16eefe1fe",
    "wall.mp4": "ea393105ff",
    "wall.webp": "7160bc3c8e"
};
  function stream(path) {
    const url = new URL(path, document.baseURI);
    const name = url.pathname.split('/').pop();
    if (!versions[name]) return path;
    return new URL('assets/stream/' + name + '?v=' + versions[name], document.baseURI).href;
  }

  // Prime the actual player so that a subsequent range request reuses its buffer.
  // Use new geometry on tab changes and never fetch all gallery tabs up front.
  function near(el, action, margin = 700) {
    if (!el || save || !window.IntersectionObserver) return;
    const io = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      io.disconnect();
      action();
    }, {rootMargin: margin + 'px 0px'});
    // The gallery resolves its initial tab after the players are wired.
    if (document.readyState === 'complete') io.observe(el);
    else document.addEventListener('DOMContentLoaded', () => io.observe(el), {once:true});
  }
  function buffered(v) {
    const time = v.currentTime;
    const ranges = v.buffered;
    for (let i = 0; i < ranges.length; ++i) {
      if (ranges.start(i) <= time + .06 && ranges.end(i) >= time) return ranges.end(i) - time;
    }
    return 0;
  }
  const warmups = new WeakMap();
  // On autoplay, give the current clip a head start before starting a second
  // transfer. User commands and browsers that limit preload can always proceed.
  function ready(v, resume, seconds = 1.35) {
    if (save || v.error || v.played.length || !v.paused) return true;
    // On portrait phones a small part of the hero can remain above the
    // active demo. Stop its speculative transfer before filling this clip.
    if (compact && film && !pending && film.paused && !film.played.length &&
        film.preload !== 'none' && film.getBoundingClientRect().top < 48) yieldFilm();
    if (v.preload !== 'auto') v.preload = 'auto';
    const end = Number.isFinite(v.duration) ? v.duration - v.currentTime : Infinity;
    if (v.readyState >= 2 && buffered(v) + .07 >= Math.min(seconds, end)) return true;
    const source = v.src;
    const old = warmups.get(v);
    if (old?.src === source) return old.done;
    old?.cancel();
    let timer;
    const job = {src:source, done:false, cancel};
    warmups.set(v, job);
    function cancel() {
      clearTimeout(timer);
      for (const event of ['progress', 'canplay', 'error', 'suspend']) v.removeEventListener(event, check);
    }
    function proceed() {
      cancel();
      job.done = true;
      if (v.src === source && !v.error) resume();
    }
    function check() {
      if (v.src !== source || v.error) { cancel(); warmups.delete(v); return; }
      const left = Number.isFinite(v.duration) ? v.duration - v.currentTime : Infinity;
      if (v.readyState >= 2 && buffered(v) + .07 >= Math.min(seconds, left)) proceed();
    }
    for (const event of ['progress','canplay','error','suspend']) v.addEventListener(event,check);
    // A cold mobile load can spend several seconds on the first frame.
    // Give an active transfer time to fill, but unblock limited preload policies.
    timer = setTimeout(proceed, 9600);
    return false;
  }
  window.methorMedia = {stream, near, ready, buffered, save};

  const film = document.getElementById('research-film');
  if (!film) return;
  const best = film.querySelector('source').src;
  const url = compact ? film.dataset.compact : film.dataset.hd;
  const start = document.getElementById('film-start');
  const text = start.querySelector('span');
  const timeout = compact ? 11000 : 9500;
  const reserve = compact ? 10 : 9;
  const warm = !save && (!location.hash || ['#film', '#top', '#teaser'].includes(location.hash));
  let pending = false, timer = 0, released = false, fallback = false;
  // Loading an off-screen film can starve a clip reached by a direct link.
  film.preload = warm ? 'auto' : 'none';
  film.src = url;

  function yieldFilm() {
    if (!film.paused || film.played.length || film.currentTime || film.preload === 'none') return;
    film.preload = 'none';
    // Changing preload alone doesn't cancel a transfer already in progress.
    if (film.networkState === film.NETWORK_LOADING) film.load();
  }
  function release() {
    if (released) return;
    released = true;
    clearTimeout(timer);
    const focus = document.activeElement === start;
    start.hidden = true;
    film.controls = true;
    if (focus) film.focus({preventScroll:true});
    for (const ev of ['progress','canplay','canplaythrough','loadeddata']) film.removeEventListener(ev, progress);
    if (pending && film.paused && !document.hidden && !film.error) {
      // A platform can require a fresh gesture. Its native controls remain available.
      film.play().catch(() => {});
    }
    pending = false;
  }
  function progress() {
    if (released) return;
    const ahead = buffered(film);
    if (ahead >= reserve && film.readyState >= 2) { release(); return; }
    if (pending) start.style.setProperty('--buffer', Math.min(100,100*ahead/reserve) + '%');
  }
  function cancel() {
    pending = false;
    clearTimeout(timer);
    start.setAttribute('aria-label','Play film');
    start.removeAttribute('data-pending');
    text.textContent = '';
  }
  function request() {
    if (pending) { cancel(); return; }
    pending = true;
    start.setAttribute('aria-label','Cancel film playback');
    start.setAttribute('data-pending','');
    text.textContent = 'Preparing film…';
    film.preload = 'auto';
    // Some mobile browsers never fetch past metadata until a play gesture.
    if (film.networkState === film.NETWORK_IDLE && !buffered(film)) { release(); return; }
    timer = setTimeout(release, timeout);
    progress();
  }
  // Remove this temporary start control once there is a cushion. Do not
  // pause an already-playing film to manage buffering or switch resolutions.
  if (!save && 'IntersectionObserver' in window && !/iP(ad|hone|od)/.test(navigator.userAgent)) {
    film.controls = false;
    start.hidden = false;
    start.addEventListener('click',request);
    for (const ev of ['progress','canplay','canplaythrough','loadeddata']) film.addEventListener(ev,progress);
    film.addEventListener('play',release,{once:true});
    new IntersectionObserver(([entry]) => {
      // On small screens the bottom of the film can overlap the next demo.
      // Yield bandwidth when the demo becomes the primary view.
      if (entry.isIntersecting && (pending || entry.intersectionRatio >= .9 ||
          entry.boundingClientRect.top >= 48 || entry.boundingClientRect.height > innerHeight)) {
        if (film.preload !== 'auto') film.preload='auto';
      } else if (!document.fullscreenElement && document.pictureInPictureElement !== film) {
        if (pending) cancel();
        yieldFilm();
      }
    }, {rootMargin: '-48px 0px 0px', threshold: [0, .9]}).observe(film);
    document.addEventListener('visibilitychange',() => { if(document.hidden && pending) cancel(); });
  } else {
    release();
  }
  film.addEventListener('error', e => {
    if (e.target !== film || fallback || film.currentSrc === best) return;
    e.stopImmediatePropagation();
    fallback = true;
    const resume = pending || !film.paused;
    pending = false;
    release();
    film.src = best;
    if (resume) film.play().catch(() => {});
  },true);
})();
