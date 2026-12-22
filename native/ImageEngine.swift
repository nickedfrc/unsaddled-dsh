import Foundation
import CoreGraphics
import ImageIO
import UniformTypeIdentifiers

func fail(_ text:String)->Never { FileHandle.standardError.write(Data((text+"\n").utf8));exit(1) }
let args=CommandLine.arguments
if args.count<8 {fail("Expected operation, input, output, width, height, format and quality.")}
let operation=args[1]
guard let source=CGImageSourceCreateWithURL(URL(fileURLWithPath:args[2]) as CFURL,nil),let image=CGImageSourceCreateImageAtIndex(source,0,[kCGImageSourceShouldCache:false] as CFDictionary) else {fail("Unsupported or malformed image.")}
let properties=(CGImageSourceCopyPropertiesAtIndex(source,0,nil) as? [CFString:Any]) ?? [:]
let type=CGImageSourceGetType(source) as String? ?? ""
let formats=["public.png":"png","public.jpeg":"jpeg","com.compuserve.gif":"gif","org.webmproject.webp":"webp"]
guard let sourceFormat=formats[type] else {fail("Unsupported image format.")}
let alpha = ![CGImageAlphaInfo.none,.noneSkipFirst,.noneSkipLast].contains(image.alphaInfo)
if operation=="metadata" {
 var data:[String:Any]=["width":image.width,"height":image.height,"format":sourceFormat,"pages":CGImageSourceGetCount(source),"depth":image.bitsPerComponent>8 ? "ushort":"uchar","space":image.colorSpace?.name==CGColorSpace.sRGB ? "srgb":"other","hasAlpha":alpha]
 if let orientation=properties[kCGImagePropertyOrientation]{data["orientation"]=orientation}
 if properties[kCGImagePropertyExifDictionary] != nil{data["exif"]=true}
 guard let json=try? JSONSerialization.data(withJSONObject:data,options:[.sortedKeys]) else{fail("Metadata encoding failed.")}
 FileHandle.standardOutput.write(json)
 exit(0)
}
let requestedWidth=Int(args[4]) ?? 0,requestedHeight=Int(args[5]) ?? 0
let orientation=(properties[kCGImagePropertyOrientation] as? NSNumber)?.intValue ?? 1
let originalWidth=orientation>=5 ? image.height:image.width
let originalHeight=orientation>=5 ? image.width:image.height
let scale=min(1,requestedWidth>0 ? Double(requestedWidth)/Double(originalWidth):1,requestedHeight>0 ? Double(requestedHeight)/Double(originalHeight):1)
let width=max(1,Int((Double(originalWidth)*scale).rounded(.down)))
let height=max(1,Int((Double(originalHeight)*scale).rounded(.down)))
guard let oriented=CGImageSourceCreateThumbnailAtIndex(source,0,[kCGImageSourceCreateThumbnailFromImageAlways:true,kCGImageSourceCreateThumbnailWithTransform:true,kCGImageSourceThumbnailMaxPixelSize:max(width,height),kCGImageSourceShouldCacheImmediately:true] as CFDictionary) else {fail("Image decode failed.")}
guard let space=CGColorSpace(name:CGColorSpace.sRGB),let context=CGContext(data:nil,width:width,height:height,bitsPerComponent:8,bytesPerRow:width*4,space:space,bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue) else {fail("Pixel buffer allocation failed.")}
context.interpolationQuality = .high
context.draw(oriented,in:CGRect(x:0,y:0,width:width,height:height))
if operation=="encode" {
 guard let output=context.makeImage() else {fail("Raster conversion failed.")}
 let codec=args[6]=="jpeg" ? UTType.jpeg.identifier:UTType.png.identifier
 guard let dest=CGImageDestinationCreateWithURL(URL(fileURLWithPath:args[3]) as CFURL,codec as CFString,1,nil) else{fail("Image destination failed.")}
 let quality=max(1,min(100,Int(args[7]) ?? 85))
 CGImageDestinationAddImage(dest,output,[kCGImageDestinationLossyCompressionQuality:Double(quality)/100] as CFDictionary)
 if !CGImageDestinationFinalize(dest){fail("Image encoding failed.")}
}
let result:[String:Any]=["width":width,"height":height]
FileHandle.standardOutput.write(try! JSONSerialization.data(withJSONObject:result,options:[.sortedKeys]))
