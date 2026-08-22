import {readFile} from 'node:fs/promises';
const path=process.argv[2]; if(!path) throw new Error('usage: validate-wav <file>');
const b=await readFile(path); const v=new DataView(b.buffer,b.byteOffset,b.byteLength);
const text=(o,n)=>b.subarray(o,o+n).toString();
if(text(0,4)!=='RIFF'||text(8,4)!=='WAVE'||text(36,4)!=='data') throw new Error('invalid WAV header');
if(v.getUint16(20,true)!==1||v.getUint16(22,true)!==2||v.getUint32(24,true)!==48000||v.getUint16(34,true)!==16) throw new Error('expected stereo 48 kHz PCM16');
if(b.length<=1000||v.getUint32(40,true)!==b.length-44) throw new Error('invalid data length');
console.log(`valid stereo 48 kHz PCM16 WAV · ${b.length} bytes`);
