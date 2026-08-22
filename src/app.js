import {DEFAULT_STATE, PRESETS, INTERVALS, canonicalState, render, encodeWav} from './engine.js';
let state=canonicalState(DEFAULT_STATE), bpm=132, audioCtx=null, source=null, playing=false, loopStart=0, queuedTimer=null, rendered=null;
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const NOTE_NAMES=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
const toneNames=['LOW','ROOT','MIN 3','FIFTH','SEVENTH','NINTH'];

function createUI(){
  $('#tones').innerHTML=toneNames.map((n,i)=>`<button type="button" data-tone="${i}">${n}<br><small>${INTERVALS[i]>0?'+':''}${INTERVALS[i]}</small></button>`).join('');
  $('#sequencer').innerHTML=Array.from({length:16},(_,i)=>`<div class="step" data-step="${i}"><span class="step-num">${String(i+1).padStart(2,'0')}</span><button class="window" aria-label="step ${i+1} hit"><span class="hit-label"></span></button><button class="octave" aria-label="step ${i+1} octave"></button></div>`).join('');
  $('#tones').addEventListener('click',e=>{const b=e.target.closest('[data-tone]');if(!b)return;const i=+b.dataset.tone;if(state.tones[i]&&state.tones.filter(Boolean).length===1)return;state.tones[i]=!state.tones[i];materialChanged('voicing');});
  $('#sequencer').addEventListener('click',e=>{const step=e.target.closest('.step');if(!step)return;const i=+step.dataset.step;if(e.target.closest('.octave'))state.octaves[i]=state.octaves[i]===1?-1:state.octaves[i]+1;else if(e.target.closest('.window'))state.steps[i]=(state.steps[i]+1)%3;materialChanged('pattern');});
  ['swing','gate','shade','burn','motion','space'].forEach(id=>$('#'+id).addEventListener('input',e=>{state[id]=+e.target.value;materialChanged(id);}));
  $('#root').addEventListener('change',e=>{state.root=+e.target.value;materialChanged('root');});
  $('#bpm').addEventListener('change',e=>{bpm=Math.max(70,Math.min(190,+e.target.value||132));e.target.value=bpm;if(playing)queueAtBoundary();else refreshRender();});
  $$('.recipes button').forEach(b=>b.addEventListener('click',()=>applyPreset(b.dataset.preset)));
  $('#play').addEventListener('click',play); $('#stop').addEventListener('click',stop); $('#export').addEventListener('click',download);
  $('#reset').addEventListener('click',()=>{state=canonicalState(DEFAULT_STATE);materialChanged('route reset');});
  $('#copy').addEventListener('click',async()=>{const text=JSON.stringify({version:1,state});try{await navigator.clipboard.writeText(text);localStorage.setItem('nightbus-recipe',text);memory('recipe copied');}catch{localStorage.setItem('nightbus-recipe',text);memory('recipe saved locally');}});
  $('#paste').addEventListener('click',async()=>{try{const text=await navigator.clipboard.readText()||localStorage.getItem('nightbus-recipe');state=canonicalState(JSON.parse(text).state);materialChanged('recipe loaded');memory('recipe loaded');}catch{try{state=canonicalState(JSON.parse(localStorage.getItem('nightbus-recipe')).state);materialChanged('recipe loaded');memory('local recipe loaded');}catch{memory('no valid recipe found');}}});
  $$('.fold').forEach(b=>b.addEventListener('click',()=>{const body=b.closest('section').querySelector('.section-body');body.hidden=!body.hidden;b.setAttribute('aria-expanded',String(!body.hidden));b.textContent=body.hidden?'+':'−';}));
}
function memory(text){$('#memoryStatus').textContent=text;setTimeout(()=>{$('#memoryStatus').textContent=''},1800)}
function applyPreset(name){state=canonicalState(PRESETS[name]);$$('.recipes button').forEach(b=>b.classList.toggle('active',b.dataset.preset===name));$('#job').textContent=name.replace('-',' ').toUpperCase();materialChanged(name);}
function materialChanged(label){$$('.recipes button').forEach(b=>b.classList.remove('active'));if(playing){$('#status').textContent=`queued ${label} · next loop`;queueAtBoundary();}else refreshRender();updateUI();}
function refreshRender(){rendered=render(state,bpm);draw();$('#status').textContent=`ready · ${rendered.duration.toFixed(2)}s loop`;}
function updateUI(){
  $('#root').value=state.root; ['swing','gate','shade','burn','motion','space'].forEach(id=>{$('#'+id).value=state[id];$('#'+id+'Out').textContent=Math.round(state[id]);});
  $$('[data-tone]').forEach(b=>b.classList.toggle('on',state.tones[+b.dataset.tone]));
  $$('.step').forEach((el,i)=>{el.dataset.level=state.steps[i];el.querySelector('.hit-label').textContent=['REST','GHOST','HIT'][state.steps[i]];el.querySelector('.octave').textContent=state.octaves[i]===0?'OCT 0':`OCT ${state.octaves[i]>0?'+':''}${state.octaves[i]}`;});
}
function draw(){const c=$('#scope'),ctx=c.getContext('2d'),{left}=rendered,w=c.width,h=c.height;ctx.fillStyle='#0b0b09';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#292822';ctx.lineWidth=1;for(let i=1;i<16;i++){ctx.beginPath();ctx.moveTo(i*w/16,0);ctx.lineTo(i*w/16,h);ctx.stroke()}ctx.strokeStyle='#ff5a1f';ctx.lineWidth=2;ctx.beginPath();for(let x=0;x<w;x++){const start=Math.floor(x/w*left.length),end=Math.max(start+1,Math.floor((x+1)/w*left.length));let peak=0;for(let i=start;i<end;i++)if(Math.abs(left[i])>Math.abs(peak))peak=left[i];const y=h/2-peak*h*.44;x?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke();ctx.fillStyle='#d7ff45';ctx.font='12px ui-monospace';ctx.fillText(`${NOTE_NAMES[state.root]} ROUTE / ${state.tones.filter(Boolean).length} SEATS / ${bpm} BPM`,14,20);}
function bufferFrom(r){const b=audioCtx.createBuffer(2,r.left.length,r.sampleRate);b.copyToChannel(r.left,0);b.copyToChannel(r.right,1);return b;}
async function play(){if(playing)return;audioCtx ||= new AudioContext();await audioCtx.resume();refreshRender();source=audioCtx.createBufferSource();source.buffer=bufferFrom(rendered);source.loop=true;source.connect(audioCtx.destination);loopStart=audioCtx.currentTime+.03;source.start(loopStart);playing=true;$('.status').classList.add('running');$('#status').textContent='running · edits queue at loop';}
function stop(){if(queuedTimer)clearTimeout(queuedTimer);queuedTimer=null;if(source){try{source.stop()}catch{}source.disconnect();source=null}playing=false;$('.status').classList.remove('running');refreshRender();}
function queueAtBoundary(){if(!playing)return;if(queuedTimer)clearTimeout(queuedTimer);const old=source,dur=rendered.duration,now=audioCtx.currentTime;const loops=Math.max(1,Math.ceil((now-loopStart)/dur));const boundary=loopStart+loops*dur;const pending=render(state,bpm);queuedTimer=setTimeout(()=>{if(!playing)return;const next=audioCtx.createBufferSource();next.buffer=bufferFrom(pending);next.loop=true;next.connect(audioCtx.destination);next.start(boundary);try{old.stop(boundary)}catch{}source=next;rendered=pending;loopStart=boundary;draw();$('#status').textContent='running · route applied';queuedTimer=null;},Math.max(0,(boundary-now-.03)*1000));}
function download(){const bytes=encodeWav(render(state,bpm)),blob=new Blob([bytes],{type:'audio/wav'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='nightbus-route.wav';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);$('#status').textContent=`exported · ${bytes.length.toLocaleString()} bytes`;}
createUI();updateUI();refreshRender();
window.__nightbus={getState:()=>structuredClone(state),setState:s=>{state=canonicalState(s);materialChanged('probe')},setBpm:v=>{bpm=v;$('#bpm').value=v;refreshRender()},renderBytes:()=>encodeWav(render(state,bpm)),renderHash:async()=>{const b=encodeWav(render(state,bpm));return [...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('')},isPlaying:()=>playing,scheduled:()=>playing?1:0,forcePreset:applyPreset};
