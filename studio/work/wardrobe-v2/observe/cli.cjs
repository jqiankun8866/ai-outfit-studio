const fs = require('node:fs/promises');
const {parseArgs} = require('node:util');
const {performance} = require('node:perf_hooks');
const {observeImage,blankObservation,acceptReviewed} = require('./model.cjs');

async function main(args) {
  const {values}=parseArgs({args,options:{
    image:{type:'string'},slot:{type:'string'},reviewed:{type:'string'},blank:{type:'boolean'},
    model:{type:'string'},output:{type:'string'},help:{type:'boolean'}
  }});
  if(values.help) {
    console.log('node cli.cjs --image 照片.jpg --slot top|bottom [--model 模型名 | --blank | --reviewed 已填属性.json] [--output 结果.json]');
    return;
  }
  if(!values.image||!['top','bottom'].includes(values.slot))throw Error('请指定 --image 和 --slot top|bottom。');
  if([values.blank,values.reviewed,values.model].filter(Boolean).length>1)throw Error('请选择一种观察来源。');
  const started=performance.now();
  const image=await fs.readFile(values.image);
  let record;
  if(values.blank)record=blankObservation(image,values.slot);
  else if(values.reviewed)record=acceptReviewed(image,values.slot,JSON.parse(await fs.readFile(values.reviewed,'utf8')));
  else record=await observeImage({image,slot:values.slot},{model:values.model});
  const value=JSON.stringify({...record,inputProcessingMs:Number((performance.now()-started).toFixed(2))},null,2)+'\n';
  if(values.output)await fs.writeFile(values.output,value,'utf8');
  else process.stdout.write(value);
}
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
