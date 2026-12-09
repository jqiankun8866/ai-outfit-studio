const fs = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const {Wardrobe} = require('./store.cjs');
const JSZip = require(require.resolve('jszip',{paths:[__dirname,path.resolve(__dirname,'../fashion-taxonomy')]}));

async function buildCatalog(destination) {
  const db=new Wardrobe();
  try {
    const items=db.list('sample');
    assert.equal(items.length,16,'请先运行 wardrobe-v2/run.cjs 将本批 16 项入库。');
    const zip=new JSZip(),manifest=[],looks=[];
    for(let i=1;i<=8;i++) {
      const number=String(i).padStart(2,'0');
      const look={id:number,top:'eight-'+number+'-top',bottom:'eight-'+number+'-bottom'};
      for(const slot of ['top','bottom']) {
        const item=items.find(row=>row.id===look[slot]);
        assert.equal(item?.slot,slot);assert.equal(item.look,i);
        const bytes=Buffer.from(db.asset(item.assetKey));
        const thumb=Buffer.from(db.asset(item.assetKey,true));
        const file='layers/'+item.id+'.webp';
        zip.file(file,bytes);
        const {src:unusedSrc,thumb:unusedThumb,parallelSrc,...record}=item;
        if(parallelSrc){
          const parallel=Buffer.from(db.asset(item.assetKey,'parallel'));
          record.parallelFile='layers/'+item.id+'-parallel.webp';
          zip.file(record.parallelFile,parallel);
          item.parallelSrc='data:image/webp;base64,'+parallel.toString('base64');
        }
        manifest.push({...record,file});
        item.src='data:image/webp;base64,'+bytes.toString('base64');
        item.thumb='data:image/webp;base64,'+thumb.toString('base64');
      }
      looks.push(look);
    }
    zip.file('catalog.json',JSON.stringify({template:'F06-canonical-v2',width:1080,height:1920,items:manifest,looks},null,2));
    await fs.writeFile(path.join(destination,'八套上下装单品.zip'),await zip.generateAsync({type:'nodebuffer'}));
    return {items,looks};
  } finally {db.close();}
}
module.exports={buildCatalog};
