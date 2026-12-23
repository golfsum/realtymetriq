'use strict';
// Local preflight, not supplier-specific approval.
async function inspectPrintFile(file){
 if(!file||!file.size||file.size>25*1024*1024)throw Error('Choose a non-empty PDF, PNG or JPEG under 25 MB.');
 const bytes=new Uint8Array(await file.slice(0,1024).arrayBuffer());
 const png=bytes.length>=24&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v),jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 const pdf=new TextDecoder().decode(bytes).startsWith('%PDF-');
 if(!png&&!jpg&&!pdf)throw Error('The file contents do not match PDF, PNG or JPEG.');
 if(pdf){if(!/\.pdf$/i.test(file.name))throw Error('PDF files must have a .pdf extension.');return {kind:'PDF',note:'PDF signature verified; page count, trim size, colors and bleed still need supplier review.'};}
 if(png&&!/\.png$/i.test(file.name)||jpg&&!/\.jpe?g$/i.test(file.name))throw Error('File extension does not match its image format.');
 const u=URL.createObjectURL(file);try{const image=new Image();await new Promise((ok,fail)=>{image.onload=ok;image.onerror=()=>fail(Error('The image could not be decoded.'));image.src=u});if(image.naturalWidth*image.naturalHeight>40000000)throw Error('Image exceeds the 40 megapixel safety limit.');if(!image.naturalWidth||!image.naturalHeight)throw Error('Invalid image dimensions.');return {kind:png?'PNG':'JPEG',width:image.naturalWidth,height:image.naturalHeight};}finally{URL.revokeObjectURL(u)}
}
function printImageCheck(info,size){
 if(!info)return 'Checking original artwork…';
 if(info.note)return info.note;
 const m=String(size).match(/(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)/i);if(!m)return info.width+' × '+info.height+' px';
 let w=+m[1],h=+m[2];if((info.width>info.height)!==(w>h))[w,h]=[h,w];
 const dpi=Math.floor(Math.min(info.width/w,info.height/h)),delta=Math.abs((info.width/info.height)/(w/h)-1);
 const resolution=dpi<100?'Low resolution for the selected print size.':dpi<150?'Resolution is below 150 DPI.':dpi<300?'Below 300 DPI; ask the supplier whether it is suitable for this material.':'At least 300 effective DPI before bleed.';
 return info.width+' × '+info.height+' px · approximately '+dpi+' DPI at '+w+' × '+h+' in. '+resolution+(delta>.04?' Image aspect ratio differs from the selected trim size; cropping or resizing may be required.':' Image proportions are close to the selected trim size.')+' Supplier bleed and color profile are not validated.';
}
