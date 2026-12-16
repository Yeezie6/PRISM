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
    const scores=visible?[14,326]:[16,116];
    all('.meter').forEach((row,i)=>{
      row.querySelector('strong').textContent=scores[i]+' mm';
      row.querySelector('i').style.setProperty('--pct',scores[i]/326*100+'%');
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
  all('[data-figure]').forEach(button=>button.onclick=()=>{
    const photo=button.querySelector('img');
    large.src=photo.src;large.alt=photo.alt;
    large.classList.remove('zoom');
    $('.dialog-head a').href=photo.src;
    dialog.showModal();
  });
  large.onclick=()=>large.classList.toggle('zoom');
  $('dialog button').onclick=()=>dialog.close();
  dialog.onclick=e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)dialog.close();
  };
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
