import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers
let input=CommandLine.arguments[1],output=CommandLine.arguments[2],preview=CommandLine.arguments[3]
guard let source=CGImageSourceCreateWithURL(URL(fileURLWithPath:input) as CFURL,nil),let image=CGImageSourceCreateImageAtIndex(source,0,nil),let space=CGColorSpace(name:CGColorSpace.sRGB) else {fatalError("Icon input could not be decoded")}
let size=1024
let bounds=CGRect(x:100,y:100,width:824,height:824)
func render(preview:Bool)->CGImage {
 let context=CGContext(data:nil,width:size,height:size,bitsPerComponent:8,bytesPerRow:size*4,space:space,bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
 if preview {context.setFillColor(CGColor(red:0.95,green:0.95,blue:0.95,alpha:1));context.fill(CGRect(x:0,y:0,width:size,height:size))}
 context.saveGState()
 context.addPath(CGPath(roundedRect:bounds,cornerWidth:184,cornerHeight:184,transform:nil))
 context.clip()
 context.interpolationQuality = .high
 context.draw(image,in:bounds)
 context.restoreGState()
 return context.makeImage()!
}
func write(_ image:CGImage,_ file:String){let dest=CGImageDestinationCreateWithURL(URL(fileURLWithPath:file) as CFURL,UTType.png.identifier as CFString,1,nil)!;CGImageDestinationAddImage(dest,image,nil);if !CGImageDestinationFinalize(dest) {fatalError("Icon encoding failed")}}
write(render(preview:false),output)
write(render(preview:true),preview)
