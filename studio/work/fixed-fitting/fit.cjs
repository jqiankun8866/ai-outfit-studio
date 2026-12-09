// Register the original garment pixels to one photographed pose, once at catalog-build time.
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const assetDir = path.join(__dirname,'assets');
const inputDir = path.join(__dirname,'sources');
const canvas = {width:405,height:720};
const sampleWidth = 684;
const scale = 2;
const definitions = [
  {
    id:'merlot', name:'酒红罗纹开衫', slot:'top', file:'wine.png', color:'#692c39',
    // Coordinates in a 342px-wide reference; inner collar back must be hidden by the neck.
    neckline:[[0,-10],[342,-10],[342,0],[214,0],[213,13],[208,35],[198,63],[185,92],[171,122],[156,94],[145,68],[135,41],[128,14],[125,0],[0,0]],
    xs:[0,48,90,126,171,213,247,295,342],
    rows:[
      [0,[129,146,169,184,203,223,240,261,278],[157,151,145,140,140,137,139,145,152]],
      [65,[130,145,164,182,203,225,244,262,281],[189,185,181,177,177,175,177,180,183]],
      [170,[136,152,165,182,204,226,249,267,280],[226,225,226,219,217,218,222,220,219]],
      [235,[127,144,166,182,205,228,250,269,283],[249,248,248,247,246,245,244,243,242]],
      [300,[127,146,166,184,205,229,249,268,284],[278,277,276,277,276,275,274,273,272]],
      [359,[125,148,166,184,205,230,251,269,287],[306,305,304,305,305,304,302,301,300]]
    ]
  },
  {
    id:'mariniere',name:'海军条纹棉衫',slot:'top',file:'ivory.png',color:'#d9d1ba',
    neckline:[[0,-10],[342,-10],[342,0],[242,0],[237,8],[228,12],[207,16],[171,18],[141,17],[116,13],[104,8],[100,0],[0,0]],
    xs:[0,50,79,103,171,239,263,292,342],
    rows:[
      [0,[127,143,151,173,203,233,255,265,284],[160,156,151,148,146,143,145,147,155]],
      [55,[126,139,151,165,204,245,256,268,284],[195,192,190,185,184,182,183,187,191]],
      [105,[124,138,149,164,204,247,259,271,286],[227,221,220,215,215,213,215,216,219]],
      [170,[123,136,155,167,205,249,257,269,286],[267,261,249,245,246,244,247,254,259]],
      [235,[122,143,156,166,205,246,259,271,288],[308,299,281,278,278,276,279,293,301]],
      [282,[123,147,152,163,205,251,260,263,285],[336,329,312,310,311,309,308,324,329]],
      [317,[126,149,153,165,205,248,258,262,284],[349,349,333,326,326,324,327,341,342]]
    ]
  },
  {
    id:'pleat',name:'炭灰百褶半裙',slot:'bottom',file:'skirt.png',color:'#505159',
    xs:[0,85,171,255,342],
    rows:[[0,.81,204,280],[55,.79,206,317],[145,.74,207,375],[252,.66,207,447],[340,.63,207,506],[411,.61,206,551]]
      .map(([y,s,c,dy])=>[y,[0,85,171,255,342].map(x=>c+(x-171)*s),[dy+1.5,dy+1,dy,dy-1,dy-1.5]])
  }
];
// Register asymmetric shoulders, and keep a separate lane for each sleeve at the armpit.
// Closer to the wrist the unconnected sleeve and torso have different vertical lengths.
for(const item of definitions.filter(i=>i.slot==='top')){
  for(const [sy,xs,ys] of item.rows){
    const upper=Math.max(0,1-sy/130);
    item.xs.forEach((sx,i)=>{
      const shoulder=Math.min(1,Math.max(0,(sx-215)/42));
      xs[i]+=6.5*shoulder*upper;
      ys[i]-=13*shoulder*upper;
    });
  }
}
const stripe=definitions.find(i=>i.id==='mariniere');
for(const [sy,xs,ys] of stripe.rows){
  const spread=sy>=100?1:0;
  const armLeftY=spread?ys[1]:.5*(ys[1]+ys[2]);
  const armRightY=spread?ys[7]:.5*(ys[6]+ys[7]);
  const newLeftX=xs[1]+.52*(xs[2]-xs[1]),newRightX=xs[6]+.5*(xs[7]-xs[6]);
  xs.splice(7,0,newRightX);ys.splice(7,0,armRightY);
  xs.splice(2,0,newLeftX);ys.splice(2,0,armLeftY);
  if(spread){ys[0]=ys[1]+2;ys[10]=ys[9]+2;}
}
stripe.xs.splice(7,0,277);stripe.xs.splice(2,0,65);
function contains(x,y,points){
  let inside=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const [ax,ay]=points[i],[bx,by]=points[j];
    if((ay>y)!==(by>y) && x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;
  }return inside;
}
// Only keep the connected textile region. Discard stray matte speckles outside the clothing.
function textileAlpha(data,w,h,neckline){
  const count=w*h, queue=new Int32Array(count),labels=new Int32Array(count);
  let biggest=0,best=0,label=0;
  for(let p=0;p<count;p++){
    const a=p*4+3;
    if(neckline && contains((p%w+.5)/2,(Math.floor(p/w)+.5)/2,neckline))data[a]=0;
  }
  for(let p=0;p<count;p++){
    if(labels[p]||data[4*p+3]<100)continue;
    let n=1,head=0;queue[0]=p;labels[p]=++label;
    while(head<n){
      const v=queue[head++],x=v%w;
      for(const k of [x>0?v-1:-1,x<w-1?v+1:-1,v-w,v+w]){
        if(k>=0&&k<count&&!labels[k]&&data[4*k+3]>=100){labels[k]=label;queue[n++]=k;}
      }
    }
    if(n>biggest){biggest=n;best=label;}
  }
  for(let p=0;p<count;p++){const a=4*p+3;if(labels[p]!==best)data[a]=0;else if(data[a]>235)data[a]=255;}
}
function triangle(vertices,source,w,h,dst){
  const [a,b,c]=vertices, dw=canvas.width*scale;
  const det=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);
  if(Math.abs(det)<1e-6)return;
  const minX=Math.max(0, Math.floor(Math.min(a.x,b.x,c.x)*scale)), maxX=Math.min(dw-1,Math.ceil(Math.max(a.x,b.x,c.x)*scale));
  const minY=Math.max(0, Math.floor(Math.min(a.y,b.y,c.y)*scale)), maxY=Math.min(canvas.height*scale-1,Math.ceil(Math.max(a.y,b.y,c.y)*scale));
  for(let iy=minY;iy<=maxY;iy++)for(let ix=minX;ix<=maxX;ix++){
    const x=(ix+.5)/scale,y=(iy+.5)/scale;
    const u=((b.y-c.y)*(x-c.x)+(c.x-b.x)*(y-c.y))/det;
    const v=((c.y-a.y)*(x-c.x)+(a.x-c.x)*(y-c.y))/det,t=1-u-v;
    if(Math.min(u,v,t)<-1e-6)continue;
    const sx=Math.max(0,Math.min(w-1,((u*a.sx+v*b.sx+t*c.sx)*2)-.5));
    const sy=Math.max(0,Math.min(h-1,((u*a.sy+v*b.sy+t*c.sy)*2)-.5));
    const left=Math.floor(sx),top=Math.floor(sy),fx=sx-left,fy=sy-top;
    const dest=4*(iy*dw+ix),color=[0,0,0];let alpha=0;
    for(const [dx,dy,weight] of [[0,0,(1-fx)*(1-fy)],[1,0,fx*(1-fy)],[0,1,(1-fx)*fy],[1,1,fx*fy]]){
      const at=4*(Math.min(h-1,top+dy)*w+Math.min(w-1,left+dx)),op=weight*source[at+3];
      alpha+=op;for(let ch=0;ch<3;ch++)color[ch]+=source[at+ch]*op;
    }
    // A lateral studio key is visible on the original body. Apply the fixed exposure only during registration.
    const gain=.91+.12*Math.min(1,Math.max(0,(x-145)/120));
    if(alpha){dst[dest+3]=Math.round(alpha);for(let ch=0;ch<3;ch++)dst[dest+ch]=Math.min(255,Math.round(gain*color[ch]/alpha));}
  }
}
async function build(item){
  const file=path.join(inputDir,item.file);
  const {data,info}=await sharp(file).resize({width:sampleWidth}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  textileAlpha(data,info.width,info.height,item.neckline);
  const dst=Buffer.alloc(canvas.width*canvas.height*scale*scale*4);
  const grid=item.rows.map(([sy,xs,ys])=>item.xs.map((sx,i)=>({sx,sy,x:xs[i],y:ys[i]})));
  for(let i=0;i<grid.length-1;i++)for(let j=0;j<item.xs.length-1;j++){
    const a=grid[i][j],b=grid[i][j+1],c=grid[i+1][j+1],d=grid[i+1][j];
    triangle([a,b,c],data,info.width,info.height,dst);triangle([a,c,d],data,info.width,info.height,dst);
  }
  await sharp(dst,{raw:{width:canvas.width*scale,height:canvas.height*scale,channels:4}})
    .resize(canvas.width,canvas.height).png().toFile(path.join(assetDir,item.id+'.png'));
  await sharp(file).resize(190,190,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).webp({quality:88}).toFile(path.join(assetDir,item.id+'-thumb.webp'));
}
module.exports={definitions,canvas};
if(require.main===module)Promise.all(definitions.map(build)).catch(e=>{console.error(e);process.exitCode=1;});
