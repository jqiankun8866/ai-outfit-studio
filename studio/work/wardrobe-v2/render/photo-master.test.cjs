const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const sharp=require(require.resolve('sharp',{paths:[__dirname,path.resolve(__dirname,'../../fashion-taxonomy')]}));
const {masterKey,renderMaster}=require('./photo-master.cjs');
const {profile}=require('./profiles.cjs');
test('a new puffer does not inherit an accepted style and the two puffers are distinct',()=>{
  assert.equal(masterKey({family:'puffer'}),null);
  assert.equal(masterKey({family:'cape',designKey:'look03-puffer'}),null);
  assert.equal(masterKey({family:'puffer',designKey:'look03-puffer'}),'look03-puffer');
  assert.equal(masterKey({family:'puffer',styleKey:'look06-puffer'}),'look06-puffer');
});
test('registration carries the source transparency inside the garment and retains the yarn contrast',async()=>{
  // Synthetic diagnostic never gets written into the accepted master directory.
  const svg=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="260" height="320"><path fill="#5c5855" fill-rule="evenodd" d="M30 20H230V300H30ZM100 114H160V170H100Z"/><path fill="#ccb89a" d="M45 35h12v255H45Z"/></svg>');
  const spec={family:'cape',designKey:'look02-cape',color:'#776d62',length:'thigh'};
  const entry={key:spec.designKey,bytes:await sharp(svg).png().toBuffer(),guide:{}};
  const bytes=await renderMaster(entry,spec,profile(spec));
  const {data,info}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.deepEqual([info.width,info.height],[1080,1920]);
  function sample(x,y){const i=4*(Math.floor(y*1080/405)*info.width+Math.floor(x*1080/405));return [...data.subarray(i,i+4)];}
  assert.equal(sample(204,248)[3],0);
  assert.equal(sample(173,202)[3],255);
  assert.equal(sample(204,90)[3],0);
  assert.ok(sample(128,220)[0]>sample(173,220)[0]+45);
});
