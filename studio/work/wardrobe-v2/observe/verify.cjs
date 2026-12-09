const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {hash,checkFields,blankObservation,acceptReviewed,observeImage} = require('./model.cjs');

async function verify() {
  const sourceHash=(await fs.readFile(path.join(__dirname,'../reference/eight-looks.sha256'),'utf8')).trim();
  assert.match(sourceHash,/^[a-f0-9]{64}$/);
  const items=JSON.parse(await fs.readFile(path.join(__dirname,'observations.json'),'utf8'));
  const unique=new Set();
  for(const item of items) {
    checkFields(item,item.slot);
    assert.equal(item.schemaVersion,1);
    assert.equal(item.sourceSha256,sourceHash);
    assert.equal(item.id,'eight-'+String(item.look).padStart(2,'0')+'-'+item.slot);
    assert.deepEqual(item.sourceRegion,{left:(item.look-1)%4*270,top:Math.floor((item.look-1)/4)*720,width:270,height:720});
    assert.equal(item.needsReview,item.status==='review');
    assert.equal(item.source,'codex-visual-review');
    assert.ok(item.observed.length>0&&item.excluded.length>0);
    assert.ok(!unique.has(item.id));unique.add(item.id);
  }
  assert.equal(unique.size,16);
  const flagged=items.filter(i=>i.needsReview).map(i=>i.id);
  assert.deepEqual(flagged,['eight-02-bottom','eight-06-bottom']);
  const image=await fs.readFile(path.join(__dirname,'../render/masters/look02-cape.png'));
  const fixtureHash=hash(image);
  const sample={...items[2],sourceSha256:fixtureHash};
  const initial=blankObservation(image,'top');
  assert.equal(initial.sourceSha256,fixtureHash);
  assert.equal(initial.status,'review');assert.equal(initial.family,null);
  assert.throws(()=>acceptReviewed(image,'bottom',sample),/指纹|位置/);
  assert.throws(()=>acceptReviewed(image,'top',{...sample,sourceSha256:'0'.repeat(64)}),/指纹/);
  assert.throws(()=>acceptReviewed(image,'top',{...initial,status:'confirmed'}),/缺少/);
  assert.throws(()=>acceptReviewed(image,'bottom',{...items[3],sourceSha256:fixtureHash,status:'confirmed'}),/缺少/);
  assert.equal(acceptReviewed(image,'top',sample).status,'confirmed');
  const mock=async(url,{body})=>{
    assert.equal(url,'http://127.0.0.1:11434/api/chat');
    const request=JSON.parse(body);assert.equal(request.stream,false);assert.equal(request.messages[1].images.length,1);
    return {ok:true,json:async()=>({message:{content:JSON.stringify(initial)}})};
  };
  const observation=await observeImage({image,slot:'top'},{fetchImpl:mock});
  assert.equal(observation.source,'ollama');assert.equal(observation.status,'review');assert.equal(observation.family,null);
  assert.equal(observation.closure,'unknown');assert.equal(observation.sourceSha256,fixtureHash);
  assert.deepEqual(checkFields(items[2],'top').design.buttonLayout,'horizontal-pair');
  assert.throws(()=>checkFields({...items[2],design:{buttonLayout:'unsupported-value'}},'top'),/design/);
  await assert.rejects(observeImage({image:Buffer.from('not a picture'),slot:'top'},{fetchImpl:mock}),/图片/);
  await assert.rejects(observeImage({image,slot:'bottom'},{fetchImpl:async()=>({ok:true,json:async()=>({message:{content:JSON.stringify(sample)}})})}),/family/);
  await assert.rejects(observeImage({image,slot:'top'},{fetchImpl:async()=>{throw Error('disconnected')}}),/未连接/);
  let calls=0;
  const previousFetch=globalThis.fetch;
  try {
    globalThis.fetch=async(...args)=>{calls++;return mock(...args);};
    const pair=await Promise.all([observeImage({image,slot:'top'}),observeImage({image,slot:'top'})]);
    const repeat=await observeImage({image,slot:'top'});
    assert.deepEqual(pair.map(item=>item.reuse),['none','in-flight']);
    assert.equal(repeat.reuse,'memory');
    assert.equal(calls,1);
  } finally {globalThis.fetch=previousFetch;}
  console.log(JSON.stringify({records:unique.size,confirmed:items.length-flagged.length,flagged,sourceHash,
    checks:['source-binding','slot-binding','review-gate','unknown-preservation','local-provider-contract','input-format','unsupported-family','disconnected-provider','design-schema','concurrent-and-repeated-photo']}));
}
verify().catch(e=>{console.error(e);process.exitCode=1});
