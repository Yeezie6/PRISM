(() => {
  const grid = document.querySelector('#border-stills #border-grid');
  if (!grid) return;
  const canvas = grid.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const spin = grid.querySelector('.gl-spin');
  const examples = JSON.parse(grid.querySelector('.gl-examples').textContent);
  const count = examples.length;
  const preview = grid.querySelector('.gl-preview img');
  const modes = [...grid.querySelectorAll('[data-gl-mode]')];
  const masks = [...grid.querySelectorAll('[data-gl-mask]')];
  let mask = 'black';
  const source = () => mask === 'black' ? examples[index].src : examples[index].clear;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const rad = Math.PI / 180;
  let angle = 0, index = 0, drag, paused = reduced.matches, visible = false;
  let timer = 0, previous = 0, inside = grid.dataset.view === 'inside';

  // All sphere tiles use the translucent view. Small dark samples occupy the
  // bottom of the same sheet so loading a detail never flashes the other mask.
  const tiles = [];
  const detail = document.createElement('canvas');
  detail.width = 160;
  detail.height = 112;
  detail.hidden = true;
  detail.setAttribute('aria-hidden', 'true');
  preview.after(detail);
  const sample = detail.getContext('2d');
  let rendered = -1, loading;
  function showSample() {
    const tile = mask === 'black' ? tiles[index]?.dark : tiles[index];
    const exact = preview.complete && preview.naturalWidth && preview.currentSrc === new URL(source(), document.baseURI).href;
    if (exact) { detail.hidden = true; return; }
    if (!tile) { detail.hidden = true; return; }
    sample.drawImage(tile.image, tile.x + (inside ? 0 : tile.w), tile.y, tile.w, tile.h,
                     0, 0, detail.width, detail.height);
    detail.hidden = false;
  }
  preview.addEventListener('load', showSample);
  function read(src) {
    const image = new Image();
    image.decoding = 'async';
    return new Promise((resolve,reject) => {
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = src;
    });
  }
  async function loadTiles() {
    try {
      const image = await read(canvas.dataset.sheet);
      const columns = 6, w = image.naturalWidth / (2 * columns);
      const h = w * .7, split = h * Math.ceil(count / columns);
      if (image.naturalHeight !== split + Math.ceil(count / (2*columns))*h/2) throw Error('Invalid sheet');
      examples.forEach((_,i) => {
        const dark = {image, x:(i % (2*columns))*w, y:split + Math.floor(i/(2*columns))*h/2, w:w/2, h:h/2};
        tiles[i] = {image, x:(i % columns)*2*w, y:Math.floor(i/columns)*h, w, h, dark};
      });
    } catch {
      // A failed sheet must not disable the still gallery. Limit parallel requests.
      let next = 0;
      async function worker() {
        while (next < count) {
          const i = next++;
          try {
            const image = await read(examples[i].clear);
            const small = document.createElement('canvas');
            small.width = 320;
            small.height = 112;
            small.getContext('2d').drawImage(image,0,0,320,112);
            tiles[i] = {image:small,x:0,y:0,w:160,h:112};
            schedule();
          } catch { /* The remaining examples are independent. */ }
        }
      }
      await Promise.all(Array.from({length:3},worker));
    }
    showSample();
    if (visible) schedule();
    else draw();
  }
  const preload = () => loading || (loading = loadTiles());

  // Rings use fewer cells toward the poles. Project their rounded edges onto
  // the sphere and draw each image in the tangent plane of its cell.
  const cells = [];
  const step = Math.PI / 11;
  for (let row = -5; row <= 5; row++) {
    const lat = row * step;
    // One turn exposes every example across the three broadest rings.
    const band = Math.ceil(count / 3);
    const n = Math.abs(row) <= 1 ? band : Math.max(3, Math.round(band * Math.cos(lat)));
    for (let c = -Math.floor(n/2); c < Math.ceil(n/2); c++) {
      cells.push({
        lat, lon: (c + row * .37) * Math.PI * 2 / n, half: Math.PI / n,
        i: ((c + row * (Math.abs(row) <= 1 ? band : 8)) % count + count) % count
      });
    }
  }
  const tilt = -.19, st = Math.sin(tilt), ct = Math.cos(tilt);
  const radius = canvas.width * .478;
  function project(a, b) {
    const x = Math.sin(a) * Math.cos(b);
    const y = Math.sin(b), z = Math.cos(a) * Math.cos(b);
    return [radius * x, radius * (ct * y - st * z), st * y + ct * z];
  }
  const shade = ctx.createRadialGradient(-60,-80,60,0,0,radius);
  shade.addColorStop(0, '#ffffff');
  shade.addColorStop(.75, '#f5f6f8');
  shade.addColorStop(1, '#d4dbe4');
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(-.11);
    ctx.beginPath();
    ctx.arc(0,0,radius,0,2*Math.PI);
    ctx.fillStyle = shade;
    ctx.fill();
    for (const cell of cells) {
      const a = cell.lon + angle * rad, b = cell.lat;
      const z = st * Math.sin(b) + ct * Math.cos(a) * Math.cos(b);
      cell.hit = null;
      if (z < .045) continue;
      const dx = cell.half - .013 / Math.cos(b), dy = step * .46;
      const corners = [project(a-dx,b-dy),project(a+dx,b-dy),project(a+dx,b+dy),project(a-dx,b+dy)];
      const mids = [project(a,b-dy),project(a+dx,b),project(a,b+dy),project(a-dx,b)];
      const path = new Path2D();
      for (let k = 0; k < 4; k++) {
        const [u,v] = corners[k], p = corners[(k+3)%4], q = corners[(k+1)%4];
        if (!k) path.moveTo(u*.91+p[0]*.09,v*.91+p[1]*.09);
        path.quadraticCurveTo(u,v,u*.91+q[0]*.09,v*.91+q[1]*.09);
        const m = mids[k];
        path.quadraticCurveTo(2*m[0]-(u+q[0])/2,2*m[1]-(v+q[1])/2,u*.09+q[0]*.91,v*.09+q[1]*.91);
      }
      path.closePath();
      cell.hit = path;
      ctx.save();
      ctx.clip(path);
      ctx.globalAlpha = Math.min(1, z * 2.5);
      const tile = tiles[cell.i];
      if (tile) {
        const [p,q,r,s] = corners;
        const ux = (q[0]-p[0]+r[0]-s[0]) / 2;
        const uy = (q[1]-p[1]+r[1]-s[1]) / 2;
        const vx = (s[0]-p[0]+r[0]-q[0]) / 2;
        const vy = (s[1]-p[1]+r[1]-q[1]) / 2;
        const cx = (p[0]+q[0]+r[0]+s[0])/4, cy = (p[1]+q[1]+r[1]+s[1])/4;
        // Overscan covers the tapered corners of each latitude band.
        const pad = Math.min(.46,.036 + .07*Math.abs(Math.tan(b)) + .024/z);
        ctx.transform(ux,uy,vx,vy,cx,cy);
        ctx.drawImage(tile.image, tile.x + (inside ? 0 : tile.w), tile.y, tile.w, tile.h,-.5-pad,-.5-pad,1+2*pad,1+2*pad);
      } else {
        ctx.fillStyle = '#e4e7eb';
        ctx.fill(path);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function schedule() {
    if (!timer && visible && !document.hidden) timer = requestAnimationFrame(frame);
  }
  function frame(now) {
    timer = 0;
    if (!visible || document.hidden) return;
    if (!paused && !drag) {
      // Avoid repeatedly rasterising an unchanged sub-pixel rotation on fast screens.
      if (now - rendered < 30 && previous) { schedule(); return; }
      rendered = now;
      if (previous) angle = (angle + .009 * Math.min(60, now-previous)) % 360;
      previous = now;
      schedule();
    } else previous = 0;
    draw();
  }
  function setPaused(value) {
    paused = value;
    previous = 0;
    spin.dataset.paused = String(value);
    spin.title = value ? 'Resume rotation' : 'Pause rotation';
    spin.setAttribute('aria-label', spin.title);
    schedule();
  }
  function showDetail() {
    const src = source();
    if (preview.getAttribute('src') !== src) {
      preview.loading = 'eager';
      preview.src = src;
    }
    showSample();
  }
  function setMask(value) {
    mask = value;
    masks.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.glMask === mask)));
    showDetail();
  }
  masks.forEach(button => button.addEventListener('click', () => setMask(button.dataset.glMask)));
  function select(i) {
    index = (i % count + count) % count;
    const example = examples[index];
    showDetail();
    preview.alt = example.title;
    grid.querySelector('.gl-meta strong').textContent = example.dataset;
    grid.querySelector('.gl-meta span').textContent = example.title;
  }
  function sync() {
    inside = grid.dataset.view === 'inside';
    showSample();
    modes.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.glMode === grid.dataset.view)));
    schedule();
  }
  modes.forEach(button => button.addEventListener('click', () => {
    const mode = button.dataset.glMode;
    const master = document.querySelector('#fig-1 [data-border="'+mode+'"]');
    if (master) master.click();
    if (grid.dataset.view !== mode) grid.dataset.view = mode;
  }));
  new MutationObserver(sync).observe(grid, {attributes:true, attributeFilter:['data-view']});
  spin.addEventListener('click', () => setPaused(!paused));
  reduced.addEventListener('change', e => setPaused(e.matches));
  function navigate(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target === canvas && [' ','Enter'].includes(e.key)) {
      setPaused(!paused);
    } else {
      const target = {ArrowLeft:index-1, ArrowRight:index+1, Home:0, End:count-1}[e.key];
      if (target === undefined) return;
      select(target);
    }
    e.preventDefault();
  }
  canvas.addEventListener('keydown', navigate);
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    preload();
    canvas.setPointerCapture(e.pointerId);
    drag = {x:e.clientX,y:e.clientY,angle,id:e.pointerId};
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    if (Math.hypot(dx, e.clientY - drag.y) > 6) drag.moved = true;
    if (drag.moved) {
      angle = drag.angle + dx * 145 / canvas.clientWidth;
      schedule();
    }
  });
  canvas.addEventListener('pointerup', e => {
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.moved && Math.abs(e.clientY-drag.y) < 6) {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX-rect.left)*canvas.width/rect.width;
      const y = (e.clientY-rect.top)*canvas.height/rect.height;
      ctx.save();
      ctx.translate(canvas.width/2,canvas.height/2);
      ctx.rotate(-.11);
      const cell = cells.find(c => c.hit && ctx.isPointInPath(c.hit,x,y));
      ctx.restore();
      if (cell) select(cell.i);
    }
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; previous = 0; schedule(); });
  document.addEventListener('visibilitychange', () => { previous = 0; schedule(); });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    previous = 0;
    if (visible) {
      preload();
      schedule();
    }
  }, {rootMargin:'30px'}).observe(canvas);
  preload();
  setPaused(paused);
  sync();
  window.methorGlobe = {
    async ready() {
      await preload();
      if (examples.some((_,i) => !tiles[i])) throw new Error('Unable to load all still examples');
      draw();
    },
    select, setMask, pause:() => setPaused(true), play:() => setPaused(false),
    setAngle(degrees) { angle = degrees; draw(); },
    get angle() { return angle; }, get index() { return index; }, get paused() { return paused; }
  };
})();
