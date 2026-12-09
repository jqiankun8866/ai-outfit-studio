import http from 'node:http';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);

const variants=['cardigan','long-top','light-jacket','pleated-skirt'];
const closures=['buttons','zip','none','unknown'];
const fields=['variant','color','closure','hem','sleeves','pattern'];
const schema={
  type:'object',additionalProperties:false,required:['variant','color','closure','uncertain'],
  properties:{
    variant:{enum:[...variants,null]},
    color:{anyOf:[{type:'string',pattern:'^#[0-9A-Fa-f]{6}$'},{type:'null'}]},
    closure:{type:'string',enum:closures},
    uncertain:{type:'array',items:{type:'string',enum:fields}}
  }
};
const prompt=[
  '你在为固定正面无脸人台的近似试穿做照片观察。只报告照片中能辨认的一件主体衣服。',
  'variant 可选：cardigan=V领短袖针织版型，long-top=圆领长袖上衣，light-jacket=圆领长袖薄外搭，pleated-skirt=百褶半裙。',
  '若类别不清、没有衣服、多件无明确主体、或可见版型不支持（例如裤子、羽绒服、长风衣），填 null，不要为了有答案而硬配。',
  'color 是衣服主色（避免背景、肤色、纽扣、高光），单靠场景猜不出就填 null。',
  'closure 只观察衣服门襟。看见纽扣填 buttons，看见拉链填 zip。能看清完整正面且无可见开合件才填 none；被挡、太糊、细节不够、拉链纽扣同时存在难以概括时填 unknown。',
  'uncertain 只列不清楚的字段。下摆、袖长、图案、颜色或门襟被裁掉或模糊，应标为未知。纽扣的精确数量不在本任务内。',
  '仅按照提供的 JSON schema 输出。'
].join('\n');
const fail=(status,message)=>Object.assign(new Error(message),{status});

function normalize(value){
  if(!value||typeof value!=='object')throw fail(502,'视觉模型返回的特征无法读取，可以手动选择。');
  let {variant,color,closure,uncertain}=value;
  if(!variants.includes(variant))variant=null;
  if(typeof color!=='string'||!/^#[\da-f]{6}$/i.test(color))color=null;
  if(!closures.includes(closure))closure='unknown';
  const missing=new Set(Array.isArray(uncertain)?uncertain.filter(k=>fields.includes(k)):[]);
  if(!variant)missing.add('variant');if(!color)missing.add('color');if(closure==='unknown')missing.add('closure');
  return {variant,color:color?.toUpperCase()||null,closure,uncertain:[...missing]};
}

export function createObserver({fetchImpl=fetch,model=process.env.FITTING_VISION_MODEL||'qwen3-vl:4b'}={}){
  const recent=new Map(), pending=new Map();
  const localModel=/^[\w./:-]+$/.test(model)&&!/cloud/i.test(model);
  async function observe(input){
    const text=input?.image;
    if(typeof text!=='string'||text.length>2_800_000)throw fail(400,'请选择一张缩小后的服装照片。');
    const match=/^data:image\/jpeg;base64,([A-Za-z0-9+/]+=*)$/.exec(text);
    if(!match||!Buffer.from(match[1].slice(0,8),'base64').subarray(0,3).equals(Buffer.from([255,216,255])))throw fail(400,'识别入口需要 JPEG 预览。');
    if(!localModel)throw fail(503,'请选择已安装在本机的视觉模型。');
    const key=createHash('sha256').update(model).update(text).digest('hex');
    if(recent.has(key))return recent.get(key);
    if(pending.has(key))return pending.get(key);
    const task=(async()=>{
      let result;
      try{
        result=await fetchImpl('http://127.0.0.1:11434/api/chat',{
          method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(120000),
          body:JSON.stringify({model,stream:false,format:schema,options:{temperature:0},messages:[
            {role:'system',content:prompt},{role:'user',content:'观察主件衣服并返回特征。',images:[match[1]]}
          ]})
        });
      }catch{
        throw fail(503,'本机视觉模型未连接或响应超时。可手选款式、颜色和门襟继续。');
      }
      if(!result.ok)throw fail(503,'请确认 Ollama 已启动并已安装 '+model+'，也可以手选特征。');
      let observation;
      try{observation=normalize(JSON.parse((await result.json()).message.content));}
      catch{throw fail(502,'模型返回的识别结果不完整，请手选特征。');}
      if(recent.size>=64)recent.delete(recent.keys().next().value);
      recent.set(key,observation);
      return observation;
    })();
    pending.set(key,task);
    try{return await task;}finally{pending.delete(key);}
  }
  observe.capability=async()=>{
    if(!localModel)return {status:'invalid_model',message:'请配置本地视觉模型，也可手动选择属性。'};
    try{
      const response=await fetchImpl('http://127.0.0.1:11434/api/show',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model}),
        signal:AbortSignal.timeout(2500),redirect:'error'
      });
      if(response.status===404)return {status:'model_missing',message:'本机尚未安装 '+model+'，可手动选择属性。'};
      if(!response.ok)throw Error('metadata unavailable');
      const info=await response.json();
      if(!Array.isArray(info.capabilities))return {status:'unknown',message:'本机模型的读图能力尚未确认，可手动选择属性。'};
      if(info.remote_model||info.remote_host||!info.capabilities.includes('vision'))return {status:'unsupported',message:'请选用支持读图的本地模型，也可手动选择属性。'};
      return {status:'ready'};
    }catch{return {status:'unavailable',message:'暂时连接不到本机 Ollama，可手动选择属性。'};}
  };
  return observe;
}

export function createStudio(htmlPath,observer=createObserver(),wardrobeOptions={}){
  const pageRoute='/'+path.basename(htmlPath instanceof URL?fileURLToPath(htmlPath):htmlPath);
  let wardrobe;
  const server=http.createServer(async(req,res)=>{
    const reply=(status,type,body)=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store'});res.end(body);};
    try{
      const host=req.headers.host;
      if(!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host||''))throw fail(403,'仅支持本机访问。');
      let route;
      try{route=decodeURIComponent(req.url.split('?')[0]);}catch{throw fail(400,'请求地址无效。');}
      if(req.method==='GET'&&(route==='/'||route===pageRoute)){reply(200,'text/html; charset=utf-8',await readFile(htmlPath));return;}
      if(req.method==='GET'&&route==='/favicon.ico'){reply(204,'image/x-icon','');return;}
      if(route==='/api/wardrobe-v2'||route.startsWith('/api/wardrobe-v2/')){
        if(!wardrobe){
          const dir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../work/wardrobe-v2');
          try{wardrobe=require(path.join(dir,'http.cjs')).wardrobeRoutes(wardrobeOptions.filename);}
          catch{throw fail(503,'本机衣库组件未安装，可直接试穿已内置的搭配。');}
        }
        await wardrobe(req,route,reply);return;
      }
      if(req.method==='GET'&&route==='/api/fitting-capabilities'){
        if(req.headers.origin&&req.headers.origin!=='http://'+host)throw fail(403,'请从本机试衣间检查识别服务。');
        const vision=observer.capability?await observer.capability():{status:'unknown',message:'本机识别能力尚未确认，可手动选择属性。'};
        reply(200,'application/json; charset=utf-8',JSON.stringify({service:'yixu-fixed-fitting',version:1,vision}));return;
      }
      if(req.method!=='POST'||route!=='/api/garment-observation')throw fail(404,'入口不存在。');
      if((req.headers.origin&&req.headers.origin!=='http://'+host)||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw fail(403,'请从本机试衣间提交照片。');
      const chunks=[];let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>3_000_000)throw fail(413,'请缩小照片后重试。');chunks.push(chunk);}
      let data;try{data=JSON.parse(Buffer.concat(chunks).toString());}catch{throw fail(400,'无法读取照片请求。');}
      reply(200,'application/json; charset=utf-8',JSON.stringify(await observer(data)));
    }catch(error){reply(error.status||500,'application/json; charset=utf-8',JSON.stringify({error:error.status?error.message:'无法打开试衣间文件或处理这张照片。'}));}
  });
  server.on('close',()=>wardrobe?.close());
  return server;
}

export async function isRunningStudio(url,fetchImpl=fetch){
  try{
    const res=await fetchImpl(new URL('/api/fitting-capabilities',url),{redirect:'error',signal:AbortSignal.timeout(4000)});
    if(!res.ok||!/^application\/json\b/i.test(res.headers.get('content-type')||''))return false;
    const body=await res.json();
    return body?.service==='yixu-fixed-fitting'&&body.version===1&&typeof body.vision?.status==='string';
  }catch{return false;}
}

function openPage(url){
  if(process.platform!=='win32')return;
  const child=spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{detached:true,stdio:'ignore',windowsHide:true});
  child.on('error',()=>console.log('请在浏览器打开 '+url));child.unref();
}

if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const htmlPath=path.join(path.dirname(fileURLToPath(import.meta.url)),'竖屏试衣间.html');
  const server=createStudio(htmlPath);
  const port=4186;
  const url='http://127.0.0.1:'+port+'/';
  const wantOpen=process.argv.includes('--open');
  server.on('error',async error=>{
    if(error.code==='EADDRINUSE'&&wantOpen&&await isRunningStudio(url)){
      console.log('现有试衣间 '+url);openPage(url);return;
    }
    console.error(error.code==='EADDRINUSE'?'试衣间端口 4186 正被占用。':error.message);process.exitCode=1;
  });
  server.listen(port,'127.0.0.1',()=>{
    console.log('试衣间 '+url+'   关闭本窗口可停止服务。');
    if(wantOpen)openPage(url);
  });
}
