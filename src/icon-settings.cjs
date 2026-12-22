const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');

// All paths stay inside this application's data directory. The renderer receives
// previews and two named choices, never filesystem paths or a generic file API.
module.exports=function createIconSettings(nativeImage,data,defaultFile,apply){
 const settings=path.join(data,'icon.json'),folder=path.join(data,'icons'),holidayFile=path.join(path.dirname(defaultFile),'icon-holiday-macos.png');
 function read(){try{const value=JSON.parse(fs.readFileSync(settings,'utf8'));if(!['default','holiday','custom'].includes(value.style))throw Error('Invalid icon style.');const valid=typeof value.customFile==='string'&&/^[a-f0-9]{64}\.png$/.test(value.customFile)&&fs.existsSync(path.join(folder,value.customFile));return {style:value.style==='holiday'&&fs.existsSync(holidayFile)?'holiday':value.style==='custom'&&valid?'custom':'default',customFile:valid?value.customFile:null,label:valid?String(value.label||'Custom image').slice(0,80):''};}catch{return {style:'default',customFile:null,label:''};}}
 function imageFor(value){return nativeImage.createFromPath(value.style==='custom'?path.join(folder,value.customFile):value.style==='holiday'?holidayFile:defaultFile);}
 function state(){const value=read();return {style:value.style,hasCustom:Boolean(value.customFile),label:value.label,preview:imageFor(value).resize({width:96,height:96,quality:'best'}).toDataURL()};}
 function persist(value){fs.mkdirSync(data,{recursive:true,mode:0o700});fs.writeFileSync(settings+'.tmp',JSON.stringify(value,null,2)+'\n',{mode:0o600});fs.renameSync(settings+'.tmp',settings);}
 function restore(){const value=read();apply(imageFor(value));return state();}
 function select(style){if(!['default','holiday','custom'].includes(style))throw Error('Invalid icon choice.');const value=read();if(style==='holiday'&&!fs.existsSync(holidayFile))throw Error('Holiday icon is unavailable.');if(style==='custom'&&!value.customFile)throw Error('Import an image first.');value.style=style;apply(imageFor(value));persist(value);return state();}
 function importFile(filename,{activate=true,label}={}){
  const size=fs.statSync(filename).size;if(size>20*1024*1024)throw Error('Choose a PNG or JPEG smaller than 20 MB.');
  const input=fs.readFileSync(filename),png=input.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),jpeg=input[0]===255&&input[1]===216&&input[2]===255;
  if(!png&&!jpeg)throw Error('Choose a PNG or JPEG image.');
  const source=nativeImage.createFromBuffer(input),dimensions=source.getSize();
  if(source.isEmpty()||Math.min(dimensions.width,dimensions.height)<32||Math.max(dimensions.width,dimensions.height)>8192||dimensions.width*dimensions.height>32*1024*1024)throw Error('Choose an image between 32 and 8192 pixels per edge, up to 32 megapixels.');
  const edge=1024,tile=824,margin=100,radius=184,content=804;
  const scale=Math.min(content/dimensions.width,content/dimensions.height);
  const width=Math.max(1,Math.round(dimensions.width*scale)),height=Math.max(1,Math.round(dimensions.height*scale));
  const bitmap=source.resize({width,height,quality:'best'}).toBitmap(),output=Buffer.alloc(edge*edge*4);
  const left=Math.floor((edge-width)/2),top=Math.floor((edge-height)/2);
  for(let y=margin;y<margin+tile;y++)for(let x=margin;x<margin+tile;x++){
   const dx=Math.max(margin+radius-x,0,x-(margin+tile-radius-1)),dy=Math.max(margin+radius-y,0,y-(margin+tile-radius-1));
   const coverage=Math.min(1,Math.max(0,radius+.5-Math.hypot(dx,dy)));if(!coverage)continue;
   const out=(y*edge+x)*4;output[out]=output[out+1]=output[out+2]=248;output[out+3]=255;
   if(x>=left&&x<left+width&&y>=top&&y<top+height){const src=((y-top)*width+x-left)*4,alpha=bitmap[src+3]/255;for(let channel=0;channel<3;channel++)output[out+channel]=Math.round(bitmap[src+channel]+248*(1-alpha));}
   // Electron's bitmap is premultiplied; scale every channel for smooth edges.
   for(let channel=0;channel<4;channel++)output[out+channel]=Math.round(output[out+channel]*coverage);
  }
  const icon=nativeImage.createFromBitmap(output,{width:edge,height:edge}),bytes=icon.toPNG();
  const customFile=crypto.createHash('sha256').update(bytes).digest('hex')+'.png';
  fs.mkdirSync(folder,{recursive:true,mode:0o700});fs.writeFileSync(path.join(folder,customFile),bytes,{mode:0o600});
  const previous=read(),value={style:activate?'custom':previous.style,customFile,label:String(label||path.basename(filename)).slice(0,80)};
  apply(imageFor(value));persist(value);
  if(previous.customFile&&previous.customFile!==customFile)try{fs.unlinkSync(path.join(folder,previous.customFile));}catch{}
  return state();
 }
 return {state,restore,select,importFile};
};
