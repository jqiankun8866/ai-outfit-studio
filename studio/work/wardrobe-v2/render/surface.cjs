const {piece}=require('./profiles.cjs');
const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v));
const TAU=Math.PI*2;
const table=new Float32Array(256*256);
let seed=293822;
for(let i=0;i<table.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;table[i]=seed/4294967296-.5;}
function noise(x,y){
  const a=Math.floor(x),b=Math.floor(y);
  let u=x-a,v=y-b;u=u*u*(3-2*u);v=v*v*(3-2*v);
  const row=(b&255)<<8,next=((b+1)&255)<<8,i=a&255,j=(a+1)&255;
  return (table[row+i]*(1-u)+table[row+j]*u)*(1-v)+(table[next+i]*(1-u)+table[next+j]*u)*v;
}
const gauss=t=>Math.exp(-t*t);
function stripe(value,period,offset,width){
  const d=Math.abs(value-offset-period*Math.round((value-offset)/period));
  return clamp((width/2+.26-d)/.52);
}
function plaid(pattern,s,t,light){
  const diagonal=pattern==='diagonal-plaid';
  const a=diagonal?(s+t)*.71:s,b=diagonal?(-s+t)*.71:t;
  const pitch=diagonal?16.6:26.0;
  if(!diagonal){
    // The vertical bands are wider, like woven check yardage. Distinct widths,
    // offsets and signed values keep light and dark warp groups independently visible.
    const warpDark=stripe(s,pitch,-3.5,6.3),warpIvory=stripe(s,pitch,-.4,2.65);
    const warpThin=stripe(s,pitch,3.0,.86);
    const weftDark=stripe(t,pitch*1.09,-2.8,4.8),weftIvory=stripe(t,pitch*1.09,.3,1.98);
    const weftThin=stripe(t,pitch*1.09,3.6,.84);
    const blocks=(Math.sin(s*Math.PI/pitch)>0?.052:-.052)+(Math.sin(t*Math.PI/(pitch*1.09))>0?.037:-.037);
    return -.32*warpDark+.83*warpIvory+.29*warpThin-.24*weftDark+.62*weftIvory+.24*weftThin+blocks;
  }
  const fine=(q)=>Math.max(stripe(q,pitch,-4.5,.62),stripe(q,pitch,2.1,1.0));
  const thick=Math.min(1,stripe(a,pitch,0,3.5)+stripe(b,pitch,0,3.0)*.9);
  const accent=clamp(fine(a)+fine(b));
  const block=(Math.sin(a*Math.PI/pitch)>0?.5:0)+(Math.sin(b*Math.PI/pitch)>0?.5:0);
  const dye=diagonal?.21:.48;
  // Broad yarn groups, alternating warp/weft fields and narrow light pinstripes.
  return (thick*(-.22-(light?0:.10))+accent*dye+block*.12);
}

function surface(spec,p){
  const f=spec.family;
  const base=spec.color.match(/[0-9a-f]{2}/ig).map(s=>parseInt(s,16));
  const mean=(base[0]+base[1]+base[2])/3;
  const light=mean>70,blackLift=clamp((70-mean)/60);
  const material=spec.material||'unknown',wool=material==='wool'||material==='suiting';
  const puffer=f==='puffer',cape=f==='cape',fur=f==='fur-vest';
  const pants=f==='wide-pants',pleats=f==='pleated-skirt'||f==='short-hem',long=f==='long-drape';
  const patterned=spec.pattern==='windowpane'||spec.pattern==='diagonal-plaid';
  const steps=pleats?8:long?5.1:3.7;
  // Work directly in the final pixel grid; the ray-like terms below approximate
  // a broad left-hand softbox over each curved panel and its local fold normals.
  return function paint(bytes,i,x,y,id){
    const lower=p.isLower;
    const sleeve=id===piece.sleeveL||id===piece.sleeveR;
    const collar=id===piece.collarL||id===piece.collarR||id===piece.stand;
    const furFront=id===piece.furL||id===piece.furR;
    let u,v,textureX=x,textureY=y,fold=0,diffuse=1,sheen=0;
    const fine=noise(x*2.31+.3,y*2.31);
    const medium=noise(x*.32+4,y*.32);
    if(lower){
      v=clamp((y-263)/(p.hem-263));const hips=1-Math.pow(1-v,2.1);
      const width=43+(p.width-43)*hips;
      u=(x-205)/width;
      const drift=.026*Math.sin(v*4.3+.5)+.025*v*Math.sin(3.1*u+.4);
      const lane=((u+1)*.5+drift)*steps+.09*Math.sin(4*u+v*3);
      const phase=lane*TAU;
      const fluting=Math.sin(phase)+.32*Math.sin(2*phase+.7);
      const depth=pleats?.20:long?.23:.15;
      const slope=Math.cos(phase)+.34*Math.cos(2*phase+.7);
      fold=depth*fluting*(.6+.4*hips);
      diffuse=.93+.16*gauss((u+.28)/.49)-.23*Math.pow(Math.abs(u),2.5)+fold;
      diffuse-=(pleats?.19:.12)*gauss((slope+.29)/.27)*(.5+.5*hips);
      sheen=5*gauss((slope-.56)/.36);
      // Stripes run along the surface of a pleat and bend with the skirt's hem.
      textureX=205+u*67+1.42*Math.sin(phase)+.57*Math.sin(.026*y+u*2);
      textureY=y*.94-.87*Math.sin(phase)-2.9*u*u-1.35*Math.sin(u*3+.7)*v;
      if(pants){
        const front=id===piece.legFront;
        const centre=spec.legPose==='parallel'?(front?180-24*v:222+27*v)
          :(front?184-24*Math.sin(v*Math.PI)+60*v*v:227+11*Math.sin(v*Math.PI)-54*v*v);
        const z=(x-centre)/(26+16*v);
        const foldCentre=-.23+.15*Math.sin(v*5.4+(front?1:2));
        const stacking=Math.exp(-Math.pow((v-.94)/.078,2));
        diffuse=(front?.97:.86)+.19*gauss((z+.26)/.49)-.21*Math.min(1,Math.abs(z)**2)
          +.09*Math.sin(7.5*z+v*1.6)-.16*gauss((z-foldCentre)/.14)
          +stacking*(.17*Math.sin(56*v+3*z)+.08*Math.sin(97*v-4*z));
        sheen=3*gauss((z-foldCentre-.19)/.14);
      }
    }else{
      v=clamp((y-145)/(p.hem-145));u=(x-205)/Math.max(51,53+(p.width-53)*v*v);
      if(sleeve) {
        const a=clamp((y-154)/192),left=id===piece.sleeveL;
        const cx=left?151-13.3*a:259+13.8*a;
        const s=(x-cx)/(puffer?17:14);
        const bend=gauss((a-.56)/.15)+.3*gauss((a-.88)/.13);
        diffuse=.91+.20*gauss((s+.22)/.52)-.25*Math.min(1,s*s)
          +bend*(.06*Math.sin(y*.52+s*2.1)+.05*Math.sin(y*.21-s*2.6));
        const elbow=(y-(left?255:250))/(cape?7:5);
        diffuse+=.085*gauss(elbow-.55*u)-.10*gauss((elbow+.56-.65*u)/.53);
        if(cape)diffuse-=.09*gauss((y-270)/33);
        u=s;textureX=x+1.8*Math.sin(a*8);
      }else{
        // Paired chest curvature, taper through the waist, and hanging hem folds.
        const chest=.105*gauss((Math.abs(x-205)-24)/17)*gauss((y-199)/27);
        const hanging=(cape?.105:.07)+v*v*(cape?.19:.18);
        const spread=.89+.32*v;
        const phase=u*11.3/spread+.6*Math.sin(v*3.7)+u*u*2.9;
        fold=hanging*(.58*Math.sin(phase)+.32*Math.sin(phase*1.96+.65));
        diffuse=.97+.13*gauss((u+.27)/.52)-.19*Math.pow(Math.min(1.2,Math.abs(u)),2)
          +chest-.055*gauss((y-221)/9)*gauss((Math.abs(x-205)-19)/17)+fold;
        const pull=Math.abs(u)-.67;
        const oblique=(y-264+43*pull+4*Math.sin(u*7));
        diffuse+=.064*gauss((oblique-4)/6)*gauss(pull/.30)-.092*gauss(oblique/3.3)*gauss(pull/.30);
        if(cape){
          diffuse+=.043*Math.sin(16*u+v*3.2);
          const axis=x<205?(148-.14*(y-231)):(259+.16*(y-231));
          diffuse-=.21*gauss((x-axis)/3.6)*gauss((y-268)/28);
          diffuse+=.07*gauss((x-axis+(x<205?3.1:-3.1))/2.7)*gauss((y-262)/27);
        }
        sheen=2.4*gauss((Math.abs(x-205)-24)/18)*gauss((y-191)/19);
      }
      if(collar){
        const l=id===piece.collarL,stand=id===piece.stand;
        const t=stand?(y-133)/(21):((x-(l?174:239))*(l?.11:-.11)+(y-159)*.033);
        diffuse=.87+.26*gauss((t-.25)/.76)+.08*Math.sin(t*2.1);
        sheen+=2;textureX=x*.75+y*.52;textureY=y*.76-x*.58;
      }else if(puffer){
        const depth=sleeve?14.6:22.8;
        const yy=y+(sleeve?2.8*u:6.6*u*u+1.6*Math.sin(u*2)+2.1*Math.max(0,205-x)/49)+1.12*noise(x*.04,y*.021);
        const q=(yy-149)/depth;
        const across=q-Math.floor(q);
        const seam=Math.min(across,1-across);
        const pillow=Math.pow(Math.max(0,Math.sin(Math.PI*across)),.68);
        const tension=gauss((Math.abs(u)-.85)/.27)*gauss((across-.10)/.18);
        diffuse*=.72+.38*pillow+.12*Math.sin(across*TAU+.2)-.24*gauss(seam/.046)+.18*tension*Math.sin(x*.38+y*.18);
        sheen+=(3+9*gauss((u+.32)/.69))*pillow*gauss((across-.31)/.25);
        sheen+=2*gauss((seam-.073)/.023);
      }
    }
    if(furFront){
      const lean=(id===piece.furL?.17:-.14)+.10*Math.sin(y*.048);
      const lockX=x+lean*y+2.6*Math.sin(y*.052+x*.076);
      const clumps=noise(lockX*.38,y*.075),hair=noise(lockX*2.7,y*.38);
      diffuse=.96+.15*Math.sin(.14*x+.073*y)+.67*clumps+.29*hair;
      sheen=8+11*clamp(hair+.48);
    }
    const coarseness=furFront?8.4:wool?8.2:puffer?2.4:4.8;
    const yarn=(Math.sin(11*(textureX+.46*textureY))*.39+Math.sin(8.2*textureY)*.23);
    let grain=(fine+.74*medium+.45*yarn)*coarseness;
    if(wool)grain+=4.4*noise(textureX*1.5+.65*textureY,textureY*.41);
    if(material==='knit'&&!furFront)grain+=2.3*Math.sin(8*textureX+Math.sin(6*textureY));
    if(patterned){const motif=plaid(spec.pattern,textureX,textureY,light);diffuse+=motif;sheen+=(light?18:25)*Math.max(0,motif);}
    for(let c=0;c<3;c++){
      const albedo=base[c]+(furFront?5:0);
      // A narrow specular return remains visible on black textiles.
      bytes[i+c]=clamp(Math.round(albedo*diffuse+sheen*(.58+.62*blackLift)+
        (diffuse-.82)*blackLift*18+grain),0,255);
    }
  };
}
module.exports={surface};
