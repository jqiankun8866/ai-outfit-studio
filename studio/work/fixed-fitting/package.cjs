const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const crypto = require('node:crypto');
const {definitions,canvas}=require('./fit.cjs');
const {buildCatalog}=require('../wardrobe-v2/catalog.cjs');
const {prepareMale}=require('../wardrobe-v2/poses/m03.cjs');
const root=path.resolve(__dirname,'../../outputs/定姿试衣间');
const assets=path.join(__dirname,'assets');
const read=(filename)=>fs.readFileSync(path.join(assets,filename));
const png=(data)=>'data:image/png;base64,'+data.toString('base64');
const digest=(bytes)=>crypto.createHash('sha256').update(bytes).digest('hex');
async function make(){
  fs.mkdirSync(root,{recursive:true});
  const base=read('base-white.png');
  const packageData={template:'F06-front-white-v1',canvas,base:png(base),arms:png(read('arms.png')),hands:png(read('hands.png')),
    items:definitions.map(({id,name,slot,color})=>{
      const bytes=read(id+'.png');
      return {id,name,slot,color,digest:digest(bytes),src:png(bytes),
        thumb:'data:image/webp;base64,'+read(id+'-thumb.webp').toString('base64')};
    })
  };
  packageData.stageSize={width:1080,height:1920};
  packageData.alternatePose=await prepareMale();
  packageData.referenceLook02=png(fs.readFileSync(path.join(root,'直接上身测试','02-同人台直接换装.png')));
  packageData.masterLook02=png(fs.readFileSync(path.join(__dirname,'../wardrobe-v2/render/masters/look02-cape.png')));
  const eight=await buildCatalog(root,packageData.template,packageData.stageSize);
  if(eight.items.some(item=>packageData.items.some(existing=>existing.id===item.id))) throw Error('Duplicate wardrobe identifier');
  packageData.items.push(...eight.items);
  packageData.eightLooks=eight.looks;
  const template=fs.readFileSync(path.join(__dirname,'ui.html'),'utf8');
  const photoHook='/*__PHOTO_LAYER_JS__*/';
  if(template.split('__FITTING_ASSET_DATA__').length!==2||template.split(photoHook).length!==2)throw Error('Missing or duplicate build hook');
  const photoLayer=fs.readFileSync(path.join(__dirname,'photo-layer.js'),'utf8');
  const html=template.replace(photoHook,()=>photoLayer).replace('__FITTING_ASSET_DATA__',()=>JSON.stringify(packageData).replace(/</g,'\\u003c'));
  fs.writeFileSync(path.join(root,'竖屏试衣间.html'),html);
  fs.copyFileSync(path.join(__dirname,'observe.mjs'),path.join(root,'observe.mjs'));
  fs.writeFileSync(path.join(root,'启动本机识别.cmd'),'@echo off\r\nnode "%~dp0observe.mjs" --open\r\nif errorlevel 1 pause\r\n');
  fs.writeFileSync(path.join(root,'纯白女模底图.png'),base);
  // A separate colorway demonstrates a real first-time catalog import using the public form.
  const {data,info}=await sharp(read('merlot.png')).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  for(let i=0;i<data.length;i+=4){
    if(!data[i+3])continue;
    const r=data[i],g=data[i+1],b=data[i+2],pigment=Math.max(0,r-(g+b)/2);
    data[i]=Math.round(r-pigment*.88);
    data[i+1]=Math.round(Math.min(255,g+pigment*.63));
    data[i+2]=Math.round(Math.min(255,b+pigment*.41));
  }
  await sharp(data,{raw:info}).png().toFile(path.join(root,'入库示例-松绿开衫.png'));
}
make().catch(e=>{console.error(e);process.exitCode=1;});
