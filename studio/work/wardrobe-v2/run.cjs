const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const assert=require('node:assert/strict');
const {Wardrobe,hash}=require('./store.cjs');
const root=__dirname;
const delivery=path.resolve(root,'../../outputs/定姿试衣间');
const fmt=n=>Math.round(n*100)/100;
function summary(records) {
  const sorted=records.map(r=>r.elapsedMs).sort((a,b)=>a-b);
  return {n:sorted.length,cacheHits:records.filter(r=>r.cached).length,
    medianMs:fmt((sorted[7]+sorted[8])/2),p95Ms:fmt(sorted[Math.ceil(.95*sorted.length)-1]),
    minMs:fmt(sorted[0]),maxMs:fmt(sorted.at(-1))};
}
async function pass(db,observations,sourceHash) {
  const start=performance.now(),rows=[];
  for(const observation of observations) {
    const result=await db.ingest(observation,{hash:sourceHash,kind:'sample',part:'look-'+observation.look+'/'+observation.slot,id:observation.id,look:observation.look});
    rows.push({id:result.item.id,digest:result.item.digest,cached:result.cached,renderMs:fmt(result.renderMs),
      thumbnailMs:fmt(result.thumbnailMs),dbMs:fmt(result.dbMs),elapsedMs:fmt(result.elapsedMs)});
  }
  return {wallMs:fmt(performance.now()-start),...summary(rows),rows};
}
async function run() {
  const measure=process.argv.includes('--benchmark');
  const start=performance.now(),at=new Date().toISOString();
  const observedPath=path.join(root,'observe/observations.json');
  const observations=JSON.parse(await fs.readFile(observedPath,'utf8'));
  const source=(await fs.readFile(path.join(root,'reference/eight-looks.sha256'),'utf8')).trim();
  assert.match(source,/^[a-f0-9]{64}$/);
  try {
    const photo=await fs.readFile(path.join(root,'reference/eight-looks.png'));
    assert.equal(hash(photo),source,'本地参考拼图与样本来源指纹不符。');
  } catch (error) {
    if (error.code!=='ENOENT') throw error;
  }
  assert.equal(observations.length,16);assert.equal(new Set(observations.map(r=>r.id)).size,16);
  for(const r of observations) {assert.equal(r.id,'eight-'+String(r.look).padStart(2,'0')+'-'+r.slot);assert.equal(r.sourceSha256,source);}
  await fs.mkdir(delivery,{recursive:true});
  const temporary=measure?await fs.mkdtemp(path.join(os.tmpdir(),'wardrobe-bench-')):null;
  const db=new Wardrobe(temporary?path.join(temporary,'cold.sqlite'):undefined);
  try {
    const setupMs=fmt(performance.now()-start);
    const first=await pass(db,observations,source);
    const repeated=await pass(db,observations,source);
    assert.equal(repeated.cacheHits,16);assert.deepEqual(first.rows.map(r=>r.digest),repeated.rows.map(r=>r.digest));
    assert.equal(db.list('sample').length,16);
    if(measure)assert.equal(first.cacheHits,0);
    const data={startedAt:at,platform:process.platform,node:process.version,sourceHash:source,
      scope:'读取已观察属性，到高清图层与缩略图提交到本地磁盘 SQLite；逐件串行。首次包括渲染器模块加载。不含观察、终端启动、数据库导出、浏览器展示或真实第二体型适配。',setupMs,first,repeated,elapsedMs:fmt(performance.now()-start)};
    if(measure||first.cacheHits===0)await fs.writeFile(path.join(delivery,'入库实测.json'),JSON.stringify(data,null,2));
    console.log(JSON.stringify({measure,first:{total:first.wallMs,...summary(first.rows)},repeat:{total:repeated.wallMs,...summary(repeated.rows)},setupMs}));
  }finally{
    db.close();
    if(temporary&&path.dirname(path.resolve(temporary))===path.resolve(os.tmpdir())&&/^wardrobe-bench-[a-z0-9]+$/i.test(path.basename(temporary)))await fs.rm(temporary,{recursive:true,force:true});
  }
}
run().catch(e=>{console.error(e);process.exitCode=1});
