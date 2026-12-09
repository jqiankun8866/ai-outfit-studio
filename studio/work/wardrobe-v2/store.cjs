const { DatabaseSync } = require('node:sqlite');
const { createHash } = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');
const sharp = require(require.resolve('sharp',{paths:[__dirname,path.resolve(__dirname,'../fashion-taxonomy')]}));

const definitions = [
  ['lapel-coat','驳领大衣','top'],['cape','斗篷外套','top'],['puffer','绗缝棉服','top'],
  ['peplum-coat','收腰宽摆外套','top'],['fur-vest','毛绒前片上装','top'],
  ['collared-jacket','翻领夹克','top'],['stand-jacket','立领外套','top'],
  ['pleated-skirt','褶裙','bottom'],['long-drape','宽摆长下装','bottom'],
  ['straight-skirt','直身裙','bottom'],['wide-pants','阔腿裤','bottom'],['short-hem','短下摆','bottom']
];
const families = definitions.map(([id,name,slot])=>({id,name,slot}));
const options = {
  material:['wool','suiting','quilted','fur','knit','smooth','unknown'],
  fit:['slim','regular','relaxed','flared','wide','unknown'],
  length:['mini','knee','hip','thigh','ankle','unknown'],
  closure:['buttons','double-breasted','zip','none','unknown'],
  pattern:['solid','windowpane','diagonal-plaid','unknown']
};
const databaseFile = path.resolve(__dirname,'../../outputs/定姿试衣间/服装库.sqlite');
const hash = value => createHash('sha256').update(value).digest('hex');
const invalid = message => Object.assign(new Error(message),{status:422});
function normalize(input) {
  const family=families.find(f=>f.id===input?.family);
  if(!family||family.slot!==input.slot)throw invalid('请选择与上装或下装相符的版型。');
  if(typeof input.color!=='string'||!/^#[0-9a-f]{6}$/i.test(input.color))throw invalid('请确认六位衣料色号。');
  const details={family:family.id,color:input.color.toLowerCase()};
  for(const [key,allowed] of Object.entries(options)) {
    const value=input[key]??'unknown';
    if(!allowed.includes(value))throw invalid('无法识别的单品属性 '+key);
    details[key]=value;
  }
  const name=typeof input.name==='string'?input.name.trim():'';
  if(!name||name.length>80)throw invalid('单品名称需要 1 到 80 个字符。');
  if(!['review','confirmed'].includes(input.status))throw invalid('需要确认观察状态。');
  const evidence={};
  for(const key of ['observed','unknown','excluded']){
    const values=input[key]??[];
    if(!Array.isArray(values)||values.length>32||values.some(s=>typeof s!=='string'||s.length>400))throw invalid('观察记录格式有误。');
    evidence[key]=values;
  }
  return {name,slot:family.slot,status:input.status,...details,...evidence};
}

class Wardrobe {
  constructor(filename=databaseFile) {
    if(filename!==':memory:')fs.mkdirSync(path.dirname(filename),{recursive:true});
    this.db=new DatabaseSync(filename);
    this.db.exec(`PRAGMA busy_timeout=10000;
      PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS assets(
        asset_key TEXT PRIMARY KEY,digest TEXT NOT NULL,renderer TEXT NOT NULL,
        image BLOB NOT NULL,thumb BLOB NOT NULL,width INTEGER NOT NULL,height INTEGER NOT NULL,parallel_image BLOB
      );
      CREATE TABLE IF NOT EXISTS garments(
        id TEXT PRIMARY KEY,slot TEXT NOT NULL,source_hash TEXT NOT NULL,source_part TEXT NOT NULL,
        source_kind TEXT NOT NULL,look_no INTEGER,observation TEXT NOT NULL,
        asset_key TEXT NOT NULL REFERENCES assets(asset_key),updated_at TEXT NOT NULL,
        UNIQUE(source_hash,source_part,source_kind)
      );
      CREATE INDEX IF NOT EXISTS garments_asset ON garments(asset_key);`);
    this.pending=new Map();
  }
  close(){this.db.close();}
  list(kind){
    const rows=this.db.prepare('SELECT g.*,a.digest,a.width,a.height FROM garments g JOIN assets a USING(asset_key) WHERE g.source_kind=? ORDER BY COALESCE(look_no,0), id').all(kind);
    return rows.map(row=>this.toItem(row));
  }
  toItem(row) {
    const base='/api/wardrobe-v2/assets/'+row.asset_key;
    const observation=JSON.parse(row.observation);
    return {...observation,id:row.id,look:row.look_no,sourceHash:row.source_hash,sourcePart:row.source_part,
      sourceKind:row.source_kind,assetKey:row.asset_key,digest:row.digest,width:row.width,height:row.height,
      src:base+'.webp',thumb:base+'-thumb.webp',...(observation.family==='wide-pants'?{parallelSrc:base+'-parallel.webp'}:{})};
  }
  asset(key,variant='main') {
    const column=variant==='parallel'?'parallel_image':variant==='thumb'||variant===true?'thumb':'image';
    return this.db.prepare('SELECT '+column+' AS bytes FROM assets WHERE asset_key=?').get(key)?.bytes;
  }
  async ingest(input,src) {
    const started=performance.now();
    const item=normalize(input);
    if(!/^[a-f0-9]{64}$/.test(src?.hash)||!src.part||!['sample','upload'].includes(src.kind))throw invalid('缺少有效的照片来源。');
    const {renderGarment,rendererRevision,visualSource}=require('./render/index.cjs');
    const attributes={family:item.family,color:item.color};
    for(const key of Object.keys(options))attributes[key]=item[key];
    if(input.design&&typeof input.design==='object'&&!Array.isArray(input.design)) {
      const pairs=Object.entries(input.design).sort(([a],[b])=>a.localeCompare(b));
      if(pairs.length>20||pairs.some(([k,v])=>!/^[a-zA-Z][a-zA-Z0-9]{0,35}$/.test(k)||typeof v!=='string'||v.length>80))throw invalid('款式结构字段有误。');
      item.design=attributes.design=Object.fromEntries(pairs);
    }
    if(src.kind==='sample'&&input.designKey) {
      item.designKey=item.styleKey=attributes.designKey=attributes.styleKey=input.designKey;
    }
    const revision=rendererRevision(attributes),visual=visualSource(attributes);
    item.visualSource=visual;
    item.needsReview=item.status==='review';
    if(visual==='approved-direct-tryon')item.fingerLayer=false;
    const assetKey=hash(JSON.stringify(['F06-canonical-v2',revision,attributes,item.family==='wide-pants'?'crossed+parallel':'registered']));
    let cached=Boolean(this.db.prepare('SELECT 1 AS known FROM assets WHERE asset_key=?').get(assetKey));
    const id=src.kind==='sample'?src.id:'own-'+hash([src.hash,src.part].join('/')).slice(0,32);
    if(src.kind==='sample'&&!/^eight-0[1-8]-(top|bottom)$/.test(id))throw invalid('样本编号有误。');
    let renderMs=0,thumbnailMs=0,prepared;
    if(!cached) {
      let pending=this.pending.get(assetKey);
      if(!pending) {
        pending=(async()=>{
          const t=performance.now(),image=await renderGarment(attributes);
          const parallelImage=item.family==='wide-pants'?await renderGarment({...attributes,legPose:'parallel'}):null;
          if(parallelImage){
            const variant=await sharp(parallelImage).metadata();
            if(variant.width!==1080||variant.height!==1920||!variant.hasAlpha||hash(parallelImage)===hash(image))throw Error('阔腿裤未正确生成独立的直腿姿势图层。');
          }
          const renderTime=performance.now()-t,meta=await sharp(image).metadata();
          if(meta.format!=='webp'||!meta.hasAlpha||meta.width!==1080||meta.height!==1920)throw Error('模板图层尺寸或透明通道有误。');
          const thumb=await sharp(image).trim({background:'#00000000',threshold:5}).resize(176,176,{fit:'contain',background:'#00000000'}).webp({quality:86}).toBuffer();
          return {image,parallelImage,thumb,digest:hash(image),renderMs:renderTime,thumbnailMs:performance.now()-t-renderTime};
        })();
        this.pending.set(assetKey,pending);
      }
      try {prepared=await pending;renderMs=prepared.renderMs;thumbnailMs=prepared.thumbnailMs;}
      finally {if(this.pending.get(assetKey)===pending)this.pending.delete(assetKey);}
    }
    const provenance=src.kind==='sample'?{source:'codex-visual-review',sourceRegion:input.sourceRegion}:{source:'user-confirmed'};
    const dbStart=performance.now(),observation=JSON.stringify({...item,...provenance});
    this.db.exec('BEGIN IMMEDIATE');
    try {
      if(prepared)this.db.prepare('INSERT OR IGNORE INTO assets VALUES(?,?,?,?,?,?,?,?)').run(assetKey,prepared.digest,revision,prepared.image,prepared.thumb,1080,1920,prepared.parallelImage);
      this.db.prepare(`INSERT INTO garments(id,slot,source_hash,source_part,source_kind,look_no,observation,asset_key,updated_at)
        VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
        slot=excluded.slot,source_hash=excluded.source_hash,source_part=excluded.source_part,source_kind=excluded.source_kind,look_no=excluded.look_no,
        observation=excluded.observation,asset_key=excluded.asset_key,updated_at=excluded.updated_at
        WHERE garments.asset_key<>excluded.asset_key OR garments.observation<>excluded.observation OR garments.source_hash<>excluded.source_hash`).run(
        id,item.slot,src.hash,src.part,src.kind,src.look??null,observation,assetKey,new Date().toISOString());
      this.db.exec('COMMIT');
    }catch(error){this.db.exec('ROLLBACK');throw error;}
    const row=this.db.prepare('SELECT g.*,a.digest,a.width,a.height FROM garments g JOIN assets a USING(asset_key) WHERE id=?').get(id);
    return {item:this.toItem(row),cached,renderMs,thumbnailMs,dbMs:performance.now()-dbStart,elapsedMs:performance.now()-started};
  }
}
module.exports={Wardrobe,hash,normalize,families,options,databaseFile};
