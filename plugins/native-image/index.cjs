const fs=require('node:fs/promises');
const os=require('node:os');
const path=require('node:path');
const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const run=promisify(execFile);
const engine=path.join(__dirname,'image-engine');
function imageSegments(data){
  const segments=[];
  if(data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))){
    let offset=8;while(offset+12<=data.length){const length=data.readUInt32BE(offset);if(offset+12+length>data.length)throw Error('Malformed PNG chunk.');const type=data.toString('ascii',offset+4,offset+8);segments.push({start:offset,end:offset+12+length,metadata:['eXIf','iCCP','tEXt','zTXt','iTXt'].includes(type)});offset+=12+length;}return {start:8,segments};
  }
  if(data[0]===255&&data[1]===216){let offset=2;while(offset+4<=data.length){if(data[offset]!==255)throw Error('Malformed JPEG segment.');const marker=data[offset+1];if(marker===218||marker===217){segments.push({start:offset,end:data.length,metadata:false});break;}const length=data.readUInt16BE(offset+2);if(length<2||offset+length+2>data.length)throw Error('Malformed JPEG segment.');segments.push({start:offset,end:offset+length+2,metadata:(marker>=225&&marker<=239)||marker===254});offset+=length+2;}return {start:2,segments};}
  return {start:0,segments:[{start:0,end:data.length,metadata:false}]};
}
function stripMetadata(data){const {start,segments}=imageSegments(data);return Buffer.concat([data.subarray(0,start),...segments.filter(p=>!p.metadata).map(p=>data.subarray(p.start,p.end))]);}
class ImagePipeline {
  constructor(data,options={}) {this.data=Buffer.from(data);this.options={...options};}
  clone(){return new ImagePipeline(this.data,{...this.options});}
  rotate(){return this;}
  toColourspace(name){if(name!=='srgb')throw Error('Only sRGB is supported.');return this;}
  resize(options){this.options.resize={...options};return this;}
  raw(){this.options.raw=true;return this;}
  jpeg(options={}){this.options.format='jpeg';this.options.quality=options.quality??85;return this;}
  png(){this.options.format='png';return this;}
  async execute(operation){
    const dir=await fs.mkdtemp(path.join(os.tmpdir(),'unsaddled-image-'));
    try{
      const input=path.join(dir,'input'),output=path.join(dir,'output');await fs.writeFile(input,this.data,{mode:0o600});
      const size=this.options.resize||{};
      const {stdout}=await run(engine,[operation,input,output,String(size.width||0),String(size.height||0),this.options.format||'png',String(this.options.quality||85)],{timeout:30000,maxBuffer:1024*1024});
      const info=JSON.parse(stdout);
      return {info,data:operation==='encode'?stripMetadata(await fs.readFile(output)):Buffer.alloc(0)};
    }finally{await fs.rm(dir,{recursive:true,force:true});}
  }
  async metadata(){const info=(await this.execute('metadata')).info;delete info.exif;if(imageSegments(this.data).segments.some(p=>p.metadata))info.exif=true;return info;}
  async toBuffer(options={}){const result=await this.execute(this.options.raw?'decode':'encode');return options.resolveWithObject?result:result.data;}
}
module.exports=process.platform==='darwin' && process.env.UNSADDLED_IMAGE_BACKEND!=='portable' ? (data)=>new ImagePipeline(data) : require('./portable.cjs');
