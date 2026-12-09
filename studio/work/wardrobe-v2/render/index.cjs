const path=require('node:path');
const sharp=require(require.resolve('sharp',{paths:[__dirname,path.resolve(__dirname,'../../fashion-taxonomy')]}));
const {familyNames,profile}=require('./profiles.cjs');
const {surface}=require('./surface.cjs');
const {master,renderMaster}=require('./photo-master.cjs');
const RENDER_VERSION='garment-surface-f06-2.4';
const OUTPUT_WIDTH=1080,OUTPUT_HEIGHT=1920,SCALE=OUTPUT_WIDTH/405;

function construction(spec,p){
  const seam=(d,width=.62,opacity=.34)=>'<path d="'+d+'" fill="none" stroke="#141319" stroke-width="'+width+'" stroke-opacity="'+opacity+'" stroke-linecap="round"/>';
  const thread=(d,width=.36,opacity=.32)=>'<path d="'+d+'" fill="none" stroke="#e9dfcf" stroke-width="'+width+'" stroke-opacity="'+opacity+'" stroke-linecap="round"/>';
  const stitches=(d,opacity=.19)=>'<path d="'+d+'" fill="none" stroke="#e9e2d6" stroke-opacity="'+opacity+'" stroke-width=".37" stroke-dasharray=".82 1.05" stroke-linecap="round"/>';
  const f=spec.family,closed=spec.closure==='buttons'||spec.closure==='double-breasted',zip=spec.closure==='zip';
  let out='';
  if(p.isLower){
    const waist=f==='short-hem'?270:263;
    out+=seam('M163 '+(waist+9)+'Q203 '+(waist+16)+' 248 '+(waist+6),.78,.40);
    out+=stitches('M163 '+(waist+10)+'Q203 '+(waist+17)+' 248 '+(waist+7),.36);
    return out;
  }
  const lShoulder='M149 165Q155 173 157 186Q159 200 157 212',rShoulder='M258 156Q251 171 251 184Q252 197 255 205';
  if(f!=='cape'){
    out+=seam(lShoulder,.9)+seam(rShoulder,.9)+stitches(lShoulder)+stitches(rShoulder);
    out+=seam('M127 339Q138 343 151 342')+seam('M260 335Q274 337 284 332');
  }else{
    out+=seam('M146 240Q150 258 139 284Q131 304 128 323',1.1,.29)+thread('M145 240Q148 258 138 283Q131 302 127 322',.44,.27);
    out+=seam('M260 231Q257 251 262 277Q268 312 260 338',1.13,.32)+thread('M259 231Q256 251 261 278Q267 312 259 337',.47,.23);
  }
  const lapels=f==='lapel-coat'||f==='peplum-coat';
  let collarEdges=[];
  if(lapels) collarEdges=['M164 152L155 180L168 179L161 188Q184 210 201 239','M249 150L257 170L244 171L251 181Q226 210 202 242'];
  if(f==='collared-jacket') collarEdges=['M164 152L173 173Q185 167 202 156','M247 150L239 171Q229 161 207 155'];
  if(f==='stand-jacket'||f==='puffer'&&(spec.designKey||spec.styleKey)!=='look06-puffer')collarEdges=['M186 147Q197 154 205 155Q215 153 224 145'];
  for(const edge of collarEdges)out+=seam(edge,1.45,.41)+thread(edge,.42,.32);
  const y0=lapels?237:155;
  const pair=spec.design?.buttonLayout==='horizontal-pair'||(spec.designKey||spec.styleKey)==='look02-cape';
  if(f==='puffer'&&(spec.designKey||spec.styleKey)==='look03-puffer'&&!zip&&!closed){
    out+=seam('M205 153Q206 210 205 252Q203 298 204 '+(p.hem-1),1.4,.47)+thread('M206 153Q207 212 206 252Q204 297 205 '+(p.hem-2),.57,.18);
  }
  if(closed&&pair){
    for(const x of [190,221])out+='<g transform="translate('+x+' 236)"><ellipse cx=".65" cy="1" rx="2.6" ry="2.8" fill="#584c3d" opacity=".48"/><circle r="2.47" fill="#c8b596" stroke="#927f65" stroke-width=".4"/><circle cx="-.47" cy="-.35" r=".38" fill="#88775e"/><circle cx=".49" cy=".42" r=".35" fill="#736652"/><path d="M-1.5-1.4Q-.54-2.1 .8-1.7" stroke="#f0dcc1" stroke-width=".47" fill="none"/></g>';
  }else if(closed||zip){
    const off=spec.closure==='double-breasted'?15:1;
    const opening='M'+(205+off)+' '+y0+'Q'+(203+off)+' 257 '+(206+off)+' '+(p.hem-1);
    out+=seam(opening,zip?2.1:1.05,.54)+stitches(opening,.38);
    if(zip){
      out+='<path d="'+opening+'" fill="none" stroke="#b9b6a9" stroke-opacity=".70" stroke-width=".76" stroke-dasharray=".8 .68"/>';
      out+='<rect x="205.2" y="'+(y0+4)+'" width="2" height="5.6" rx=".55" fill="#9e9b91" stroke="#333337" stroke-width=".52"/>';
    }
    if(closed){
      const positions=spec.closure==='double-breasted'?[190,221]:[206];
      const start=lapels?235:y0+23,spacing=Math.min(43,(p.hem-start-12)/2);
      const button=(x,y)=>'<g transform="translate('+x+' '+y+')"><ellipse cx=".65" cy="1" rx="3.02" ry="3.49" fill="#0e0c0e" opacity=".49"/><ellipse rx="2.67" ry="2.95" fill="url(#horn)" stroke="#2b2724" stroke-width=".48"/><ellipse cx="-.35" cy="-.45" rx="1.85" ry="2.12" fill="none" stroke="#d6c7af" stroke-opacity=".35" stroke-width=".38"/><g fill="#292322"><circle cx="-.57" cy="-.36" r=".33"/><circle cx=".55" cy=".39" r=".33"/></g><path d="M-.52-.30L.48.35" stroke="#c3b8a5" stroke-width=".27"/></g>';
      out+='<defs><radialGradient id="horn" cx=".31" cy=".24" r=".87"><stop stop-color="#8d8274"/><stop offset=".26" stop-color="#5b5149"/><stop offset=".64" stop-color="#383332"/><stop offset="1" stop-color="#242223"/></radialGradient></defs>';
      for(let n=0;n<3;n++)for(const x of positions)out+=button(x,start+spacing*n);
    }
  }
  return out;
}
async function renderGarment(spec) {
  if(!spec||!familyNames.includes(spec.family))throw Error('Unsupported garment family: '+spec?.family);
  if(!/^#[0-9a-f]{6}$/i.test(spec.color||''))throw Error('Garment color must be #rrggbb');
  const p=profile(spec),photo=master(spec);
  if(photo)return renderMaster(photo,spec,p);
  const [x,y,w,h]=p.crop;
  const left=Math.floor(x*SCALE),top=Math.floor(y*SCALE);
  const width=Math.ceil((x+w)*SCALE)-left,height=Math.ceil((y+h)*SCALE)-top;
  const svg=body=>Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="'+[left/SCALE,top/SCALE,width/SCALE,height/SCALE].join(' ')+'">'+body+'</svg>');
  const raw=await sharp(svg(p.mask)).ensureAlpha().raw().toBuffer();
  const paint=surface(spec,p);
  for(let iy=0;iy<height;iy++){
    const py=(top+iy+.5)/SCALE;
    for(let ix=0;ix<width;ix++){
      const i=(iy*width+ix)*4;
      if(!raw[i+3])continue;
      const id=Math.max(1,Math.round(raw[i]/20));
      paint(raw,i,(left+ix+.5)/SCALE,py,id);
    }
  }
  const details=construction(spec,p);
  // Clip threadwork to the projected garment, including partially covered edge pixels.
  const trim=details?await sharp(svg(details)).composite([{input:svg(p.mask),blend:'dest-in'}]).png().toBuffer():null;
  const item=sharp(raw,{raw:{width,height,channels:4}});
  if(trim)item.composite([{input:trim}]);
  const rendered=await item.png().toBuffer();
  return sharp({create:{width:OUTPUT_WIDTH,height:OUTPUT_HEIGHT,channels:4,background:'#00000000'}})
    .composite([{input:rendered,left,top}]).webp({lossless:true,effort:2}).toBuffer();
}
const visualSource=spec=>master(spec)?'generated-master':'procedural';
const rendererRevision=spec=>{const entry=master(spec);return RENDER_VERSION+':'+(entry?'master-fit-v2-'+entry.sha:'procedural');};
module.exports={RENDER_VERSION,renderGarment,visualSource,rendererRevision};
