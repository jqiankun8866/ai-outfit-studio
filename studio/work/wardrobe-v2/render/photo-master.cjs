const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const sharp=require(require.resolve('sharp',{paths:[__dirname,path.resolve(__dirname,'../../fashion-taxonomy')]}));
const SCALE=1080/405;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const sources=new Map();
const families={'look02-cape':'cape','look03-puffer':'puffer','look06-puffer':'puffer','look07-skirt':'pleated-skirt'};
function masterKey(spec) {
  const key=spec.designKey||spec.styleKey;
  if(!Object.hasOwn(families,key)||families[key]!==spec.family)return null;
  if(key==='look07-skirt'&&(spec.pattern!=='windowpane'||spec.length!=='knee'))return null;
  return key;
}
function master(spec) {
  const key=masterKey(spec);
  if(!key)return null;
  const folder=path.join(__dirname,'masters'),file=path.join(folder,key+'.png'),guidance=path.join(folder,key+'.json');
  const stat=fs.statSync(file,{throwIfNoEntry:false});if(!stat)return null;
  const guideStat=fs.statSync(guidance,{throwIfNoEntry:false});
  const revision=[stat.size,stat.mtimeMs,guideStat?.size??0,guideStat?.mtimeMs??0].join('/');
  let entry=sources.get(key);
  if(entry?.revision===revision)return entry;
  const bytes=fs.readFileSync(file),guideBytes=guideStat?fs.readFileSync(guidance):Buffer.alloc(0);
  const sha=crypto.createHash('sha256').update(bytes).update(guideBytes).digest('hex');
  entry={key,revision,sha,bytes,guide:guideStat?JSON.parse(guideBytes):{},decoded:null};
  sources.set(key,entry);
  return entry;
}
async function decode(entry){
  if(entry.decoded)return entry.decoded;
  const {data,info}=await sharp(entry.bytes).rotate().ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {width,height}=info;let x0=width,y0=height,x1=-1,y1=-1,transparent=0;
  // Ignore extremely faint fringe in estimating the fit box. Preserve it in the texture itself.
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const a=data[(y*width+x)*4+3];
    if(a<16)transparent++;
    if(a<160)continue;
    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
  }
  if(x1-x0<100||y1-y0<100||transparent<width*height*.08)throw Error('Photo master '+entry.key+' requires an isolated alpha channel and a garment of at least 100 × 100 pixels.');
  const channels=[[],[],[]];
  for(let y=y0;y<=y1;y+=6)for(let x=x0;x<=x1;x+=6){
    const i=(y*width+x)*4;if(data[i+3]<235)continue;
    for(let c=0;c<3;c++)channels[c].push(data[i+c]);
  }
  const anchor=channels.map(values=>values.sort((a,b)=>a-b)[Math.floor(values.length*.54)]);
  const box=[x0,y0,x1,y1];
  let landmarks;
  if(families[entry.key]==='cape')landmarks=capeLandmarks(data,width,box);
  entry.decoded={data,width,height,box,anchor,landmarks};
  return entry.decoded;
}
function capeLandmarks(data,width,box){
  const [x0,y0,x1,y1]=box,w=x1-x0,h=y1-y0;
  const xy=(u,v)=>4*(Math.round(y0+h*v)*width+Math.round(x0+w*u));
  // At the shoulder row the outer alpha contour is stable even on patterned cloth.
  let shoulderL=1,shoulderR=0;
  for(let n=0;n<250;n++){
    const u=n/249;
    if(data[xy(u,.165)+3]<160)continue;
    shoulderL=Math.min(u,shoulderL);shoulderR=Math.max(u,shoulderR);
  }
  function cuff(low,high){
    let best={u:(low+high)/2,v:.813,score:-Infinity};
    for(let vv=75;vv<89;vv++)for(let uu=Math.round(low*100);uu<=high*100;uu++){
      const u=uu/100,v=vv/100;
      let score=0,valid=0;
      for(let k=-4;k<=4;k++){
        const i=xy(u+k*.009,v-.006),j=xy(u+k*.009,v+.007);
        if(data[i+3]<128||data[j+3]<128)continue;
        score+=Math.max(0,data[i]-data[j]);valid++;
      }
      if(valid===9&&score>best.score)best={u,v,score};
    }
    return best;
  }
  const cuffL=cuff(.14,.28),cuffR=cuff(.59,.77);
  return {shoulderL,shoulderR,cuffL,cuffR};
}
// These coordinates describe a garment family on a pose. Each vertex is expressed
// as [source u, source v, destination x, destination y]. Texture sampling always
// carries source alpha, so a neckline or a gap between sleeve and body stays open.
function mesh(entry,p,img){
  if(entry.guide.mesh)return entry.guide.mesh;
  if(families[entry.key]==='pleated-skirt'){
    return [
      [[0,0,122,264],[.5,0,205,264],[1,0,288,264]],
      [[0,.21,124,308],[.5,.21,205,309],[1,.21,286,308]],
      [[0,1,125,p.hem],[.5,1,205,p.hem+2],[1,1,283,p.hem-2]]
    ];
  }
  if(families[entry.key]==='cape'){
    const {shoulderL,shoulderR,cuffL,cuffR}=img.landmarks;
    const xTop=[0,shoulderL,(shoulderL+.5)/2,.5,(shoulderR+.5)/2,shoulderR,1];
    const xWrist=[0,cuffL.u,(cuffL.u+.5)/2,.5,(cuffR.u+.5)/2,cuffR.u,1];
    const line=(xs,vs,dx,dy)=>xs.map((x,i)=>[x,Array.isArray(vs)?vs[i]:vs,dx[i],dy[i]]);
    const cuffY=(cuffL.v+cuffR.v)*.5;
    return [
      line(xTop,0,[108,142,175,204,238,269,302],[130,130,133,132,132,128,128]),
      line(xTop,.165,[107,141,172,204,239,269,304],[163,160,156,160,154,155,157]),
      line(xWrist,.54,[108,145,177,205,240,267,302],[263,261,266,268,264,254,259]),
      line(xWrist,[cuffY,cuffL.v,cuffY,cuffY,cuffY,cuffR.v,cuffY],[106,141,177,205,237,269,305],[346,349,351,353,348,341,343]),
      line(xWrist,1,[104,136,173,205,242,273,306],[p.hem,p.hem,p.hem+1,p.hem+2,p.hem,p.hem-2,p.hem-2])
    ];
  }
  const xs=[0,.16,.33,.50,.67,.84,1];
  const destXS=[
    [120,142,171,205,238,265,287],[120,142,172,205,239,266,288],
    [123,144,168,205,241,267,288],[124,146,167,205,243,268,289]
  ];
  const sy=[0,.16,.54,1];
  const dy=[[138,135,134,133,131,131,132],[169,165,160,160,159,158,160],
      [247,241,241,241,239,239,241],[350,350,p.hem,p.hem,p.hem,344,343]];
  return sy.map((v,r)=>xs.map((u,c)=>[u,v,destXS[r][c],dy[r][c]]));
}
function drawTriangle(out,scene,img,a,b,c,tint){
  const [ox,oy,width,height]=scene,[ix,iy,jx,jy]=img.box;
  const x1=a[2],x2=b[2],x3=c[2],y1=a[3],y2=b[3],y3=c[3];
  const det=(y2-y3)*(x1-x3)+(x3-x2)*(y1-y3);
  if(Math.abs(det)<1e-5)return;
  const xMin=clamp(Math.floor(Math.min(x1,x2,x3)*SCALE)-ox,0,width-1);
  const xMax=clamp(Math.ceil(Math.max(x1,x2,x3)*SCALE)-ox,0,width-1);
  const yMin=clamp(Math.floor(Math.min(y1,y2,y3)*SCALE)-oy,0,height-1);
  const yMax=clamp(Math.ceil(Math.max(y1,y2,y3)*SCALE)-oy,0,height-1);
  const d=img.data,stride=img.width;
  for(let y=yMin;y<=yMax;y++)for(let x=xMin;x<=xMax;x++){
    const dx=(ox+x+.5)/SCALE-x3,dy=(oy+y+.5)/SCALE-y3;
    const l1=((y2-y3)*dx+(x3-x2)*dy)/det,l2=((y3-y1)*dx+(x1-x3)*dy)/det,l3=1-l1-l2;
    if(Math.min(l1,l2,l3)<-1e-8)continue;
    const sx=clamp(ix+(jx-ix)*(l1*a[0]+l2*b[0]+l3*c[0]),0,stride-1.001);
    const sy=clamp(iy+(jy-iy)*(l1*a[1]+l2*b[1]+l3*c[1]),0,img.height-1.001);
    const xx=Math.floor(sx),yy=Math.floor(sy),fx=sx-xx,fy=sy-yy;
    const index=4*(yy*stride+xx),down=4*stride;
    const wa=(1-fx)*(1-fy)*d[index+3],wb=fx*(1-fy)*d[index+7],
      wc=(1-fx)*fy*d[index+down+3],wd=fx*fy*d[index+down+7],alpha=wa+wb+wc+wd;
    if(alpha<1)continue;
    const dest=4*(y*width+x);
    let garmentAlpha=alpha;
    if(img.landmarks){
      // A ghost-form's rear collar belongs behind the mannequin's neck. Keep
      // the front fur roll and remove the narrow back-neck interior on F06.
      const u=(sx-ix)/(jx-ix),v=(sy-iy)/(jy-iy);
      if(v<.173){
        const half=.083*Math.pow(1-v/.173,.73);
        const protectedNeck=clamp((half-Math.abs(u-.499))/.012,0,1);
        const interior=v<.041?1:clamp((202-d[index])/27,0,1);
        garmentAlpha*=1-protectedNeck*interior;
      }
    }
    out[dest+3]=Math.round(garmentAlpha);
    for(let ch=0;ch<3;ch++){
      const rgb=(wa*d[index+ch]+wb*d[index+4+ch]+wc*d[index+down+ch]+wd*d[index+down+4+ch])/alpha;
      // Exposure compensation tapers towards highlights, preserving yarns and
      // the prominence of light hardware. Hue differences of a plaid are retained.
      const strength=Math.sin(Math.PI*Math.pow(rgb/255,.68));
      out[dest+ch]=clamp(Math.round(rgb+tint[ch]*strength),0,255);
    }
  }
}
async function renderMaster(entry,spec,p){
  const img=await decode(entry),grid=mesh(entry,p,img);
  const target=spec.color.match(/[0-9a-f]{2}/ig).map(h=>parseInt(h,16));
  const tint=target.map((value,ch)=>clamp((value-img.anchor[ch])*1.25,-78,78));
  const vertices=grid.flat();
  const ox=Math.max(0,Math.floor(Math.min(...vertices.map(v=>v[2]))*SCALE)-1);
  const oy=Math.max(0,Math.floor(Math.min(...vertices.map(v=>v[3]))*SCALE)-1);
  const w=Math.min(1080-ox,Math.ceil(Math.max(...vertices.map(v=>v[2]))*SCALE)-ox+2);
  const h=Math.min(1920-oy,Math.ceil(Math.max(...vertices.map(v=>v[3]))*SCALE)-oy+2);
  const out=Buffer.alloc(w*h*4),scene=[ox,oy,w,h];
  for(let row=1;row<grid.length;row++)for(let col=1;col<grid[row].length;col++){
    const tl=grid[row-1][col-1],tr=grid[row-1][col],bl=grid[row][col-1],br=grid[row][col];
    drawTriangle(out,scene,img,tl,tr,br,tint);drawTriangle(out,scene,img,tl,br,bl,tint);
  }
  return sharp(out,{raw:{width:w,height:h,channels:4}}).extend({left:ox,top:oy,right:1080-ox-w,bottom:1920-oy-h,background:'#00000000'}).webp({lossless:true,effort:2}).toBuffer();
}
async function autoRegistration(spec){
  const entry=master(spec);if(!entry)return null;
  const img=await decode(entry);
  return {box:img.box,landmarks:img.landmarks??null,method:'alpha shoulder row, sleeve cuff edge gradients, preset F06 registration'};
}
module.exports={masterKey,master,renderMaster,autoRegistration};
