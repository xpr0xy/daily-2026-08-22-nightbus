export const SAMPLE_RATE = 48000;
export const INTERVALS = [-12, 0, 3, 7, 10, 14];

export const DEFAULT_STATE = Object.freeze({
  root: 5,
  tones: [false, true, true, true, true, false],
  steps: [2,0,1,0,2,0,0,1,2,0,1,0,2,0,0,1],
  octaves: [0,0,0,0,0,0,0,1,0,0,-1,0,0,0,0,1],
  swing: 58,
  gate: 42,
  shade: 38,
  burn: 24,
  motion: 34,
  space: 30
});

export const PRESETS = {
  "ukg-late": { root:5, tones:[false,true,true,true,true,false], steps:[0,0,2,0,0,1,2,0,0,0,2,0,0,1,2,0], octaves:[0,0,0,0,0,0,1,0,0,0,0,0,0,0,1,0], swing:63, gate:31, shade:55, burn:18, motion:42, space:24 },
  "dub-pulse": { root:1, tones:[true,true,true,true,true,false], steps:[2,0,0,0,1,0,0,0,2,0,0,0,1,0,0,0], octaves:[-1,0,0,0,0,0,0,0,-1,0,0,0,0,0,0,0], swing:50, gate:66, shade:23, burn:31, motion:58, space:72 },
  "jungle-chop": { root:8, tones:[false,true,true,true,false,true], steps:[2,0,1,2,0,1,0,2,1,0,2,0,1,2,0,1], octaves:[0,0,1,0,0,-1,0,1,0,0,1,0,-1,0,0,1], swing:55, gate:19, shade:67, burn:48, motion:23, space:18 }
};

export function canonicalState(input = {}) {
  const n = (v, fallback, min, max) => Math.max(min, Math.min(max, Number.isFinite(Number(v)) ? Number(v) : fallback));
  const bools = Array.from({length:6}, (_,i) => Boolean(input.tones?.[i] ?? DEFAULT_STATE.tones[i]));
  if (!bools.some(Boolean)) bools[1] = true;
  return {
    root: Math.round(n(input.root, DEFAULT_STATE.root, 0, 11)),
    tones: bools,
    steps: Array.from({length:16}, (_,i) => Math.round(n(input.steps?.[i], DEFAULT_STATE.steps[i], 0, 2))),
    octaves: Array.from({length:16}, (_,i) => Math.round(n(input.octaves?.[i], DEFAULT_STATE.octaves[i], -1, 1))),
    swing:n(input.swing, DEFAULT_STATE.swing, 50, 72), gate:n(input.gate, DEFAULT_STATE.gate, 10, 95),
    shade:n(input.shade, DEFAULT_STATE.shade, 0, 100), burn:n(input.burn, DEFAULT_STATE.burn, 0, 100),
    motion:n(input.motion, DEFAULT_STATE.motion, 0, 100), space:n(input.space, DEFAULT_STATE.space, 0, 100)
  };
}

function hashState(state) {
  const text = JSON.stringify(state); let h = 2166136261;
  for (let i=0;i<text.length;i++) { h ^= text.charCodeAt(i); h = Math.imul(h,16777619); }
  return h >>> 0;
}
function rng(seed) { let x=seed||1; return () => { x ^= x<<13; x ^= x>>>17; x ^= x<<5; return (x>>>0)/4294967296; }; }
function midiHz(note) { return 440 * Math.pow(2,(note-69)/12); }

export function render(stateInput, bpmInput = 132) {
  const state = canonicalState(stateInput);
  const bpm = Math.max(70, Math.min(190, Number(bpmInput)||132));
  const duration = 240 / bpm;
  const length = Math.round(duration * SAMPLE_RATE);
  const left = new Float32Array(length), right = new Float32Array(length);
  const rand = rng(hashState(state));
  const active = INTERVALS.filter((_,i)=>state.tones[i]);
  const sixteenth = duration / 16;
  const cutoff = 240 + Math.pow(state.shade/100, 1.6) * 7200;
  const drive = 1 + state.burn/18;
  const delaySamples = Math.round(sixteenth * 3 * SAMPLE_RATE);
  const delayGain = state.space/100 * .48;
  let lpL=0, lpR=0;

  for (let step=0; step<16; step++) {
    const level = state.steps[step]; if (!level) continue;
    const swingOffset = step%2 ? sixteenth * ((state.swing-50)/50) : 0;
    const start = Math.round((step*sixteenth+swingOffset)*SAMPLE_RATE);
    const noteLen = sixteenth * (.22 + state.gate/100*1.8);
    const amp = level===2 ? .145 : .075;
    for (let n=0;n<active.length;n++) {
      const note = 48 + state.root + active[n] + state.octaves[step]*12;
      const f = midiHz(note);
      const phase = rand()*Math.PI*2;
      const end = Math.min(length, start+Math.round(noteLen*SAMPLE_RATE));
      for (let i=start;i<end;i++) {
        const t=(i-start)/SAMPLE_RATE, env=Math.min(1,t/.006)*Math.exp(-t/(noteLen*.48));
        const base = Math.sin(Math.PI*2*f*t+phase)*.68 + Math.sin(Math.PI*4*f*t+phase*.7)*.22 + Math.sign(Math.sin(Math.PI*2*f*.5*t+phase))*.1;
        const grit = (rand()*2-1) * state.burn/100 * .045;
        const pan = (n/(Math.max(1,active.length-1))-.5) * state.motion/100 * .7;
        left[i] += (base+grit)*env*amp*(1-pan);
        right[i] += (base+grit)*env*amp*(1+pan);
      }
    }
  }
  const alpha = Math.min(.95, 2*Math.PI*cutoff/SAMPLE_RATE);
  const chorusDepth = Math.round(state.motion/100*.004*SAMPLE_RATE);
  for (let i=0;i<length;i++) {
    lpL += alpha*(left[i]-lpL); lpR += alpha*(right[i]-lpR);
    let l=Math.tanh(lpL*drive)/Math.tanh(drive), r=Math.tanh(lpR*drive)/Math.tanh(drive);
    if (chorusDepth>0) {
      const d=Math.round(chorusDepth*(.5+.5*Math.sin(i/SAMPLE_RATE*Math.PI*1.4)));
      if(i>d){ l=l*.82+right[i-d]*.18; r=r*.82+left[Math.max(0,i-chorusDepth+d)]*.18; }
    }
    if(i>=delaySamples){ l += left[i-delaySamples]*delayGain; r += right[i-delaySamples]*delayGain; }
    left[i]=Math.max(-1,Math.min(1,l*.82)); right[i]=Math.max(-1,Math.min(1,r*.82));
  }
  return {left,right,sampleRate:SAMPLE_RATE,bpm,duration,state};
}

export function encodeWav(rendered) {
  const {left,right,sampleRate}=rendered, frames=left.length;
  const bytes=new Uint8Array(44+frames*4), view=new DataView(bytes.buffer);
  const str=(o,s)=>{for(let i=0;i<s.length;i++)bytes[o+i]=s.charCodeAt(i)};
  str(0,'RIFF'); view.setUint32(4,36+frames*4,true); str(8,'WAVE'); str(12,'fmt ');
  view.setUint32(16,16,true); view.setUint16(20,1,true); view.setUint16(22,2,true); view.setUint32(24,sampleRate,true);
  view.setUint32(28,sampleRate*4,true); view.setUint16(32,4,true); view.setUint16(34,16,true); str(36,'data'); view.setUint32(40,frames*4,true);
  let o=44; for(let i=0;i<frames;i++){view.setInt16(o,Math.round(Math.max(-1,Math.min(1,left[i]))*32767),true);view.setInt16(o+2,Math.round(Math.max(-1,Math.min(1,right[i]))*32767),true);o+=4;}
  return bytes;
}
