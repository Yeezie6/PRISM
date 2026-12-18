// The two selected examples share the paper's two-hand alignment protocol.
(() => {
  'use strict';
  // The mesh decoder and the other models are only needed in the 3D tab.
  const host = document.getElementById('player');
  let started = false, mounted = false, firstClip = 'h2o';
  function mount() {
    if (mounted) return;
    mounted = true;
    document.removeEventListener('click', intent, true);
    observer?.disconnect();
    initialize();
  }
  function load() {
    if (started) return;
    started = true;
    if (window.motionData) { mount(); return; }
    const source = document.createElement('script');
    source.src = 'assets/motion-data.js?v=2';
    source.onload = source.onerror = mount;
    document.head.append(source);
  }
  function intent(event) {
    const button = event.target.closest?.('[data-clip], [data-mode="compare"], [data-panel="demo"], [data-tile][aria-controls="compare"]');
    if (!button) return;
    const key = button.dataset.clip || button.dataset.tile;
    if (key === 'oakink2' || key === 'h2o') firstClip = key;
    load();
  }
  const observer = window.IntersectionObserver && new IntersectionObserver(entries => {
    if (entries.some(e => e.isIntersecting)) load();
  }, {rootMargin:'240px'});
  document.addEventListener('click', intent, true);
  document.addEventListener('DOMContentLoaded', () => {
    if (started) return;
    if (observer) observer.observe(host);
    else load();
  }, {once:true});
  function initialize() {
  const $ = selector => document.querySelector(selector);
  const player = $('#player'), screens = player.querySelector('.screens');
  const canvases = [...screens.querySelectorAll('canvas')];
  const panels = canvases.map(c=>c.parentElement);
  const contexts = canvases.map(c=>c.getContext('2d'));
  const badges = panels.map(el=>el.querySelector('.model-error'));
  const modelButtons = [...player.querySelectorAll('[data-model]')];
  const reference = $('#reference'), showPaths = $('#paths');
  const status = $('.compare-notice'), retry = status.querySelector('button');
  let ctx = contexts[0], selection = 'all', scenes = [];
  const video = player.querySelector('video'), timeline = $('#timeline'), play = $('#toggle');
  const plotInput = $('#errorPlot input'), cursor = $('#cursor');
  const momentButton=$('#figureTime'), times=momentButton.parentElement;
  // Keep the event at its true time, even when the user's font settings
  // require a second line below the axis ticks.
  function fitTimeLabel(){
    const mark=momentButton.getBoundingClientRect();
    if(!mark.width)return;
    const crowded=[...times.querySelectorAll('span')].some(tick=>{
      const r=tick.getBoundingClientRect();
      return r.width>0 && mark.left<r.right+5 && mark.right>r.left-5;
    });
    times.classList.toggle('stacked',crowded);
  }
  const sampleFrame = $('#sampleFrame'), samples = document.querySelectorAll('#frameErrors td');
  const methods = ['MetHoR','HaWoR','MINT'];
  // A failed 3D download should leave the source video playable.
  const motionData=window.motionData;
  if(!motionData || !ctx) {
    player.setAttribute('aria-busy','false');
    player.querySelector('.stage').hidden=true;
    player.querySelector('.screens').style.display='block';
    player.querySelector('.controls').hidden=true;
    video.controls=true;
    $('#demo .protocol').hidden=true;
    $('#demo figcaption').textContent='H2O with predicted wrist paths. Reload the page to retry the interactive 3D view.';
    return;
  }
  const length = 100, fps = 30, n = motionData.count, nil = -32768;
  function decode(str) {
    const raw = atob(str), data = new Int16Array(raw.length/2);
    for (let i=0;i<data.length;i++) data[i]=raw.charCodeAt(2*i) | (raw.charCodeAt(2*i+1)<<8);
    return data;
  }
  // Reverse a lossless packing of the displayed 0.05 mm coordinates. A block
  // has a 4-bit width followed by twelve signed, zigzag-encoded differences.
  function decodeMesh(str) {
    if(!motionData.encoding)return decode(str);
    const raw=atob(str), stride=n*3, data=new Int16Array(2*length*stride);
    let position=0, bits=0, buffer=0;
    function read(width) {
      while(bits<width) {
        if(position>=raw.length)throw new Error('Truncated 3D data');
        buffer|=raw.charCodeAt(position++)<<bits;
        bits+=8;
      }
      const value=buffer&((1<<width)-1);
      buffer>>>=width;
      bits-=width;
      return value;
    }
    for(let i=0;i<data.length;){
      const width=read(4);
      for(let j=0;j<12;j++){
        const value=read(width);
        data[i++]=(value>>>1)^-(value&1);
      }
    }
    // Restore neighboring vertex differences, then integrate twice in time.
    for(let base=0;base<data.length;base+=stride)
      for(let i=base+3;i<base+stride;i++)data[i]+=data[i-3];
    for(let side=0;side<2;side++)
      for(let pass=0;pass<2;pass++)
        for(let i=(side*length+1)*stride;i<(side+1)*length*stride;i++)data[i]+=data[i-stride];
    return data;
  }
  const faces = decode(motionData.triangles);
  const meshLayer = document.createElement('canvas');
  const paint = meshLayer.getContext('2d');
  let clip = '', vertices, paths, pixels, depth, w, h, px, factor, frame = 0;
  const contour = document.createElement('canvas'), outline = contour.getContext('2d');
  let yaw, pitch, roll, cx, cy, size, cached = -1;
  const xyz = new Float32Array(n*3), normals = new Float32Array(n*3);
  const shades = new Float32Array(2*n), colors = ['#ef5780','#296cec'];
  const ramps = [[[135,33,70],[249,120,154],[255,223,234]],[[17,49,130],[67,135,243],[190,226,255]]];
  const palettes = ramps.map(ramp => Array.from({length:256},(_,i)=>{
    const a = i < 141 ? 0 : 1, k = a ? (i-141)/114 : i/141;
    const c = ramp[a].map((v,j)=>Math.round(v*(1-k)+ramp[a+1][j]*k));
    return 0xff000000 | (c[2]<<16) | (c[1]<<8) | c[0];
  }));
  // The exported scene has one fixed coordinate system for the entire clip.
  // Fit the complete swept volume, so the view never follows the hands.
  let rot = [];
  function orient() {
    const u=Math.cos(yaw), v=Math.sin(yaw), a=Math.cos(pitch), b=Math.sin(pitch);
    const c=Math.cos(roll), s=Math.sin(roll);
    rot=[c*u+s*b*v,-s*a,c*v-s*b*u,s*u-c*b*v,c*a,s*v+c*b*u,-a*v,-b,a*u];
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
    // Fit the union across all models and all 100 frames. Hiding a panel
    // never recenters a prediction or changes its alignment to the reference.
    for(const {vertices:points} of scenes)for(let i=0;i<points.length;i+=3*11) {
      const x=points[i],y=points[i+1],z=points[i+2];
      const tx=rot[0]*x+rot[1]*y+rot[2]*z,ty=rot[3]*x+rot[4]*y+rot[5]*z;
      x0=Math.min(x0,tx); x1=Math.max(x1,tx); y0=Math.min(y0,ty); y1=Math.max(y1,ty);
    }
    size=Math.min(w*.91/(x1-x0),h*.79/(y1-y0));
    cx=w*.5-size*(x0+x1)/2; cy=h*.55-size*(y0+y1)/2;
    draw(frame,true);
  }
  function project(x,y,z) {
    return [cx+size*(rot[0]*x+rot[1]*y+rot[2]*z),cy+size*(rot[3]*x+rot[4]*y+rot[5]*z)];
  }
  function grid() {
    const z = motionData[clip].plane;
    ctx.save();
    ctx.lineWidth=.8*px;
    const fade = ctx.createLinearGradient(0,0,0,h);
    fade.addColorStop(0,'rgba(98,126,165,0.02)');
    fade.addColorStop(.6,'rgba(98,126,165,0.19)');
    fade.addColorStop(1,'rgba(98,126,165,0.06)');
    ctx.strokeStyle=fade;
    ctx.beginPath();
    for(let j=-20;j<=20;j++) {
      ctx.moveTo(...project(j*1000,-20000,z)); ctx.lineTo(...project(j*1000,20000,z));
      ctx.moveTo(...project(-20000,j*1000,z)); ctx.lineTo(...project(20000,j*1000,z));
    }
    ctx.stroke();
    ctx.restore();
  }
  function traces(side, off) {
    const wrist=(side*length+frame)*3;
    if (vertices[off]!==nil) {
      let a=0,b=0;
      for(let i=off;i<off+3*n;i+=3) {a+=vertices[i];b+=vertices[i+1];}
      const [x,y]=project(a/n,b/n,motionData[clip].plane);
      ctx.save();ctx.translate(x,y);ctx.scale(1,.54);
      const radius=size*1940;
      const shadow=ctx.createRadialGradient(0,0,0,0,0,radius);
      shadow.addColorStop(0,'rgba(39,60,100,.16)'); shadow.addColorStop(1,'rgba(39,60,100,0)');
      ctx.fillStyle=shadow;ctx.fillRect(-radius,-radius,2*radius,2*radius);ctx.restore();
    }
    if(!showPaths.checked)return;
    ctx.save(); ctx.strokeStyle=colors[side]; ctx.lineJoin='round'; ctx.lineCap='round';
    for(let pass=0;pass<2;pass++) {
      ctx.globalAlpha=pass?.87:.42;
      ctx.lineWidth=(pass?2.2:1.5)*px*Math.min(1,w/px/350);
      ctx.setLineDash(pass?[]:[3*px,5*px]); ctx.beginPath();
      let gap=true;
      for(let k=side*length*3;k<(side+1)*length*3;k+=3) {
        if(pass && k>wrist)break;
        if(paths[k]===nil) {gap=true; continue;}
        const pt=project(paths[k],paths[k+1],paths[k+2]);
        if(gap)ctx.moveTo(...pt); else ctx.lineTo(...pt);
        gap=false;
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Per-vertex lighting and a depth buffer keep fingers correctly ordered at any angle.
  function hand(side,off) {
    if(vertices[off]===nil)return;
    const first=side*faces.length/2, last=first+faces.length/2, palette=palettes[side];
    normals.fill(0);
    for(let j=0;j<3*n;j+=3) {
      const i=j+off,x=vertices[i],y=vertices[i+1],z=vertices[i+2];
      xyz[j]=cx+size*(rot[0]*x+rot[1]*y+rot[2]*z);
      xyz[j+1]=cy+size*(rot[3]*x+rot[4]*y+rot[5]*z);
      xyz[j+2]=size*(rot[6]*x+rot[7]*y+rot[8]*z);
    }
    for(let i=first;i<last;i+=3) {
      const a=faces[i]*3,b=faces[i+1]*3,c=faces[i+2]*3;
      const x=xyz[b]-xyz[a],y=xyz[b+1]-xyz[a+1],z=xyz[b+2]-xyz[a+2];
      const u=xyz[c]-xyz[a],v=xyz[c+1]-xyz[a+1],t=xyz[c+2]-xyz[a+2];
      const nx=y*t-z*v,ny=z*u-x*t,nz=x*v-y*u;
      for(let j=i;j<i+3;j++) {
        const p=faces[j]*3;
        normals[p]+=nx;normals[p+1]+=ny;normals[p+2]+=nz;
      }
    }
    for(let i=0;i<n;i++) {
      const j=i*3, a=normals[j], b=normals[j+1], c=normals[j+2];
      const k=1/(Math.sqrt(a*a+b*b+c*c)||1);
      const x=a*k,y=b*k,z=c*k;
      const diffuse=-.43*x-.76*y-.48*z;
      const light=-.25*x-.47*y-.845*z, spec=52*Math.pow(light,16);
      const base=79+46*Math.pow(1-Math.abs(z),2);
      shades[i]=Math.min(250,Math.max(4,base+102*diffuse+(light>0?spec:0)));
      shades[n+i]=Math.min(250,Math.max(4,base-102*diffuse+(light<0?spec:0)));
    }
    for(let i=first;i<last;i+=3) {
      const a=faces[i],b=faces[i+1],c=faces[i+2],A=a*3,B=b*3,C=c*3;
      const x=xyz[A],y=xyz[A+1],z=xyz[A+2];
      const bx=xyz[B],by=xyz[B+1],cx=xyz[C],cy=xyz[C+1];
      const dx=bx-x,dy=by-y,ex=cx-x,ey=cy-y,det=dx*ey-dy*ex;
      if(Math.abs(det)<.001)continue;
      const x0=Math.max(0,Math.ceil(Math.min(x,bx,cx))), x1=Math.min(w-1,Math.floor(Math.max(x,bx,cx)));
      const y0=Math.max(0,Math.ceil(Math.min(y,by,cy))),y1=Math.min(h-1,Math.floor(Math.max(y,by,cy)));
      const du=ey/det,dv=-dy/det,dz=xyz[B+2]-z,ez=xyz[C+2]-z;
      // Choose the lit side per triangle, so a vertex grazing the silhouette
      // doesn't abruptly reverse the lighting of every neighboring triangle.
      const face=det>0?n:0;
      const base=shades[face+a],db=shades[face+b]-base,dc=shades[face+c]-base;
      for(let row=y0;row<=y1;row++) {
        let u=((x0-x)*ey-(row-y)*ex)/det,v=((row-y)*dx-(x0-x)*dy)/det;
        for(let col=x0,id=row*w+x0;col<=x1;col++,id++,u+=du,v+=dv) {
          if(u<0 || v<0 || u+v>1)continue;
          const dist=z+u*dz+v*ez;
          if(dist>=depth[id])continue;
          depth[id]=dist;
          pixels[id]=palette[Math.round(base+u*db+v*dc)];
        }
      }
    }
  }
  function renderHands(scene, t, isReference=false) {
    ({vertices,paths}=scene);
    pixels.fill(0);depth.fill(Infinity);
    for(let side=0;side<2;side++) {
      const offset=(side*length+t)*3*n;
      if(!isReference)traces(side,offset);
      hand(side,offset);
    }
  }
  // Extract the visible silhouette once, then reuse it for every model.
  function drawReference(t) {
    renderHands(scenes[3],t,true);
    const edge=Math.max(2,Math.round(px*1.45));
    for(let i=edge*w;i<pixels.length-edge*w;i++){
      if(!pixels[i])continue;
      const step=edge*w;
      // Preserve nonzero occupancy during the scan, including the interior.
      pixels[i]=(!pixels[i-edge]||!pixels[i+edge]||!pixels[i-step]||!pixels[i+step])?0xe0422b18:1;
    }
    outline.putImageData(factor,0,0);
  }
  function draw(t,viewChanged=false) {
    if(!scenes.length || !w || (cached===t && !viewChanged))return;
    frame=t;
    const showGT=reference.checked && scenes.length===4;
    if(showGT)drawReference(t);
    for(let i=0;i<panels.length;i++){
      if(panels[i].hidden)continue;
      ctx=contexts[i];
      ctx.clearRect(0,0,w,h);
      if(!scenes[i])continue;
      grid();
      renderHands(scenes[i],t);
      paint.putImageData(factor,0,0);
      ctx.drawImage(meshLayer,0,0);
      if(showGT)ctx.drawImage(contour,0,0);
    }
    // Camera motion never advances the video or rewrites its frame controls.
    if(cached===t)return;
    cached=t;
    const label='Frame '+(t+1)+' of '+length;
    timeline.value=t; timeline.style.setProperty('--value',t*100/99+'%');
    timeline.setAttribute('aria-valuetext',label);
    $('#counter').value=String(t+1).padStart(3,'0')+' / '+length;
    cursor.setAttribute('transform','translate('+(t*8)+',0)');
    plotInput.value=t;
    if(sampleFrame)sampleFrame.textContent='Frame '+(t+1);
    const errors=motionData[clip].errors.map((series,i)=>{
      const value=series[t].toFixed(1)+' mm';
      if(samples[i])samples[i].textContent=value;
      badges[i].textContent=value;
      return methods[i]+' '+value;
    });
    plotInput.setAttribute('aria-valuetext',[label,...errors].join(', '));
  }
  function resize(force=false){
    const r=canvases[panels.findIndex(p=>!p.hidden)].getBoundingClientRect();
    if(!r.width || !r.height) return;
    const scale=Math.min(2.25,(selection==='all'?880:1200)/r.width);
    if(w===Math.round(r.width*scale) && h===Math.round(r.height*scale)){
      if(force)orient();
      return;
    }
    px=scale;
    w=contour.width=meshLayer.width=Math.round(r.width*px);
    h=contour.height=meshLayer.height=Math.round(r.height*px);
    for(const item of canvases){item.width=w;item.height=h}
    factor=paint.createImageData(w,h); pixels=new Uint32Array(factor.data.buffer);
    depth=new Float32Array(w*h); orient();
  }
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const home={h2o:[.64,-.29,.17],oakink2:[.46,-.25,.06]};
  let drag=null, viewRequest=null;
  function stopView(){
    if(viewRequest!==null)cancelAnimationFrame(viewRequest);
    viewRequest=null;
    drag=null;
  }
  const shortest=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
  // Closed-form critically damped springs for yaw and pitch. Only the camera
  // moves between source frames. Reset follows the shortest arc on each axis.
  function moveView(toYaw,toPitch,omega,velocityX=0,velocityY=0){
    stopView();
    const dx=shortest(yaw-toYaw), dy=shortest(pitch-toPitch);
    const start=performance.now();
    function step(now){
      const t=Math.max(0,now-start)/1000, decay=Math.exp(-omega*t);
      const x=(dx+(velocityX+omega*dx)*t)*decay;
      const y=(dy+(velocityY+omega*dy)*t)*decay;
      const done=motion.matches || Math.hypot(x,y)<.00035;
      yaw=done?toYaw:toYaw+x;
      pitch=done?toPitch:toPitch+y;
      viewRequest=done?null:requestAnimationFrame(step);
      orient();
    }
    if(motion.matches || Math.hypot(dx,dy)<.00035)step(start);
    else viewRequest=requestAnimationFrame(step);
  }
  function reset(){
    moveView(home[clip][0],home[clip][1],22);
  }
  // A slow 3D download can leave time to play, pause or scrub the native preview.
  const film=$('#research-film');
  const previewUsed=!video.paused || video.played.length>0 || video.currentTime>0 || video.seeking;
  let wantsPlay=previewUsed?!video.paused:!motion.matches;
  let callback=null;
  function inView(){
    const r=screens.getBoundingClientRect();
    const top=$('.site-head')?.getBoundingClientRect().bottom || 0;
    return document.fullscreenElement===player ||
      (r.width>0 && Math.min(r.bottom,innerHeight)-Math.max(r.top,top)>=.25*Math.min(r.height,innerHeight-top));
  }
  const frameAt=time=>Math.min(length-1,Math.max(0,Math.floor(time*fps+.0001)));
  let canReadFrame=typeof VideoFrame==='function';
  function displayedFrame(){
    // The decoded picture can be one frame ahead of the audio clock at pause.
    if(canReadFrame && video.readyState>=2 && !video.seeking){
      try {
        const picture=new VideoFrame(video);
        const timestamp=picture.timestamp;
        picture.close();
        if(Number.isFinite(timestamp))return frameAt(timestamp/1e6);
      } catch { canReadFrame=false; } // Local files may not expose the decoded frame.
    }
    return frameAt(video.currentTime);
  }
  function setLayout() {
    const all=selection==='all';
    player.classList.toggle('side-by-side',all);
    panels.forEach((panel,i)=>panel.hidden=!all && selection!==String(i));
    modelButtons.forEach(button=>button.setAttribute('aria-pressed',button.dataset.model===selection));
    $('#reference-help').hidden=!reference.checked || !scenes[3];
    resize(true);
  }
  for(const button of modelButtons)button.onclick=()=>{
    selection=button.dataset.model;
    setLayout();
  };
  showPaths.onchange=()=>draw(frame,true);
  reference.onchange=()=>{
    $('#reference-help').hidden=!reference.checked;
    draw(frame,true);
  };
  function unpack(item) {
    const vertices=decodeMesh(item.mesh), paths=item.wrists?decode(item.wrists):null;
    if(vertices.length!==n*3*length*2 || vertices.includes(nil) ||
      (paths && (paths.length!==length*6 || paths.includes(nil))))throw new Error('Incomplete hand sequence');
    return {vertices,paths};
  }
  const loading=new Map();
  function fetchModels(key) {
    if(motionData[key].comparison)return Promise.resolve();
    if(!loading.has(key)){
      const file=document.createElement('script');
      file.src='assets/models-'+key+'.js';
      const request=new Promise((resolve,reject)=>{
        file.onload=()=>motionData[key].comparison?resolve():reject();
        file.onerror=reject;
      }).finally(()=>{loading.delete(key);file.remove()});
      loading.set(key,request);
      document.head.append(file);
    }
    return loading.get(key);
  }
  async function loadComparison(key) {
    reference.disabled=true;
    retry.hidden=true;
    status.hidden=true;
    player.classList.add('models-pending');
    const timer=setTimeout(()=>{
      if(clip!==key)return;
      status.querySelector('span').textContent='Loading HaWoR and MINT…';
      status.hidden=false;
    },650);
    try{
      await fetchModels(key);
      if(clip!==key)return;
      const {hawor,mint,reference:gt}=motionData[key].comparison;
      scenes=[scenes[0],unpack(hawor),unpack(mint),unpack(gt)];
      reference.disabled=false;
      status.hidden=true;
      modelButtons.forEach(button=>button.disabled=false);
    }catch{
      if(clip!==key)return;
      delete motionData[key].comparison;
      selection='0';
      modelButtons.forEach(button=>button.disabled=button.dataset.model!=='0');
      status.querySelector('span').textContent='HaWoR and MINT are unavailable.';
      retry.hidden=status.hidden=false;
    }finally{
      clearTimeout(timer);
      if(clip===key){
        player.classList.remove('models-pending');
        setLayout();
      }
    }
  }
  retry.onclick=()=>{selection='all';loadComparison(clip)};
  function choose(key) {
    if(clip===key)return;
    stopView();
    const initialFrame=clip?0:displayedFrame();
    if(clip || key !== 'h2o') {
      video.pause();
      cancelSample();
      control();
      video.poster='assets/'+key+'.jpg';
      video.src='assets/'+key+'.mp4';
    }
    clip=key;frame=initialFrame;cached=-1;
    scenes=[unpack(motionData[key])];
    loadComparison(key);
    video.setAttribute('aria-label',key==='h2o'?'H2O, putting down and grasping a bottle with wrist paths overlaid':'OakInk2, separating a toy pear with wrist paths overlaid');
    $('#source-title').textContent=$('#clipName').textContent=key==='h2o'?'H2O':'OakInk2';
    const maximum=key==='h2o'?180:45;
    document.querySelectorAll('#errorPlot .ticks span').forEach((el,i)=>el.textContent=maximum*(3-i)/3);
    const moment=key==='h2o'?53:66;
    momentButton.textContent=key==='h2o'?'Released · 1.8 s':'Split · 2.2 s';
    momentButton.style.left=moment/99*100+'%';
    momentButton.dataset.frame=String(moment);
    requestAnimationFrame(fitTimeLabel);
    const labels=document.querySelectorAll('#demo .chart-key b');
    ['methor','hawor','mint'].forEach((name,i)=>{
      const points=motionData[key].errors[i].map((mm,t)=>[t*8,(158-mm*150/maximum).toFixed(2)].join(','));
      $('#errorPlot .'+name).setAttribute('d','M'+points.join('L'));
      labels[i].textContent=motionData[key].means[i].toFixed(1)+' mm';
    });
    document.querySelectorAll('[data-clip]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.clip===key));
    [yaw,pitch,roll]=home[key];
    setLayout();
    syncPlayback();
  }
  const useVideoClock = !!video.requestVideoFrameCallback;
  function sample(_,meta) {
    callback=null;
    if(!video.seeking)draw(meta?frameAt(meta.mediaTime):displayedFrame());
    if(!video.paused) schedule();
  }
  function schedule(){
    if(callback===null)callback=useVideoClock?video.requestVideoFrameCallback(sample):requestAnimationFrame(sample);
  }
  function cancelSample(){
    if(callback===null)return;
    if(useVideoClock)video.cancelVideoFrameCallback(callback);
    else cancelAnimationFrame(callback);
    callback=null;
  }
  function control() {
    const label=video.paused?'Play':'Pause';
    play.title=label;play.setAttribute('aria-label',label);
    play.querySelector('use').setAttribute('href','#'+label.toLowerCase()+'Icon');
    // A just-presented frame may arrive after pause. Let the pending callback
    // finish once. Only a new source or an explicit seek supersedes that frame.
    if(!video.paused)schedule();
  }
  function syncPlayback() {
    const filmActive=!film.paused || $('#short-film[open]');
    if(wantsPlay && inView() && !document.hidden && !filmActive)video.play().catch(control);
    else video.pause();
    control();
  }
  function toggle(){
    wantsPlay=video.paused;
    // Only an explicit playback request can take over from the research film.
    if(wantsPlay&&!inView())player.scrollIntoView({block:'center',behavior:'instant'});
    if(wantsPlay)film.pause();
    if(video.error)video.load();
    syncPlayback();
  }
  play.onclick=video.onclick=toggle;
  video.onplay=video.onpause=control;
  video.onseeked=()=>{ if(video.paused)draw(frameAt(video.currentTime)); };
  function pauseForSeek(){
    wantsPlay=false;
    cancelSample();
    if(!video.paused){
      video.pause();
      control();
    }
  }
  function seek(t) {
    pauseForSeek();
    // Re-seeking a paused, looping video to its last frame can wrap to zero.
    if(t===frame && (video.seeking || displayedFrame()===t))return;
    video.currentTime=(t+.3)/fps;
    draw(t);
  }
  plotInput.onpointerdown=timeline.onpointerdown=e=>{
    if(e.isPrimary && e.button===0 && e.pointerType!=='touch')pauseForSeek();
  };
  plotInput.oninput=timeline.oninput=e=>seek(Number(e.currentTarget.value));
  momentButton.onclick=()=>{
    seek(Number(momentButton.dataset.frame));
    player.scrollIntoView({block:'center',behavior:motion.matches?'instant':'auto'});
  };
  document.querySelectorAll('[data-clip]').forEach(b=>b.onclick=()=>choose(b.dataset.clip));
  $('.reset').onclick=reset;
  const radiansPerPixel=.011;
  for(const canvas of canvases){
  canvas.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0 || drag)return;
    stopView();
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,samples:[e]};
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if(e.pointerId!==drag?.id)return;
    yaw=drag.yaw+(e.clientX-drag.x)*radiansPerPixel;
    pitch=drag.pitch+(e.clientY-drag.y)*radiansPerPixel;
    const samples=drag.samples;
    while(samples.length && e.timeStamp-samples[0].timeStamp>75)samples.shift();
    samples.push(e);
    orient();
  };
  canvas.onpointerup=e=>{
    if(e.pointerId!==drag?.id)return;
    const samples=drag.samples, first=samples[0], last=samples[samples.length-1];
    drag=null;
    if(motion.matches || e.timeStamp-last.timeStamp>50)return;
    const dx=last.clientX-first.clientX, dy=last.clientY-first.clientY;
    const distance=Math.hypot(dx,dy);
    if(distance<6)return;
    // Project a quick flick less than eight degrees. A held inspection stays put.
    const scale=Math.min(4.2/distance,1000*radiansPerPixel/Math.max(16,e.timeStamp-first.timeStamp));
    const vx=dx*scale, vy=dy*scale, omega=32;
    moveView(yaw+vx/omega,pitch+vy/omega,omega,vx,vy);
  };
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(e.pointerId===drag?.id)drag=null;
  };
  canvas.onkeydown=e=>{
    if(e.altKey || e.ctrlKey || e.metaKey)return;
    if(e.key==='Home')reset();
    else if(e.key===' '){if(!e.repeat)toggle();}
    else if(e.shiftKey && (e.key==='ArrowLeft'||e.key==='ArrowRight')){
      seek(Math.min(length-1,Math.max(0,frame+(e.key==='ArrowLeft'?-1:1))));
    }
    else if(e.key.startsWith('Arrow')){
      stopView();
      yaw+=e.key==='ArrowLeft'?-.14:e.key==='ArrowRight'?.14:0;
      pitch+=e.key==='ArrowUp'?-.14:e.key==='ArrowDown'?.14:0;
      orient();
    }else return;
    e.preventDefault();
  };
  }
  motion.addEventListener('change',()=>{
    if(!motion.matches)return;
    stopView();
    wantsPlay=false;
    syncPlayback();
  });
  const full=$('#full');
  // Decoding the MP4 and loading the 3D arrays are independent. Keep
  // scrubbing available if the browser cannot play the source video.
  const notice=document.createElement('span');
  notice.className='video-notice';
  notice.setAttribute('role','status');
  notice.hidden=true;
  video.parentElement.append(notice);
  function videoError(){
    if(!video.error)return;
    notice.textContent='Video unavailable. Select Play to retry or scrub the 3D view.';
    notice.hidden=false;
    wantsPlay=false;
    video.pause();control();
  }
  video.addEventListener('error',videoError);
  video.addEventListener('loadstart',()=>{notice.hidden=true;});
  if(video.error)videoError();
  video.addEventListener('waiting',()=>player.classList.toggle('buffering',!video.paused));
  for(const event of ['playing','canplay','pause','error'])
    video.addEventListener(event,()=>player.classList.remove('buffering'));
  if(!document.fullscreenEnabled)full.hidden=true;
  full.onclick=async()=>{
    try {
      if(document.fullscreenElement===player)await document.exitFullscreen();
      else await player.requestFullscreen();
    } catch {
      full.title='Full screen unavailable in this browser';
    }
  };
  document.addEventListener('fullscreenchange',()=>{
    full.title=document.fullscreenElement===player?'Exit full screen':'Full screen';
    full.setAttribute('aria-label', full.title);resize();
  });
  choose(firstClip);
  // Only replace the native player after the mesh and its controls have initialized.
  video.controls=false;
  player.removeAttribute('data-preview');
  $('#demo .protocol').hidden=false;
  $('#demo-caption').innerHTML='<strong>Drag to rotate.</strong> Pink marks the left hand, blue the right. Errors average both hands in this frame.';
  resize();
  player.setAttribute('aria-busy','false');
  const viewSizes=new ResizeObserver(()=>resize(true));
  canvases.forEach(c=>viewSizes.observe(c));
  const tickSizes=new ResizeObserver(()=>requestAnimationFrame(fitTimeLabel));
  for(const tick of [times,...times.children])tickSizes.observe(tick);
  if(window.IntersectionObserver)new IntersectionObserver(syncPlayback,
    {rootMargin:'-58px 0px 0px',threshold:[0,.25,.5,1]}).observe(screens);
  // The film may fail after the reader has already scrolled back to this demo.
  film.addEventListener('pause',()=>{
    if(film.error||film.networkState===HTMLMediaElement.NETWORK_NO_SOURCE)syncPlayback();
  });
  document.addEventListener('visibilitychange',syncPlayback);
  }
})();
