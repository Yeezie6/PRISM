(() => {
  const demo = document.querySelector('#dexwla .dx-demo');
  if (!demo) return;
  const video = demo.querySelector('video');
  const views = [...demo.querySelectorAll('canvas')].map(c => c.getContext('2d', { alpha: false }));
  if (views.some(view => !view)) return;

  const controls = demo.querySelector('.dx-toolbar');
  const play = demo.querySelector('.dx-toggle');
  const time = demo.querySelector('.dx-time');
  const clips = [...demo.querySelectorAll('.dx-clips button')];
  const action = demo.querySelector('.dx-action');
  const notice = demo.querySelector('.dx-notice');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const fps = 30;
  let current = clips[0], visible = false, wanted = !motion.matches;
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
  function load() {
    if (video.getAttribute('src') === current.dataset.video && !video.error) return;
    notice.hidden = true;
    // Also decode a requested still when autoplay is disabled.
    video.preload = 'auto';
    video.src = current.dataset.video;
    video.load();
  }
  function sync() {
    if (visible && wanted && !document.hidden) {
      load();
      video.play().catch(error => {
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
    sync();
  });
  clips[0].dataset.action = action.textContent;
  for (const clip of clips) {
    clip.addEventListener('click', () => {
      if (current === clip) return;
      current = clip;
      video.pause();
      pendingFrame = null;
      demo.classList.remove('dx-ready');
      for (const button of clips) button.setAttribute('aria-pressed', String(button === clip));
      for (const img of demo.querySelectorAll('img')) img.src = clip.dataset.poster;
      action.textContent = clip.dataset.action;
      time.max = Number(clip.dataset.frames) - 1;
      position(0);
      load();
      sync();
    });
  }

  video.muted = true;
  video.addEventListener('playing', playbackState);
  video.addEventListener('pause', playbackState);
  video.addEventListener('loadedmetadata', seek);
  for (const type of ['loadeddata', 'seeked']) video.addEventListener(type, () => draw());
  video.addEventListener('error', () => {
    demo.classList.remove('dx-ready');
    notice.textContent = 'The video could not load. Press play to retry.';
    notice.hidden = false;
    playbackState();
  });
  motion.addEventListener('change', () => { wanted = !motion.matches; sync(); });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pageshow', sync);
  window.addEventListener('pagehide', () => video.pause());
  controls.hidden = false;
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
