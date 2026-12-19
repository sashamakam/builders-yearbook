// This module is bundled into the Worker. Never retain the original JPEG's
// metadata, compressed scan data or bytes following the decoded image.
import jpeg from 'jpeg-js';
export function reencode(bytes){
 const {data,width,height}=jpeg.decode(bytes,{
   useTArray:true,tolerantDecoding:false,maxResolutionInMP:4.2,maxMemoryUsageInMB:52
 });
 if(width>2048||height>2048||!width||!height)throw Error('Image dimensions');
 const pixels={data,width,height};
 const encoded=jpeg.encode(pixels,85).data;
 return encoded.length<=1250000?encoded:jpeg.encode(pixels,62).data;
}
