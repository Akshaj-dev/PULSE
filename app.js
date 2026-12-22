(()=> {
const $=id=>document.getElementById(id), canvas=$('visual'),ctx=canvas.getContext('2d'),audio=$('audio');
const appViews=['visualiser','soundlab','appearance'];
function switchView(name){
 if(!appViews.includes(name))return;
 appViews.forEach(view=>{const section=$('view-'+view);section.hidden=view!==name;section.classList.toggle('active',view===name)});
 document.querySelectorAll('.studio-tab').forEach(tab=>{const active=tab.dataset.view===name;tab.classList.toggle('active',active);if(active)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current')});
 requestAnimationFrame(()=>resize());
}
document.querySelectorAll('.studio-tab').forEach(tab=>tab.addEventListener('click',()=>switchView(tab.dataset.view)));
document.querySelectorAll('[data-go]').forEach(link=>link.addEventListener('click',()=>switchView(link.dataset.go)));
$('sendToVisualiser').addEventListener('click',()=>switchView('visualiser'));
$('keysToVisualiser').addEventListener('click',()=>switchView('visualiser'));
function setDarkMode(enabled){document.body.classList.toggle('dark-mode',enabled);$('themeToggle').setAttribute('aria-pressed',String(enabled));$('themeToggle').innerHTML=enabled?'☀ <span>Light mode</span>':'☾ <span>Dark mode</span>';try{localStorage.setItem('pulse-theme',enabled?'dark':'light')}catch(error){}}
let savedTheme='light';try{savedTheme=localStorage.getItem('pulse-theme')||'light'}catch(error){}
setDarkMode(savedTheme==='dark');
$('themeToggle').addEventListener('click',()=>setDarkMode(!document.body.classList.contains('dark-mode')));
let djSavedSettings=null;
function setDJMode(enabled){
 document.body.classList.toggle('dj-mode',enabled);
 $('djToggle').setAttribute('aria-pressed',String(enabled));
 $('djToggle').innerHTML=enabled?'◉ <span>DJ MODE ON</span>':'◉ <span>DJ MODE</span>';
 if(enabled){
  djSavedSettings={style:cfg.style,intensity:cfg.intensity,detail:cfg.detail,motion:cfg.motion,glow:cfg.glow,c1:cfg.c1,c2:cfg.c2,bg:cfg.bg};
  cfg.style='circle';cfg.intensity=150;cfg.detail=128;cfg.motion=100;cfg.glow=100;cfg.c1='#ff315c';cfg.c2='#b8ff00';cfg.bg='#050509';
 }else if(djSavedSettings){Object.assign(cfg,djSavedSettings);djSavedSettings=null;}
 $('style').value=cfg.style;$('intensity').value=cfg.intensity;$('detail').value=cfg.detail;$('motion').value=cfg.motion;$('glow').value=cfg.glow;$('color1').value=cfg.c1;$('color2').value=cfg.c2;$('bgColor').value=cfg.bg;
 $('intensityOut').textContent=cfg.intensity+'%';$('detailOut').textContent=cfg.detail;$('motionOut').textContent=cfg.motion+'%';$('glowOut').textContent=cfg.glow+'%';
 document.documentElement.style.setProperty('--accent',cfg.c1);document.documentElement.style.setProperty('--accent2',cfg.c2);
 $('engineStatus').textContent=enabled?'DJ MODE · FULL ENERGY':'STANDARD MODE · READY';
}
$('djToggle').addEventListener('click',()=>setDJMode(!document.body.classList.contains('dj-mode')));
let ac=null, analyser=null, source=null, data=new Uint8Array(1024), freq=new Uint8Array(1024), synthNodes=[], loopTimer=null, stepIndex=0, currentMode='file', raf=0, fileURL=null;
let tracks=[{id:1,type:'kick',steps:[1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0],level:85,muted:false},{id:2,type:'snare',steps:[0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],level:72,muted:false},{id:3,type:'hat',steps:[1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0],level:48,muted:false},{id:4,type:'bass',steps:[1,0,0,1,0,0,1,0,1,0,0,1,0,0,1,0],level:68,muted:false}];let nextTrackId=5;
const cfg={style:'bars',c1:'#5bb8f5',c2:'#f3b64b',bg:'#111114',intensity:70,detail:64,motion:60,glow:38,symmetry:false};
function setupAudio(){if(!ac){ac=new(window.AudioContext||window.webkitAudioContext)();analyser=ac.createAnalyser();analyser.fftSize=2048;analyser.smoothingTimeConstant=.78;data=new Uint8Array(analyser.frequencyBinCount);freq=new Uint8Array(analyser.frequencyBinCount);analyser.connect(ac.destination);}if(ac.state==='suspended')ac.resume();}
function connectFile(){setupAudio();if(!source)source=ac.createMediaElementSource(audio);else source.disconnect();source.connect(analyser);currentMode='file';}
function resize(){let r=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(r.width*dpr);canvas.height=Math.round(r.height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}window.addEventListener('resize',resize);resize();
function hexRgb(hex){return [parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)]}
function mix(a,b,t){let A=hexRgb(a),B=hexRgb(b);return `rgb(${A.map((v,i)=>Math.round(v+(B[i]-v)*t)).join(',')})`}
function getLevel(i){return (freq[Math.min(freq.length-1,Math.floor(i*freq.length/Math.max(1,cfg.detail))) ]||0)/255}
function draw(t){raf=requestAnimationFrame(draw);let w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;ctx.clearRect(0,0,w,h);ctx.fillStyle=cfg.bg;ctx.fillRect(0,0,w,h);
let liveSignal=!!analyser&&((currentMode==='file'&&!audio.paused)||(currentMode==='synth'&&(!!loopTimer||synthNodes.length>0)));if(liveSignal){analyser.getByteFrequencyData(freq);analyser.getByteTimeDomainData(data)}else{for(let i=0;i<freq.length;i++)freq[i]=Math.max(0,22+Math.sin(t*.0011+i*.075)*20+Math.sin(t*.00063+i*.021)*13);for(let i=0;i<data.length;i++)data[i]=128+Math.sin(t*.0014+i*.025)*20+Math.sin(t*.0008+i*.047)*9}
let n=cfg.detail,midX=w/2,midY=h/2,energy=0;for(let i=0;i<freq.length;i++)energy+=freq[i];energy/=freq.length*255;
ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.shadowBlur=cfg.glow*.42;ctx.shadowColor=cfg.c1;
const amp=cfg.intensity/70, pulse=1+energy*.4;
if(cfg.style==='bars'){
 let count=n,barW=w/(count*(cfg.symmetry?2:1))*0.72;
 for(let i=0;i<count;i++){let v=getLevel(i),height=Math.max(2,v*h*.72*amp*pulse),x=cfg.symmetry?midX+i*w/(count*2)+(w/(count*2)-barW)/2 : i*w/count+(w/count-barW)/2;let grad=ctx.createLinearGradient(0,h-height,0,h);grad.addColorStop(0,cfg.c2);grad.addColorStop(1,cfg.c1);ctx.fillStyle=grad;ctx.shadowBlur=cfg.glow*.55;ctx.fillRect(x,h-height,barW,height);if(cfg.symmetry)ctx.fillRect(w-x-barW,h-height,barW,height)}
}else if(cfg.style==='mirror'){
 // Mirror Spectrum is centred by default: each frequency bin is duplicated
 // symmetrically from the centre out towards BOTH the left and right edges.
 // The symmetry toggle adds a second reflection below the centre line.
 const count=Math.max(16,n),halfW=w/2,slotW=halfW/count,barW=Math.max(1,slotW*.72),maxHeight=midY-12;
 ctx.save();ctx.shadowBlur=cfg.glow*.6;
 for(let i=0;i<count;i++){
  const raw=getLevel(i),v=Math.pow(Math.max(0,raw),.78),barHeight=Math.max(2,Math.min(maxHeight,v*maxHeight*.92*amp*pulse));
  const offset=i*slotW+(slotW-barW)/2;
  const rightX=midX+offset,leftX=midX-offset-barW;
  const gradient=ctx.createLinearGradient(0,midY-barHeight,0,midY+barHeight);
  gradient.addColorStop(0,cfg.c2);gradient.addColorStop(.52,cfg.c1);gradient.addColorStop(1,cfg.c2);
  ctx.fillStyle=gradient;
  // Upper spectrum, mirrored perfectly around the vertical centre axis.
  ctx.fillRect(rightX,midY-barHeight,barW,barHeight-1);
  ctx.fillRect(leftX,midY-barHeight,barW,barHeight-1);
  // Optional lower reflection creates a four-way, fully mirrored display.
  if(cfg.symmetry){
   ctx.fillRect(rightX,midY+1,barW,barHeight-1);
   ctx.fillRect(leftX,midY+1,barW,barHeight-1);
  }
 }
 ctx.shadowBlur=0;
 ctx.strokeStyle='#ffffff55';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,midY+.5);ctx.lineTo(w,midY+.5);ctx.stroke();
 ctx.strokeStyle='#ffffff22';ctx.beginPath();ctx.moveTo(midX+.5,8);ctx.lineTo(midX+.5,h-8);ctx.stroke();
 ctx.restore();
}else if(cfg.style==='wave'){
 ctx.beginPath();let len=data.length;for(let i=0;i<len;i++){let x=i/(len-1)*w,y=h/2+(data[i]-128)/128*h*.43*amp;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)}ctx.strokeStyle=cfg.c2;ctx.lineWidth=2.2;ctx.shadowBlur=cfg.glow;ctx.stroke();
 ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.strokeStyle='#ffffff18';ctx.lineWidth=1;ctx.stroke();
}else if(cfg.style==='circle'){
 let radius=Math.min(w,h)*.2, count=n*2;for(let i=0;i<count;i++){let v=getLevel(Math.floor(i/2)),a=i/count*Math.PI*2-Math.PI/2,len=5+v*Math.min(w,h)*.26*amp;let x1=midX+Math.cos(a)*radius,y1=midY+Math.sin(a)*radius,x2=midX+Math.cos(a)*(radius+len),y2=midY+Math.sin(a)*(radius+len);ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=mix(cfg.c1,cfg.c2,i/count);ctx.lineWidth=Math.max(1.5,w/600*3);ctx.shadowBlur=cfg.glow*.6;ctx.stroke()}
 ctx.beginPath();ctx.arc(midX,midY,radius-5,0,Math.PI*2);ctx.strokeStyle=cfg.c1+'88';ctx.lineWidth=1;ctx.stroke();
}else if(cfg.style==='orbit'){
 for(let i=0;i<n*2;i++){let a=i/(n*2)*Math.PI*2+t*.00015*cfg.motion,r=Math.min(w,h)*(.13+getLevel(i/2)*.3*amp),x=midX+Math.cos(a)*r,y=midY+Math.sin(a)*r,size=1.5+getLevel(i/2)*5;ctx.beginPath();ctx.arc(x,y,size,0,Math.PI*2);ctx.fillStyle=mix(cfg.c1,cfg.c2,i/(n*2));ctx.shadowBlur=cfg.glow;ctx.fill()}
}else if(cfg.style==='mountain'){
 for(let layer=0;layer<3;layer++){ctx.beginPath();let base=h*(.7+layer*.1);for(let x=0;x<=w;x+=4){let i=Math.floor(x/w*cfg.detail),v=getLevel(i),y=base-Math.sin(x*.012+layer*1.7+t*.0002*cfg.motion)*h*.035-v*h*.45*amp;if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)}ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.closePath();ctx.fillStyle=layer===0?cfg.c1+'33':cfg.c2+'22';ctx.strokeStyle=layer===0?cfg.c2:cfg.c1;ctx.lineWidth=1.5;ctx.shadowBlur=cfg.glow*.5;ctx.fill();ctx.stroke()}
}else if(cfg.style==='ribbon'){
 const mid=h*.5, samples=Math.min(420,Math.max(100,n*3)), drift=cfg.motion*.00032;
 for(let strand=0;strand<3;strand++){
  ctx.beginPath();
  for(let i=0;i<=samples;i++){
   const x=i/samples*w, level=getLevel(Math.floor(i/samples*n)), wave=Math.sin(i*.035+strand*1.25+t*drift)*h*.085 + Math.sin(i*.012-strand+t*drift*.65)*h*.045;
   const y=mid+wave+(level-.08)*h*.78*amp*(strand===1?1:-.72);
   if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
  }
  const gradient=ctx.createLinearGradient(0,mid-h*.22,w,mid+h*.22);gradient.addColorStop(0,cfg.c1);gradient.addColorStop(.52,cfg.c2);gradient.addColorStop(1,cfg.c1);
  ctx.strokeStyle=gradient;ctx.lineWidth=strand===1?2.6:1.15;ctx.globalAlpha=strand===1?.95:.48;ctx.shadowBlur=cfg.glow*.8;ctx.stroke();
 }
 ctx.globalAlpha=1;
}
if(document.body.classList.contains('dj-mode')){
 const kick=energy;
 ctx.save();ctx.globalCompositeOperation='screen';
 const ringCount=5;
 for(let r=0;r<ringCount;r++){const radius=Math.min(w,h)*(.12+r*.085)+kick* Math.min(w,h)*.08;ctx.beginPath();ctx.arc(midX,midY,radius,0,Math.PI*2);ctx.strokeStyle=r%2?'#b8ff00':'#ff315c';ctx.globalAlpha=.12+kick*.24;ctx.lineWidth=1+kick*3;ctx.shadowBlur=18+kick*35;ctx.shadowColor=r%2?'#b8ff00':'#ff315c';ctx.stroke()}
 ctx.globalAlpha=1;ctx.shadowBlur=0;ctx.fillStyle='#b8ff00';for(let i=0;i<18;i++){const x=(i/18*w+(t*.035*(1+cfg.motion/50)))%w;const y=h*.12+((i*47)%Math.max(1,h*.76));const size=1+(i%3);ctx.fillRect(x,y,size,size)}
 ctx.restore();
}
ctx.restore();
}
requestAnimationFrame(draw);
function fmt(s){if(!isFinite(s))return'0:00';return Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')}
function updateTrack(name,meta){$('trackName').textContent=name;$('trackMeta').textContent=meta}
function loadFile(file){if(!file)return;if(!file.type.startsWith('audio/')&&!/\.(mp3|wav|m4a|ogg|flac)$/i.test(file.name)){alert('Please choose an audio file.');return}setupAudio();if(fileURL)URL.revokeObjectURL(fileURL);fileURL=URL.createObjectURL(file);audio.src=fileURL;audio.load();connectFile();updateTrack(file.name,`${(file.size/1024/1024).toFixed(1)} MB  /  LOCAL FILE`);$('engineStatus').textContent='Track loaded';}
$('file').addEventListener('change',e=>loadFile(e.target.files[0]));$('openUpload').onclick=()=>$('file').click();
$('play').onclick=async()=>{setupAudio();if(currentMode==='file'&&audio.src){if(audio.paused)await audio.play();else audio.pause()}else{toggleSynth()}};
audio.onplay=()=>{$('play').textContent='Ⅱ';$('engineStatus').textContent='Playing'};audio.onpause=()=>{if(currentMode==='file'){$('play').textContent='▶';$('engineStatus').textContent='Paused'}};audio.onended=()=>{$('play').textContent='▶'};
audio.ontimeupdate=()=>{if(audio.duration){$('seek').value=audio.currentTime/audio.duration*1000;$('currentTime').textContent=fmt(audio.currentTime);$('duration').textContent=fmt(audio.duration)}};
$('seek').oninput=e=>{if(audio.duration)audio.currentTime=e.target.value/1000*audio.duration};$('volume').oninput=e=>audio.volume=e.target.value;
$('back').onclick=()=>audio.currentTime=Math.max(0,audio.currentTime-10);$('forward').onclick=()=>{if(audio.duration)audio.currentTime=Math.min(audio.duration,audio.currentTime+10)};
$('stop').onclick=()=>{audio.pause();audio.currentTime=0;stopSynth();$('play').textContent='▶'};
function stopSynth(){if(loopTimer){clearInterval(loopTimer);loopTimer=null}for(const node of synthNodes){try{node.stop()}catch(e){}}synthNodes=[];$('synthPlay').textContent='▶ Play beat';$('play').textContent='▶';document.querySelectorAll('.track-step').forEach(x=>x.classList.remove('playing'))}
const instrumentInfo={kick:['KICK DRUM','BD', '#5bb8f5'],snare:['SNARE','SD','#e7a23b'],hat:['HI-HAT','HH','#8c9c70'],clap:['INDUSTRIAL CLAP','CP','#b77bce'],bass:['SUB BASS','BS','#4e8fd0'],guitar:['ELECTRIC GUITAR','GT','#d46b42'],piano:['PIANO','PN','#6e9f91'],lead:['SYNTH LEAD','LD','#d7b84d']};
function renderTracks(){let root=$('trackRack');root.innerHTML='';tracks.forEach(track=>{let info=instrumentInfo[track.type],row=document.createElement('div');row.className='instrument-track';row.innerHTML=`<div class="track-identity"><div class="track-icon">${info[1]}</div><div class="track-name"><strong>${info[0]}</strong><small>CHANNEL ${String(track.id).padStart(2,'0')}</small></div><div class="track-buttons"><button class="${track.muted?'muted':''}" data-act="mute" title="Mute">M</button><button data-act="remove" title="Remove">×</button></div></div><div class="track-steps">${track.steps.map((on,i)=>`<button class="track-step ${on?'on':''}" style="--track-color:${info[2]}" data-step="${i}" title="${info[0]} · Step ${i+1}" aria-label="${info[0]} step ${i+1} ${on?'on':'off'}"></button>`).join('')}</div><input class="track-level" type="range" min="0" max="100" value="${track.level}" aria-label="${info[0]} volume">`;
row.querySelectorAll('[data-step]').forEach(btn=>btn.onclick=()=>{let i=Number(btn.dataset.step);track.steps[i]=1-track.steps[i];btn.classList.toggle('on',!!track.steps[i]);updateStepCount()});row.querySelector('[data-act="mute"]').onclick=()=>{track.muted=!track.muted;renderTracks()};row.querySelector('[data-act="remove"]').onclick=()=>{tracks=tracks.filter(t=>t.id!==track.id);renderTracks()};row.querySelector('.track-level').oninput=e=>track.level=Number(e.target.value);root.appendChild(row)});$('trackCount').textContent=String(tracks.length).padStart(2,'0');updateStepCount()}
function updateStepCount(){let n=tracks.reduce((sum,t)=>sum+t.steps.filter(Boolean).length,0);$('stepCount').textContent=String(n).padStart(2,'0')+' ACTIVE STEPS'}
$('addTrack').onclick=()=>{let type=$('instrumentSelect').value;tracks.push({id:nextTrackId++,type,steps:Array(16).fill(0),level:70,muted:false});renderTracks()};
$('randomGroove').onclick=()=>{tracks.forEach(t=>{t.steps=Array.from({length:16},(_,i)=>{let chance=t.type==='kick'?(i%4===0?.94:.12):t.type==='snare'?(i%8===4?.88:.07):t.type==='hat'?.62:t.type==='bass'?.38:.2;return Math.random()<chance?1:0})});renderTracks()};
function drumNoise(duration,level,kind){let length=Math.max(1,Math.floor(ac.sampleRate*duration)),buffer=ac.createBuffer(1,length,ac.sampleRate),arr=buffer.getChannelData(0);for(let i=0;i<length;i++)arr[i]=Math.random()*2-1;let src=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=ac.createGain();src.buffer=buffer;filter.type=kind==='hat'?'highpass':'bandpass';filter.frequency.value=kind==='hat'?7500:kind==='clap'?1500:1900;gain.gain.setValueAtTime(Math.max(.001,level),ac.currentTime);gain.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+duration);src.connect(filter);filter.connect(gain);gain.connect(analyser);src.start();src.stop(ac.currentTime+duration+.02)}
function playInstrument(type,level){setupAudio();let now=ac.currentTime,amp=Math.max(.005,level/100*.23);if(['hat','clap'].includes(type)){drumNoise(type==='hat'?.075:.22,amp,type);if(type==='clap'){setTimeout(()=>drumNoise(.12,amp*.5,'clap'),35);setTimeout(()=>drumNoise(.1,amp*.35,'clap'),75)}return}let osc=ac.createOscillator(),gain=ac.createGain(),filter=ac.createBiquadFilter();osc.connect(filter);filter.connect(gain);gain.connect(analyser);if(type==='kick'){osc.type='sine';osc.frequency.setValueAtTime(145,now);osc.frequency.exponentialRampToValueAtTime(42,now+.16);gain.gain.setValueAtTime(amp,now);gain.gain.exponentialRampToValueAtTime(.0001,now+.24);osc.start(now);osc.stop(now+.25)}else{let base=type==='bass'?55:type==='guitar'?164.81:type==='piano'?261.63:440;osc.type=type==='bass'?'sawtooth':type==='guitar'?'sawtooth':type==='piano'?'triangle':$('waveType').value;osc.frequency.value=base*Math.pow(2,(stepIndex%8)*([0,2,3,5,7,8,10,12][stepIndex%8])/12);filter.type='lowpass';filter.frequency.value=type==='bass'?260:type==='guitar'?2200:5000;gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(amp,now+.012);gain.gain.exponentialRampToValueAtTime(.0001,now+(type==='piano'?.55:type==='guitar'?.38:.22));osc.start(now);osc.stop(now+(type==='piano'?.58:type==='guitar'?.4:.24))}synthNodes.push(osc);osc.onended=()=>synthNodes=synthNodes.filter(x=>x!==osc)}
function toggleSynth(){if(loopTimer){stopSynth();return}setupAudio();if(source){try{source.disconnect()}catch(e){}}currentMode='synth';$('audio').pause();let beat=60000/Number($('bpm').value)/4;stepIndex=0;const tick=()=>{document.querySelectorAll('.track-step').forEach(x=>x.classList.remove('playing'));tracks.forEach(track=>{if(!track.muted&&track.steps[stepIndex])playInstrument(track.type,track.level);let row=[...document.querySelectorAll('.instrument-track')].find((el,i)=>tracks[i]===track);let cell=row?.querySelectorAll('.track-step')[stepIndex];if(cell)cell.classList.add('playing')});stepIndex=(stepIndex+1)%16};tick();loopTimer=setInterval(tick,beat);$('synthPlay').textContent='Ⅱ Stop beat';$('play').textContent='Ⅱ';$('engineStatus').textContent='Beat playing';updateTrack('PULSE sequence',`${$('bpm').value} BPM · ${tracks.length} instrument tracks`)}
$('synthPlay').onclick=()=>toggleSynth();$('clearPattern').onclick=()=>{tracks.forEach(t=>t.steps.fill(0));renderTracks()};renderTracks();
$('bpm').oninput=e=>$('bpmOut').textContent=e.target.value+' BPM';
const keyboardNotes=[
 {name:'C4',frequency:261.63,key:'1'},
 {name:'D4',frequency:293.66,key:'2'},
 {name:'E4',frequency:329.63,key:'3'},
 {name:'F4',frequency:349.23,key:'4'},
 {name:'G4',frequency:392,key:'5'},
 {name:'A4',frequency:440,key:'6'},
 {name:'B4',frequency:493.88,key:'7'},
 {name:'C5',frequency:523.25,key:'8'},
 {name:'D5',frequency:587.33,key:'9'}
];
function note(frequency,duration=.42){
 setupAudio();
 const now=ac.currentTime,osc=ac.createOscillator(),gain=ac.createGain(),filter=ac.createBiquadFilter();
 osc.type=$('waveType').value;osc.frequency.setValueAtTime(frequency,now);
 filter.type='lowpass';filter.frequency.setValueAtTime(6500,now);filter.Q.value=.7;
 gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.19,now+.012);
 gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
 osc.connect(filter);filter.connect(gain);gain.connect(analyser);osc.start(now);osc.stop(now+duration+.015);
 synthNodes.push(osc);osc.onended=()=>{synthNodes=synthNodes.filter(node=>node!==osc)};
 currentMode='synth';$('engineStatus').textContent='Keyboard';
 updateTrack('PULSE keyboard',`${$('waveType').selectedOptions[0].textContent} · ${frequency.toFixed(1)} Hz`);
}
function playKeyboardKey(index){
 const item=keyboardNotes[index];if(!item)return;
 note(item.frequency,.42);
 const pad=$('keysRow').querySelector(`[data-note-index="${index}"]`);
 if(pad){pad.classList.add('key-active');window.setTimeout(()=>pad.classList.remove('key-active'),125)}
}
$('keysRow').innerHTML=keyboardNotes.map((item,i)=>`<button type="button" data-note-index="${i}" aria-label="Play ${item.name}, keyboard key ${item.key}"><small>${item.key}</small><span>${item.name}</span></button>`).join('');
$('keysRow').querySelectorAll('button').forEach((button,i)=>button.addEventListener('click',()=>playKeyboardKey(i)));
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x===b));$('sequencer').hidden=b.dataset.tab!=='sequencer';$('keys').hidden=b.dataset.tab!=='keys'});
$('stopNotes').onclick=stopSynth;
const bind=(id,key,output,suffix='')=>$(id).addEventListener('input',e=>{cfg[key]=Number(e.target.value);if(output)$(output).textContent=e.target.value+suffix});
bind('intensity','intensity','intensityOut','%');bind('detail','detail','detailOut');bind('motion','motion','motionOut','%');bind('glow','glow','glowOut','%');
$('style').onchange=e=>cfg.style=e.target.value;$('color1').oninput=e=>{cfg.c1=e.target.value;document.documentElement.style.setProperty('--accent',cfg.c1)};$('color2').oninput=e=>{cfg.c2=e.target.value;document.documentElement.style.setProperty('--accent2',cfg.c2)};$('bgColor').oninput=e=>cfg.bg=e.target.value;$('symmetry').onchange=e=>cfg.symmetry=e.target.checked;$('showLabel').onchange=e=>$('visualCaption').style.display=e.target.checked?'block':'none';
$('snapshot').onclick=()=>{let a=document.createElement('a');a.download='pulse-visualiser.png';a.href=canvas.toDataURL('image/png');a.click()};
$('appearanceReset').onclick=()=>{
 if(document.body.classList.contains('dj-mode'))setDJMode(false);
 Object.assign(cfg,{style:'bars',c1:'#5bb8f5',c2:'#f3b64b',bg:'#111114',intensity:70,detail:64,motion:60,glow:38,symmetry:false});
 [['style','bars'],['color1','#5bb8f5'],['color2','#f3b64b'],['bgColor','#111114'],['intensity',70],['detail',64],['motion',60],['glow',38]].forEach(([id,value])=>$(id).value=value);
 ['intensity','motion','glow'].forEach(id=>$(id+'Out').textContent=$(id).value+'%');$('detailOut').textContent='64';$('symmetry').checked=false;
 document.querySelectorAll('.preset').forEach(x=>x.classList.toggle('active',x.dataset.preset==='ember'));
 $('showLabel').checked=true;$('visualCaption').style.display='block';
 document.documentElement.style.setProperty('--accent',cfg.c1);document.documentElement.style.setProperty('--accent2',cfg.c2);
};

const palettes={ember:['#5bb8f5','#f3b64b','#111114'],blueprint:['#4f73ff','#a8c7ff','#0b1425'],acid:['#d5f34a','#55bfa2','#101610'],mono:['#f0ede5','#858585','#101010']};
document.querySelectorAll('.preset').forEach(btn=>btn.addEventListener('click',()=>{const [a,b,bg]=palettes[btn.dataset.preset];cfg.c1=a;cfg.c2=b;cfg.bg=bg;$('color1').value=a;$('color2').value=b;$('bgColor').value=bg;document.documentElement.style.setProperty('--accent',a);document.documentElement.style.setProperty('--accent2',b);document.querySelectorAll('.preset').forEach(x=>x.classList.toggle('active',x===btn))}));

$('visualWrap').addEventListener('dragover',e=>{e.preventDefault();$('visualWrap').style.outline='2px dashed var(--accent)'});$('visualWrap').addEventListener('dragleave',()=>$('visualWrap').style.outline='');$('visualWrap').addEventListener('drop',e=>{e.preventDefault();$('visualWrap').style.outline='';loadFile(e.dataTransfer.files[0])});
const heldNoteKeys=new Set();
function isTypingTarget(target){return target&&(target.isContentEditable||['INPUT','SELECT','TEXTAREA'].includes(target.tagName))}
window.addEventListener('keydown',e=>{
 if(e.code==='Space'&&!isTypingTarget(document.activeElement)&&document.activeElement.tagName!=='BUTTON'){
  e.preventDefault();$('play').click();return;
 }
 if($('view-soundlab').hidden||$('keys').hidden||isTypingTarget(document.activeElement))return;
 const match=/^(?:Digit|Numpad)([1-9])$/.exec(e.code);if(!match)return;
 e.preventDefault();const key=match[1];if(heldNoteKeys.has(key)||e.repeat)return;heldNoteKeys.add(key);playKeyboardKey(Number(key)-1);
});
window.addEventListener('keyup',e=>{const match=/^(?:Digit|Numpad)([1-9])$/.exec(e.code);if(match)heldNoteKeys.delete(match[1])});
})();
