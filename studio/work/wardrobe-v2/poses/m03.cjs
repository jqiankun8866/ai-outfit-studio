const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');

// Coordinates in the original 1280-square M03 photograph. The glass plinth
// intersects the feet, so the last band follows the actual left and right toes.
const feet = 'M475 1095 H555 V1200 H475Z M729 1094 L770 1094 Q775 1120 786 1137 Q804 1157 802 1168 Q802 1173 793 1179 Q781 1183 767 1179 Q752 1177 743 1160 Q736 1139 729 1123Z';
const arms = 'M485 292 L529 272 Q544 316 535 349 L528 369 Q527 416 516 476 Q509 533 499 620 Q496 643 509 659 L527 735 L464 748 L451 458Z M751 272 L782 282 L818 490 L826 744 L746 746 L751 684 L777 635 Q764 571 755 500 Q747 451 738 389 L737 357 Q725 328 751 272Z';
async function prepareMale() {
  const bytes = await fs.readFile(path.resolve(__dirname,'../../../outputs/人台单图/M03.jpg'));
  const crop={left:280,top:0,width:720,height:1280};
  const rgb=await sharp(bytes).extract(crop).removeAlpha().raw().toBuffer();
  const mask=async d=>sharp(Buffer.from('<svg width="720" height="1280" xmlns="http://www.w3.org/2000/svg"><path transform="translate(-280 0)" d="'+d+'" fill="white"/></svg>')).ensureAlpha().extractChannel(3).raw().toBuffer();
  const [footMask,armMask]=await Promise.all([mask(feet),mask(arms)]);
  const fore=Buffer.alloc(720*1280*4),hand=Buffer.alloc(fore.length);
  for(let i=0;i<720*1280;i++){
    const y=Math.floor(i/720),k=i*3,j=i*4;
    if(y>=1100) for(let c=0;c<3;c++)rgb[k+c]=Math.round(255+(rgb[k+c]-255)*footMask[i]/255);
    if(!armMask[i])continue;
    const shade=255-Math.min(rgb[k],rgb[k+1],rgb[k+2]);
    const a=Math.round(armMask[i]*Math.min(1,shade/180));
    for(let c=0;c<3;c++) fore[j+c]=hand[j+c]=rgb[k+c];
    fore[j+3]=a;
    if(y>=(i%720<360?645:643))hand[j+3]=a;
  }
  const encode=async (raw,channels)=>'data:image/webp;base64,'+(await sharp(raw,{raw:{width:720,height:1280,channels}}).webp({lossless:true,effort:2}).toBuffer()).toString('base64');
  const [base,armsLayer,hands]=await Promise.all([encode(rgb,3),encode(fore,4),encode(hand,4)]);
  // [reference y, M03 y, reference center x, M03 center x, width ratio].
  // Shoulder, chest, waist, wrist, crotch, knee and ankle are registered once.
  const rows=[[0,0,203,202,1],[128,123,204,201,1.12],[142,134,205,200,1.18],
    [158,155,205,199,1.25],[194,200,205,199,1.32],[236,243,205,200,1.35],
    [270,278,205,200,1.32],[300,314,205,200,1.32],[345,354,206,200,1.34],
    [374,394,206,200,1.30],[408,416,206,200,1.28],[490,468,206,198,1.25],
    [560,543,206,199,1.24],[635,609,206,200,1.26],[687,671,205,201,1.30],[720,720,205,201,1.30]];
  return {id:'M03-front-white-v1',name:'M03 · 石墨直立',base,arms:armsLayer,hands,rows};
}
module.exports={prepareMale};
