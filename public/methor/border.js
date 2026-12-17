(() => {
  'use strict';
  const figure=document.getElementById('fig-1');
  const root=figure?.querySelector('#border-motion[data-border-player="scenes"]');
  if (!root || root.dataset.bound) return;
  const $=s=>root.querySelector(s);
  const video=$('video'), frame=$('.bs-frame'), poster=$('.bs-poster');
  if (!video.canPlayType('video/mp4')) return;
  root.dataset.bound='1';
  const grid=figure.querySelector('#border-grid'), failure=$('.bs-failure');
  const play=$('.bs-play'), position=$('.bs-position'), clock=$('.bs-clock'), expand=$('.bs-expand');
  const scenes=[...root.querySelectorAll('.bs-scenes button')];
  const modes=[...figure.querySelectorAll('[data-border]')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const saver=!!navigator.connection?.saveData;
  const fps=30, count=150;
  let wanted=!reduced.matches&&!saver, visible=false, dragging=false, pending=null;
  let scene=0, offset=0, timer=0, tick=0, broken=false, fallback=false;
  let oldInert=[];
  const other=v=>v instanceof HTMLVideoElement && v!==video && !v.paused && !v.ended && v.isConnected;
  const allowed=()=>!document.hidden && (visible||figure.classList.contains('bs-full'));
  const label=()=>{
    const mode=root.dataset.view==='inside'?'prediction inside the border':'full prediction';
    video.setAttribute('aria-label',scenes[scene].getAttribute('aria-label')+', '+mode);
  };
  function mode(value) {
    root.dataset.view=value==='inside'?'inside':'all';
    modes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.border===root.dataset.view)));
    label();
  }
  modes.forEach(b=>b.addEventListener('click',()=>mode(b.dataset.border)));
  if (grid) {
    new MutationObserver(()=>mode(grid.dataset.view)).observe(grid,{attributes:true,attributeFilter:['data-view']});
    mode(grid.dataset.view);
  }
  function update(index,n) {
    if (index!==scene) {
      scene=index;
      root.dataset.scene=String(scene);
      scenes.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===scene)));
      label();
    }
    offset=n;
    const t=(n/fps).toFixed(1);
    position.value=String(n);
    position.style.setProperty('--pct',(100*n/(count-1))+'%');
    position.setAttribute('aria-valuetext',t+' of 5 seconds');
    clock.textContent=t+' / 5.0 s';
  }
  function state() {
    const playing=!video.paused&&!video.ended&&!broken;
    play.classList.toggle('is-on',playing);
    play.setAttribute('aria-label',playing?'Pause clip':'Play clip');
    if (playing&&!tick) tick=requestAnimationFrame(draw);
    if (!playing&&tick) {cancelAnimationFrame(tick);tick=0;}
  }
  function sync() {
    if (broken||pending!==null||video.seeking||video.readyState<2) return;
    poster.hidden=true;
    if (dragging) return;
    const f=Math.min(2*count-1,Math.max(0,Math.floor(video.currentTime*fps+.0001)));
    if (f!==scene*count+offset) update(Math.floor(f/count),f%count);
  }
  function draw() {
    tick=0; sync();
    if (!video.paused&&!video.ended) tick=requestAnimationFrame(draw);
  }
  function disarm() {clearTimeout(timer);timer=0;}
  function fail() {
    disarm(); broken=true; pending=null; video.pause(); state();
    failure.hidden=false; poster.hidden=false;
  }
  function guard() {
    if (timer||broken||document.hidden) return;
    timer=setTimeout(()=>{timer=0;if (allowed()&&(video.readyState<2||video.seeking||(!video.paused&&video.readyState<3))) fail();},12000);
  }
  function load() {
    if (video.hasAttribute('src')) return;
    video.muted=true;
    video.preload='auto';
    video.src=video.dataset.file;
    guard();
  }
  function applySeek() {
    if (pending===null||!video.readyState||broken) return;
    const target=pending;pending=null;
    video.currentTime=target/fps;
    guard();
  }
  function seek(index,n) {
    const switching=index!==scene;
    update(index,n);
    if (switching) poster.hidden=false;
    pending=index*count+n;
    if (broken) return;
    load(); applySeek();
  }
  function reconcile(explicit=false) {
    if (broken||dragging||!wanted||!allowed()) {video.pause();state();return;}
    if (!explicit && [...document.querySelectorAll('video')].some(other)) return;
    load(); applySeek(); guard();
    if (!video.paused) return;
    const p=video.play(); state();
    if (p) p.catch(e=>{
      if (e.name==='AbortError'||!video.paused) return;
      if (e.name==='NotAllowedError') {wanted=false;state();}
      else fail();
    });
  }
  function retry() {
    failure.hidden=true; broken=false;
    pending=scene*count+offset;
    video.removeAttribute('src');
    video.load();
    load();wanted=true;visible=true;reconcile(true);
  }
  function toggle() {
    if (broken) return retry();
    wanted=video.paused;
    if (wanted) visible=true;
    reconcile(true);
  }
  play.addEventListener('click',toggle);
  frame.addEventListener('click',e=>{if (!e.target.closest('.bs-failure')) toggle();});
  $('.bs-retry').addEventListener('click',retry);
  scenes.forEach((button,index)=>button.addEventListener('click',()=>{
    if (broken) {update(index,0);retry();return;}
    visible=true;
    seek(index,0);
    reconcile(true);
  }));
  function finishDrag() {
    if (!dragging) return;
    dragging=false;
    reconcile(true);
  }
  position.addEventListener('pointerdown',e=>{
    if (e.button!==0) return;
    dragging=true;video.pause();
  });
  position.addEventListener('input',()=>seek(scene,Number(position.value)));
  for (const ev of ['pointerup','pointercancel']) window.addEventListener(ev,finishDrag);
  position.addEventListener('blur',finishDrag);
  video.addEventListener('loadedmetadata',applySeek);
  for (const ev of ['loadeddata','canplay','seeked','playing','timeupdate']) {
    video.addEventListener(ev,()=>{
      if (video.readyState>=2&&!video.seeking) disarm();
      sync();
    });
  }
  for (const ev of ['play','playing','pause','ended']) video.addEventListener(ev,state);
  for (const ev of ['waiting','stalled']) video.addEventListener(ev,guard);
  video.addEventListener('error',fail);
  document.addEventListener('play',e=>{if (other(e.target)) video.pause();},true);
  document.addEventListener('pause',e=>{
    if (e.target!==video&&e.target instanceof HTMLVideoElement&&allowed()) requestAnimationFrame(()=>reconcile());
  },true);
  document.addEventListener('visibilitychange',()=>reconcile());
  window.addEventListener('pagehide',()=>{disarm();video.pause();});
  window.addEventListener('pageshow',()=>reconcile());
  reduced.addEventListener?.('change',()=>{if (reduced.matches) {wanted=false;reconcile();}});
  const native=()=>document.fullscreenElement===figure||document.webkitFullscreenElement===figure;
  function fullscreenState() {
    const on=native()||fallback;
    figure.classList.toggle('bs-full',on);
    expand.classList.toggle('is-on',on);
    expand.setAttribute('aria-label',on?'Exit fullscreen':'Enter fullscreen');
    if (!on) {
      oldInert.forEach(el=>el.inert=false);oldInert=[];
    }
  }
  function overlay() {
    fallback=true;
    for (let el=figure;el&&el!==document.body;el=el.parentElement) {
      for (const sibling of el.parentElement.children) {
        if (sibling!==el&&!sibling.inert) {sibling.inert=true;oldInert.push(sibling);}
      }
    }
    fullscreenState();
    expand.focus({preventScroll:true});
  }
  function closeOverlay() {fallback=false;fullscreenState();expand.focus({preventScroll:true});}
  expand.addEventListener('click',async()=>{
    if (fallback) return closeOverlay();
    if (native()) return (document.exitFullscreen||document.webkitExitFullscreen).call(document);
    const enter=figure.requestFullscreen||figure.webkitRequestFullscreen;
    if (!enter) return overlay();
    try {await enter.call(figure);}catch {overlay();}
  });
  document.addEventListener('keydown',e=>{if (fallback&&e.key==='Escape') closeOverlay();});
  document.addEventListener('fullscreenchange',fullscreenState);
  document.addEventListener('webkitfullscreenchange',fullscreenState);
  root.hidden=false; update(0,0);state();
  if ('IntersectionObserver' in window) {
    const near=new IntersectionObserver(([entry])=>{
      if (entry.isIntersecting) {if (wanted) load();near.disconnect();}
    },{rootMargin:'300px 0px'});
    near.observe(frame);
    new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting&&entry.intersectionRatio>=.20;
      if (!visible) disarm();
      reconcile();
    },{threshold:[0,.20]}).observe(frame);
  } else {visible=true;wanted=false;}
})();
