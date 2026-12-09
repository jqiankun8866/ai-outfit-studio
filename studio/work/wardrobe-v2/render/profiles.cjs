// Projected pattern pieces use a 405 × 720 design space. Each family is shared
// across garments; only fit, length and style attributes change between items.
const familyNames=['lapel-coat','cape','puffer','peplum-coat','fur-vest','collared-jacket','stand-jacket','pleated-skirt','long-drape','straight-skirt','wide-pants','short-hem'];
const lowerFamilies=new Set(familyNames.slice(7));
const piece={sleeveL:1,sleeveR:2,body:3,collarL:4,collarR:5,stand:6,legBack:7,legFront:8,furL:9,furR:10};
const path=(id,d)=>'<path fill="rgb('+id*20+',0,0)" d="'+d+'"/>';
const num=v=>Number(v.toFixed(2));
function upper(spec) {
  const family=spec.family;
  const cape=family==='cape',puff=family==='puffer',flare=family==='peplum-coat',fur=family==='fur-vest';
  const jacket=family==='collared-jacket',stand=family==='stand-jacket'||puff;
  const defaultHem={cape:394,'lapel-coat':406,puffer:338,'peplum-coat':365,'fur-vest':347,'collared-jacket':320,'stand-jacket':347};
  const hem=spec.length==='knee'?463:spec.length==='thigh'?Math.max(377,defaultHem[family]):spec.length==='ankle'?624:spec.length==='hip'?Math.min(349,defaultHem[family]):defaultHem[family];
  const loose=spec.fit==='relaxed'||spec.fit==='wide'?4:spec.fit==='slim'?-2:0;
  const width=(cape?94:flare?78:family==='lapel-coat'?72:puff?57:fur?62:57)+loose;
  const waist=flare?42:puff?46:cape?73:fur?54:49;
  const left=205-width,right=205+width;
  const neck=stand?'Q190 140 189 133 Q201 134 206 137Q215 137 222 130L225 143':family==='lapel-coat'?'L201 227Q211 191 223 141':cape?'Q197 154 206 158L222 140':'Q196 153 207 155Q215 150 223 140';
  const body='M148 167Q153 156 174 149L187 142'+neck+' Q244 146 259 154Q266 162 263 181L257 210Q'+(205+waist)+' 238 '+(205+waist)+' 254C'+(205+waist)+' 278 '+(right-5)+' '+(hem-29)+' '+right+' '+(hem-6)+'Q'+(right-10)+' '+(hem+1)+' 228 '+hem+'Q210 '+(hem+3)+' 204 '+(hem-1)+'Q180 '+(hem+5)+' '+left+' '+(hem-2)+'C'+(left+2)+' '+(hem-24)+' '+(205-waist)+' 277 '+(205-waist)+' 255Q'+(205-waist)+' 239 151 212Q146 186 148 167Z';
  const sl='M161 159C149 159 140 167 139 184C137 204 138 225 136 246Q135 253 133 266L126 344Q135 348 150 349L155 291Q158 269 159 256Q161 240 161 224L166 181Z';
  const sr='M249 151Q264 149 269 162Q274 176 273 196L276 244Q278 254 277 263L285 337Q275 342 260 341L255 296Q252 271 250 255Q249 243 249 229L244 183Z';
  const coatSleeves=[sl,sr].map((shape,i)=>{
    const cx=i?260:145,scale=puff?1.21:cape?.91:1+loose*.013;
    return '<g transform="translate('+cx+' 0) scale('+num(scale)+' 1) translate('+(-cx)+' 0)">'+path(i?piece.sleeveR:piece.sleeveL,shape)+'</g>';
  });
  let outer=path(piece.body,body);
  if(cape) {
    outer=path(piece.body,'M148 160Q168 147 188 141Q204 147 223 140Q246 144 260 154Q270 163 274 187Q283 246 '+(right+2)+' '+(hem-8)+'Q'+(right-25)+' '+(hem+4)+' 230 '+(hem-1)+'Q201 '+(hem+5)+' 172 '+hem+'Q134 '+(hem+5)+' '+(left-5)+' '+(hem-2)+'Q128 283 138 205Q140 178 148 160Z');
    // Slit construction lets the long sleeve emerge from the lower front of each cape panel.
    const clips='<defs><clipPath id="lc"><path d="M146 240Q149 258 139 284Q132 302 128 324L124 347Q138 356 151 353Q150 320 155 289Q155 267 146 240Z"/></clipPath><clipPath id="rc"><path d="M260 231Q257 251 262 277Q268 311 259 340Q273 346 286 342L282 306Q273 273 260 231Z"/></clipPath></defs>';
    const frontSleeves=spec.design?.sleevePosition==='in-front'||(spec.designKey||spec.styleKey)==='look02-cape';
    outer+=frontSleeves?coatSleeves.join(''):clips+'<g clip-path="url(#lc)">'+coatSleeves[0]+'</g><g clip-path="url(#rc)">'+coatSleeves[1]+'</g>';
  }
  let trim='';
  if(puff){
    outer=path(piece.body,'M148 169Q153 154 187 145L188 134Q204 140 222 132L225 144Q251 147 262 159Q268 167 265 184Q267 194 260 204Q263 217 256 226Q257 240 253 248Q256 259 252 271Q256 278 255 290Q262 305 260 313Q267 328 263 '+(hem-4)+'Q244 '+(hem+4)+' 222 '+hem+'Q198 '+(hem+5)+' 148 '+hem+'Q145 '+(hem-7)+' 149 '+(hem-15)+'Q145 314 151 304Q150 291 156 280Q153 270 158 259Q156 249 160 241Q155 229 156 219Q150 208 151 196Q146 184 148 169Z');
    if((spec.designKey||spec.styleKey)==='look06-puffer'){
      outer=path(piece.body,'M145 166Q154 152 185 145Q203 151 224 141Q248 144 261 155Q269 169 265 190Q266 209 261 221Q260 242 257 257Q257 275 261 292Q264 312 275 '+(hem-4)+'Q251 '+(hem+6)+' 226 '+(hem+4)+'Q188 '+(hem+9)+' 138 '+(hem-1)+'Q147 318 151 297Q155 275 155 253Q151 232 150 218Q144 196 145 166Z');
    }
  }
  if(family==='lapel-coat'||flare){
    trim+=path(piece.collarL,'M186 141Q175 146 164 152L155 180L168 179L161 188Q183 209 201 240L204 228Q195 182 186 141Z');
    trim+=path(piece.collarR,'M223 140Q239 145 249 150L257 170L244 171L251 181Q226 210 202 242Q204 222 209 201Z');
  }else if(jacket){
    trim+=path(piece.collarL,'M187 141Q174 146 164 152L173 173Q185 167 202 156Z');
    trim+=path(piece.collarR,'M222 139Q238 144 247 150L239 171Q229 161 207 155Z');
  }else if(stand&&(spec.designKey||spec.styleKey)!=='look06-puffer'){
    trim+=path(piece.stand,'M186 147L187 132Q198 135 205 137Q215 136 222 131L224 145Q211 155 205 155Q192 153 186 147Z');
  }else if(fur){
    trim+=path(piece.furL,'M186 140Q170 145 155 153Q159 178 165 201Q175 259 197 326Q202 332 206 328L206 167Z');
    trim+=path(piece.furR,'M223 139Q243 143 256 153Q254 180 243 205Q223 264 206 330L202 319Q206 237 207 166Z');
  }
  return {mask:coatSleeves.join('')+outer+trim,hem,width,waist,left,right,isLower:false,crop:[93,123,226,Math.ceil(hem+10-123)]};
}

function lower(spec) {
  const pants=spec.family==='wide-pants',straight=spec.family==='straight-skirt',drape=spec.family==='long-drape';
  const hem=pants||drape?671:spec.family==='short-hem'||spec.length==='mini'?379:spec.length==='ankle'?653:spec.length==='thigh'?412:478;
  const width=(pants?76:drape?73:straight?56:spec.family==='short-hem'?68:76)+(spec.fit==='slim'?-4:spec.fit==='wide'?4:0);
  const left=205-width,right=205+width;
  let mask;
  if(pants){
    mask=path(piece.legBack,'M199 265Q225 262 247 266Q264 316 261 376Q266 437 252 500Q229 587 210 653L204 665Q191 672 178 667Q157 674 132 663Q134 608 137 558Q142 501 156 442Q170 364 191 309Z')
      +path(piece.legFront,'M166 265Q187 262 208 265L215 317Q219 388 222 420Q226 459 239 498Q255 544 266 583L280 668Q266 679 245 672Q224 682 211 672Q196 620 180 580Q161 530 152 483Q139 418 143 378Q144 311 166 265Z');
    if(spec.legPose==='parallel'){
      mask=path(piece.legBack,'M199 264L247 264Q264 312 264 365Q268 466 281 664Q267 675 252 669Q234 678 216 668L203 370Z')
        +path(piece.legFront,'M165 264L208 264L205 358Q192 491 186 665Q171 674 156 670Q142 676 124 667Q135 490 144 355Q149 295 165 264Z');
    }
  }else{
    const top=spec.family==='short-hem'?270:263;
    let contour='M165 '+top+'Q202 '+(top+4)+' 246 '+(top-1)+'Q256 '+(top+24)+' 258 '+(top+45)+'C261 '+(top+66)+' '+(right-4)+' '+(hem-29)+' '+right+' '+(hem-6);
    const count=spec.family==='pleated-skirt'?11:8;
    for(let i=1;i<=count;i++){
      const u=i/count,x=right-2*width*u,peak=hem+Math.sin(Math.PI*u)*3.5-4;
      contour+='Q'+num(x+width/count)+' '+num(peak+5)+' '+num(x)+' '+num(peak);
    }
    contour+='Q'+(left+8)+' '+(hem-42)+' 149 '+(top+62)+'Q153 '+(top+27)+' 165 '+top+'Z';
    mask=path(piece.body,contour);
  }
  return {mask,hem,width,left,right,isLower:true,crop:[102,257,214,Math.ceil(hem+13-257)]};
}
function profile(spec){return lowerFamilies.has(spec.family)?lower(spec):upper(spec);}
module.exports={familyNames,piece,profile};
