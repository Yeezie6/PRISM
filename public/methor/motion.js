// The native player remains usable if this script or an earlier dependency fails.
(() => {
  const root=document.getElementById('teaser');
  if(!root)return;
  const part=id=>root.querySelector('#teaser-'+id);
  const video=part('video'), still=part('still'), toggle=part('toggle'), seek=part('seek');
  const sound=part('sound'), volume=part('volume'), full=part('full'), status=part('status');
  const demo=document.querySelector('#player video');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const visible=(el,fraction=.15)=>{
    const box=el.getBoundingClientRect();
    const height=Math.min(innerHeight,box.bottom)-Math.max(58,box.top);
    return box.height>0&&height>=box.height*fraction;
  };
  const others=()=>[...document.querySelectorAll('video')].filter(el=>el!==video&&!el.paused);
  const label=(button,text)=>{button.title=text;button.setAttribute('aria-label',text)};
  const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  function progress(){
    const duration=Number.isFinite(video.duration)?video.duration:21;
    const t=video.ended?duration:video.currentTime;
    seek.disabled=!video.readyState||!!video.error;
    seek.max=String(duration);
    seek.value=String(t);
    seek.style.setProperty('--fill',100*t/duration+'%');
    seek.setAttribute('aria-valuetext',Math.round(t*10)/10+' of '+Math.round(duration)+' seconds');
    part('time').textContent=clock(t);
    part('length').textContent=clock(duration);
  }
  function audio(){
    const value=video.muted?0:Math.round(100*video.volume);
    volume.value=String(value);
    volume.setAttribute('aria-valuetext',value+'%');
    volume.style.setProperty('--fill',value+'%');
    sound.classList.toggle('audible',value>0);
    label(sound,value?'Mute preview':'Unmute preview');
  }
  let waiting;
  function update(){
    if(video.error&&!video.paused)video.pause();
    const action=video.error?'Retry':video.ended?'Replay':video.paused?'Play':'Pause';
    label(toggle,action+' preview');
    toggle.querySelector('use').setAttribute('href',action==='Pause'?'#pauseIcon':action==='Play'?'#playIcon':'#reset');
    video.hidden=!!video.error;
    still.hidden=!video.hidden;
    clearTimeout(waiting);
    status.textContent=video.error?'Preview unavailable. Select Retry to try again.':'';
    if(!video.paused&&!video.error&&video.readyState<3){
      waiting=setTimeout(()=>{status.textContent='Loading preview…'},1100);
    }
    progress();
  }
  let first=!motion.matches&&!navigator.connection?.saveData&&['','#top','#teaser'].includes(location.hash);
  let heldDemo=false;
  function pause(){
    first=false;
    if(video.paused)return;
    video.pause();
    update();
  }
  function holdOthers(){
    for(const other of others()){
      if(other===demo)heldDemo=true;
      other.pause();
    }
  }
  function begin(){
    // Recenter a deliberately selected preview if only its control bar is visible.
    if(!first&&!visible(video.hidden?still:video))root.scrollIntoView({block:'center',behavior:'instant'});
    first=false;
    holdOthers();
    if(video.error)video.load();
    if(video.ended)video.currentTime=0;
    video.play().catch(()=>{
      // Autoplay restrictions leave a normal Play button and the real poster.
      if(video.paused||video.error)update();
    });
    update();
  }
  function switchPlay(){if(video.paused||video.error||video.ended)begin();else pause()}
  toggle.onclick=video.onclick=switchPlay;
  seek.oninput=()=>{video.currentTime=Number(seek.value);update()};
  sound.onclick=()=>{
    if(!video.volume){video.volume=.7;video.muted=false}
    else video.muted=!video.muted;
    audio();
  };
  volume.oninput=()=>{
    video.volume=Number(volume.value)/100;
    video.muted=!video.volume;
    audio();
  };
  full.hidden=!document.fullscreenEnabled&&!video.webkitEnterFullscreen;
  full.onclick=async()=>{
    try{
      if(document.fullscreenElement===root)await document.exitFullscreen();
      else if(document.fullscreenEnabled)await root.requestFullscreen();
      else video.webkitEnterFullscreen();
    }catch{status.textContent='Full screen is unavailable.'}
  };
  document.addEventListener('fullscreenchange',()=>{
    label(full,document.fullscreenElement===root?'Exit full screen':'Full screen');
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&document.fullscreenElement===root){
      e.preventDefault();
      document.exitFullscreen().then(()=>full.focus({preventScroll:true})).catch(()=>{});
    }
  });
  video.addEventListener('volumechange',audio);
  for(const event of ['loadedmetadata','durationchange','timeupdate'])video.addEventListener(event,progress);
  for(const event of ['play','pause','playing','waiting','canplay','ended','error','seeked'])video.addEventListener(event,update);
  // The demo also autoplays when a corner enters the viewport. Hold just that
  // automatic start on tall screens. An explicit demo action always wins.
  function release(){
    if(!heldDemo||document.hidden)return;
    heldDemo=false;
    if(!motion.matches&&visible(demo.closest('.screens')||demo,.25)&&!demo.error&&!others().length&&!document.querySelector('dialog[open]')){
      demo.play().catch(()=>{});
    }
  }
  document.addEventListener('play',e=>{
    const next=e.target;
    if(!(next instanceof HTMLVideoElement)||next.paused)return;
    if(next===video){
      holdOthers();
    }else if(next===demo&&(first||!video.paused)&&visible(video)){
      heldDemo=true;
      next.pause();
    }else{
      heldDemo=false;
      pause();
    }
  },true);
  document.addEventListener('click',e=>{
    if(e.target.closest('#player,#demo [data-clip],#figureTime')){
      heldDemo=false;
      pause();
    }else if(e.target.closest('a[href="#demo"]')){
      pause();
      release();
    }
  },true);
  demo?.closest('#player')?.addEventListener('keydown',e=>{
    if(e.key===' '||e.key==='Enter'||e.key.startsWith('Arrow')){
      heldDemo=false;
      pause();
    }
  },true);
  function check(){
    if(document.hidden){if(!video.paused)pause();return}
    if(!visible(video)){
      if(!video.paused)pause();
      release();
    }else if(first&&!others().some(el=>el!==demo)){
      begin();
    }
  }
  motion.addEventListener('change',()=>{if(motion.matches){heldDemo=false;pause()}});
  document.addEventListener('visibilitychange',check);
  if(window.IntersectionObserver)new IntersectionObserver(check,{rootMargin:'-58px 0px 0px',threshold:[0,.15]}).observe(video);
  else window.addEventListener('scroll',check,{passive:true});
  video.controls=false;
  root.querySelector('.teaser-transport').hidden=false;
  audio();update();check();
})();

;
// Static links and native controls remain usable if enhancement is unavailable.
;(() => {
  'use strict';
  const root = document.getElementById('motion-clips');
  if (!root || root.hasAttribute('data-mc-ready')) return;
  const get = selector => root.querySelector(selector);
  const list = get('.mc-list'), links = [...root.querySelectorAll('.motion-choice')];
  const player = get('.mc-player'), video = get('#motion-player');
  const toggle = get('.mc-toggle'), seek = get('.mc-seek'), full = get('.mc-full');
  const elapsed = get('.mc-clock span'), duration = get('.mc-clock span:last-child');
  const error = get('.mc-error'), waiting = get('.mc-buffer');
  if (!video || !video.canPlayType('video/mp4') || !links.length || !list || !player ||
      !toggle || !seek || !full || !elapsed || !duration || !error || !waiting) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const saveData = !!navigator.connection?.saveData;
  const automatic = () => !reduced.matches && !saveData && 'IntersectionObserver' in window;
  let index = 0, wanted = !video.paused || (automatic() && !video.played.length);
  let inView = false, scrubbing = false, serial = 0, clockFrame = 0, waitTimer = 0;
  let requested = false, pendingSeek = null, touchSeek = null, failed = false;
  const current = () => links[index];
  const length = () => Number.isFinite(video.duration) && video.duration > 0
    ? video.duration : Number(current().dataset.seconds);
  const isFull = () => document.fullscreenElement === player || !!video.webkitDisplayingFullscreen;
  const active = el => el !== video && el instanceof HTMLVideoElement && el.isConnected && !el.paused && !el.ended;
  const others = () => [...document.querySelectorAll('video')].filter(active);
  const eligible = () => !document.hidden && (inView || isFull()) && !document.querySelector('dialog[open]');
  const title = link => link.querySelector('strong').textContent;
  // Reuse the selected thumbnail while the video element clears its previous
  // frame. The player stays interactive and we never preload a second movie.
  const cover = new Image();
  cover.alt = '';
  cover.hidden = true;
  cover.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none';
  video.after(cover);
  function uncover() {
    if (cover.hidden) return;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (video.readyState >= 2 && video.currentSrc === current().href) cover.hidden = true;
    }));
  }
  const stamp = n => {
    const t = Math.max(0, Math.round(n * 10)), s = Math.floor(t % 600 / 10);
    return Math.floor(t / 600) + ':' + String(s).padStart(2, '0') + '.' + (t % 10);
  };

  function position() {
    const preview = touchSeek?.axis === 'x' ? touchSeek.value : null;
    const d = length(), t = Math.min(preview ?? pendingSeek ?? video.currentTime, d);
    if (!Number.isFinite(d) || d <= 0 || !Number.isFinite(t)) return;
    const value = d < 60 ? t.toFixed(1) : stamp(t);
    const end = d < 60 ? d.toFixed(1) + ' s' : stamp(d);
    if (elapsed.textContent !== value) elapsed.textContent = value;
    if (duration.textContent !== end) duration.textContent = end;
    if (+seek.max !== d) seek.max = d;
    if (!scrubbing) seek.value = t;
    const voiced = t.toFixed(1) + ' seconds of ' + d.toFixed(1) + ' seconds';
    if (seek.getAttribute('aria-valuetext') !== voiced) seek.setAttribute('aria-valuetext', voiced);
    seek.style.setProperty('--mc-progress', (100 * t / d) + '%');
  }
  function tick() {
    clockFrame = 0;
    position();
    if (!video.paused && !video.ended && !document.hidden) clockFrame = requestAnimationFrame(tick);
  }
  function label(button, text) {
    button.setAttribute('aria-label', text);
    button.title = text;
  }
  function controls() {
    const running = !video.paused && !video.ended;
    toggle.classList.toggle('mc-running', running);
    label(toggle, running ? 'Pause clip' : 'Play clip');
    if (!running && clockFrame) { cancelAnimationFrame(clockFrame); clockFrame = 0; }
    if (running && !clockFrame) clockFrame = requestAnimationFrame(tick);
    position();
  }
  function clearWait() {
    clearTimeout(waitTimer);
    waiting.hidden = true;
  }
  function delayWait() {
    clearWait();
    waitTimer = setTimeout(() => {
      if (!video.paused && video.readyState < 3 && !failed) waiting.hidden = false;
    }, 550);
  }
  function suspend() {
    serial++;
    requested = false;
    video.pause();
    clearWait();
    controls();
  }
  function fail() {
    failed = true;
    wanted = false;
    pendingSeek = null;
    suspend();
    error.hidden = false;
    seek.disabled = true;
  }
  function clearError() {
    failed = false;
    error.hidden = true;
    seek.disabled = false;
  }
  function updatePlayback(deliberate = false) {
    if (!wanted || failed || scrubbing || !eligible()) {
      if (!video.paused || requested) suspend();
      return;
    }
    const playing = others();
    if (playing.length && !deliberate) return;
    if (deliberate) for (const el of playing) el.pause();
    if (requested || !video.paused) return;
    // An end reached just as the player went off screen waits for re-entry.
    if (!deliberate && video.ended && automatic() && links.length > 1) {
      choose(index + 1, false, true);
      return;
    }
    const token = ++serial;
    requested = true;
    delayWait();
    Promise.resolve(video.play()).then(() => {
      if (serial !== token) return;
      requested = false;
      clearWait(); controls();
    }, reason => {
      if (serial !== token) return;
      requested = false;
      clearWait();
      if (video.error || reason?.name === 'NotSupportedError') fail();
      else { wanted = false; controls(); }
    });
  }
  function measure() {
    const r = player.getBoundingClientRect();
    const top = document.querySelector('.site-head')?.getBoundingClientRect().bottom || 0;
    const visible = Math.min(innerHeight, r.bottom) - Math.max(top, r.top);
    return r.width > 0 && visible > Math.min(r.height, innerHeight - top) * .34;
  }
  function reveal() {
    if (!isFull()) {
      const box = player.getBoundingClientRect();
      const top = document.querySelector('.site-head')?.getBoundingClientRect().bottom || 0;
      if (box.top < top - 2 || box.bottom > innerHeight + 2)
        player.scrollIntoView({block:'nearest', behavior:'instant'});
    }
    inView = measure();
  }
  function start() {
    if (failed || video.error) {
      clearError();
      video.load();
    }
    reveal();
    wanted = true;
    updatePlayback(true);
  }
  function playPause() {
    if (video.paused && !requested) { scrubbing = false; start(); }
    else { wanted = false; suspend(); }
  }
  function bringIntoStrip(link) {
    if (list.scrollWidth <= list.clientWidth + 1) return;
    const box = list.getBoundingClientRect(), item = link.getBoundingClientRect();
    if (item.left < box.left || item.right > box.right)
      list.scrollLeft += item.left + item.width / 2 - box.left - box.width / 2;
  }
  function choose(next, focus = false, follow = false) {
    const i = (next + links.length) % links.length, link = links[i];
    if (focus) link.focus({preventScroll:true});
    if (!follow || (!list.matches(':active') && !list.querySelector(':focus-visible'))) bringIntoStrip(link);
    if (i === index) {
      if (failed) start();
      return;
    }
    const resume = wanted;
    suspend();
    current().removeAttribute('aria-current');
    index = i;
    link.setAttribute('aria-current', 'true');
    get('.mc-index').textContent = (i + 1) + ' / ' + links.length;
    // Only announce selections made by the reader, not every playlist item.
    get('#mc-caption').setAttribute('aria-live', follow ? 'off' : 'polite');
    get('#mc-caption strong').textContent = title(link) + '.';
    get('#mc-caption span').textContent = link.dataset.description;
    get('.mc-error a').href = link.href;
    video.setAttribute('aria-label', title(link) + ', ' + link.querySelector('.mc-label span').textContent);
    clearError();
    pendingSeek = null; scrubbing = false;
    cover.src = link.dataset.still;
    cover.hidden = false;
    video.poster = link.dataset.still;
    video.src = link.href;
    video.load();
    controls();
    if (!follow) reveal();
    wanted = resume;
    updatePlayback(!follow);
  }
  for (const [i, link] of links.entries()) {
    link.setAttribute('aria-controls', 'motion-player');
    link.addEventListener('click', e => {
      if (e.button || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      e.preventDefault();
      choose(i);
    });
    link.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      const to = {ArrowLeft:i-1, ArrowRight:i+1, ArrowUp:i-1, ArrowDown:i+1, Home:0, End:links.length-1, ' ':i};
      if (!Object.prototype.hasOwnProperty.call(to, e.key)) return;
      e.preventDefault();
      choose(to[e.key], true);
    });
  }
  get('.mc-prev').addEventListener('click', () => choose(index - 1));
  get('.mc-next').addEventListener('click', () => choose(index + 1));
  get('.mc-retry').addEventListener('click', start);
  video.addEventListener('click', () => { if (!video.controls) playPause(); });
  toggle.addEventListener('click', playPause);

  function applySeek() {
    if (pendingSeek === null || video.readyState < 1) return;
    const t = Math.max(0, Math.min(pendingSeek, Math.max(0, length() - .015)));
    pendingSeek = null;
    video.currentTime = t;
    position();
  }
  function scrub() {
    if (!scrubbing) {
      scrubbing = true;
      wanted = false;
      suspend();
    }
  }
  function finish() {
    if (!scrubbing) return;
    scrubbing = false;
    position();
  }
  function commit(t) {
    scrub();
    pendingSeek = t;
    if (video.readyState >= 1) applySeek();
    else {
      video.preload = 'auto';
      if (video.networkState === 0 || video.networkState === 1) video.load();
    }
    position();
  }
  // A range may fire input before the browser recognizes a vertical pan.
  // Preview the thumb on horizontal motion, but change playback only on release.
  seek.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    if (e.pointerType !== 'touch') { scrub(); return; }
    touchSeek = {id:e.pointerId, x:e.clientX, y:e.clientY, index, wanted, time:video.currentTime, value:null};
  });
  window.addEventListener('pointermove', e => {
    const g = touchSeek;
    if (!g || g.id !== e.pointerId || g.axis) return;
    const dx = Math.abs(e.clientX-g.x), dy = Math.abs(e.clientY-g.y);
    if (Math.max(dx,dy) >= 6) g.axis = dx > dy ? 'x' : 'y';
  }, {passive:true});
  for (const type of ['pointerup','pointercancel']) window.addEventListener(type, e => {
    const g = touchSeek;
    if (g && g.id === e.pointerId) {
      touchSeek = null;
      if (type === 'pointerup' && g.axis !== 'y' && g.value !== null &&
          g.index === index && g.wanted === wanted && (wanted || g.time === video.currentTime)) commit(g.value);
      position();
    }
    finish();
  });
  for (const type of ['change','blur']) seek.addEventListener(type, finish);
  seek.addEventListener('input', () => {
    if (!touchSeek) { commit(seek.valueAsNumber); return; }
    touchSeek.value = seek.valueAsNumber;
    position();
  });
  seek.addEventListener('keydown', e => {
    if (e.key === ' ') { e.preventDefault(); if (!e.repeat) playPause(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const step = e.shiftKey ? 1 : .1;
    const delta = {ArrowLeft:-step,ArrowDown:-step,ArrowRight:step,ArrowUp:step};
    if (!Object.prototype.hasOwnProperty.call(delta, e.key)) return;
    e.preventDefault();
    seek.value = Math.max(0, Math.min(length(), seek.valueAsNumber + delta[e.key]));
    seek.dispatchEvent(new Event('input', {bubbles:true}));
    finish();
  });

  for (const type of ['loadedmetadata','durationchange']) video.addEventListener(type, () => {
    if (video.readyState >= 1) { applySeek(); position(); }
  });
  for (const type of ['timeupdate','seeked']) video.addEventListener(type, position);
  for (const type of ['loadeddata','playing','seeked']) video.addEventListener(type, uncover);
  for (const type of ['play','pause','ended']) video.addEventListener(type, controls);
  video.addEventListener('ended', () => {
    if (!video.ended || !wanted || scrubbing || failed) return;
    if (!automatic()) { wanted = false; return; }
    inView = measure();
    updatePlayback();
  });
  for (const type of ['playing','canplay','pause','error']) video.addEventListener(type, clearWait);
  video.addEventListener('waiting', delayWait);
  video.addEventListener('error', () => { if (video.error) fail(); });
  document.addEventListener('play', event => {
    if (active(event.target) && (!video.paused || requested)) suspend();
  }, true);
  document.addEventListener('pause', event => {
    if (event.target !== video && event.target instanceof HTMLVideoElement)
      requestAnimationFrame(() => updatePlayback());
  }, true);
  document.addEventListener('visibilitychange', () => { inView = measure(); updatePlayback(); });
  window.addEventListener('pagehide', suspend);
  window.addEventListener('pageshow', () => { inView = measure(); updatePlayback(); });
  const reduce = () => {
    if (reduced.matches) { wanted = false; suspend(); }
  };
  if (reduced.addEventListener) reduced.addEventListener('change', reduce);
  else reduced.addListener(reduce);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(() => {
      inView = measure(); updatePlayback();
    }, {threshold:[0,.15,.3,.4,.5,.75,1], rootMargin:'-52px 0px 0px'});
    observer.observe(player);
  } else {
    window.addEventListener('scroll', () => { inView = measure(); updatePlayback(); }, {passive:true});
  }
  function fullscreen() {
    const on = isFull();
    full.classList.toggle('mc-expanded', on);
    label(full, on ? 'Exit full screen' : 'Full screen');
    inView = measure();
    updatePlayback();
  }
  if ((document.fullscreenEnabled && player.requestFullscreen) || video.webkitEnterFullscreen) {
    full.hidden = false;
    full.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement === player) await document.exitFullscreen();
        else if (document.fullscreenEnabled && player.requestFullscreen) await player.requestFullscreen();
        else video.webkitEnterFullscreen();
      } catch {
        if (!video.readyState) { video.preload = 'metadata'; video.load(); }
        else window.open(current().href, '_blank', 'noopener');
      }
    });
    document.addEventListener('fullscreenchange', fullscreen);
    video.addEventListener('webkitbeginfullscreen', fullscreen);
    video.addEventListener('webkitendfullscreen', fullscreen);
  }
  video.muted = true;
  // Leave native single-clip looping intact when enhancement is unavailable.
  video.loop = false;
  video.controls = false;
  get('.mc-controls').hidden = false;
  get('.mc-steps').hidden = false;
  root.setAttribute('data-mc-ready', '');
  if (video.error) fail();
  else controls();
})();

;
// A single video carries each raw/overlay pair, with one frame snapshot per render.
;(() => {
  'use strict';
  const group = document.getElementById('mesh-comparison');
  if (!group || group.hasAttribute('data-mode')) return;
  const paper = group.nextElementSibling, stills = paper?.nextElementSibling;
  const cards = [...group.querySelectorAll('.mp-card')], tabs = [...group.querySelectorAll('[data-mp-mode]')];
  if (!paper || !stills?.querySelector('.wipe') || !cards.length || tabs.length !== 2 ||
      !document.createElement('video').canPlayType('video/mp4') ||
      !document.createElement('canvas').getContext('2d') || !('IntersectionObserver' in window)) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const auto = !reduce.matches && !navigator.connection?.saveData;
  const external = el => el instanceof HTMLVideoElement && el.isConnected && !group.contains(el);
  const active = el => external(el) && !el.paused && !el.ended;
  const others = () => [...document.querySelectorAll('video')].filter(active);
  const clipsMode = () => group.dataset.mode === 'clips';
  const comparisons = [];
  function comparison(card) {
    const get = selector => card.querySelector(selector);
    const movie = get('video'), screen = get('canvas'), view = get('.mp-view');
    const handle = get('.mp-divider'), toggle = get('.mp-play'), seek = get('.mp-time');
    const clock = get('.mp-clock'), busy = get('.mp-loading'), error = get('.mp-failure');
    const name = get('strong').textContent;
    const pair = document.createElement('canvas');
    const source = pair.getContext('2d', {alpha:false}), result = screen.getContext('2d', {alpha:false});
    const rvfc = typeof movie.requestVideoFrameCallback === 'function';
    let requested = false, visible = false, loaded = false, hasFrame = false, failed = false;
    let wanted = auto, token = 0, callback = null, lastT = -1;
    movie.muted = true;
    function divide() {
      const value = handle.valueAsNumber;
      view.style.setProperty('--mp-split',value + '%');
      handle.setAttribute('aria-valuetext', value + '% input, ' + (100 - value) + '% with projected meshes');
      draw();
    }
    function draw() {
      if (!hasFrame || failed) return;
      const w = screen.width, h = screen.height, x = Math.round(w * handle.valueAsNumber / 100);
      // Both draws use the same frozen, full-width snapshot. Dragging never advances time.
      if (x > 0) result.drawImage(pair, 0, 0, x, h, 0, 0, x, h);
      if (x < w) result.drawImage(pair, w + x, 0, w - x, h, x, 0, w - x, h);
    }
    function position(t) {
      if (!Number.isFinite(movie.duration) || !Number.isFinite(t)) return;
      if (+seek.max !== movie.duration) seek.max = movie.duration;
      seek.value = t;
      const now = t.toFixed(1), end = movie.duration.toFixed(1);
      const label = now + ' / ' + end + ' s';
      if (clock.textContent !== label) {
        clock.textContent = label;
        seek.setAttribute('aria-valuetext', now + ' seconds of ' + end + ' seconds');
      }
    }
    function capture(t) {
      if (failed || movie.readyState < 2 || movie.seeking || !movie.videoWidth) return;
      const w = movie.videoWidth / 2, h = movie.videoHeight;
      if (!Number.isInteger(w) || !h) { unavailable(); return; }
      if (pair.width !== w * 2 || pair.height !== h) {
        pair.width = w * 2; pair.height = h;
        screen.width = w; screen.height = h;
      }
      try {
        source.drawImage(movie, 0, 0);
        hasFrame = true; lastT = t;
        draw();
      } catch { unavailable(); return; }
      position(t);
      busy.hidden = true;
      handle.disabled = toggle.disabled = seek.disabled = false;
    }
    function cancel() {
      if (callback === null) return;
      if (rvfc) movie.cancelVideoFrameCallback(callback);
      else cancelAnimationFrame(callback);
      callback = null;
    }
    function frame(now, metadata) {
      callback = null;
      const t = metadata ? metadata.mediaTime : movie.currentTime;
      if (t !== lastT || !hasFrame) capture(t);
      if (!movie.paused && !failed) schedule();
    }
    function schedule() {
      if (callback === null) callback = rvfc ? movie.requestVideoFrameCallback(frame) : requestAnimationFrame(frame);
    }
    function control() {
      const running = !movie.paused && !movie.ended;
      toggle.classList.toggle('mp-playing', running);
      toggle.title = (running ? 'Pause ' : 'Play ') + name;
      toggle.setAttribute('aria-label',toggle.title);
      if (running && !failed) schedule();
    }
    function pause() {
      token++;
      requested = false;
      movie.pause();
      control();
    }
    function unavailable() {
      failed = true;
      pause(); cancel();
      busy.hidden = true; error.hidden = false;
      handle.disabled = toggle.disabled = seek.disabled = true;
    }
    function load() {
      if (loaded || !clipsMode()) return;
      loaded = true;
      failed = hasFrame = false;
      busy.hidden = false; error.hidden = true;
      handle.disabled = toggle.disabled = seek.disabled = true;
      movie.preload = 'auto';
      movie.src = movie.dataset.file;
      movie.load();
    }
    function reconcile(explicit = false) {
      if (!clipsMode() || !visible || document.hidden || document.querySelector('dialog[open]') || !wanted || failed) {
        if (requested || !movie.paused) pause();
        return;
      }
      load();
      const playing = others();
      if (playing.length && !explicit) return;
      if (explicit) playing.forEach(v=>v.pause());
      if (!movie.paused || requested) return;
      requested = true;
      const run = ++token;
      Promise.resolve(movie.play()).then(()=>{
        if (run !== token) return;
        requested = false;
        control();
      }, reason=>{
        if (run !== token) return;
        requested = false;
        if (movie.error || reason?.name === 'NotSupportedError') unavailable();
        else { wanted = false; control(); }
      });
    }
    function refresh(explicit = false) {
      const box = view.getBoundingClientRect();
      const top = document.querySelector('.site-head')?.getBoundingClientRect().bottom || 0;
      const shown = Math.min(innerHeight,box.bottom) - Math.max(top,box.top);
      visible = clipsMode() && box.width > 0 && shown > .28 * Math.min(box.height,innerHeight-top);
      if (visible) load();
      reconcile(explicit);
    }
    function jump() {
      const t = seek.valueAsNumber;
      wanted = false;
      pause(); cancel();
      if (Number.isFinite(movie.duration))
        movie.currentTime = Math.max(0,Math.min(t,movie.duration-.015));
    }
    seek.addEventListener('input',jump);
    seek.addEventListener('keydown',e=>{
      if (e.altKey || e.metaKey || e.ctrlKey || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      seek.value = seek.valueAsNumber + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 1 : .1);
      jump();
    });
    handle.addEventListener('input',divide);
    for (const el of [handle,seek]) el.addEventListener('keydown',e=>{
      if (e.key !== ' ') return;
      e.preventDefault();
      if (!e.repeat) toggle.click();
    });
    toggle.addEventListener('click',()=>{
      if (movie.paused && !requested) { wanted = true; refresh(true); }
      else { wanted = false; pause(); }
    });
    get('.mp-failure button').addEventListener('click',()=>{
      loaded = false; load();
      wanted = true; refresh(true);
    });
    movie.addEventListener('loadeddata',()=>capture(movie.currentTime));
    movie.addEventListener('seeked',()=>capture(movie.currentTime));
    movie.addEventListener('error',()=>{ if (movie.error) unavailable(); });
    for (const type of ['play','pause','ended']) movie.addEventListener(type,control);
    divide();
    const observer = new IntersectionObserver(()=>refresh(),{
      rootMargin:'-52px 0px 0px', threshold:[0,.15,.25,.33,.5,.75,1]
    });
    observer.observe(view);
    return {refresh,pause,reduce:()=>{wanted = false; pause();}};
  }
  function refresh() { comparisons.forEach(c=>c.refresh()); }
  function mode(i) {
    group.dataset.mode = tabs[i].dataset.mpMode;
    tabs.forEach((tab,j)=>tab.setAttribute('aria-pressed',String(i===j)));
    refresh();
  }
  paper.id ||= 'mp-paper-info';
  stills.id ||= 'mp-paper-frames';
  tabs[1].setAttribute('aria-controls',paper.id + ' ' + stills.id);
  tabs.forEach((tab,i)=>{
    tab.addEventListener('click',()=>mode(i));
    tab.addEventListener('keydown',e=>{
      if (!['Home','End','ArrowRight','ArrowLeft'].includes(e.key)) return;
      e.preventDefault();
      const next = e.key==='Home' ? 0 : e.key==='End' ? 1 : 1-i;
      tabs[next].focus();
      mode(next);
    });
  });
  for (const card of cards) comparisons.push(comparison(card));
  document.addEventListener('play',e=>{
    if (active(e.target)) comparisons.forEach(c=>c.pause());
  }, true);
  document.addEventListener('pause',e=>{ if (external(e.target)) requestAnimationFrame(refresh); },true);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pageshow',refresh);
  window.addEventListener('pagehide',()=>comparisons.forEach(c=>c.pause()));
  const preference = () => { if (reduce.matches) comparisons.forEach(c=>c.reduce()); };
  if (reduce.addEventListener) reduce.addEventListener('change',preference);
  else reduce.addListener(preference);
  group.hidden = false;
  mode(0);
})();

;
// Keep page.js's photo links, image dialog and outline switch intact.
(() => {
  const root=document.getElementById('fig-a10');
  if(!root||!document.documentElement.classList.contains('page-ready'))return;
  const find=s=>root.querySelector(s);
  const mode=find('#factory-mode'), toggle=find('#factory-toggle'), status=find('#factory-status');
  const detail=find('#factory-detail').content.firstElementChild.cloneNode(true);
  if(!detail.showModal)return;
  const movie=detail.querySelector('video'), error=detail.querySelector('.factory-error');
  const photos=[...root.querySelectorAll('[data-surface]')];
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let videos=true, requested=!motion.matches&&!navigator.connection?.saveData;
  let current=null, printing=false;
  const items=[...root.querySelectorAll('#factory-grid figure[data-clip-file]')].map(figure=>{
    const anchor=figure.querySelector('a.diagram'), image=anchor.querySelector('img');
    const caption=figure.querySelector('figcaption'), title=figure.dataset.clipTitle||caption.textContent;
    const url=figure.dataset.clipFile, poster=figure.dataset.clipStill||image.dataset.mesh;
    const open=document.createElement('button'), video=document.createElement('video');
    open.type='button';
    open.className='factory-open diagram';
    open.setAttribute('aria-haspopup','dialog');
    open.setAttribute('aria-label','Enlarge video, '+title);
    video.loop=video.defaultMuted=video.muted=video.playsInline=true;
    video.preload='none';
    video.setAttribute('aria-hidden','true');
    open.append(video,anchor.querySelector('span').cloneNode(true));
    anchor.after(open);
    anchor.classList.add('factory-replaced');
    if(figure.dataset.clipTitle){
      const old=document.createElement('span'), replacement=document.createElement('span');
      old.className='factory-caption-old';old.textContent=caption.textContent;
      replacement.className='factory-caption-new';replacement.textContent=title;
      caption.replaceChildren(old,replacement);
    }
    const item={figure,anchor,image,title,url,poster,open,video,visible:false,failed:false};
    open.onclick=()=>enlarge(item);
    video.addEventListener('error',()=>{
      if(!video.error)return;
      item.failed=true;
      open.setAttribute('data-failed','');
      open.setAttribute('aria-label','Retry video, '+title);
      video.pause();
      video.removeAttribute('src');video.load();
      controls();
    });
    return item;
  });
  const group=new Set(items.map(item=>item.video));
  group.add(movie);
  const outside=()=>[...document.querySelectorAll('video')].filter(v=>!group.has(v)&&!v.paused&&!v.error&&!v.ended);
  const allowed=()=>videos&&requested&&!printing&&!document.hidden&&!document.querySelector('dialog[open]')&&!outside().length;
  const running=()=>items.some(item=>!item.video.paused);
  function controls(){
    const failures=items.filter(item=>item.failed);
    const playing=running();
    toggle.querySelector('span').textContent=playing?'Pause all':failures.length===items.length?'Retry all':'Play all';
    toggle.querySelector('use').setAttribute('href',playing?'#pauseIcon':'#playIcon');
    status.textContent=videos&&failures.length?'Select a still marked Retry to reload that clip.':'';
  }
  function repaired(item){
    item.failed=false;
    item.open.removeAttribute('data-failed');
    item.open.setAttribute('aria-label','Enlarge video, '+item.title);
  }
  function sync(){
    const run=allowed();
    for(const item of items){
      const {video,visible}=item;
      if(videos&&visible&&!video.poster)video.poster=item.poster;
      if(!run||!visible||item.failed){video.pause();continue}
      if(!video.getAttribute('src'))video.src=item.url;
      if(video.paused)video.play().catch(e=>{
        if(e.name==='NotAllowedError'){requested=false;sync()}
      });
    }
    controls();
  }
  function setMode(on){
    videos=on;
    root.toggleAttribute('data-videos',on);
    mode.setAttribute('aria-pressed',String(on));
    if(on)photos.forEach(button=>button.setAttribute('aria-pressed','false'));
    for(const node of root.querySelectorAll('.factory-copy,.factory-open,.factory-caption-new'))node.hidden=!on;
    toggle.hidden=!on;
    sync();
  }
  mode.onclick=()=>setMode(true);
  photos.forEach(button=>button.addEventListener('click',()=>setMode(false)));
  toggle.onclick=()=>{
    requested=!running();
    if(requested){
      outside().forEach(video=>video.pause());
      items.filter(item=>item.failed).forEach(repaired);
      if(!items.some(item=>item.visible))items[0].figure.scrollIntoView({block:'nearest'});
    }
    sync();
  };
  // A paused grid opens on the same frame, including when reduced motion is on.
  function enlarge(item){
    current=item;
    const playNow=!item.video.paused||item.failed;
    detail.querySelector('strong').textContent=item.title;
    movie.setAttribute('aria-label',item.title+' with projected hand meshes');
    movie.poster=item.poster;
    error.hidden=true;
    if(!detail.isConnected)document.body.append(detail);
    detail.showModal();
    sync();
    movie.src=item.url;
    if(playNow)movie.play().catch(()=>{});
  }
  movie.addEventListener('loadedmetadata',()=>{
    if(!current)return;
    if(current.video.currentTime)movie.currentTime=current.video.currentTime;
    if(current.failed)repaired(current);
  });
  movie.addEventListener('error',()=>{
    if(!current||!movie.error)return;
    movie.pause();
    error.hidden=false;
  });
  error.querySelector('button').onclick=()=>{
    error.hidden=true;
    movie.load();movie.play().catch(()=>{});
  };
  detail.querySelector('.factory-head button').onclick=()=>detail.close();
  detail.addEventListener('cancel',e=>{
    if(document.fullscreenElement!==movie)return;
    e.preventDefault();
    document.exitFullscreen().then(()=>movie.focus({preventScroll:true})).catch(()=>{});
  });
  detail.addEventListener('close',()=>{
    movie.pause();
    if(current?.video.readyState&&movie.readyState)current.video.currentTime=movie.currentTime;
    current=null;
    movie.removeAttribute('src');movie.load();
    sync();
  });
  // Only a direct request to play takes the page away from another video.
  document.addEventListener('play',e=>{
    const next=e.target;
    if(!(next instanceof HTMLVideoElement)||next.paused)return;
    if(next===movie){
      if(!detail.open)movie.pause();
      else outside().forEach(video=>video.pause());
    }else if(!group.has(next)){
      movie.pause();
      if(running())sync();
    }
  },true);
  document.addEventListener('pause',e=>{
    if(!group.has(e.target)&&videos&&requested&&items.some(item=>item.visible))requestAnimationFrame(sync);
  },true);
  document.addEventListener('close',()=>requestAnimationFrame(sync),true);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)movie.pause();sync()});
  motion.addEventListener('change',()=>{if(motion.matches){requested=false;movie.pause();sync()}});
  // Print the same six original mesh frames regardless of the current tab.
  window.addEventListener('beforeprint',()=>{
    printing=true;movie.pause();sync();
    items.forEach(({image})=>{image.src=image.dataset.mesh});
  });
  window.addEventListener('afterprint',()=>{
    printing=false;
    if(find('[data-surface="outline"][aria-pressed="true"]'))items.forEach(({image})=>{image.src=image.dataset.outline});
    sync();
  });
  mode.hidden=false;
  setMode(true);
  if(window.IntersectionObserver){
    const io=new IntersectionObserver(entries=>{
      for(const entry of entries)items.find(item=>item.figure===entry.target).visible=entry.isIntersecting;
      sync();
    },{rootMargin:'-58px 0px 0px'});
    items.forEach(item=>io.observe(item.figure));
  }else{
    const check=()=>{
      for(const item of items){
        const box=item.figure.getBoundingClientRect();
        item.visible=box.top<innerHeight&&box.bottom>58;
      }
      sync();
    };
    window.addEventListener('scroll',check,{passive:true});
    window.addEventListener('resize',check);
    check();
  }
})();

;
// Fig. A11. Keep the marked paper frame, all four traces and the same 300 samples.
// Attach after the plots in page.js. Without support the existing plots still work.
;(() => {
  'use strict';
  const root = document.getElementById('fig-a11');
  if (!root || !document.createElement('video').canPlayType('video/mp4')) return;
  const clips = {parts:228, fabric:240, strip:195};
  const fps = 30, last = 299;
  const frameAt = time => Math.min(last, Math.max(0, Math.floor(time * fps + .0001)));
  let active = null;
  const stopActive = () => active?.();
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopActive(); });
  window.addEventListener('pagehide', stopActive);
  window.addEventListener('beforeprint', stopActive);
  document.addEventListener('play', e => {
    if (e.target.matches?.('#research-film,#player video,dialog video')) stopActive();
  }, true);
  for (const card of root.querySelectorAll('.depth-case.has-plot')) {
    const link = card.querySelector('a.diagram[data-figure]');
    const key = link?.dataset.figure, moment = Number(card.dataset.moment);
    const plot = card.querySelector('.depth-series'), range = plot?.querySelector('input');
    const inspect = range?.oninput;
    if (clips[key] !== moment || !inspect || card.classList.contains('with-motion')) continue;
    const reset = card.querySelector('.frame-return'), caption = card.querySelector('figcaption');
    const name = caption.querySelector('strong').textContent;
    const video = document.createElement('video');
    const button = document.createElement('button'), rail = document.createElement('span');
    const status = document.createElement('span');
    video.className = 'depth-video';
    video.id = 'depth-video-' + key;
    video.muted = true;
    video.playsInline = true;
    video.disablePictureInPicture = true;
    video.preload = 'none';
    video.tabIndex = -1;
    video.setAttribute('aria-hidden','true');
    video.hidden = true;
    link.querySelector('img').after(video);
    link.title = 'Enlarge the reference frame at ' + (moment / fps).toFixed(1) + ' s';
    button.type = 'button';
    button.className = 'depth-toggle';
    button.setAttribute('aria-controls',video.id);
    button.innerHTML = '<svg aria-hidden="true"><use href="#playIcon"/></svg>';
    const icon = button.querySelector('use');
    caption.append(button);
    rail.className = 'depth-rail';
    rail.setAttribute('aria-hidden','true');
    plot.append(rail);
    status.className = 'depth-status';
    status.setAttribute('role','status');
    status.hidden = true;
    plot.before(status);
    card.classList.add('with-motion');
    range.setAttribute('aria-controls',video.id);

    let frame = moment, reference = true, playing = false, failed = false;
    let pending = null, callback = null, timer = 0, request = 0;
    let canReadFrame = typeof VideoFrame === 'function';
    const videoClock = typeof video.requestVideoFrameCallback === 'function';
    function mark(i) {
      frame = i;
      range.value = String(i);
      inspect.call(range);
      rail.style.setProperty('--sample', (100 * i / last) + '%');
    }
    function controls() {
      const action = playing ? 'Pause' : failed ? 'Retry' : 'Play';
      const label = action + ' ' + name + (!playing && (reference || frame === last) ? ' from the start' : '');
      button.title = label;
      button.setAttribute('aria-label',label);
      icon.setAttribute('href', playing ? '#pauseIcon' : '#playIcon');
    }
    function loading(on) {
      clearTimeout(timer);
      card.classList.remove('depth-waiting');
      if (on) timer = setTimeout(() => card.classList.add('depth-waiting'), 240);
    }
    function cancelSample() {
      if (callback === null) return;
      if (videoClock) video.cancelVideoFrameCallback(callback);
      else cancelAnimationFrame(callback);
      callback = null;
    }
    function sample(_, meta) {
      callback = null;
      if (!playing) return;
      if (!video.seeking && pending === null && video.readyState >= 2) {
        mark(frameAt(meta?.mediaTime ?? video.currentTime));
      }
      schedule();
    }
    function schedule() {
      if (playing && callback === null) callback = videoClock
        ? video.requestVideoFrameCallback(sample) : requestAnimationFrame(sample);
    }
    function displayedFrame() {
      // A pause can occur just before a compositor callback. Prefer the decoded PTS.
      if (canReadFrame) {
        try {
          const image = new VideoFrame(video);
          const stamp = image.timestamp;
          image.close();
          if (Number.isFinite(stamp)) return frameAt(stamp / 1e6);
        } catch { canReadFrame = false; }
      }
      return frameAt(video.currentTime);
    }
    function stop() {
      if (active === stop) active = null;
      const freeze = playing && pending === null && !reference && !failed;
      playing = false;
      request++;
      cancelSample();
      video.pause();
      if (freeze && video.readyState >= 2 && !video.seeking) mark(displayedFrame());
      loading(false);
      controls();
    }
    function unavailable() {
      failed = true;
      pending = null;
      stop();
      video.hidden = true;
      status.textContent = 'Video unavailable. The photo shows ' + (moment / fps).toFixed(1) + ' s. Select Play to retry.';
      status.hidden = false;
    }
    function show() {
      if (failed || reference || video.seeking || video.readyState < 2) return;
      const i = playing ? frameAt(video.currentTime) : displayedFrame();
      if (pending !== null && !playing && i !== pending) return;
      pending = null;
      video.hidden = false;
      loading(false);
      mark(i);
    }
    function position() {
      if (video.readyState < 1) return;
      if (!Number.isFinite(video.duration) || Math.abs(video.duration - 10) > .02) {
        unavailable();
        return;
      }
      // A seek to the middle of a sample is unambiguous at container boundaries.
      if (reference || pending !== null) video.currentTime = ((reference ? moment : pending) + .5) / fps;
    }
    function select(i, still = false) {
      reference = still;
      mark(i);
      controls();
      if (still) {
        pending = null;
        video.hidden = true;
        status.hidden = true;
        if (!failed) position();
        return;
      }
      if (failed) { status.hidden = false; return; }
      pending = i;
      loading(true);
      if (!video.hasAttribute('src')) {
        video.preload = 'auto';
        video.src = 'assets/factory-' + key + '.mp4';
      } else position();
    }
    function toggle() {
      if (playing) { stop(); return; }
      stopActive();
      active = stop;
      const token = ++request;
      if (failed) {
        failed = false;
        status.hidden = true;
        video.removeAttribute('src');
      }
      playing = true;
      select(reference || frame === last ? 0 : frame);
      if (!playing) return;
      schedule();
      video.play().catch(() => { if (request === token) unavailable(); });
    }
    function restore() {
      stop();
      select(moment,true);
    }
    video.addEventListener('loadedmetadata',position);
    video.addEventListener('seeked',show);
    video.addEventListener('loadeddata',show);
    video.addEventListener('playing',show);
    video.addEventListener('waiting',() => { if (playing) loading(true); });
    video.addEventListener('error',unavailable);
    video.addEventListener('pause',() => {
      if (playing && video.paused) stop();
    });
    video.addEventListener('ended',() => {
      if (!video.ended) return;
      stop();
      mark(last);
      controls();
    });
    // Only a deliberate seek starts a media request. Merely crossing a plot does not.
    range.onpointermove = range.onpointerleave = null;
    range.addEventListener('pointerdown', stop);
    range.oninput = () => {
      const i = range.valueAsNumber;
      stop();
      select(i);
    };
    range.onkeydown = e => {
      if (e.key === 'Escape') { e.preventDefault(); restore(); }
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) toggle(); }
    };
    reset.onclick = restore;
    button.onclick = toggle;
    link.addEventListener('click',stop);
    link.addEventListener('keydown',e => { if (e.key === ' ' || e.key === 'Enter') stop(); });
    if (window.IntersectionObserver) {
      new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting && playing) stop();
      }).observe(card);
    }
    mark(moment);
    controls();
  }
})();

;
// The Fig. 1 buttons retain their existing behavior. The movies follow #border-grid.
;(() => {
  'use strict';
  const root = document.getElementById('border-motion'), grid = document.getElementById('border-grid');
  if (!root || !grid || root.dataset.ready || !('IntersectionObserver' in window) ||
      !document.createElement('video').canPlayType('video/mp4')) return;
  const mode = () => grid.dataset.view === 'inside' ? 'inside' : 'all';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const auto = !reduce.matches && !navigator.connection?.saveData;
  const external = el => el instanceof HTMLVideoElement && el.isConnected && !root.contains(el);
  const active = el => external(el) && !el.paused && !el.ended;
  const fps = 30, frames = 150;
  const frameAt = time => Math.max(0,Math.min(frames-1,Math.floor(time*fps+.001)));
  function make(card) {
    const get = selector => card.querySelector(selector);
    const screen = get('.bm-screen'), videos = [...card.querySelectorAll('video')];
    const toggle = get('.bm-toggle'), seek = get('.bm-time'), clock = get('.bm-clock');
    const wait = get('.bm-wait'), problem = get('.bm-error'), name = toggle.getAttribute('aria-label').replace(/^Play /,'');
    const selected = () => get('[data-bm-mode="'+mode()+'"]');
    let shown = null, target = null, visible = false, wanted = auto, broken = false;
    let held = 0, pending = false, requesting = false, serial = 0, timer = 0;
    let frameVideo = null, callback = null;
    let inspectable = typeof VideoFrame === 'function';
    function visibleTime(v) {
      // When requestVideoFrameCallback is missing the playback clock can lag the picture.
      if (inspectable && !v.seeking && v.readyState >= 2) {
        try {
          const frame = new VideoFrame(v), time = frame.timestamp / 1e6;
          frame.close();
          if (Number.isFinite(time)) return time;
        } catch { inspectable = false; }
      }
      return v.currentTime;
    }
    function button() {
      const running = shown && !shown.paused && !shown.ended;
      toggle.classList.toggle('bm-running',!!running);
      toggle.title = (running ? 'Pause ' : 'Play ') + name;
      toggle.setAttribute('aria-label',toggle.title);
    }
    function position(frame) {
      held = frame;
      const t = frame / fps, text = t.toFixed(1);
      seek.value = t;
      if (clock.textContent !== text+' / 5.0 s') {
        clock.textContent = text+' / 5.0 s';
        seek.setAttribute('aria-valuetext',text+' seconds of 5 seconds');
      }
    }
    function cancelFrame() {
      if (callback === null) return;
      if (frameVideo.requestVideoFrameCallback) frameVideo.cancelVideoFrameCallback(callback);
      else cancelAnimationFrame(callback);
      callback = null;
    }
    function tick(now, metadata) {
      callback = null;
      if (pending || shown !== frameVideo || !shown || broken) return;
      if (!shown.seeking) position(frameAt(metadata ? metadata.mediaTime : visibleTime(shown)));
      if (!shown.paused) schedule();
    }
    function schedule() {
      if (callback !== null || !shown || pending || broken) return;
      frameVideo = shown;
      callback = shown.requestVideoFrameCallback ? shown.requestVideoFrameCallback(tick) : requestAnimationFrame(tick);
    }
    function pause() {
      serial++; requesting = false;
      for (const v of videos) if (!v.paused) v.pause();
      button();
    }
    function stopWait() {
      clearTimeout(timer);
      wait.hidden = true;
      screen.removeAttribute('aria-busy');
    }
    function fail() {
      broken = true; pending = false;
      pause(); cancelFrame(); stopWait();
      problem.hidden = false;
      toggle.disabled = seek.disabled = true;
    }
    function reconcile(explicit = false) {
      if (!visible || document.hidden || document.querySelector('dialog[open]') || !wanted ||
          broken || pending || shown !== selected()) {
        if (requesting || (shown && !shown.paused)) pause();
        return;
      }
      if (!shown || !shown.paused || requesting) return;
      const others = [...document.querySelectorAll('video')].filter(active);
      if (others.length && !explicit) return;
      if (explicit) others.forEach(v=>v.pause());
      const id = ++serial;
      requesting = true;
      Promise.resolve(shown.play()).then(()=>{
        if (id !== serial) return;
        requesting = false; button(); schedule();
      },reason=>{
        if (id !== serial) return;
        requesting = false;
        if (shown.error || reason?.name==='NotSupportedError') fail();
        else { wanted = false; button(); }
      });
    }
    // Keep the old picture on screen until the requested view has decoded the same frame.
    function settle(v) {
      if (!pending || v !== target || v !== selected() || broken || v.readyState < 1 || v.seeking) return;
      if (frameAt(v.currentTime) !== held) {
        v.currentTime = (held + .25) / fps;
        return;
      }
      if (v.readyState < 2) return;
      shown = v; pending = false;
      for (const item of videos) item.hidden = item !== v;
      stopWait();
      toggle.disabled = seek.disabled = false;
      position(held); button(); reconcile();
    }
    function prepare(v, retry = false) {
      if (!pending && shown && v !== shown && !shown.requestVideoFrameCallback) position(frameAt(visibleTime(shown)));
      pause(); cancelFrame();
      target = v; pending = true; broken = false;
      problem.hidden = true;
      clearTimeout(timer);
      screen.setAttribute('aria-busy','true');
      if (shown) {
        wait.hidden = true;
        timer = setTimeout(()=>{ if (pending) wait.hidden = false; },280);
      } else wait.hidden = false;
      if (!v.hasAttribute('src') || v.error || retry) {
        v.muted = true;
        v.preload = 'auto';
        v.src = v.dataset.file;
        v.load();
      }
      settle(v);
    }
    function refresh(explicit = false) {
      let r = screen.getBoundingClientRect();
      const top = document.querySelector('.site-head')?.getBoundingClientRect().bottom || 0;
      if (explicit && (r.bottom < top + 80 || r.top > innerHeight - 80)) {
        screen.scrollIntoView({block:'center',behavior:'instant'});
        r = screen.getBoundingClientRect();
      }
      const visibleHeight = Math.min(r.bottom,innerHeight) - Math.max(r.top,top);
      visible = r.width > 0 && visibleHeight > .22 * Math.min(innerHeight-top,r.height);
      if (visible && target !== selected()) prepare(selected());
      reconcile(explicit);
    }
    function pressed() {
      if (pending) { wanted = !wanted; return; }
      if (shown && !shown.paused) { wanted = false; pause(); }
      else { wanted = true; refresh(true); }
    }
    toggle.addEventListener('click',pressed);
    get('.bm-error button').addEventListener('click',()=>{prepare(selected(),true);});
    seek.addEventListener('input',()=>{
      wanted = false;
      position(frameAt(seek.valueAsNumber));
      prepare(selected());
    });
    seek.addEventListener('keydown',e=>{
      if (e.key===' ') { e.preventDefault(); if (!e.repeat) pressed(); return; }
      if (!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home','End'].includes(e.key) || e.altKey || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      const delta = (e.key==='ArrowLeft'||e.key==='ArrowDown' ? -1 : 1)*(e.shiftKey ? fps : 1);
      const to = e.key==='Home' ? 0 : e.key==='End' ? frames-1 : held+delta;
      wanted = false;
      position(Math.min(frames-1,Math.max(0,to)));
      prepare(selected());
    });
    for (const v of videos) {
      v.addEventListener('click',pressed);
      for (const type of ['loadedmetadata','loadeddata','seeked','canplay'])
        v.addEventListener(type,()=>settle(v));
      v.addEventListener('play',()=>{
        if (v !== shown || pending) { v.pause(); return; }
        if (!v.paused) { button(); schedule(); }
      });
      v.addEventListener('pause',button);
      v.addEventListener('error',()=>{ if (v === target && v.error) fail(); });
    }
    const observer = new IntersectionObserver(()=>refresh(),{
      rootMargin:'-52px 0px 0px',threshold:[0,.12,.2,.28,.5,.8,1]
    });
    observer.observe(screen);
    return {refresh,pause,reduce:()=>{wanted=false;pause();}};
  }
  const cards = [...root.querySelectorAll('.bm-card')].map(make);
  const refresh = () => cards.forEach(item=>item.refresh());
  const pause = () => cards.forEach(item=>item.pause());
  new MutationObserver(refresh).observe(grid,{attributes:true,attributeFilter:['data-view']});
  for (const button of document.querySelectorAll('#fig-1 [data-border]'))
    button.setAttribute('aria-controls','border-motion border-grid');
  document.addEventListener('play',e=>{ if (active(e.target)) pause(); },true);
  document.addEventListener('pause',e=>{ if (external(e.target)) requestAnimationFrame(refresh); },true);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pageshow',refresh);
  window.addEventListener('pagehide',pause);
  const changed = () => { if (reduce.matches) cards.forEach(item=>item.reduce()); };
  if (reduce.addEventListener) reduce.addEventListener('change',changed);
  else reduce.addListener(changed);
  root.dataset.ready = 'true';
  root.hidden = false;
  refresh();
})();

;
(() => {
  const download = document.querySelector('.wall-download');
  if (location.protocol === 'file:' && download) {
    download.removeAttribute('download');
    download.textContent = 'Open 21-second teaser';
    download.target = '_blank';
    download.rel = 'noopener';
    download.addEventListener('click', () => document.querySelectorAll('video').forEach(video => video.pause()));
  }
})();
