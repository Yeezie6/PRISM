(() => {
  'use strict';
  const box = document.getElementById('box');
  const toggle = box?.querySelector('.bx-auto');
  if (!toggle) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const controls = [...box.querySelectorAll('[data-crop]')];
  const images = [...box.querySelectorAll('.hands img')];
  const rows = [...box.querySelectorAll('.bx-chart tbody tr')];
  const maximum = Math.max(...rows.flatMap(row => [2,3].map(i => Number(row.cells[i].textContent))));
  let paused = reduced.matches;
  let inView = false;
  let loaded = false;

  function select(crop) {
    const index = crop === 'visible' ? 0 : 1;
    box.dataset.active = crop;
    controls.forEach(button => button.setAttribute('aria-pressed', button.dataset.crop === crop));
    images.forEach((image, i) => image.setAttribute('aria-hidden', i !== index));
    for (const row of rows) {
      const value = Number(row.cells[2 + index].textContent);
      row.querySelector('i').style.setProperty('--pct', (100 * value / maximum) + '%');
    }
  }

  // The same clock drives both the progress ring and the next measured state.
  const clock = toggle.querySelector('.bx-clock').animate(
    [{strokeDashoffset:'1'}, {strokeDashoffset:'0'}], {duration:3600, fill:'both'}
  );
  clock.pause();
  function sync() {
    toggle.dataset.paused = String(paused);
    const action = paused ? 'Play' : 'Pause';
    toggle.setAttribute('aria-label', action + ' crop comparison');
    toggle.querySelector('span').textContent = action;
    if (inView && loaded && !document.hidden && !paused) clock.play();
    else clock.pause();
  }
  clock.onfinish = () => {
    if (paused || !inView || document.hidden) return;
    select(box.dataset.active === 'visible' ? 'full' : 'visible');
    clock.currentTime = 0;
    sync();
  };
  toggle.addEventListener('click', () => { paused = !paused; sync(); });
  controls.forEach(button => button.addEventListener('click', () => {
    paused = true;
    select(button.dataset.crop);
    clock.currentTime = 0;
    sync();
  }));
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', () => { if (reduced.matches) {paused = true; sync();} });
  select(box.dataset.active);
  images[1].hidden = false;
  sync();
  toggle.hidden = false;
  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= .35;
    sync();
  }, {threshold:[0, .35]});
  observer.observe(box);
  let remaining = images.length;
  for (const image of images) {
    const ready = () => { if (--remaining === 0) {loaded = true; sync();} };
    if (image.complete && image.naturalWidth) ready();
    else image.addEventListener('load', ready, {once:true});
  }
})();
