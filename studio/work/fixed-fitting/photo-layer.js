/* Registered photo templates, rendered locally to transparent garment layers. */
(() => {
  'use strict';
  const width = 405, height = 720;
  const templates = [
    {id:'cardigan', name:'V 领短袖针织衫', slot:'top', source:'merlot'},
    {id:'long-top', name:'圆领长袖上衣', slot:'top', source:'mariniere'},
    {id:'light-jacket', name:'圆领长袖薄外搭（近似版型）', slot:'top', source:'mariniere'},
    {id:'pleated-skirt', name:'高腰百褶半裙', slot:'bottom', source:'pleat'}
  ];
  const variants = Object.freeze(templates.map(({id,name,slot}) => Object.freeze({id,name,slot})));
  const shadeByImage = new WeakMap();
  const closures = new Set(['buttons', 'zip', 'none', 'unknown']);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const luma = (r,g,b) => .2126*r + .7152*g + .0722*b;
  const center = (id,y) => id === 'merlot' ? 202.55 + .023*(y-199) : 202.2 + .021*(y-156);

  function newCanvas() {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  function rgbFromHex(value) {
    if (typeof value !== 'string' || !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value))
      throw new Error('请选择有效的服装颜色。');
    const hex = value.length === 4 ? value.slice(1).split('').map(c => c+c).join('') : value.slice(1);
    return [0,2,4].map(i => parseInt(hex.slice(i,i+2),16));
  }

  // Infer the light field from unprinted cream yarn, independently in each
  // column. The ink is cool navy. Adjacent cream rows retain the photographic
  // gradients at the bust, waist and sleeves even underneath the former print.
  function unprintedLight(p, color, luminance, alpha) {
    const x=p%width, y=Math.floor(p/width);
    let candidates=[];
    function sample(rx,ry) {
      for(let dy=-ry;dy<=ry;dy++)for(let dx=-rx;dx<=rx;dx++){
        if(x+dx<0 || x+dx>=width || y+dy<0 || y+dy>=height)continue;
        const j=p+dy*width+dx,k=4*j;
        if(alpha[j]<100 || color[k]-color[k+2]<10)continue;
        candidates.push(luminance[j]);
      }
    }
    sample(0,5);
    if(candidates.length<2){candidates=[];sample(2,6);}
    if(!candidates.length){candidates=[];sample(4,8);}
    if(!candidates.length)return 150;
    candidates.sort((a,b)=>a-b);
    const quantile=q=>candidates[Math.floor((candidates.length-1)*q)];
    const diffuse=.25*quantile(.40)+.55*quantile(.66)+.20*quantile(.84);
    // Include actual local yarn texture only where this sample is clearly
    // unprinted. Half-covered pixels at an ink edge must not become gray bands.
    const k=4*p, chroma=color[k]-color[k+2];
    const clean=clamp((chroma-9)/7,0,1)*clamp((luminance[p]/Math.max(1,diffuse)-.89)/.10,0,1);
    return mix(diffuse,luminance[p],.42*clean);
  }

  // The stock short-sleeve garment has six photographed buttons and a narrow
  // center strip. Continue the fabric to either side across that strip before
  // drawing the selected closure. The V, hem and original alpha stay intact.
  function clearStockPlacket(p, luminance, alpha) {
    const x=p%width,y=Math.floor(p/width), cx=center('merlot',y), delta=x-cx;
    const widthBlend=clamp((7.1-Math.abs(delta))/2.5,0,1);
    if(y<195 || !widthBlend)return luminance[p];
    const samples=[p-9,p+9], t=clamp(.5+delta/17,0,1);
    const a=alpha[samples[0]]>120,b=alpha[samples[1]]>120;
    if(!a&&!b)return luminance[p];
    const fill=a&&b?mix(luminance[samples[0]],luminance[samples[1]],t):luminance[a?samples[0]:samples[1]];
    return mix(luminance[p],fill,widthBlend*clamp((y-194)/3,0,1));
  }

  function knitLight(raw,alpha) {
    // Lightening a dark JPEG also amplifies its compression noise. Smooth along
    // the knit ribs, keeping high-contrast gathers and hem stitches.
    const filtered=raw.slice();
    for(let p=0;p<raw.length;p++){
      if(!alpha[p])continue;
      const here=raw[p];let sum=here*2,weight=2;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        if(!dy&&!dx)continue;
        const j=p+dy*width+dx;
        if(alpha[j]<180)continue;
        const difference=Math.abs(raw[j]-here);
        const weightHere=(dx ? .85 : 1.6)/(1+Math.pow(difference/(10+.06*here),2));
        weight+=weightHere;sum+=weightHere*raw[j];
      }
      filtered[p]=sum/weight;
    }
    return filtered;
  }

  function prepare(image, source) {
    let bySource=shadeByImage.get(image);
    if(bySource?.has(source))return bySource.get(source);
    const sourceWidth=image.naturalWidth ?? image.width, sourceHeight=image.naturalHeight ?? image.height;
    if(sourceWidth!==width || sourceHeight!==height) throw new Error('商品模板与当前人台的画布尺寸不匹配。');
    const context=newCanvas().getContext('2d',{willReadFrequently:true});
    context.drawImage(image,0,0);
    const pixels=context.getImageData(0,0,width,height).data;
    const alpha=new Uint8Array(width*height), raw=new Float32Array(alpha.length), field=new Float32Array(alpha.length);
    for(let p=0;p<alpha.length;p++){
      const k=4*p, r=pixels[k], g=pixels[k+1], b=pixels[k+2];
      alpha[p]=pixels[k+3];
      // The burgundy knit has very little green/blue exposure; its red channel
      // resolves more photographed knit detail than a grayscale conversion.
      raw[p]=source==='merlot'?.82*r+.18*luma(r,g,b):luma(r,g,b);
    }
    const histogram=new Uint32Array(256);
    const knit=source==='merlot'?knitLight(raw,alpha):null;
    let count=0;
    for(let p=0;p<alpha.length;p++){
      if(!alpha[p])continue;
      field[p]=source==='mariniere'?unprintedLight(p,pixels,raw,alpha):
        source==='merlot'?clearStockPlacket(p,knit,alpha):raw[p];
      if(alpha[p]===255){histogram[clamp(Math.round(field[p]),0,255)]++;count++;}
    }
    let reference=1,cumulative=0;
    for(let i=0;i<histogram.length;i++){
      cumulative+=histogram[i];
      if(cumulative>=count*.66){reference=Math.max(1,i);break;}
    }
    const power=source==='mariniere' ? 1.48 : source==='merlot' ? .94 : .88;
    for(let p=0;p<alpha.length;p++)if(alpha[p])field[p]=Math.pow((field[p]+3)/(reference+3),power);
    const template={field,alpha};
    if(!bySource){bySource=new Map();shadeByImage.set(image,bySource);}
    bySource.set(source,template);
    return template;
  }

  function tint(diffuseColor, light, out, k) {
    const lift=Math.max(0,light-1);
    // Even very dark yarn reflects a little studio light. On pale yarn cap
    // the shoulder smoothly so the original folds do not bleach to solid white.
    for(let c=0;c<3;c++){
      const base=diffuseColor[c];
      out[k+c]=light<=1?base*light:
        base+(255-base)*(1-Math.exp(-lift*(.25+.45*base/255)));
    }
  }

  function closureBounds(source,alpha) {
    let first=height,last=0;
    for(let y=0;y<height;y++){
      const p=y*width+Math.round(center(source,y));
      if(alpha[p]>212){first=Math.min(first,y);last=y;}
    }
    return [first+1.1,last-.9];
  }

  function paintClosure(context,source,closure,alpha,colored) {
    const [top,bottom]=closureBounds(source,alpha);
    if(bottom-top<14)return;
    const pathAt=(offset,start=top,end=bottom)=>{
      context.beginPath();
      context.moveTo(center(source,start)+offset,start);
      context.lineTo(center(source,end)+offset,end);
    };
    const stroke=(offset,color,lineWidth)=>{
      pathAt(offset);context.strokeStyle=color;context.lineWidth=lineWidth;context.stroke();
    };
    const len=bottom-top;
    context.save();
    context.globalCompositeOperation='source-atop';
    context.lineCap='round';
    if(closure==='buttons'){
      stroke(.6,'rgba(19,15,18,.34)',.65);
      stroke(-2.35,'rgba(12,11,13,.23)',.45);
      stroke(-1.89,'rgba(252,248,243,.22)',.42);
      stroke(2.25,'rgba(18,14,16,.24)',.42);
      const n=Math.max(3,Math.round((len-8)/20)+1);
      for(let i=0;i<n;i++){
        const y=top+4.0+(len-8.9)*i/(n-1),x=center(source,y)+.03;
        const k=4*(Math.round(y)*width+Math.round(x-4));
        const rgb=[colored[k],colored[k+1],colored[k+2]];
        const material=(brightness,whiteMix=0)=>'rgb('+rgb.map(c=>Math.round(mix(c*brightness,238,whiteMix))).join(',')+')';
        context.fillStyle='rgba(15,12,13,.4)';
        context.beginPath();context.ellipse(x+.37,y+.65,1.96,1.73,-.08,0,Math.PI*2);context.fill();
        const surface=context.createRadialGradient(x-.5,y-.55,.13,x,y,1.79);
        surface.addColorStop(0,material(.90,.47));surface.addColorStop(.51,material(.73,.20));surface.addColorStop(1,material(.49,.10));
        context.fillStyle=surface;context.beginPath();context.ellipse(x,y,1.80,1.61,-.08,0,Math.PI*2);context.fill();
        context.fillStyle='rgba(24,20,22,.68)';
        for(const d of [-.45,.45]){context.beginPath();context.arc(x+d,y+.12,.29,0,Math.PI*2);context.fill();}
      }
    } else {
      stroke(.05,'rgba(18,17,19,.45)',2.75);
      stroke(-1.27,'rgba(242,237,231,.27)',.40);
      stroke(1.34,'rgba(26,23,24,.28)',.46);
      stroke(-.30,'rgba(166,164,159,.78)',.47);
      stroke(.32,'rgba(76,77,75,.90)',.43);
      context.lineWidth=.55;
      for(let y=top+1;y<bottom-1;y+=1.65){
        const x=center(source,y);
        context.beginPath();context.moveTo(x-.63,y);context.lineTo(x+.14,y+.24);
        context.strokeStyle='rgba(230,224,213,.82)';context.stroke();
        context.beginPath();context.moveTo(x+.08,y+.72);context.lineTo(x+.65,y+.95);
        context.strokeStyle='rgba(178,176,171,.83)';context.stroke();
      }
      const x=center(source,top+2.5),y=top+2.2;
      context.fillStyle='#575855';context.beginPath();context.ellipse(x,y,1.17,1.48,-.06,0,Math.PI*2);context.fill();
      context.strokeStyle='#c0beb5';context.lineWidth=.68;context.beginPath();
      context.moveTo(x-.1,y);context.lineTo(x-.45,y+1.05);context.lineTo(x+.38,y+3.54);context.lineTo(x+1.3,y+3.29);context.lineTo(x+.55,y+.95);context.stroke();
    }
    context.restore();
  }

  async function render({variant,color,closure='unknown'},images) {
    const entry=templates.find(v=>v.id===variant);
    if(!entry)throw new Error('请选择支持的参考版型。');
    if(!closures.has(closure))throw new Error('请选择有效的门襟类型。');
    if(entry.slot==='bottom' && (closure==='buttons'||closure==='zip'))
      throw new Error('当前半裙模板支持无外露门襟或门襟未知。');
    const rgb=rgbFromHex(color),image=images?.get(entry.source);
    // A swatch denotes textile reflectance under a studio lamp. Keep room for
    // folds and highlights on the darkest black and the brightest white.
    const diffuseColor=rgb.map(c=>c+18*Math.pow(1-c/255,4)-25*Math.pow(c/255,4));
    if(!image)throw new Error('缺少对应的衣物模板，请重新打开试衣间。');
    if(typeof image.decode==='function' && !image.complete)await image.decode();
    const {field,alpha}=prepare(image,entry.source);
    const canvas=newCanvas(),ctx=canvas.getContext('2d');
    const output=ctx.createImageData(width,height);
    for(let p=0;p<alpha.length;p++)if(alpha[p]){
      tint(diffuseColor,field[p],output.data,4*p);
      output.data[4*p+3]=alpha[p];
    }
    ctx.putImageData(output,0,0);
    if(closure==='buttons'||closure==='zip')paintClosure(ctx,entry.source,closure,alpha,output.data);
    return canvas;
  }
  globalThis.PhotoLayer=Object.freeze({version:'photo-layer-v1',variants,render});
})();
