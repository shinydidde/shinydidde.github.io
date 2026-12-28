const fs=require('fs');const sr=44100,bpm=76,B=60/bpm,BARS=32,T=(BARS*4+6)*B+4,N=Math.floor(T*sr);
let seed=7;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};const nz=()=>rnd()*2-1;
const dry=[new Float32Array(N),new Float32Array(N)],wet=[new Float32Array(N),new Float32Array(N)];
const f=m=>440*Math.pow(2,(m-69)/12);
const put=(b,at,pan,g,send)=>{const s=Math.floor(at*sr),l=Math.cos((pan+1)*Math.PI/4)*g,r=Math.sin((pan+1)*Math.PI/4)*g;for(let i=0;i<b.length&&s+i<N;i++){if(s+i<0)continue;dry[0][s+i]+=b[i]*l;dry[1][s+i]+=b[i]*r;wet[0][s+i]+=b[i]*l*send;wet[1][s+i]+=b[i]*r*send}};
// nylon string: plucked delay line with a fractional, slightly dull loop
function pluck(m,dur,vel){const fr=f(m),P=sr/fr-0.5,n=Math.floor(P)-1,fra=P-1-n+0,L=n+3,d=new Float32Array(L),out=new Float32Array(Math.floor(dur*sr));
 let lp=0;const br=0.25+0.4*vel;const ex=new Float32Array(L);for(let i=0;i<L;i++){lp+=br*(nz()-lp);ex[i]=lp}
 const pk=Math.floor(L*0.19);for(let i=0;i<L;i++)d[i]=ex[i]-0.75*ex[(i+L-pk)%L];let mean=d.reduce((a,b)=>a+b)/L;for(let i=0;i<L;i++)d[i]-=mean;
 let w=0,ap=0,px=0,prev=0;const decay=Math.pow(0.001,1/(fr*(m<50?5.5:m<62?4:2.8)));const c=(1-fra)/(1+fra);
 for(let i=0;i<out.length;i++){const x=d[w];const y=(0.5*x+0.5*prev)*decay;prev=x;const a=c*y+px-c*ap;px=y;ap=a;d[w]=a;w=(w+1)%(n+1);out[i]=x*vel}
 // body
 let b1=0,b2=0,h=0;const w0=2*Math.PI*190/sr,r=0.985;for(let i=0;i<out.length;i++){const x=out[i];const y=x*0.05+2*r*Math.cos(w0)*b1-r*r*b2;b2=b1;b1=y;h+=0.32*(x-h);out[i]=(h*0.9+y*0.35)*Math.min(1,(out.length-i)/2000)}
 return out}
// bamboo flute: one breath over a phrase, sliding between notes
function flute(notes,gain){let t=0;const tot=notes.reduce((a,n)=>a+n[1],0)*B+0.35,out=new Float32Array(Math.floor(tot*sr));const ev=[];for(const [m,l] of notes){ev.push([t,m,l*B]);t+=l*B}
 let ph=0,cur=null,env=0,k=0,bp1=0,bp2=0,vp=0;for(let i=0;i<out.length;i++){const s=i/sr;while(k<ev.length-1&&s>=ev[k+1][0])k++;const [t0,m,l]=ev[k];const since=s-t0;
  const on=m!==null&&since<l-0.045&&s<t;if(m!==null){if(cur===null)cur=m-1.2;cur+=(m-cur)*(1-Math.exp(-1/(sr*0.032)))}
  const tgt=on?(0.72+0.28*Math.min(1,since/0.35))*(1-0.28*Math.max(0,since/l-0.55)):0;env+=(tgt-env)*(1-Math.exp(-1/(sr*(on?0.055:0.11))));
  vp+=2*Math.PI*(4.7+0.3*Math.sin(s*0.9))/sr;const vib=Math.min(1,Math.max(0,since-0.28)/0.5)*0.16;const fr=f((cur??60)+vib*Math.sin(vp));ph+=2*Math.PI*fr/sr;
  const e2=env*env;const q=0.965,wc=2*Math.PI*Math.min(fr*1.02,6000)/sr;const y=nz()*0.05+2*q*Math.cos(wc)*bp1-q*q*bp2;bp2=bp1;bp1=y;
  out[i]=gain*(env*(Math.sin(ph)+ (0.10+0.16*e2)*Math.sin(2*ph+0.3)+0.10*e2*Math.sin(3*ph+0.9)+0.025*e2*Math.sin(4*ph))*(1+0.05*Math.sin(vp+0.5))+env*y*0.22)}return out}
function pad(ms,dur,g){const out=new Float32Array(Math.floor((dur+1.6)*sr));for(const m of ms)for(const de of[-0.05,0.04]){const fr=f(m+de),p=rnd()*6.28;for(let i=0;i<out.length;i++){const s=i/sr,e=Math.min(1,s/1.5)*Math.min(1,(dur+1.6-s)/1.6);const w=2*Math.PI*fr*s+p;out[i]+=g*e*(Math.sin(w)+0.3*Math.sin(2*w)*(0.6+0.4*Math.sin(s*0.7+p))+0.1*Math.sin(3*w))}}return out}
function bass(m,dur,g){const o=new Float32Array(Math.floor(dur*sr));const fr=f(m);for(let i=0;i<o.length;i++){const s=i/sr;o[i]=g*Math.min(1,s/0.012)*Math.exp(-s*1.1)*Math.min(1,(dur-s)/0.08)*(Math.sin(2*Math.PI*fr*s)+0.35*Math.exp(-s*3)*Math.sin(4*Math.PI*fr*s))}return o}
function drum(kind,g){const L=kind==='lo'?0.55:0.16,o=new Float32Array(Math.floor(L*sr));let p=0,h=0;for(let i=0;i<o.length;i++){const s=i/sr;if(kind==='lo'){const fr=78+55*Math.exp(-s*32);p+=2*Math.PI*fr/sr;h+=0.12*(nz()-h);o[i]=g*(Math.sin(p)*Math.exp(-s*9)+h*0.5*Math.exp(-s*60))}else{const fr=kind==='hi'?330:0;p+=2*Math.PI*fr/sr;const x=nz();h+=0.3*(x-h);o[i]=g*((kind==='hi'?0.5*Math.sin(p)*Math.exp(-s*34):0)+(x-h)*(kind==='hi'?0.18:0.35)*Math.exp(-s*(kind==='hi'?70:38)))}}return o}
// D  Bm  G  A : [bass, strings low to high]
const C={D:[38,50,57,62,66,69],Bm:[35,47,54,59,62,66],G:[31,43,50,59,62,67],A:[33,45,52,57,64,69],Dx:[38,50,57,62,64,69]};
const prog=['D','Bm','G','A', 'D','Bm','G','A','D','Bm','G','D', 'G','A','Bm','D','G','A','G','D', 'D','Bm','G','A','D','Bm','G','D', 'G','A','D','Dx'];
const A1=[[[69,1.5],[71,.5],[69,1],[66,1],[64,1],[66,1],[62,2]],[[59,1],[62,1],[64,1],[66,1],[64,3],[null,1]],[[69,1.5],[71,.5],[74,1],[71,1],[69,1],[66,1],[71,2]],[[69,.5],[66,.5],[64,1],[62,1],[59,1],[62,3.5],[null,.5]]];
const B1=[[[74,1.5],[76,.5],[74,1],[71,1],[69,2],[76,2]],[[78,1.5],[76,.5],[74,1],[71,1],[69,3],[null,1]],[[71,1],[74,1],[71,1],[69,1],[64,2],[69,2]],[[71,1],[69,1],[66,1],[64,1],[62,3.5],[null,.5]]];
const at=(bar,beat=0)=>0.25+(bar*4+beat)*B;
prog.forEach((c,b)=>{const q=C[c],last=b===BARS-1;const pat=[1,2,3,4,5,4,3,2];if(last){q.forEach((m,i)=>put(pluck(m+(i?0:12),5,0.55),at(b)+i*0.045,-0.25+i*0.06,0.5,0.35));put(bass(q[0]+0,4.5,0.2),at(b),0,1,0.1);put(pad([62,69,74],5,0.012),at(b),0,1,0.7);return}
 pat.forEach((i,k)=>{if(b<2&&k%2&&k>4)return;const v=(k===0?0.62:k===4?0.5:0.36)+rnd()*0.08;put(pluck(q[i],B*(k===0?3.6:2.2),v),at(b,k/2)+(k%2?0.012:0)+rnd()*0.009,-0.28+0.05*i,0.62,0.22)});
 if(b>=4){put(bass(q[0]<34?q[0]+12:q[0],B*2.6,0.17),at(b),0,1,0.04);put(bass(q[0]<34?q[0]+12:q[0],B*1.3,0.1),at(b,2.5),0,1,0.04)}
 if(b>=2)put(pad([q[3],q[4],q[5]],B*4,b>=12&&b<28?0.012:0.008),at(b)-0.35,0.15,1,0.8);
 if(b>=12&&b<30){put(drum('lo',0.24),at(b),0.05,1,0.12);put(drum('hi',0.13),at(b,1),0.22,1,0.25);put(drum('lo',0.15),at(b,2.5),0.05,1,0.12);put(drum('hi',0.15),at(b,3),0.22,1,0.25);for(let k=0;k<8;k++)put(drum('sh',(k%2?0.05:0.028)*(0.8+rnd()*0.4)),at(b,k/2)+rnd()*0.006,-0.35,1,0.2)}});
const sing=(ph,b0,g,tr=0,pan=0.1)=>ph.forEach((p,i)=>put(flute(p.map(([m,l])=>[m===null?null:m+12*tr,l]),g),at(b0+i*2),pan,1,0.5));
sing(A1,4,0.15);sing(B1,12,0.15);sing(A1,20,0.15);
// second voice: a low line under the last verse
put(flute([[62,4],[59,4],[59,4],[57,4],[62,4],[62,4],[59,4],[57,4]],0.055),at(20),-0.35,1,0.6);
put(flute([[71,2],[74,2],[69,2],[64,2],[62,5]],0.11),at(28),0.1,1,0.6);
// glockenspiel-like drops on the off bars
for(const [b,m] of [[3,81],[7.5,86],[11.5,83],[15.5,81],[19.5,86],[23.5,81],[27.5,86],[29.5,83],[31.5,86]]){[0,2].forEach((k)=>{const o=new Float32Array(sr*2);const fr=f(m-(k?5:0));for(let i=0;i<o.length;i++){const s=i/sr;o[i]=0.035*Math.exp(-s*3.2)*(Math.sin(6.2832*fr*s)+0.25*Math.exp(-s*8)*Math.sin(6.2832*fr*2.76*s))}put(o,at(b,k*0.25),0.4-k*0.3,1,0.9)})}
// room: eight delay lines feeding each other
const DL=[1423,1777,2137,2473,2927,3331,3709,4201].map(x=>new Float32Array(x)),ix=DL.map(()=>0),lpv=DL.map(()=>0);const out=[new Float32Array(N),new Float32Array(N)];
for(let i=0;i<N;i++){const r=DL.map((d,k)=>d[ix[k]]);const s=r.reduce((a,b)=>a+b)*0.25;for(let k=0;k<8;k++){lpv[k]+=0.34*((r[k]-s)*0.87-lpv[k]);DL[k][ix[k]]=lpv[k]+(k%2?wet[1][i]:wet[0][i])*0.35;ix[k]=(ix[k]+1)%DL[k].length}
 out[0][i]=dry[0][i]+(r[0]+r[2]-r[4]+r[6])*0.55;out[1][i]=dry[1][i]+(r[1]+r[3]-r[5]+r[7])*0.55}
// the stream underneath
let a=[0,0],b=[0,0];for(let i=0;i<N;i++){const s=i/sr,e=Math.min(1,s/2)*Math.min(1,(T-s)/3.5)*(0.8+0.2*Math.sin(s*0.5));for(const c of[0,1]){const x=nz();a[c]+=0.16*(x-a[c]);b[c]+=0.03*(a[c]-b[c]);out[c][i]+=(a[c]-b[c])*0.022*e*(1+0.35*Math.sin(s*(2.1+c)+Math.sin(s*3.7)))}}
let pk=0,rm=0;for(const c of out)for(let i=0;i<N;i++){pk=Math.max(pk,Math.abs(c[i]));rm+=c[i]*c[i]}rm=Math.sqrt(rm/2/N);const g=0.115/rm;
const buf=Buffer.alloc(44+N*4);buf.write('RIFF',0);buf.writeUInt32LE(36+N*4,4);buf.write('WAVEfmt ',8);buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(2,22);buf.writeUInt32LE(sr,24);buf.writeUInt32LE(sr*4,28);buf.writeUInt16LE(4,32);buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(N*4,40);
let mx=0,clip=0;for(let i=0;i<N;i++){const e=Math.min(1,(N-i)/(3*sr));for(const c of[0,1]){let x=out[c][i]*g*e;const y=Math.abs(x)>0.6?Math.sign(x)*(0.6+0.35*Math.tanh((Math.abs(x)-0.6)/0.35)):x;if(Math.abs(x)>0.6)clip++;mx=Math.max(mx,Math.abs(y));buf.writeInt16LE(Math.round(y*32000),44+i*4+c*2)}}
fs.writeFileSync('song.wav',buf);console.log('sec',T.toFixed(1),'peak/rms before',(pk/rm).toFixed(1),'peak',mx.toFixed(2),'softened',(clip/N/2*100).toFixed(2)+'%');
// checks: tuning of plucks and flute, loudness over time
const tune=(o,fr)=>{let best=0,bf=0;for(let c=-60;c<=60;c+=2){const w=2*Math.PI*fr*Math.pow(2,c/1200)/sr;let re=0,im=0;const s0=Math.floor(0.3*sr);for(let i=0;i<sr*0.8;i++){const h=0.5-0.5*Math.cos(2*Math.PI*i/(sr*0.8));re+=o[s0+i]*h*Math.cos(w*i);im+=o[s0+i]*h*Math.sin(w*i)}const p=re*re+im*im;if(p>best){best=p;bf=c}}return bf};
console.log('cents off, strings',[38,45,50,57,62,66,69].map(m=>tune(pluck(m,2,0.5),f(m))).join(' '),'flute',[62,69,78].map(m=>tune(flute([[m,3]],1),f(m))).join(' '));
const lv=[];for(let b=0;b<BARS;b+=2){let s=0;const i0=Math.floor(at(b)*sr),n=Math.floor(8*B*sr);for(let i=i0;i<i0+n;i++)s+=(out[0][i]*g)**2;lv.push((10*Math.log10(s/n)).toFixed(0))}console.log('level',lv.join(' '));
