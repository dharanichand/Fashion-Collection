// Header inspection is only a bounded preflight. Provider decoding/transcoding remains required.
function metadata(b){
  if(!Buffer.isBuffer(b)||b.length<24)throw Error('Truncated image');
  if(b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&b.toString('ascii',12,16)==='IHDR')return {type:'image/png',width:b.readUInt32BE(16),height:b.readUInt32BE(20)};
  if(b[0]===255&&b[1]===216&&b[2]===255){
    for(let p=2;p+8<b.length;){
      if(b[p++]!==255)throw Error('Invalid JPEG header');
      while(b[p]===255&&p<b.length)p++;
      const marker=b[p++];if(marker===0xd9||marker===0xda)break;
      if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;
      if(p+2>b.length)break;
      const n=b.readUInt16BE(p);if(n<2||p+n>b.length)break;
      if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)&&n>=8)return {type:'image/jpeg',height:b.readUInt16BE(p+3),width:b.readUInt16BE(p+5)};
      p+=n;
    }
    throw Error('JPEG dimensions not found');
  }
  if(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'){
    const chunk=b.toString('ascii',12,16);
    if(chunk==='VP8X'&&b.length>=30)return {type:'image/webp',width:b.readUIntLE(24,3)+1,height:b.readUIntLE(27,3)+1};
    if(chunk==='VP8L'&&b.length>=25&&b[20]===0x2f){
      const packed=b.readUInt32LE(21);
      return {type:'image/webp',width:(packed&0x3fff)+1,height:((packed>>>14)&0x3fff)+1};
    }
    if(chunk==='VP8 '&&b.length>=30&&b[23]===0x9d&&b[24]===0x01&&b[25]===0x2a)return {type:'image/webp',width:b.readUInt16LE(26)&0x3fff,height:b.readUInt16LE(28)&0x3fff};
    throw Error('WebP dimensions not found');
  }
  throw Error('Unsupported image format');
}
function validateImage(file){
  const m=metadata(file.buffer);
  if(m.type!==file.mimetype.replace('image/jpg','image/jpeg')||!m.width||!m.height||m.width>8000||m.height>8000||m.width*m.height>25_000_000)throw Error('File type or dimensions are not allowed');
  return m;
}
module.exports={metadata,validateImage};
