(() => {
  const demo = document.querySelector('#dexwla .dx-demo');
  if (!demo) return;
  let video = demo.querySelector('video');
  const views = [...demo.querySelectorAll('canvas')].map(c => c.getContext('2d', { alpha: false }));
  if (views.some(view => !view)) return;

  const controls = demo.querySelector('.dx-toolbar');
  const play = demo.querySelector('.dx-toggle');
  const time = demo.querySelector('.dx-time');
  const media = window.methorMedia;
  const clips = [...demo.querySelectorAll('.dx-clips button')];
  const action = demo.querySelector('.dx-action');
  const notice = demo.querySelector('.dx-notice');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  // Keep the next triptych decoded and swap only at a clip boundary.
  const players = clips.map((_, i) => i ? video.cloneNode(false) : video);
  const nextClip = () => clips[(clips.indexOf(current) + 1) % clips.length];
  const fps = 30;
  let current = clips[0], visible = false, wanted = !motion.matches && !media?.save;
  let frameHandle = null, pendingFrame = null;
  const nextFrame = video.requestVideoFrameCallback
    ? fn => video.requestVideoFrameCallback(fn)
    : fn => requestAnimationFrame(fn);
  const cancelFrame = video.cancelVideoFrameCallback
    ? id => video.cancelVideoFrameCallback(id)
    : id => cancelAnimationFrame(id);

  // The views share one decoder. Copy the entire triptych on the same paint,
  // including the first frame after seeking or changing demonstration.
  function position(frame) {
    time.value = frame;
    time.style.setProperty('--played', (100 * time.value / time.max) + '%');
    time.setAttribute('aria-valuetext', (time.value / fps).toFixed(2) + ' seconds');
  }
  function draw(seconds = video.currentTime) {
    if (video.readyState < 2 || video.seeking || pendingFrame !== null) return;
    const w = video.videoWidth / views.length, h = video.videoHeight;
    views.forEach((ctx, i) => {
      ctx.drawImage(video, w * i, 0, w, h, 0, 0, ctx.canvas.width, ctx.canvas.height);
    });
    demo.classList.add('dx-ready');
    position(Math.floor(seconds * fps + 0.0001));
  }
  function animate(_, metadata) {
    frameHandle = null;
    draw(metadata?.mediaTime);
    if (!video.paused && !document.hidden && visible) frameHandle = nextFrame(animate);
  }
  function playbackState() {
    const active = !video.paused;
    play.classList.toggle('dx-playing', active);
    play.setAttribute('aria-label', active ? 'Pause demonstration' : 'Play demonstration');
    if (active && frameHandle === null) frameHandle = nextFrame(animate);
    if (!active && frameHandle !== null) {
      cancelFrame(frameHandle);
      frameHandle = null;
    }
  }
  function prepare(clip) {
    const player = players[clips.indexOf(clip)];
    if (!player.hasAttribute('src') || player.error) {
      player.preload = 'auto';
      player.src = media?.stream(clip.dataset.video) ?? clip.dataset.video;
      player.load();
    }
    return player;
  }
  function load() {
    notice.hidden = true;
    prepare(current);
  }
  function primeNext() {
    if (!visible || video.paused || document.hidden) return;
    const next = prepare(nextClip());
    if (next.readyState && next.currentTime > 0) next.currentTime = 0;
  }
  function sync(explicit = false) {
    if (visible && wanted && !document.hidden) {
      load();
      if (explicit !== true && media && !media.ready(video, sync, 2.3)) return;
      const starting = video;
      starting.play().catch(error => {
        if (starting !== video) return;
        if (error.name === 'NotAllowedError') wanted = false;
        playbackState();
      });
    } else {
      video.pause();
    }
    playbackState();
  }
  function seek() {
    if (!video.readyState || pendingFrame === null) return;
    const frame = pendingFrame;
    pendingFrame = null;
    video.currentTime = (frame + .1) / fps;
  }
  time.addEventListener('input', () => {
    wanted = false;
    video.pause();
    pendingFrame = time.valueAsNumber;
    position(pendingFrame);
    load();
    seek();
  });
  play.addEventListener('click', () => {
    wanted = video.paused;
    sync(true);
  });
  clips[0].dataset.action = action.textContent;
  function select(clip) {
    if (clip === current) return;
    video.pause();
    playbackState(); // Cancel the outgoing player's frame callback before swapping.
    pendingFrame = null;
    current = clip;
    const incoming = prepare(clip);
    video.replaceWith(incoming);
    video = incoming;
    if (video.readyState && video.currentTime > 0) video.currentTime = 0;
    for (const button of clips) button.setAttribute('aria-pressed', String(button === clip));
    action.textContent = clip.dataset.action;
    time.max = Number(clip.dataset.frames) - 1;
    position(0);
    notice.hidden = true;
    // Keep the previous canvas until all three views have a new frame.
    draw();
    sync();
  }
  for (const clip of clips) clip.addEventListener('click', () => select(clip));

  for (const player of players) {
    player.muted = true;
    const on = (type, callback) => player.addEventListener(type, () => {
      if (player === video) callback();
    });
    on('playing', () => { playbackState(); primeNext(); });
    on('pause', playbackState);
    on('loadedmetadata', seek);
    on('loadeddata', draw);
    on('seeked', draw);
    on('ended', () => {
      if (player.ended && wanted) select(nextClip());
    });
    on('error', () => {
      for (const img of demo.querySelectorAll('img')) img.src = current.dataset.poster;
      demo.classList.remove('dx-ready');
      notice.textContent = 'The video could not load. Press play to retry.';
      notice.hidden = false;
      playbackState();
    });
  }
  motion.addEventListener('change', () => { wanted = !motion.matches; sync(); });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pageshow', sync);
  window.addEventListener('pagehide', () => video.pause());
  controls.hidden = false;
  media?.near(demo, () => { if (wanted) load(); }, 650);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= .15;
      sync();
    }, { threshold: [0, .15] }).observe(demo);
  } else {
    visible = true;
    sync();
  }
})();
