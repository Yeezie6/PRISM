// Both panels use the same 150-frame HOT3D sequence. The curves use the display
// coordinates of Fig. 4. Feature maps and attention are schematic.
(() => {
  'use strict';
  const root=document.getElementById('architecture-motion');
  if(!root)return;
  const $=s=>root.querySelector(s), figure=root.parentElement;
  const video=document.createElement('video');
  const input=$('.ar-feed canvas').getContext('2d'), result=$('.ar-result canvas').getContext('2d');
  if(!input || !result || !video.canPlayType('video/mp4') || !window.IntersectionObserver || !window.ResizeObserver)return;
  const data={"pose":[[0.0,-0.0,0.0,1.0],[3e-05,0.00027,0.00072,1.0],[-4e-05,0.0006,0.00114,1.0],[-0.0001,0.00066,0.00108,1.0],[-0.00031,0.00071,0.00083,1.0],[-0.0003,0.00084,0.00055,1.0],[-0.00019,0.0008,0.00066,1.0],[-3e-05,0.00076,0.00107,1.0],[3e-05,0.00061,0.00156,1.0],[0.00011,0.00044,0.00194,1.0],[0.00019,0.00035,0.00215,1.0],[0.00016,0.0001,0.00212,1.0],[0.00028,5e-05,0.00187,1.0],[0.00033,-0.00022,0.00201,1.0],[0.00038,-0.00037,0.00243,0.99999],[0.00058,-0.00057,0.00252,0.99999],[0.00071,-0.0009,0.00245,0.99999],[0.00067,-0.00116,0.00204,0.99999],[0.00077,-0.00138,0.00141,0.99998],[0.00086,-0.00157,0.00101,0.99998],[0.00094,-0.00167,0.00101,0.99998],[0.00107,-0.00181,0.00091,0.99998],[0.00107,-0.00201,0.00063,0.99997],[0.00104,-0.00221,0.00016,0.99997],[0.00107,-0.00233,-8e-05,0.99996],[0.00124,-0.00236,-0.00012,0.99996],[0.00118,-0.00247,0.00019,0.99995],[0.00113,-0.00255,0.00012,0.99996],[0.00111,-0.00255,-0.0001,0.99996],[0.00124,-0.00244,-9e-05,0.99996],[0.00139,-0.00223,0.00086,0.99996],[0.00154,-0.00191,0.0033,0.99995],[0.00235,-0.0016,0.00798,0.99989],[0.00342,-0.00156,0.01535,0.99975],[0.00483,-0.00158,0.02598,0.99941],[0.00693,-0.00183,0.03797,0.99887],[0.00932,-0.00176,0.05024,0.99813],[0.01135,-0.00155,0.06235,0.99735],[0.01399,-0.00148,0.07339,0.99658],[0.01654,-0.0011,0.08486,0.99566],[0.02008,-0.00043,0.09978,0.99422],[0.02668,0.00105,0.12428,0.99131],[0.03798,0.00324,0.16661,0.98488],[0.05409,0.00579,0.22981,0.97203],[0.07505,0.0066,0.30907,0.95013],[0.09803,0.00696,0.39877,0.91663],[0.12303,0.00527,0.4898,0.87181],[0.14874,0.00275,0.57859,0.81521],[0.17341,-0.00051,0.65924,0.74891],[0.19769,-0.00576,0.72701,0.67713],[0.2203,-0.01291,0.77763,0.60715],[0.23998,-0.02029,0.8113,0.54509],[0.25678,-0.02756,0.83199,0.49424],[0.27185,-0.03399,0.84367,0.45491],[0.28588,-0.03945,0.85076,0.42405],[0.29918,-0.04428,0.85471,0.39973],[0.31195,-0.04839,0.85639,0.38032],[0.32485,-0.05233,0.85614,0.36547],[0.33702,-0.0552,0.85499,0.35348],[0.34998,-0.05787,0.85314,0.3443],[0.36278,-0.06,0.85031,0.3368],[0.37521,-0.06196,0.84696,0.33044],[0.38762,-0.06367,0.84255,0.32628],[0.40016,-0.0656,0.83731,0.32461],[0.41228,-0.067,0.83148,0.32355],[0.42434,-0.06918,0.82551,0.32282],[0.43561,-0.07058,0.81899,0.32169],[0.44649,-0.07197,0.81236,0.32088],[0.45668,-0.07352,0.80607,0.32031],[0.46623,-0.07539,0.7999,0.32028],[0.47485,-0.07691,0.79462,0.3202],[0.48298,-0.0785,0.78991,0.32053],[0.49084,-0.08004,0.78673,0.32104],[0.4984,-0.08153,0.78481,0.32242],[0.50573,-0.08262,0.783,0.32557],[0.51163,-0.08277,0.78122,0.32938],[0.51758,-0.08303,0.77844,0.33569],[0.52268,-0.08209,0.77474,0.34283],[0.52696,-0.08078,0.7695,0.35146],[0.52982,-0.07871,0.7639,0.3604],[0.53186,-0.0768,0.75929,0.36906],[0.53307,-0.07477,0.7565,0.37643],[0.53385,-0.07338,0.75516,0.38426],[0.53385,-0.07139,0.7546,0.39162],[0.53269,-0.06885,0.75382,0.40175],[0.53098,-0.06505,0.75193,0.41844],[0.52755,-0.05911,0.74833,0.44542],[0.522,-0.0504,0.73848,0.48862],[0.51318,-0.03853,0.71591,0.55146],[0.49982,-0.02477,0.67363,0.63297],[0.48201,-0.01086,0.60807,0.72217],[0.46095,0.00209,0.52844,0.80037],[0.43742,0.01316,0.44164,0.86335],[0.41455,0.02277,0.36017,0.90766],[0.39235,0.0309,0.29174,0.9356],[0.37257,0.03754,0.23822,0.95214],[0.35477,0.04336,0.20037,0.96141],[0.33774,0.04868,0.17486,0.96627],[0.32176,0.05378,0.15947,0.9687],[0.30669,0.05915,0.15086,0.96977],[0.29195,0.06453,0.14539,0.97005],[0.27706,0.0707,0.14285,0.96949],[0.26242,0.07743,0.14203,0.9684],[0.24844,0.08424,0.14182,0.96694],[0.23374,0.09168,0.14244,0.96506],[0.21879,0.09933,0.14324,0.96283],[0.20464,0.10719,0.1438,0.96037],[0.19015,0.11467,0.14482,0.95783],[0.17686,0.12294,0.14752,0.95503],[0.16419,0.13044,0.15207,0.95255],[0.15158,0.13819,0.15918,0.9502],[0.14069,0.14605,0.16841,0.9476],[0.12912,0.1538,0.18048,0.94463],[0.11861,0.1615,0.19235,0.94126],[0.10833,0.16872,0.20377,0.93764],[0.09903,0.17584,0.21425,0.93352],[0.09005,0.18312,0.22603,0.92872],[0.08237,0.19006,0.23867,0.92344],[0.07638,0.19661,0.25262,0.91774],[0.07154,0.20285,0.26741,0.91146],[0.06758,0.20871,0.28236,0.90438],[0.06509,0.21416,0.29667,0.89666],[0.06403,0.21997,0.31266,0.8875],[0.06531,0.22442,0.33224,0.87619],[0.06992,0.22895,0.35888,0.86073],[0.07757,0.23269,0.39649,0.83797],[0.08865,0.23426,0.44159,0.8078],[0.10035,0.23371,0.48917,0.77195],[0.11356,0.23109,0.53558,0.73239],[0.12793,0.22706,0.58195,0.68782],[0.1438,0.22188,0.63004,0.63434],[0.16001,0.21448,0.67452,0.5753],[0.17559,0.20502,0.70759,0.51872],[0.18906,0.19513,0.72675,0.47242],[0.2009,0.18561,0.73457,0.43968],[0.21129,0.17756,0.73651,0.41892],[0.22227,0.16966,0.73522,0.40661],[0.23309,0.16277,0.73342,0.39796],[0.24554,0.15546,0.73036,0.39254],[0.25954,0.1479,0.7264,0.38739],[0.27516,0.14006,0.72146,0.38284],[0.29165,0.1325,0.71583,0.37904],[0.30944,0.12441,0.70817,0.37651],[0.32792,0.11694,0.69909,0.37445],[0.34757,0.10901,0.68914,0.37288],[0.3681,0.1011,0.67822,0.37305],[0.38946,0.09394,0.66597,0.37465],[0.41035,0.08686,0.6525,0.37885],[0.43155,0.0805,0.6378,0.38556],[0.4523,0.07515,0.62205,0.39365]],"y":[347,347,347,347,347,347.5,347.5,347.5,347.5,347.5,347.5,347.5,347.5,347.5,348,348,348,348,348,348,348,348,348,348.5,348.5,349,349,349,349,349,349,349,348.5,348,348,347,346.74,345.96,345,343.88,342,339.91,337.26,333.81,328.81,322.7,316.11,309.2,301.94,294.9,286.86,279.83,271.79,264.76,256.72,248.69,240.65,233.06,225.58,218.25,211.01,203.77,196.46,189.45,182.87,175.84,169.8,163.11,155.73,147.69,140.33,134.81,129.29,123.78,118.26,113.24,108.22,103.21,98.69,94.6,90.31,86.64,82.62,78.1,74.08,70.56,66.55,62.53,58.22,53.59,59.46,66.97,74.28,82.25,90.27,98.87,108.19,117.94,128.36,139.46,150.95,163.06,174.9,187.32,199.04,210.9,222.5,233.21,243.39,253.55,263.19,272.07,280.82,288.61,296.39,303.46,309.96,315.71,320.63,325.56,330.09,333.89,336.6,338.65,339.56,339.33,338.49,336.82,334.61,332.08,328.76,325.09,319.32,311.94,303.4,293.43,282.7,272.35,262.53,251.69,239.37,225.85,211.62,196.32,179.47,161.83,143.27,123.81,104.11,89.94],"obs":[347.5,347.5,348.5,348.5,347.5,348.49,348.5,347.51,348.5,348.5,348.5,348.5,348.5,348.5,348.5,348.5,348.5,348.5,347.5,348.49,348.5,348.5,348.5,349.5,349.5,349.5,349.5,348.5,349.5,349.5,349.5,349.5,349.5,349.5,348.51,347.5,346.51,346.5,344.69,343.5,342.51,339.78,338.51,335.1,332.01,321.8,314.25,309.51,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,52.51,55.88,61.43,70.08,79.06,85.59,94.6,102.27,113.35,122.6,136.13,146.3,161.15,171.35,186.42,196.41,210.83,219.8,233.3,241.85,253.82,261.23,272.79,278.93,289.15,294.97,304.35,309.31,316.47,320.73,324.39,330.45,335.41,338.52,340.91,342.5,341.51,339.37,336.51,338.6,335.99,330.63,326.45,319.89,null,null,null,null,null,null,248.5,238.87,233.32,219.38,211.65,189.32,174.32,151.92,136.43,117,93.04],"gap":[[48,88],[133,138]]};
  const count=data.y.length, fps=30;
  const controls=$('.ar-time'), toggle=$('.ar-toggle'), notice=$('.ar-alert');
  const buttons=[...root.querySelectorAll('.ar-steps button')];
  const stage=$('.ar-stage'), wires=$('.ar-wires'), core=$('.ar-core svg');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const palette={violet:'#8b58e3',blue:'#397ddc',teal:'#318798',green:'#779f32',gold:'#ed920c'};
  function svg(parent,tag,attrs){
    const elem=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(attrs))elem.setAttribute(k,v);
    parent.appendChild(elem);
    return elem;
  }
  const tokens=[];
  function row(group,n,w,h,step,key){
    for(let i=0;i<n;i++){
      const missing=key==='track' && data.obs[Math.floor((i+.5)*count/n)]===null;
      const rect=svg(group,'rect',{x:i*step,y:0,width:w,height:h,rx:2.4,fill:key==='track'?palette.violet:palette[key]});
      if(missing){
        rect.setAttribute('fill','#fff');
        rect.setAttribute('stroke',palette.violet);
        rect.setAttribute('stroke-dasharray','3 2');
      }else tokens.push([rect,i/n,key]);
    }
  }
  row($('.ar-query'),7,15,15,19.5,'green');
  row($('.ar-observations'),15,11.3,14,13.4,'track');
  row($('.ar-residual'),15,8.5,14,11,'gold');
  for(const g of root.querySelectorAll('.ar-pixels')){
    for(let i=0;i<12;i++){
      const el=svg(g,'rect',{x:(i%4)*13,y:Math.floor(i/4)*12,width:11.8,height:11,rx:1.7,fill:palette[g.dataset.shade]});
      tokens.push([el,((i*5+3)%12)/12,g.dataset.shade]);
    }
  }
  const flows=[], bridges=[];
  // Match the film's reference SVG. Responsive paths change the drawing
  // distance only, never the number of particles or their lap duration.
  const coreLengths=[26,26,121.4158706665039,83.98583984375,21,93.64454650878906,70,145.93829345703125,23,19,26,102.80689239501953,23];
  const bridgeLengths=[53.750823974609375,68.7726058959961,171.52862548828125,67.25070190429688,307.23828125];
  // The stacked layout adds a shared input trunk and merges the outputs.
  const stackedLengths=[bridgeLengths[2],...bridgeLengths.slice(0,3),bridgeLengths[4]];
  let connectorLengths=bridgeLengths;
  function flow(path,key,group,list){
    const reference=(list===flows?coreLengths:connectorLengths)[list.length];
    const len=path.getTotalLength();
    const dots=Array.from({length:reference>125?3:reference>60?2:1},()=>svg(group,'circle',{r:3.4,fill:palette[key],stroke:'#fff','stroke-width':.8}));
    list.push({path,len,dots,key,period:(13+reference*.11)/16.2});
  }
  for(const line of root.querySelectorAll('[data-wave]'))flow(line,line.dataset.wave,core,flows);
  function bridge(d,key){
    const path=svg(wires,'path',{d,stroke:palette[key],'stroke-width':1.55,'stroke-opacity':.58,fill:'none'});
    flow(path,key,wires,bridges);
  }
  let frame=15;
  function layout(){
    const r=stage.getBoundingClientRect();
    if(!r.width)return;
    const bounds=element=>{
      const b=element.getBoundingClientRect();
      return {x:b.left-r.left,y:b.top-r.top,w:b.width,h:b.height};
    };
    const c=bounds(core), a=bounds($('.ar-feed')), m=bounds($('.ar-camera svg'));
    const b=bounds($('.ar-result')), chart=bounds($('.ar-wrist svg'));
    wires.setAttribute('viewBox',[0,0,r.width,r.height].join(' '));
    wires.replaceChildren();bridges.length=0;
    const left=c.x+1,right=c.x+c.w-1, y=i=>c.y+c.h*i/452;
    connectorLengths=c.y<a.y+a.h?bridgeLengths:stackedLengths;
    if(connectorLengths===bridgeLengths){
      function wire(x,start,end,z,key){
        const mid=(x+end)/2;
        bridge('M'+x+' '+start+' C'+mid+' '+start+' '+mid+' '+z+' '+end+' '+z,key);
      }
      wire(a.x+a.w,a.y+a.h*.28,left,y(84),'violet');
      wire(a.x+a.w,a.y+a.h*.76,left,y(157),'blue');
      wire(m.x+m.w-1,m.y+m.h*.5,left,y(230),'teal');
      wire(right,y(412),chart.x+2,chart.y+chart.h*.55,'gold');
      const stem=(b.x+right)/2;
      bridge('M'+right+' '+y(412)+' Q'+stem+' '+y(412)+' '+stem+' '+(y(412)-24)+' V'+(b.y+b.h*.6+22)+' Q'+stem+' '+(b.y+b.h*.6)+' '+b.x+' '+(b.y+b.h*.6),'gold');
    }else{
      const top=c.y,offset=Math.max(7,left/2);
      const h=top-14;
      const turn=Math.min(16,offset);
      const split=y(84)-turn;
      bridge('M'+(a.x+a.w*.55)+' '+(h-9)+' V'+h+' Q'+offset+' '+h+' '+offset+' '+(h+20)+' V'+split,'violet');
      bridge('M'+offset+' '+split+' Q'+offset+' '+y(84)+' '+left+' '+y(84),'violet');
      bridge('M'+offset+' '+split+' V'+(y(157)-turn)+' Q'+offset+' '+y(157)+' '+left+' '+y(157),'blue');
      bridge('M'+offset+' '+(y(157)-turn)+' V'+(y(230)-turn)+' Q'+offset+' '+y(230)+' '+left+' '+y(230),'teal');
      bridge('M'+right+' '+y(412)+' Q'+(r.width-offset)+' '+y(412)+' '+(r.width-offset)+' '+(y(412)-17)+' V'+(h+18)+' Q'+(r.width-offset)+' '+h+' '+(b.x+b.w*.45)+' '+h+' V'+(h-9),'gold');
    }
    animate();
  }
  // The original slow cut advances 13.5 source frames per real second.
  // Only an explicit scrub repositions particles. Native loops stay continuous.
  const referenceFps=13.5;
  let elapsed=0, started=null;
  function seconds(){
    return elapsed+(started===null?0:(performance.now()-started)/1000);
  }
  function freeze(){
    elapsed=seconds();
    started=null;
  }
  function pause(){
    freeze();
    video.pause();
  }
  function animate(){
    const time=seconds();
    for(const {path,len,dots,key,period} of [...flows,...bridges]){
      const u=time/period;
      dots.forEach((dot,i)=>{
        const k=(u+i/dots.length)%1, pt=path.getPointAtLength(k*len);
        dot.setAttribute('cx',pt.x);dot.setAttribute('cy',pt.y);
        dot.setAttribute('opacity',Math.min(1,k*6,(1-k)*6)*(key==='violet' && data.obs[frame]===null ? .42 : 1));
      });
    }
    for(const [el,i,key] of tokens){
      const phase=i-time*referenceFps/24;
      const pulse=(1+Math.cos(phase*2*Math.PI))*.5;
      const strong=(key==='gold'&&data.obs[frame]===null)||(key==='green'&&frame<48);
      el.setAttribute('opacity',.34+.46*pulse+(strong ? .18 : 0));
    }
  }
  // The sensor poses are shown from above in a fixed X-Z coordinate frame.
  const cam=data.pose.map(([x,z,dx,dz])=>[35+475*x,79-246*z,Math.atan2(475*dx,246*dz)*180/Math.PI]);
  const line=(points)=>'M'+points.map(p=>p.slice(0,2).map(n=>n.toFixed(2)).join(' ')).join('L');
  $('.ar-route').setAttribute('d',line(cam));
  for(const i of [0,48,61,88,106,125,149]){
    const [x,y,a]=cam[i];
    svg($('.ar-poses'),'path',{d:'M0 0L-11 -13H11Z M-4 0H4V4H-4Z',stroke:'#77a1b8','stroke-width':1.3,fill:'#d0edf367',transform:'translate('+x+' '+y+')rotate('+a+')'});
  }
  const X=i=>7+i*316/(count-1),Y=z=>6+(z-48)*100/313;
  const series=data.y.map((v,i)=>[X(i),Y(v)]);
  for(const [start,end] of data.gap){
    svg($('.ar-gaps'),'rect',{x:X(start-.5),y:2,width:X(end+.5)-X(start-.5),height:108,fill:'#e9ddfb',rx:3});
    const gap=document.createElement('b');
    gap.style.left=start/count*100+'%';gap.style.width=(end+1-start)/count*100+'%';
    $('.ar-stripes').append(gap);
  }
  $('.ar-linear').setAttribute('d',data.gap.map(([u,v])=>line([[X(u-1),Y(data.obs[u-1])],[X(v+1),Y(data.obs[v+1])]])).join(''));
  for(const name of ['.ar-curve','.ar-future'])$(name).setAttribute('d',line(series));
  data.obs.forEach((z,i)=>{
    if(z!==null && (!(i%5)||data.obs[i-1]==null||data.obs[i+1]==null))
      svg($('.ar-samples'),'circle',{cx:X(i),cy:Y(z),r:2.85,fill:palette.violet});
  });
  const copy=[
    'The insets show the left hand cropped from the video and its reconstructed mesh.',
    'The decoder combines image features and camera rays to reconstruct each hand in 3D.',
    'The left hand leaves view. CaliFlow uses motion on both sides of the gap to infer its path.',
    'The left hand returns. Its position helps CaliFlow refine the path through the gap.'
  ];
  const explanation=$('.ar-explain span');
  $('.ar-explain').dataset.longest=copy[2];
  function render(i,paint=true){
    frame=i;
    const missing=data.obs[i]===null;
    const step=missing?2:i<24?0:i<48?1:3;
    if(paint && video.readyState>=2 && !video.seeking){
      const w=video.videoWidth/2,h=video.videoHeight;
      input.drawImage(video,0,0,w,h,0,0,960,640);
      result.drawImage(video,w,0,w,h,0,0,960,640);
    }
    if(root.dataset.step!==String(step)){
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',j===step));
      root.dataset.step=step;
    }
    const msg=i>=133&&missing?'The hand is partly visible, but its track drops out. CaliFlow fills this shorter gap too.':copy[step];
    if(explanation.textContent!==msg)explanation.textContent=msg;
    $('.ar-mini').hidden=missing;
    $('.ar-absent').hidden=!missing;
    root.classList.toggle('ar-missing',missing);
    $('.ar-condition').textContent=missing?'Missing input':'Observed';
    root.style.setProperty('--progress',100*i/(count-1)+'%');
    controls.value=i;controls.setAttribute('aria-valuetext','Frame '+i+', left hand '+(missing?'missing':'observed'));
    $('.ar-clock').value='t = '+String(i).padStart(3,'0');
    const [x,y,angle]=cam[i];
    $('.ar-lens').setAttribute('transform','translate('+x+' '+y+')rotate('+angle+')');
    $('.ar-traveled').setAttribute('d',line(cam.slice(0,i+1)));
    $('.ar-playhead').setAttribute('transform','translate('+X(i)+' 0)');
    for(const el of root.querySelectorAll('.ar-playhead circle'))el.setAttribute('cy',series[i][1]);
    $('#ar-unveil rect').setAttribute('width',X(i));
    $('.ar-cursor-in').setAttribute('transform','translate('+(83.6+187.6*i/(count-1))+' 297)');
    $('.ar-cursor-out').setAttribute('transform','translate('+(98.25+154*i/(count-1))+' 428)');
    if(video.paused)animate();
  }
  // Use one muted transport for the synchronized canvases. It stays independent
  // of the page's sound and video gallery, and never runs in a hidden tab.
  let requested=!reduced.matches&&!navigator.connection?.saveData, inView=false;
  let loaded=false, pending=null, tick=0, waiting=false, failed=false;
  video.muted=true;video.playsInline=true;video.loop=true;video.preload='none';
  window.methorMedia?.near(root, () => { if (requested) load(); }, 620);
  video.defaultPlaybackRate=.45;
  function load(){
    if(loaded)return;
    video.preload='auto';
    video.src='assets/arch-sequence.mp4';
    video.playbackRate=video.defaultPlaybackRate;
    loaded=true;
  }
  function icon(){
    const active=requested&&!video.paused;
    toggle.setAttribute('aria-label',active?'Pause animation':'Play animation');
    toggle.title=toggle.getAttribute('aria-label');
    toggle.querySelector('use').setAttribute('href',active?'#pauseIcon':'#playIcon');
  }
  const hasFrameCallback='requestVideoFrameCallback' in video;
  let presented=0, lastFrameAt=0;
  function onFrame(now,meta){
    presented=0;
    if(video.paused || document.hidden)return;
    lastFrameAt=now;
    if(!video.seeking && pending===null)render(Math.min(count-1,Math.round(meta.mediaTime*fps)));
    presented=video.requestVideoFrameCallback(onFrame);
  }
  function sample(now){
    tick=0;
    if(video.paused||document.hidden)return;
    const t=video.currentTime*fps;
    const i=Math.min(count-1,Math.floor(t+.0001));
    if(!video.seeking&&video.readyState>=2&&pending===null){
      if((!hasFrameCallback || now-lastFrameAt>250) && i!==frame)render(i);
    }
    animate();
    tick=requestAnimationFrame(sample);
  }
  function mayPlay(){
    return inView && requested && !document.hidden && !figure.hidden && !document.querySelector('dialog[open]');
  }
  function sync(){
    if(!mayPlay()||failed){pause();icon();return}
    load();
    if(video.paused&&!waiting){
      if (window.methorMedia && !window.methorMedia.ready(video, sync, .9)) return;
      waiting=true;
      video.play().catch(e=>{
        if(e.name!=='AbortError')requested=false;
      }).finally(()=>{waiting=false;icon();if(mayPlay()&&video.paused&&!failed)sync()});
    }
    icon();
  }
  function applySeek(){
    if(pending===null||video.readyState<1)return;
    video.currentTime=(pending+.25)/fps;
  }
  function seek(i){
    requested=false;pause();elapsed=i/referenceFps;animate();icon();load();pending=i;controls.value=i;
    root.style.setProperty('--progress',100*i/(count-1)+'%');
    applySeek();
  }
  video.addEventListener('loadedmetadata',applySeek);
  video.addEventListener('seeked',()=>{
    if(video.seeking)return;
    const i=Math.min(count-1,Math.floor(video.currentTime*fps+.0001));
    if(pending!==null&&i!==pending){applySeek();return}
    pending=null;
    render(i);
  });
  video.addEventListener('play',()=>{
    if(!tick)tick=requestAnimationFrame(sample);
    lastFrameAt=performance.now();
    if(hasFrameCallback&&!presented)presented=video.requestVideoFrameCallback(onFrame);
    icon();
  });
  video.addEventListener('playing',()=>{
    if(!video.paused && mayPlay() && started===null)started=performance.now();
  });
  video.addEventListener('waiting',freeze);
  video.addEventListener('pause',()=>{
    if(!video.paused)return;
    freeze();
    if(presented)video.cancelVideoFrameCallback(presented);
    presented=0;
    cancelAnimationFrame(tick);
    tick=0;
    icon();
  });
  video.addEventListener('error',()=>{
    if(!video.error)return;
    failed=true;requested=false;pause();notice.hidden=false;icon();
  });
  function togglePlayback(){
    if(failed){failed=loaded=false;pending=null;notice.hidden=true}
    requested=video.paused;
    if(requested&&!inView){
      root.scrollIntoView({block:'start',behavior:'instant'});
      inView=true;
    }
    sync();
  }
  for(const el of [toggle,$('.ar-feed'),$('.ar-result'),$('.ar-alert button')])el.onclick=togglePlayback;
  controls.oninput=()=>seek(+controls.value);
  controls.onkeydown=e=>{if(e.key===' '){e.preventDefault();if(!e.repeat)togglePlayback()}};
  for(const button of buttons)button.onclick=()=>seek(+button.dataset.frame);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',()=>{if(reduced.matches){requested=false;sync()}});
  window.addEventListener('pagehide',pause);
  window.addEventListener('pageshow',sync);
  new MutationObserver(sync).observe(figure,{attributes:true,attributeFilter:['hidden']});
  for(const dialog of document.querySelectorAll('dialog'))new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open']});
  render(15,false);
  figure.classList.add('ar-ready');
  root.hidden=false;
  new ResizeObserver(layout).observe(stage);
  new IntersectionObserver(()=>{
    const r=root.getBoundingClientRect(),view=innerHeight-58;
    inView=r.width>0 && Math.min(innerHeight,r.bottom)-Math.max(58,r.top)>.32*Math.min(view,r.height);
    sync();
  },{threshold:[0,.1,.2,.3,.32,.4,.5,1],rootMargin:'-58px 0px 0px'}).observe(root);
})();

// Animate the annotated training examples once. With no script the SVGs show the final state.
(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ns = 'http://www.w3.org/2000/svg';
  const clamp = v => Math.min(1, Math.max(0, v));
  const smooth = v => v * v * (3 - 2 * v);
  for (const root of document.querySelectorAll('#method .tr-study')) {
    const replay = root.querySelector('.tr-replay');
    if (!replay || !replay.hidden) continue;
    const effects = [];
    let duration = 0;
    function animate(name, build) {
      const key = 'data-tr-' + name;
      for (const node of root.querySelectorAll('[' + key + ']')) {
        const [start, length, ...parameters] = node.getAttribute(key).split(' ').map(Number);
        const apply = build(node, ...parameters);
        duration = Math.max(duration, start + length);
        let previous;
        effects.push(t => {
          const value = clamp((t - start) / length);
          if (value !== previous) apply(smooth(value));
          previous = value;
        });
      }
    }
    animate('fade', el => v => { el.style.opacity = el.tagName === 'SPAN' ? v : .12 + .88 * v; });
    animate('crop', (el,x,y,scale) => v => {
      el.style.opacity = clamp(3.5 * v);
      el.setAttribute('transform', 'translate(' + x*(1-v) + ' ' + y*(1-v) + ') scale(' + (scale + (1-scale)*v) + ')');
    });
    animate('draw', el => v => { el.style.strokeDasharray = v + ' 2'; });
    animate('drift', (el,dy) => v => {
      el.style.opacity = clamp(4*v);
      el.setAttribute('transform','translate(0 ' + dy*(1-v) + ')');
    });
    animate('flow', path => {
      const dot = document.createElementNS(ns,'circle');
      dot.setAttribute('r','4.3');
      dot.setAttribute('fill',path.getAttribute('stroke'));
      dot.setAttribute('stroke','white');
      dot.setAttribute('stroke-width','1.25');
      dot.style.opacity = 0;
      path.after(dot);
      const length = path.getTotalLength();
      return v => {
        const pt = path.getPointAtLength(length*v);
        dot.setAttribute('cx',pt.x);
        dot.setAttribute('cy',pt.y);
        dot.style.opacity = Math.min(1, v*12, (1-v)*12);
      };
    });
    const draw = t => effects.forEach(apply => apply(t));
    let visible = !window.IntersectionObserver, running = false, played = reduced.matches;
    let frame = 0, previous = null, elapsed = 0;
    function tick(now) {
      frame = 0;
      if (previous != null) elapsed += .75 * Math.min(85,now-previous)/1000;
      previous = now;
      draw(elapsed);
      if (elapsed >= duration) running = false;
      else frame = requestAnimationFrame(tick);
    }
    function sync() {
      if (!visible || document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
        previous = null;
        return;
      }
      if (!played) played = running = true;
      if (running && !frame) frame = requestAnimationFrame(tick);
    }
    replay.hidden = false;
    replay.onclick = () => {
      played = running = true;
      previous = null;
      elapsed = 0;
      sync();
    };
    reduced.addEventListener('change', () => {
      if (!reduced.matches) return;
      played = true;
      running = false;
      cancelAnimationFrame(frame);
      frame = 0;
      draw(duration + 1);
    });
    document.addEventListener('visibilitychange',sync);
    if (window.IntersectionObserver) {
      new IntersectionObserver(entries => {
        const last = entries[entries.length - 1];
        visible = last.isIntersecting && last.intersectionRatio >= .38;
        sync();
      },{threshold:[0,.38],rootMargin:'-58px 0px 0px'}).observe(root);
    } else sync();
  }
})();
