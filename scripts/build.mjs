import {cp, mkdir, rm} from 'node:fs/promises';
await rm('docs',{recursive:true,force:true}); await mkdir('docs');
for (const file of ['index.html','style.css','app.js','engine.js']) await cp(`src/${file}`,`docs/${file}`);
console.log('built docs/ · relative assets only');
