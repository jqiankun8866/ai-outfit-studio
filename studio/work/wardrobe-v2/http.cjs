const {Wardrobe,hash,families,options}=require('./store.cjs');
const path=require('node:path');
const sharp=require(require.resolve('sharp',{paths:[__dirname,path.resolve(__dirname,'../fashion-taxonomy')]}));
const fail=(status,message)=>Object.assign(new Error(message),{status});
function decodeImage(url){
  if(typeof url!=='string'||url.length>14_000_100)throw fail(413,'请选择 10 MB 以内的照片。');
  const match=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/i.exec(url);
  if(!match)throw fail(422,'请选择 JPEG、PNG 或 WebP 照片。');
  const bytes=Buffer.from(match[2],'base64');
  if(!bytes.length||bytes.length>10*1024*1024)throw fail(413,'请选择 10 MB 以内的照片。');
  return bytes;
}
async function readBody(req) {
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw fail(415,'请使用 JSON 提交衣物。');
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;if(size>14_010_000)throw fail(413,'请选择 10 MB 以内的照片。');chunks.push(chunk);}
  try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw fail(400,'衣物请求格式有误。');}
}
function wardrobeRoutes(filename) {
  let db;
  const get=()=>db??=new Wardrobe(filename);
  const handler=async(req,route,reply)=>{
    if(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)throw fail(403,'请从本机试衣间操作。');
    const json=data=>reply(200,'application/json; charset=utf-8',JSON.stringify(data));
    if(req.method==='GET') {
      if(route==='/api/wardrobe-v2'){json({version:2,families,options,items:get().list('upload')});return;}
      const match=/^\/api\/wardrobe-v2\/assets\/([a-f0-9]{64})(?:-(thumb|parallel))?\.webp$/.exec(route);
      if(match){
        const bytes=get().asset(match[1],match[2]);
        if(!bytes)throw fail(404,'衣物图层不存在。');
        reply(200,'image/webp',Buffer.from(bytes));return;
      }
    }
    if(req.method==='POST'&&(route==='/api/wardrobe-v2'||route==='/api/wardrobe-v2/observe')){
      const body=await readBody(req),bytes=decodeImage(body?.image);
      try{const m=await sharp(bytes,{limitInputPixels:50000000}).metadata();if(!['jpeg','png','webp'].includes(m.format))throw Error();}catch{throw fail(422,'照片无法解码或尺寸超出限制。');}
      if(route.endsWith('/observe')){
        if(!['top','bottom'].includes(body.slot))throw fail(422,'请选择上装或下装。');
        const {observeImage}=require('./observe/model.cjs');
        try{json(await observeImage({image:bytes,slot:body.slot}));}catch(e){throw fail(e.status===422?422:503,e.message||'本机视觉模型不可用，可手动录入。');}
        return;
      }
      const sourceHash=hash(bytes);
      if(body.sourceHash&&body.sourceHash.toLowerCase()!==sourceHash)throw fail(422,'照片与提交的指纹不一致。');
      const record=await get().ingest(body.observation,{hash:sourceHash,part:body.observation?.slot,kind:'upload'});
      json(record);return;
    }
    throw fail(404,'入口不存在。');
  };
  handler.close=()=>db?.close();
  return handler;
}
module.exports={wardrobeRoutes};
