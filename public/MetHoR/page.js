(() => {
  'use strict';
  const $ = s => document.querySelector(s), all = s => Array.from(document.querySelectorAll(s));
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
      if(i<0 || !['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
      e.preventDefault();
      const n=buttons.length;
      const j=e.key==='Home'?0:e.key==='End'?n-1:(i+(e.key==='ArrowRight'?1:-1)+n)%n;
      buttons[j].focus();buttons[j].click();
    });
    sync(true);
  }
  function choices(key, update) {
    const buttons=all('[data-'+key+']');
    for(const b of buttons)b.onclick=()=>{
      buttons.forEach(x=>x.setAttribute('aria-pressed',x===b));
      update(b.dataset[key]);
    };
  }
  choices('crop',value=>{
    const rect=$('.rect'),from=rect.getBoundingClientRect();
    $('#box').dataset.active=value;
    rect.getAnimations().forEach(a=>a.cancel());
    const to=rect.getBoundingClientRect();
    if(!reduced.matches && to.width){
      const dx=from.left-to.left,dy=from.top-to.top;
      rect.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+from.width/to.width+','+from.height/to.height+')'},{transform:'none'}],
        {duration:320,easing:'cubic-bezier(.2,.9,.25,1)'});
    }
    const visible=value==='visible';
    all('.hands img').forEach((img,i)=>img.hidden=i!==(visible?0:1));
    const scores=visible?[14.4,326.3]:[15.8,115.9];
    all('.meter').forEach((row,i)=>{
      row.querySelector('strong').textContent=scores[i]+' mm';
      row.querySelector('i').style.setProperty('--pct',scores[i]/326.3*100+'%');
    });
  });
  choices('method',name=>all('[data-method-view]').forEach(el=>el.hidden=el.dataset.methodView!==name));
  choices('test',name=>all('[data-result]').forEach(el=>el.hidden=el.dataset.result!==name));
  all('.wipe input').forEach(input=>{
    input.oninput=()=>{
      input.parentElement.style.setProperty('--split',input.value+'%');
      input.setAttribute('aria-valuetext',input.value+'% original image');
    };
    input.oninput();
  });
  const dialog=$('dialog'),large=$('.large img');
  const changeSurface=$('.change-surface');
  const galleryPhotos=all('#fig-a10 .diagram img');
  function setSurface(photo,style){
    photo.src=photo.dataset[style];
    photo.alt=photo.dataset.scene+(style==='mesh'?' with projected hand meshes':' with projected mesh outlines');
  }
  galleryPhotos.forEach(photo=>{
    photo.dataset.mesh=photo.src;
    photo.dataset.scene=photo.alt;
  });
  choices('surface',style=>galleryPhotos.forEach(photo=>setSurface(photo,style)));
  function showPhoto(photo){
    large.src=photo.src;large.alt=photo.alt;
    $('.dialog-head a').href=photo.src;
    changeSurface.hidden=!photo.dataset.outline;
    if(changeSurface.hidden)return;
    const next=photo.getAttribute('src')===photo.dataset.outline?'mesh':'outline';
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
  all('[data-figure]').forEach(button=>button.onclick=()=>{
    const source=button.querySelector('img'),from=source.getBoundingClientRect();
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
  });
  large.onclick=e=>{
    const box=large.getBoundingClientRect();
    const x=e.detail?(e.clientX-box.left)/box.width:.5,y=e.detail?(e.clientY-box.top)/box.height:.5;
    const zoom=large.classList.toggle('zoom');
    large.setAttribute('aria-pressed',zoom);
    const pane=large.parentElement;
    if(zoom)pane.scrollTo(x*large.offsetWidth-pane.clientWidth/2,y*large.offsetHeight-pane.clientHeight/2);
  };
  large.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();large.click()}};
  $('dialog [aria-label="Close"]').onclick=closePhoto;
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
    function inspect(i){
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
    range.onpointermove=e=>{if(e.pointerType==='mouse')point(e)};
    range.onpointerleave=e=>{if(e.pointerType==='mouse'&&!range.matches(':focus-visible'))inspect(moment)};
    range.onkeydown=e=>{if(e.key==='Escape')inspect(moment)};
    card.querySelector('.frame-return').onclick=()=>inspect(moment);
    inspect(moment);
  });
  let timer;
  $('#copy').onclick=async()=>{
    const code=$('code'),label=$('#copy span');
    try {
      await navigator.clipboard.writeText(code.textContent);
      label.textContent='Copied!';
    } catch {
      const selection=window.getSelection(),r=document.createRange();
      r.selectNodeContents(code);selection.removeAllRanges();selection.addRange(r);
      if(document.execCommand('copy')){label.textContent='Copied!';selection.removeAllRanges();}
      else label.textContent='Select and copy';
    }
    clearTimeout(timer);
    timer=setTimeout(()=>label.textContent='Copy BibTeX',2400);
  };
  const bar=$('.bar'),menu=$('#menu');
  function nav(open){
    bar.classList.toggle('open',open);
    menu.setAttribute('aria-expanded',open);
  }
  menu.onclick=()=>{
    const open=!bar.classList.contains('open');
    nav(open);
    if(open)bar.querySelector('nav a').focus({preventScroll:true});
  };
  bar.addEventListener('focusout',e=>{if(!bar.contains(e.relatedTarget))nav(false)});
  document.addEventListener('click',e=>{if(!menu.contains(e.target))nav(false);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&bar.classList.contains('open')){nav(false);menu.focus()}});
  const anchors=all('nav a'),targets=anchors.map(a=>$(a.hash));
  const highlight=()=>{
    let i=targets.findLastIndex(section=>section.getBoundingClientRect().top<innerHeight*.34);
    if(innerHeight+scrollY>=document.documentElement.scrollHeight-3)i=anchors.length-1;
    anchors.forEach((a,n)=>{
      if(a.classList.toggle('current',n===i))a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
  };
  window.addEventListener('scroll',highlight,{passive:true});highlight();
})();
