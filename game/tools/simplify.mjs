// stdin: JSON list of {in,out,target,error,lock}; each .in holds [nv,ni] + pos(f32*3) + attr(f32*5: normal, uv) + index(u32)
import fs from 'fs';
const {MeshoptSimplifier:S}=await import(process.argv[2]);await S.ready;S.useExperimentalFeatures=true;
for(const j of JSON.parse(fs.readFileSync(0,'utf8'))){
  const b=fs.readFileSync(j.in),[nv,ni]=new Uint32Array(b.buffer.slice(b.byteOffset,b.byteOffset+8));let o=b.byteOffset+8;
  const take=(T,n)=>{const a=new T(b.buffer.slice(o,o+n*4));o+=n*4;return a;};const pos=take(Float32Array,nv*3),at=take(Float32Array,nv*5),lk=take(Uint32Array,nv),idx=take(Uint32Array,ni);
  const lock=new Uint8Array(nv);lk.forEach((v,i)=>lock[i]=v);
  const [r,e]=S.simplifyWithAttributes(idx,pos,3,at,5,[.25,.25,.25,.6,.6],lock,Math.min(ni,j.target*3),j.error,j.lock?['LockBorder']:[]);
  fs.writeFileSync(j.out,Buffer.from(r.buffer,r.byteOffset,r.byteLength));
}
