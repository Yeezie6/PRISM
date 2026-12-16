(() => {
  'use strict';
  const $ = s => document.querySelector(s), all = s => Array.from(document.querySelectorAll(s));
  function choices(key, update) {
    const buttons=all('[data-'+key+']');
    for(const b of buttons)b.onclick=()=>{
      buttons.forEach(x=>x.setAttribute('aria-pressed',x===b));
      update(b.dataset[key]);
    };
  }
  choices('crop',value=>{
    $('#box').dataset.active=value;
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
  all('[data-figure]').forEach(button=>button.onclick=()=>{
    showPhoto(button.querySelector('img'));
    large.classList.remove('zoom');
    dialog.showModal();
  });
  large.onclick=()=>large.classList.toggle('zoom');
  $('dialog [aria-label="Close"]').onclick=()=>dialog.close();
  dialog.onclick=e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)dialog.close();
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
  menu.onclick=()=>nav(!bar.classList.contains('open'));
  document.addEventListener('click',e=>{if(!menu.contains(e.target))nav(false);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')nav(false);});
  const anchors=all('nav a'),targets=anchors.map(a=>$(a.hash));
  const highlight=()=>{
    let i=targets.findLastIndex(section=>section.getBoundingClientRect().top<innerHeight*.34);
    if(innerHeight+scrollY>=document.documentElement.scrollHeight-3)i=anchors.length-1;
    anchors.forEach((a,n)=>a.classList.toggle('current',n===i));
  };
  window.addEventListener('scroll',highlight,{passive:true});highlight();
})();
