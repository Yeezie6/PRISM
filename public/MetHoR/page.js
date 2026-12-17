(() => {
  'use strict';
  const $ = s => document.querySelector(s), all = s => Array.from(document.querySelectorAll(s));
  if (location.hash) {
    document.documentElement.classList.add('initial-anchor');
    addEventListener('pageshow', () => requestAnimationFrame(() => requestAnimationFrame(() => {
      document.documentElement.classList.remove('initial-anchor');
    })), {once:true});
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  // Exact critically damped response. A new target retains the current velocity.
  function spring(initial,render,settled){
    let position=initial,velocity=0,goal=initial,raf=0,last=0;
    function frame(now){
      const dt=Math.max(0,(now-last)/1000),omega=19,d=position-goal;
      last=now;
      const decay=Math.exp(-omega*dt),tmp=(velocity+omega*d)*dt;
      position=goal+(d+tmp)*decay;
      velocity=(velocity-omega*tmp)*decay;
      if(reduced.matches || (Math.abs(position-goal)<.003 && Math.abs(velocity)<.05)){
        cancelAnimationFrame(raf);raf=0;position=goal;velocity=0;
        render(goal);settled?.(goal);
      }else{
        render(position);raf=requestAnimationFrame(frame);
      }
    }
    return (value,immediate=false)=>{
      goal=value;
      if(immediate || reduced.matches){
        cancelAnimationFrame(raf);raf=0;position=goal;velocity=0;
        render(goal);settled?.(goal);
      }else if(!raf){
        last=performance.now();raf=requestAnimationFrame(frame);
      }
    };
  }
  // All the selectors, including the video player, take their state from aria-pressed.
  for(const group of all('.switch')){
    const buttons=Array.from(group.querySelectorAll('button'));
    const thumb=document.createElement('span');
    thumb.className='thumb';thumb.setAttribute('aria-hidden','true');group.prepend(thumb);
    let left=0,right=0;
    function draw(){
      thumb.style.transform='translate3d('+left+'px,0,0)';
      thumb.style.width=(right-left)+'px';
    }
    const start=spring(0,x=>{left=x;draw()});
    const end=spring(0,x=>{right=x;draw()});
    function sync(immediate){
      const button=group.querySelector('[aria-pressed=true]');
      if(!button || !button.offsetWidth)return;
      const x=button.offsetLeft,w=button.offsetWidth;
      start(x,immediate);end(x+w,immediate);group.classList.add('ready');
    }
    new MutationObserver(()=>sync(false)).observe(group,{subtree:true,attributes:true,attributeFilter:['aria-pressed']});
    const resize=new ResizeObserver(()=>sync(true));
    buttons.forEach(b=>resize.observe(b));
    group.addEventListener('keydown',e=>{
      const i=buttons.indexOf(e.target);
      if(i<0 || e.altKey || e.ctrlKey || e.metaKey || !['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
      e.preventDefault();
      const n=buttons.length;
      const j=e.key==='Home'?0:e.key==='End'?n-1:(i+(e.key==='ArrowRight'?1:-1)+n)%n;
      buttons[j].focus();buttons[j].click();
    });
    sync(true);
  }
  // Keep the row labels in view. Never show the tail of a clipped number
  // as though it were a complete measurement.
  for(const wrap of all('.tablewrap,.chart-scroll')){
    const table=wrap.querySelector('table');
    const heading=table.rows[0].cells[0];
    const columns=[...table.rows[0].cells].slice(1).map(th=>
      [...table.rows].map(row=>row.cells[th.cellIndex]));
    const text=document.createRange();
    function markEdges(){
      if(!wrap.classList.contains('scrollable'))return;
      const box=wrap.getBoundingClientRect();
      if(!box.width)return;
      const start=Math.max(box.left,heading.getBoundingClientRect().right);
      const end=box.left+wrap.clientWidth;
      const clipped=columns.map(column=>column.some(cell=>{
        text.selectNodeContents(cell);
        const rect=text.getBoundingClientRect();
        return rect.width<=end-start+1&&(rect.left<start-1||rect.right>end+1);
      }));
      columns.forEach((column,i)=>column.forEach(cell=>
        cell.classList.toggle('clipped-value',clipped[i])));
    }
    const sizes=new ResizeObserver(()=>requestAnimationFrame(()=>{
      if(!wrap.clientWidth)return;
      const scrollable=wrap.scrollWidth>wrap.clientWidth+1;
      wrap.classList.toggle('scrollable',scrollable);
      if(scrollable){
        wrap.tabIndex=0;
        wrap.style.setProperty('--row-width',heading.getBoundingClientRect().width+'px');
        markEdges();
      }else wrap.removeAttribute('tabindex');
    }));
    sizes.observe(wrap);
    sizes.observe(table);
    sizes.observe(heading);
    wrap.addEventListener('scroll',markEdges,{passive:true});
  }
  function choices(key, update) {
    const buttons=all('[data-'+key+']');
    for(const b of buttons)b.onclick=()=>{
      buttons.forEach(x=>x.setAttribute('aria-pressed',x===b));
      update(b.dataset[key]);
    };
  }
  // Load the second crop before the comparison scrolls into view, after the demo has started.
  const secondCrop=$('#box .hands img[hidden]');
  if(secondCrop && 'IntersectionObserver' in window){
    const warmup=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting)return;
      secondCrop.loading='eager';
      warmup.disconnect();
    },{rootMargin:'420px'});
    warmup.observe($('#box'));
  }
  choices('crop',value=>{
    const rect=$('#box .rect'),from=rect.getBoundingClientRect();
    $('#box').dataset.active=value;
    rect.getAnimations().forEach(a=>a.cancel());
    const to=rect.getBoundingClientRect();
    if(!reduced.matches && to.width){
      const dx=from.left-to.left,dy=from.top-to.top;
      rect.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+from.width/to.width+','+from.height/to.height+')'},{transform:'none'}],
        {duration:320,easing:'cubic-bezier(.2,.9,.25,1)'});
    }
    const visible=value==='visible';
    all('#box .hands img').forEach((img,i)=>img.hidden=i!==(visible?0:1));
    const scores=visible?[14.4,326.3]:[15.8,115.9];
    all('#box .meter').forEach((row,i)=>{
      row.querySelector('strong').textContent=scores[i]+' mm';
      row.querySelector('i').style.setProperty('--pct',scores[i]/326.3*100+'%');
    });
  });

  choices('test',name=>all('[data-result]').forEach(el=>el.hidden=el.dataset.result!==name));
  all('.wipe input').forEach(input=>{
    input.oninput=()=>{
      input.parentElement.style.setProperty('--split',input.value+'%');
      input.setAttribute('aria-valuetext',input.value+'% original image');
    };
    input.oninput();
  });
  const large=$('dialog .large img'),dialog=large.closest('dialog');
  const changeSurface=dialog.querySelector('.change-surface');
  const galleryPhotos=all('#fig-a10 .diagram img');
  function setSurface(photo,style){
    photo.src=photo.dataset[style];
    photo.closest('a').href=photo.src;
    photo.alt=photo.dataset.scene+(style==='mesh'?' with projected hand meshes':' with projected mesh outlines');
  }
  galleryPhotos.forEach(photo=>{
    photo.dataset.mesh=photo.src;
    photo.dataset.scene=photo.alt;
  });
  choices('surface',style=>galleryPhotos.forEach(photo=>setSurface(photo,style)));
  function showPhoto(photo){
    large.src=photo.src;large.alt=photo.alt;
    large.setAttribute('aria-label','Zoom image. '+photo.alt);
    dialog.querySelector('.dialog-head a').href=photo.src;
    changeSurface.hidden=!photo.dataset.outline;
    if(changeSurface.hidden)return;
    const next=photo.src===photo.dataset.mesh?'outline':'mesh';
    changeSurface.textContent=next==='mesh'?'Show meshes':'Show outlines';
    changeSurface.onclick=()=>{
      $('[data-surface="'+next+'"]').click();
      showPhoto(photo);
    };
  }
  let dx=0,dy=0,ratio=1;
  const zoomPhoto=spring(0,t=>{
    const u=1-t;
    dialog.style.transform='translate3d('+dx*u+'px,'+dy*u+'px,0) scale('+(1+(ratio-1)*u)+')';
    dialog.style.opacity=Math.min(1,3*t);
  },t=>{
    dialog.style.transform='';dialog.style.opacity='';
    if(!t && dialog.open)dialog.close();
  });
  function closePhoto(){zoomPhoto(0)}
  function openFigure(e){
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!dialog.showModal)return;
    e.preventDefault();
    const button=e.currentTarget;
    if(button.classList.contains('teaser-figure'))document.querySelector('#teaser-video')?.pause();
    const source=button.querySelector('img'),from=(source.hidden ? button : source).getBoundingClientRect();
    showPhoto(source);
    large.classList.remove('zoom');
    large.setAttribute('aria-pressed',false);
    dialog.showModal();
    large.parentElement.scrollTo(0,0);
    const to=dialog.getBoundingClientRect();
    dx=from.left+from.width/2-to.left-to.width/2;
    dy=from.top+from.height/2-to.top-to.height/2;
    ratio=Math.min(1,from.width/to.width);
    if(!reduced.matches){
      dialog.style.transform='translate3d('+dx+'px,'+dy+'px,0) scale('+ratio+')';
      dialog.style.opacity=0;
    }
    zoomPhoto(1);
  }
  all('[data-figure]').forEach(link=>{
    if(!dialog.showModal)return;
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click',openFigure);
    link.addEventListener('keydown',e=>{
      if(e.key===' '&&!e.repeat)openFigure(e);
    });
  });
  large.onclick=e=>{
    const box=large.getBoundingClientRect();
    const x=e.detail?(e.clientX-box.left)/box.width:.5,y=e.detail?(e.clientY-box.top)/box.height:.5;
    const width=large.offsetWidth;
    const zoom=large.classList.toggle('zoom');
    large.setAttribute('aria-pressed',zoom);
    const pane=large.parentElement;
    if(zoom){
      large.style.width=Math.max(width*2,large.naturalWidth)+'px';
      pane.scrollTo(x*large.offsetWidth-pane.clientWidth/2,y*large.offsetHeight-pane.clientHeight/2);
    }else large.style.width='';
  };
  large.onkeydown=e=>{
    if(e.altKey || e.ctrlKey || e.metaKey)return;
    if(e.key==='Enter'||e.key===' '){
      e.preventDefault();
      if(!e.repeat)large.click();
    }else if(large.classList.contains('zoom') && e.key.startsWith('Arrow')){
      e.preventDefault();
      large.parentElement.scrollBy(e.key==='ArrowLeft'?-80:e.key==='ArrowRight'?80:0,
                                   e.key==='ArrowUp'?-80:e.key==='ArrowDown'?80:0);
    }
  };
  dialog.querySelector('[aria-label="Close"]').onclick=closePhoto;
  dialog.addEventListener('close',()=>{large.style.width='';});
  dialog.oncancel=e=>{e.preventDefault();closePhoto()};
  dialog.onclick=e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)closePhoto();
  };
  // Display all 300 samples. The same frame drives all four readouts in a column.
  all('.depth-case').forEach((card,caseIndex)=>{
    const series=window.wristDepth?.[caseIndex];
    if(!series)return;
    const range=card.querySelector('input'), moment=Number(card.dataset.moment);
    const plot=card.querySelector('.depth-series');
    const tracks=Array.from(card.querySelectorAll('.depth-row')).map((row,j)=>{
      const samples=series.cm[j];
      const y=i=>2*(30+series.base[j]-samples[i]);
      const path=samples.map((_,i)=>i+' '+y(i).toFixed(3)).join(' ');
      const svg=row.querySelector('svg');
      svg.innerHTML='<path class="hints" d="M0 10H300 M0 30H300 M0 50H300 M150 0V60"/>'+
        '<polyline points="'+path+'"/><line y1="0" y2="60"/><circle r="3.6"/>';
      const marker=svg.querySelector('circle'),line=svg.querySelector('line');
      const reading=row.querySelector('.reading');
      return i=>{
        line.setAttribute('x1',i);line.setAttribute('x2',i);
        marker.setAttribute('cx',i);marker.setAttribute('cy',y(i));
        reading.textContent=samples[i].toFixed(1)+' cm';
        return row.querySelector('strong').textContent+' '+reading.textContent;
      };
    });
    let previous=-1;
    function inspect(i){
      if(previous===i && range.valueAsNumber===i)return;
      previous=i;
      const time=(i/30).toFixed(2)+' s';
      range.value=i;
      card.querySelector('output').value=time;
      range.setAttribute('aria-valuetext',time+', '+tracks.map(fn=>fn(i)).join(', '));
    }
    function point(e){
      const box=plot.getBoundingClientRect();
      inspect(Math.max(0,Math.min(299,Math.round(300*(e.clientX-box.left)/box.width))));
    }
    range.oninput=()=>inspect(range.valueAsNumber);
    range.onpointermove=e=>{if(e.pointerType==='mouse'&&!e.buttons)point(e)};
    range.onpointerleave=e=>{if(e.pointerType==='mouse'&&!e.buttons&&!range.matches(':focus-visible'))inspect(moment)};
    range.onkeydown=e=>{if(e.key==='Escape')inspect(moment)};
    const reset=card.querySelector('.frame-return');
    reset.onclick=()=>inspect(moment);
    inspect(moment);
    reset.title='Return to the pictured instant';
    reset.disabled=false;
    card.classList.add('has-plot');
  });
  if($('.depth-case.has-plot'))$('#fig-a11').classList.add('has-plots');
  let timer;
  $('#copy').onclick=async()=>{
    const code=$('#citation code'),label=$('#copy span');
    try {
      await navigator.clipboard.writeText(code.textContent);
      label.textContent='Copied!';
    } catch {
      const selection=window.getSelection(),r=document.createRange();
      r.selectNodeContents(code);selection.removeAllRanges();selection.addRange(r);
      if(document.execCommand?.('copy')){label.textContent='Copied!';selection.removeAllRanges();}
      else label.textContent='Select and copy';
    }
    clearTimeout(timer);
    timer=setTimeout(()=>label.textContent='Copy BibTeX',2400);
  };
  const bar=$('.bar'),menu=$('#menu'),sections=$('#sections');
  function nav(open){
    bar.classList.toggle('open',open);
    menu.setAttribute('aria-expanded',open);
  }
  menu.onclick=()=>{
    const open=!bar.classList.contains('open');
    nav(open);
    if(open){
      sections.scrollTop=0;
      sections.querySelector('a').focus({preventScroll:true});
    }
  };
  // The collapsed menu sits after Film and Paper, but its links precede them in the desktop layout.
  sections.addEventListener('keydown',e=>{
    if(e.key!=='Tab'||!bar.classList.contains('open'))return;
    if(e.target!==(e.shiftKey?sections.firstElementChild:sections.lastElementChild))return;
    if(e.shiftKey)e.preventDefault();
    nav(false);
    menu.focus({preventScroll:true});
  });
  matchMedia('(max-width:940px)').addEventListener('change',()=>nav(false));
  bar.addEventListener('focusout',e=>{if(!bar.contains(e.relatedTarget))nav(false)});
  document.addEventListener('click',e=>{if(!menu.contains(e.target))nav(false);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&bar.classList.contains('open')){nav(false);menu.focus()}});
  const anchors=all('.bar nav a[href^="#"]').filter(a=>document.getElementById(a.hash.slice(1)));
  anchors.splice(anchors.findIndex(a=>a.hash==='#citation'),0,$('.film-jump'));
  const targets=anchors.map(a=>document.getElementById(a.hash.slice(1)));
  const highlight=()=>{
    let i=targets.length-1;
    while(i>=0 && targets[i].getBoundingClientRect().top>=innerHeight*.34)i--;
    if(innerHeight+scrollY>=document.documentElement.scrollHeight-3)i=anchors.length-1;
    anchors.forEach((a,n)=>{
      if(a.classList.toggle('current',n===i))a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
  };
  window.addEventListener('scroll',highlight,{passive:true});
  // Without JavaScript all three tables and all views remain readable.
  const initialTest = $('[data-test][aria-pressed=true]').dataset.test;
  all('[data-result]').forEach(el => el.hidden = el.dataset.result !== initialTest);
  // Views that share a subject also share a position on the page.
// Hash links to an individual demo still open the corresponding view.
for (const group of all('[data-views]')) {
  const buttons = [...group.querySelectorAll('button[data-panel]')];
  const panels = buttons.map(b => document.getElementById(b.dataset.panel));
  if (!buttons.length || panels.some(p => !p)) continue;
  const title = group.parentElement.querySelector('[data-view-title]');
  function select(i) {
    panels.forEach((p,j) => {
      if (i !== j && !p.classList.contains('other-view')) {
        for (const video of p.querySelectorAll('video')) if (!video.paused) video.pause();
      }
      p.classList.toggle('other-view',i !== j);
      buttons[j].setAttribute('aria-pressed',String(i === j));
    });
    if (title) title.textContent = buttons[i].dataset.title;
  }
  function follow(fragment) {
    let id;
    try { id = decodeURIComponent(fragment.slice(1)); } catch { return false; }
    const target = document.getElementById(id);
    if (!target) return false;
    const i = panels.findIndex(p => p.contains(target));
    if (i < 0) return false;
    const collapsed = panels[i].classList.contains('other-view');
    select(i);
    return collapsed;
  }
  buttons.forEach((b,i) => b.addEventListener('click', () => {
    select(i);
    // If a deep link referred to a different view, keep it shareable.
    const target = document.getElementById(location.hash.slice(1));
    if (target && panels.some(p => p.contains(target))) {
      try { history.replaceState(history.state,'','#'+panels[i].id); } catch {}
    }
  }));
  select(0);
  group.hidden = false;
  follow(location.hash);
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[href^="#"]');
    if (a && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) follow(a.hash);
  });
  addEventListener('hashchange', () => {
    if (follow(location.hash)) document.querySelector(':target')?.scrollIntoView({block:'start',behavior:'instant'});
  });
}

  document.documentElement.classList.add('page-ready');
  window.addEventListener('resize',highlight);highlight();
})();

// page.js supplies keyboard navigation and highlighting for each .switch.
(() => {
  const grid = document.getElementById('border-grid');
  if (!grid) return;
  const buttons = document.querySelectorAll('#fig-1 [data-border]');
  for (const button of buttons) {
    button.addEventListener('click', () => {
      grid.dataset.view = button.dataset.border;
      for (const choice of buttons) choice.setAttribute('aria-pressed', String(button === choice));
    });
  }
})();

// Film chapters do not control the interactive demonstration.
(() => {
  const film=document.getElementById('research-film');
  // Some browsers treat file: URLs as distinct origins and block local subtitle files.
  function localTracks(video,vtt){
    const seconds=stamp=>stamp.split(':').reduce((v,n)=>60*v+Number(n),0);
    for(const source of [...video.querySelectorAll('track')]){
      const data=vtt[source.srclang.split('-')[0]];
      if(!data)continue;
      const track=video.addTextTrack('subtitles',source.label,source.srclang);
      source.remove();
      for(const block of data.trim().split(/\r?\n\r?\n/)){
        const match=/([\d:.]+) --> ([\d:.]+)[^\n]*\n([\s\S]+)/.exec(block);
        if(!match)continue;
        const cue=new VTTCue(seconds(match[1]),seconds(match[2]),match[3]);
        cue.snapToLines=false;cue.line=0;
        track.addCue(cue);
      }
      track.mode='disabled';
    }
  }
  const vtt={"en": "WEBVTT\n\nSTYLE\n::cue { font-size: 80%; }\n\n1\n00:00:00.000 --> 00:00:02.067 line:0%\nOne camera. Two hands.\n\n2\n00:00:02.067 --> 00:00:07.333 line:0%\nBoth hands move in one shared 3D space at metric scale.\n\n3\n00:00:07.333 --> 00:00:12.000 line:0%\nIf all you can see are fingertips, where is the wrist?\n\n4\n00:00:12.000 --> 00:00:16.000 line:0%\nKeep the hand and camera fixed. Frame all 21 projected joints.\n\n5\n00:00:16.000 --> 00:00:20.000 line:0%\nNow tighten the box around the visible fingers.\n\n6\n00:00:20.000 --> 00:00:24.000 line:0%\nWrist error changes by 210.4 mm for EgoHand and 1.4 mm for MetHoR.\n\n7\n00:00:24.000 --> 00:00:28.000 line:0%\nTwinBox pairs two crops with one 3D hand. At test time, use one crop.\n\n8\n00:00:28.000 --> 00:00:32.000 line:0%\nWhen a hand leaves the frame, a straight line can miss its path.\n\n9\n00:00:32.000 --> 00:00:36.000 line:0%\nCaliFlow refines the motion and fills gaps in world space.\n\n10\n00:00:36.000 --> 00:00:38.833 line:0%\nThe right hand releases the bottle.\n\n11\n00:00:38.833 --> 00:00:43.333 line:0%\nA new view of this instant reveals the gap between the hands.\n\n12\n00:00:43.333 --> 00:00:47.000 line:0%\nBoth methods use ground-truth right-hand tracks on 46 H2O clips.\n\n13\n00:00:47.000 --> 00:00:50.000 line:0%\nWorld-space joint error drops from 37.4 mm to 15.7 mm.\n\n14\n00:00:50.000 --> 00:00:53.000 line:0%\nLowest wrist error on five benchmarks with GT boxes.\n\n15\n00:00:53.000 --> 00:00:56.000 line:0%\nHOT3D hand-presence accuracy reaches 95.2% end to end.\n\n16\n00:00:56.000 --> 00:01:00.000 line:0%\nRead the paper and explore the 3D results on our project page.\n", "zh": "WEBVTT\n\nSTYLE\n::cue { font-size: 80%; }\n\n1\n00:00:00.000 --> 00:00:02.067 line:0%\n一台相机，重建双手运动。\n\n2\n00:00:02.067 --> 00:00:07.333 line:0%\n双手在同一个三维空间中运动，保留真实尺度。\n\n3\n00:00:07.333 --> 00:00:12.000 line:0%\n只看到指尖时，手腕在哪里？\n\n4\n00:00:12.000 --> 00:00:16.000 line:0%\n固定手和相机，先框住全部 21 个关节的投影。\n\n5\n00:00:16.000 --> 00:00:20.000 line:0%\n再收紧裁剪框，只框住看得见的手指。\n\n6\n00:00:20.000 --> 00:00:24.000 line:0%\nEgoHand 腕误差变化 210.4 毫米，MetHoR 仅变化 1.4 毫米。\n\n7\n00:00:24.000 --> 00:00:28.000 line:0%\nTwinBox 用同一个三维目标监督两种裁剪。推理时只需一个框。\n\n8\n00:00:28.000 --> 00:00:32.000 line:0%\n当手移出画面，直线插值可能错过弯曲的轨迹。\n\n9\n00:00:32.000 --> 00:00:36.000 line:0%\nCaliFlow 在世界坐标系中修正动作，补全轨迹。\n\n10\n00:00:36.000 --> 00:00:38.833 line:0%\n右手松开瓶子。\n\n11\n00:00:38.833 --> 00:00:43.333 line:0%\n换个视角看同一瞬间，就能看清双手之间的距离。\n\n12\n00:00:43.333 --> 00:00:47.000 line:0%\n在 46 段 H2O 视频中，两种方法使用相同的右手真值轨迹。\n\n13\n00:00:47.000 --> 00:00:50.000 line:0%\n世界坐标下的关节误差从 37.4 毫米降至 15.7 毫米。\n\n14\n00:00:50.000 --> 00:00:53.000 line:0%\n使用真值框时，五个基准上的腕部误差均为最低。\n\n15\n00:00:53.000 --> 00:00:56.000 line:0%\nHOT3D 端到端评测中，手是否入镜的判断准确率为 95.2%。\n\n16\n00:00:56.000 --> 00:01:00.000 line:0%\n前往项目主页阅读论文，交互查看三维重建结果。\n"};
  const vertical={"en": "WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nHow far apart are these hands?\n\n00:00:02.000 --> 00:00:03.933\nH2O · The right hand lets go.\n\n00:00:03.933 --> 00:00:05.633\nWrist spacing ≈ 43.5 cm.\n\n00:00:05.633 --> 00:00:07.000\nBoth hands reach back.\n\n00:00:07.000 --> 00:00:09.067\nOakInk2 · A toy pear splits.\n\n00:00:09.067 --> 00:00:10.767\nWrist spacing ≈ 16.7 cm.\n\n00:00:10.767 --> 00:00:12.000\nHands move apart.\n\n00:00:12.000 --> 00:00:15.000\nMetHoR · Yiqing Wang et al.\nyeezie6.github.io/MetHoR/\n", "zh": "WEBVTT\n\n00:00:00.000 --> 00:00:02.000\n这双手相隔多远？\n\n00:00:02.000 --> 00:00:03.933\nH2O · 右手松开瓶子。\n\n00:00:03.933 --> 00:00:05.633\n两腕相距约 43.5 厘米。\n\n00:00:05.633 --> 00:00:07.000\n双手再次靠近瓶子。\n\n00:00:07.000 --> 00:00:09.067\nOakInk2 · 玩具梨分开了。\n\n00:00:09.067 --> 00:00:10.767\n两腕相距约 16.7 厘米。\n\n00:00:10.767 --> 00:00:12.000\n双手逐渐分开。\n\n00:00:12.000 --> 00:00:15.000\nMetHoR · Yiqing Wang 等\nyeezie6.github.io/MetHoR/\n"};
  if(location.protocol==='file:'){
    if('VTTCue' in window)localTracks(film,vtt);
    // A local file link can navigate away from the page even with a download
    // attribute. Use the same VTT bytes as the local player for normal clicks.
    for(const link of document.querySelectorAll('.film-script a[download]')){
      const parts=/^MetHoR-(15|60)s[.](en|zh)[.]vtt$/.exec(link.download);
      if(!parts)continue;
      const text=(parts[1]==='15'?vertical:vtt)[parts[2]];
      link.addEventListener('click',event=>{
        if(event.metaKey||event.ctrlKey||event.altKey||event.shiftKey||event.button!==0)return;
        const file=document.createElement('a');
        file.href=URL.createObjectURL(new Blob([text],{type:'text/vtt;charset=utf-8'}));
        file.download=link.download;
        event.preventDefault();
        file.click();
        setTimeout(()=>URL.revokeObjectURL(file.href),30000);
      });
    }
    // Keep the demo, results table and playback position when a browser
    // opens a bundled file instead of downloading another copy.
    document.querySelector('#citation a[download]').textContent='Open .bib';
    const fullFile=document.querySelector('.film-links a[download][href$=".mp4"]');
    fullFile.textContent='Open film · 1080p';
    fullFile.addEventListener('click',()=>film.pause());
    for(const link of document.querySelectorAll('#citation a[download],.film-links a[download]')){
      link.target='_blank';
      link.rel='noopener';
    }
  }
  // Keep the native caption menu, language preference and fullscreen controls.
  function captionSpace(){
    film.classList.toggle('captioned',[...film.textTracks].some(t=>t.mode==='showing'));
  }
  film.textTracks.addEventListener('change',captionSpace);
  captionSpace();
  const chapters=[...document.querySelectorAll('.chapters [data-seek]')];
  const failure=document.getElementById('film-error');
  const loading=document.getElementById('film-loading');
  let pending=null, waitTimer=null;
  const position=()=>pending??film.currentTime;
  function showWait(){
    const t=Math.floor(position());
    const message='Loading film at '+Math.floor(t/60)+':'+String(t%60).padStart(2,'0')+'…';
    if(loading.textContent!==message)loading.textContent=message;
  }
  function feedback(){
    if(film.paused||film.ended||!failure.hidden||(!film.seeking&&film.readyState>=HTMLMediaElement.HAVE_FUTURE_DATA)){
      clearTimeout(waitTimer);
      waitTimer=null;
      if(loading.textContent)loading.textContent='';
    }else if(waitTimer===null){
      // Avoid flashing or announcing ordinary short seeks.
      waitTimer=setTimeout(showWait,500);
    }else if(loading.textContent)showWait();
  }
  // A failed <source> can leave video.error null even when no playable source remains.
  film.addEventListener('error',event=>{
    if(event.target===film || event.target.tagName==='SOURCE'){
      failure.hidden=false;
      // A failed source may still report playback and block the hands demo.
      if(film.error||film.networkState===HTMLMediaElement.NETWORK_NO_SOURCE)film.pause();
      feedback();
    }
  },true);
  function play(target=null){
    // A midstream error can leave metadata available. load() resets the position.
    if(film.error||film.networkState===HTMLMediaElement.NETWORK_NO_SOURCE||!failure.hidden){
      pending=target??position();
      failure.hidden=true;
      film.load();
    }else if(target!==null){
      if(film.readyState===HTMLMediaElement.HAVE_NOTHING)pending=target;
      else {pending=null;film.currentTime=target;}
    }
    film.play().catch(()=>{film.controls=true});
    update();
  }
  function frameFilm(){
    const box=film.getBoundingClientRect();
    if(box.top<58 || box.bottom>innerHeight-3)
      film.scrollIntoView({behavior:'instant',block:'start'});
  }
  // Native controls can receive focus while only the bottom of the movie is visible.
  document.addEventListener('keydown',e=>{
    if(e.key==='Tab')requestAnimationFrame(()=>{
      if(document.activeElement===film&&!document.fullscreenElement)frameFilm();
    });
  });
  function update(){
    const t=position();
    let active=chapters[0];
    for(const chapter of chapters)if(+chapter.dataset.seek<=t+.015)active=chapter;
    for(const chapter of chapters){
      if(chapter===active)chapter.setAttribute('aria-current','true');
      else chapter.removeAttribute('aria-current');
    }
    feedback();
  }
  film.addEventListener('loadedmetadata',()=>{
    failure.hidden=true;
    if(pending!==null&&film.currentTime!==pending)film.currentTime=pending;
    pending=null;
    update();
  });
  for(const chapter of chapters)chapter.addEventListener('click',()=>{
    frameFilm();
    const start=Number(chapter.dataset.seek);
    // Stay inside the first 30 fps frame. At an exact cue boundary Chromium
    // can keep the previous subtitle on screen alongside the new one.
    play(start>0 && Number.isInteger(start) ? start+.01 : start);
  });
  for(const event of ['timeupdate','seeking','seeked'])film.addEventListener(event,update);
  for(const event of ['play','pause','waiting','canplay','playing','ended'])film.addEventListener(event,feedback);
  document.querySelector('.film-jump').addEventListener('click',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
    e.preventDefault();
    if(location.hash!=='#film')location.hash='film';
    document.getElementById('film').scrollIntoView({behavior:'instant',block:'start'});
    frameFilm();
    film.focus({preventScroll:true});
    play();
  });
  document.querySelectorAll('a[href="#credits"]').forEach(a=>a.addEventListener('click',()=>{
    document.querySelector('.source-list').open=true;
  }));
  if(location.hash==='#credits')document.querySelector('.source-list').open=true;
  // The browser may restore a stale scroll offset after an expanded summary closes on reload.
  window.addEventListener('pageshow',event=>{
    if(event.persisted)return;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(location.hash==='#credits'){
        document.getElementById('credits').scrollIntoView({behavior:'instant',block:'start'});
      }else if(location.hash==='#film'){
        frameFilm();
      }
    }));
  });
  // Browser PDF export turns same-document fragments into internal jumps.
  // Link to the other public entry point so either URL produces a playable link.
  if(location.pathname.endsWith('/index.html')){
    for(const link of document.querySelectorAll('.print-only a[href$="/index.html#film"]')){
      link.href='https://yeezie6.github.io/MetHoR/#film';
    }
  }
  const demo=document.querySelector('#player video');
  const shortLink=document.getElementById('watch-short');
  let shortDialog=null;
  function makeShortPlayer(){
    const dialog=document.getElementById('short-player').content.firstElementChild.cloneNode(true);
    const movie=dialog.querySelector('video'), choice=dialog.querySelector('select');
    const error=dialog.querySelector('.short-error');
    dialog.querySelector('a').href=movie.src=shortLink.href;
    if(location.protocol==='file:'){
      const file=dialog.querySelector('a');
      file.target='_blank';
      file.rel='noopener';
      file.title='Open local MP4';
      file.setAttribute('aria-label','Open the vertical cut in a new tab');
      file.replaceChildren(shortLink.querySelector('svg').cloneNode(true));
      file.addEventListener('click',()=>movie.pause());
    }
    if(location.protocol==='file:' && 'VTTCue' in window){
      localTracks(movie,vertical);
    }
    // Keep captions above the controls and the two wrist measurements, even while paused.
    for(const el of movie.querySelectorAll('track'))el.addEventListener('load',()=>{
      for(const cue of el.track.cues||[]){cue.snapToLines=false;cue.line=0;}
    });
    movie.textTracks.addEventListener('change',()=>{
      const active=[...movie.textTracks].find(t=>t.mode==='showing');
      choice.value=active?.language||'';
    });
    choice.onchange=()=>{
      for(const track of movie.textTracks)track.mode=track.language===choice.value?'showing':'disabled';
    };
    dialog.querySelector('.close-short').onclick=()=>dialog.close();
    dialog.onclick=e=>{
      if(e.target!==dialog)return;
      const box=dialog.getBoundingClientRect();
      if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dialog.close();
    };
    dialog.oncancel=event=>{
      // Some players pass Escape to the dialog while the video is fullscreen.
      if(document.fullscreenElement!==movie)return;
      event.preventDefault();
      document.exitFullscreen().then(()=>{
        if(dialog.open)movie.focus({preventScroll:true});
      }).catch(()=>dialog.close());
    };
    dialog.onclose=()=>{
      if(dialog.open)return;
      movie.pause();
      shortLink.focus({preventScroll:true});
    };
    movie.onerror=()=>{error.hidden=false;};
    movie.onplay=()=>{
      if(!dialog.open){movie.pause();return;}
      demo.pause();film.pause();
    };
    movie.onloadedmetadata=movie.onplaying=()=>{error.hidden=true;};
    error.querySelector('button').onclick=()=>{
      error.hidden=true;movie.load();movie.play().catch(()=>{});
      movie.focus({preventScroll:true});
    };
    document.body.append(dialog);
    return dialog;
  }
  // Keep the direct MP4 link for new tabs, non-scripted pages and older browsers.
  if(window.HTMLDialogElement?.prototype.showModal){
    shortLink.setAttribute('aria-haspopup','dialog');
    shortLink.addEventListener('click',e=>{
      if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.button!==0)return;
      if(!shortDialog)shortDialog=makeShortPlayer();
      const movie=shortDialog.querySelector('video');
      shortDialog.showModal();
      e.preventDefault();
      demo.pause();film.pause();
      if(movie.error){
        shortDialog.querySelector('.short-error').hidden=true;
        movie.load();
      }
      else if(movie.readyState)movie.currentTime=0;
      movie.play().catch(()=>{});
    });
  }
  demo.addEventListener('play',()=>{if(shortDialog?.open)demo.pause();else film.pause();});
  film.addEventListener('play',()=>{if(shortDialog?.open)film.pause();else demo.pause();});
  update();
})();

;
document.addEventListener('DOMContentLoaded', () => {
// Deferred, after the media controls. No changes to focus, scrolling, or playback.
(() => {
  'use strict';
  const motion = matchMedia('screen and (prefers-reduced-motion: no-preference)');
  const main = document.querySelector('main');
  if (!main || main.hasAttribute('data-mhr-once') || !motion.matches ||
      !motion.addEventListener || !window.IntersectionObserver ||
      !window.CSS?.supports('translate: 0 1px')) return;

  // Use groups, not the controls, drawings or individual frames inside them.
  const group = 'main > :is(section,figure,article):not(.intro,#teaser)';
  const units = [
    '.intro > :is(.authors,.institutions)',
    group + ' > :not(.steps,.qual,#factory)',
    group + ' > .qual:not(#factory,#projections) > *',
    '#compare > #projections',
    '#factory > *',
    'main [data-reveal]'
  ].join(',');
  const exclude = '#teaser,dialog,template,style,script,[hidden],.print-only,' +
    '[data-reveal="off"],.other-view,#system-overview,.steps,.tr-study,#architecture-motion';
  const cards = 'article,aside,figure,#demo,#projections,#overlays,#fig-a11,#fig-a10,' +
    '#player,#box,#mesh-comparison,.film-grid,.image-grid,' +
    '.depth-cases,[data-reveal="card"]';
  const pending = new Set(), active = new Set();
  const fold = innerHeight;
  for (const el of main.querySelectorAll(units)) {
    if (el.closest(exclude) || el.parentElement.closest(units) ||
        el.querySelector('#architecture-motion,.tr-study')) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width && rect.height && rect.top >= fold && !el.contains(document.activeElement)) pending.add(el);
  }
  if (!pending.size) return;

  let last = Math.max(0, scrollY), quiet = false, timer = 0;
  function end(el) {
    if (!active.delete(el)) return;
    el.removeAttribute('data-mhr-rise');
    el.removeAttribute('data-mhr-step');
  }
  const finish = () => active.forEach(end);
  function jump() {
    finish();
    quiet = true;
    clearTimeout(timer);
    timer = setTimeout(() => { quiet = false; }, 180);
  }
  function anchor() {
    jump();
    // Initial fragment navigation can be deferred until late poster/font loads.
    let key = location.hash.slice(1);
    try { key = decodeURIComponent(key); } catch { /* Literal fragment. */ }
    let target = document.getElementById(key) || document.querySelector(':target');
    if (!target || !main.contains(target) || target === main) return;
    while (target.parentElement !== main) target = target.parentElement;
    for (const el of pending) {
      if (target.contains(el) || (el.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING)) {
        pending.delete(el);
        observer.unobserve(el);
      }
    }
  }
  function stop() {
    pending.clear();
    finish();
    observer.disconnect();
    window.removeEventListener('scroll', onScroll);
  }
  // Layout changes, restored pages and reverse scrolling consume any newly
  // visible group without styling it. An absent or failed script hides nothing.
  const observer = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.isIntersecting && e.intersectionRect.height > 0 && pending.delete(e.target)) {
        observer.unobserve(e.target);
      }
    }
  });
  function onScroll() {
    const y = Math.max(0, scrollY), delta = y - last;
    last = y;
    if (delta < 0) finish();
    if (quiet) jump();
    if (!delta || !pending.size) return;
    const height = innerHeight, batch = [];
    const allowed = delta > 0 && !quiet && motion.matches && !document.hidden &&
      !document.fullscreenElement && !document.querySelector('dialog[open]');
    // Read before writing, in the scroll event before the browser paints a new edge.
    for (const el of pending) {
      const box = el.getBoundingClientRect();
      if (box.top >= height || !box.width || !box.height) continue;
      pending.delete(el);
      observer.unobserve(el);
      if (allowed && box.top >= Math.max(0, height - delta - 2) &&
          !el.matches(':focus-within,:target') && !el.closest('[hidden],.other-view')) batch.push(el);
    }
    batch.forEach((el,i) => {
      active.add(el);
      const card = el.matches(cards);
      el.dataset.mhrRise = card ? 'card' : 'text';
      const step = Math.min(2, Math.max(i, card ? 1 : 0));
      if (step) el.dataset.mhrStep = String(step);
      setTimeout(() => end(el), 1200);
    });
    if (!pending.size) observer.disconnect();
  }

  pending.forEach(el => observer.observe(el));
  main.setAttribute('data-mhr-once', '');
  for (const name of ['animationend','animationcancel']) {
    main.addEventListener(name, e => { if (e.animationName === 'mhr-rise') end(e.target); });
  }
  document.addEventListener('focusin', e => {
    if (e.target.matches(':focus-visible')) jump();
    for (const el of active) if (el.contains(e.target)) end(el);
    for (const el of pending) if (el.contains(e.target)) { pending.delete(el); observer.unobserve(el); }
  }, true);
  document.addEventListener('click', e => {
    if (e.target.closest?.('a[href^="#"],.film-jump')) jump();
  }, true);
  document.addEventListener('beforematch', jump, true);
  document.addEventListener('fullscreenchange', jump);
  window.addEventListener('hashchange', anchor);
  window.addEventListener('popstate', jump);
  window.addEventListener('pagehide', finish);
  window.addEventListener('pageshow', e => { if (e.persisted) stop(); });
  window.addEventListener('beforeprint', finish);
  motion.addEventListener('change', () => { if (!motion.matches) stop(); });
  window.addEventListener('scroll', onScroll, { passive: true });
  if (location.hash) {
    anchor();
    if (document.readyState !== 'complete') window.addEventListener('load', anchor, { once: true });
  }
})();

}, {once:true});
