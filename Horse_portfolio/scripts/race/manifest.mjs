import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const files=['venue.glb','venue-ground.webp','helmet.glb','audio/stands.mp3','audio/tack.mp3'].map(name=>{
  const f=readFileSync('public/race/'+name);
  return {name,bytes:f.length,sha256:createHash('sha256').update(f).digest('hex')};
});
writeFileSync('src/game/manifest.json',JSON.stringify({
  bytes:files.reduce((n,f)=>n+f.bytes,0),
  rider:readFileSync('public/models/selvedge.glb').length,
  horse:readFileSync('public/models/mounted.glb').length,files
},null,2)+'\n');
