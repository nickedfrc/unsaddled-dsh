const path=require('node:path');
const {Jimp,ResizeStrategy}=require(path.resolve(__dirname,'../../../portable-images/node_modules/jimp'));
class PortableImage {
 constructor(data,options={}){this.data=Buffer.from(data);this.options={...options};}
 clone(){return new PortableImage(this.data,{...this.options});}
 rotate(){return this;} toColourspace(){return this;}
 resize(size){this.options.resize={...size};return this;}
 raw(){this.options.raw=true;return this;}
 jpeg({quality=85}={}){this.options.format='image/jpeg';this.options.quality=quality;return this;}
 png(){this.options.format='image/png';return this;}
 async metadata(){
  const image=await Jimp.read(this.data);const format=image.mime?.split('/')[1];
  if(!['png','jpeg','gif'].includes(format))throw Error('This portable backend supports PNG, JPEG and GIF.');
  const hasAlpha=format==='png'?[4,6].includes(this.data[25])||this.data.includes(Buffer.from('tRNS')):format==='gif';
  const info={format,width:image.bitmap.width,height:image.bitmap.height,hasAlpha,space:'srgb',depth:'uchar',pages:1};
  if(['Exif','iCCP','eXIf','tEXt','iTXt','zTXt'].some(tag=>this.data.includes(Buffer.from(tag))))info.exif=true;
  return info;
 }
 async toBuffer(options={}){
  const image=await Jimp.read(this.data);const source=this.options.resize||{};
  const scale=Math.min(1,source.width?source.width/image.bitmap.width:1,source.height?source.height/image.bitmap.height:1);
  if(scale<1)image.resize({w:Math.max(1,Math.floor(image.bitmap.width*scale)),h:Math.max(1,Math.floor(image.bitmap.height*scale)),mode:ResizeStrategy.BILINEAR});
  const data=this.options.raw?image.bitmap.data:await image.getBuffer(this.options.format||'image/png',{quality:this.options.quality||85});
  return options.resolveWithObject?{data,info:{width:image.bitmap.width,height:image.bitmap.height}}:data;
 }
}
module.exports=data=>new PortableImage(data);
