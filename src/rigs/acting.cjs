// Acting rigs for Pip and Vale. Feet at y=0 in local units, facing right when face=1.
// Every pose is a pure function of time. Hand targets are exact, so contact with props is real.
const station = require('./station.cjs')
const { ink, deep, teal, aqua, red, sun, gold, milk, paper } = station.kit
const { clamp, smooth, mix, push, out, finish, rect, oval, dot, line, path, star } = station.kit
const { PI, sin, cos, abs, floor, min, max } = Math,
  T = 2 * PI
const plum = '#402641',
  jam = '#a33352',
  pink = '#f79ba9'
let g, t
const FACES={
 calm:{open:.88,low:0,bh:0,ba:0,sm:.4,gp:0,mw:1,ear:0,pup:1,asym:0,teeth:0},
 happy:{open:.92,low:.4,bh:10,ba:.12,sm:1,gp:.6,mw:1.25,ear:.2,pup:1.12,asym:0,teeth:1},
 worried:{open:1,low:0,bh:8,ba:.55,sm:-.7,gp:.1,mw:.85,ear:-.6,pup:.8,asym:0,teeth:0},
 shock:{open:1.28,low:0,bh:20,ba:.1,sm:-.1,gp:1.25,mw:.72,ear:.45,pup:.5,asym:0,teeth:0},
 angry:{open:.66,low:.16,bh:-10,ba:-.55,sm:-.9,gp:.3,mw:1.05,ear:-.8,pup:.85,asym:0,teeth:1},
 sad:{open:.55,low:0,bh:3,ba:.7,sm:-1.1,gp:0,mw:.8,ear:-1.1,pup:1.1,asym:0,teeth:0},
 sly:{open:.46,low:.18,bh:-2,ba:-.2,sm:.8,gp:0,mw:.95,ear:.1,pup:1,asym:1,teeth:0},
 confused:{open:.95,low:.05,bh:4,ba:.08,sm:-.35,gp:0,mw:.7,ear:-.25,pup:.85,asym:-1.2,teeth:0},
 proud:{open:0,low:1,bh:13,ba:.05,sm:.95,gp:0,mw:1.1,ear:.3,pup:1,asym:0,teeth:0},
 strain:{open:0,low:-1,bh:-9,ba:-.4,sm:-.5,gp:.5,mw:1.2,ear:-.6,pup:1,asym:0,teeth:2}
}
const BASE={x:0,y:0,s:1,face:1,turn:.35,body:.15,lean:0,sq:0,crouch:0,ht:0,hx:0,hy:0,L:[-62,-52],R:[62,-52],lh:'rest',rh:'rest',
 FL:[-26,0],FR:[26,0],px:.3,py:0,tail:0,shake:0,talk:1,...FACES.calm}
const QUICK=new Set(['px','py','open','low','bh','ba','pup'])
const lerp=(a,b,r)=>Array.isArray(b)?b.map((v,i)=>mix(a[i],v,r)):typeof b==='number'?mix(a,b,r):r>.45?b:a
// Anticipate, pass the target, settle.
const swing=p=>p<=0?0:p>=1?1:p<.2?-.09*sin(PI*p/.2):(q=>1+2.35*q**3+1.35*q*q)((p-.2)/.8-1)
const EASE={act:swing,io:x=>smooth(clamp(x)),lin:clamp,snap:x=>{x=clamp(x)-1;return 1+2.7*x**3+1.7*x*x},out:x=>1-(1-clamp(x))**3}
const expand=o=>o.e?{...FACES[o.e],...o}:o
function play(keys,t){
 let first=expand(keys[0][1]),cur={...BASE,...first},target={...cur},dy=0,dsq=0
 for(let i=1;i<keys.length;i++){
  const [at,raw,opt={}]=keys[i],pose=expand(raw),d=opt.d||.42,kind=opt.k||'act'
  if(t<at-.18)break
  target={...target,...pose}
  const r=EASE[kind]((t-at)/d),quick=smooth(clamp((t-at+.12)/.15)),move=(kind==='act'||kind==='snap')?smooth(clamp((t-at)/d)):r,next={...cur}
  for(const k in pose){if(k==='e')continue
   next[k]=lerp(cur[k],target[k],QUICK.has(k)?quick:k==='x'||k==='y'||k==='s'?move:k==='turn'||k==='body'?clamp(r):r)}
  cur=next
  if(opt.hop){const q=(t-at)/d
   if(q<0)dsq-=.17*sin(PI*clamp((t-at+.18)/.18)*.5);else if(q<1){dy-=opt.hop*4*q*(1-q);dsq+=.12*cos(PI*q)**2*(q<.5?1:.7)-(q<.12?.29*(1-q/.12):0)}
   else dsq-=.19*Math.exp(-(t-at-d)*11)*cos((t-at-d)*19)}
 }
 cur.y+=dy;cur.sq+=dsq;cur.air=dy;return cur
}
function limb(x,y,tx,ty,len,bend,w,col){
 let dx=tx-x,dy=ty-y,d=Math.hypot(dx,dy)||1,k=min(1,len/d);tx=x+dx*k;ty=y+dy*k;d=min(d,len)
 // bend -1 = knee. Otherwise the elbow drops down and away from the body on side `bend`.
 const out=bend*(-dy)/d+1.3*dx/d,way=bend===-9?-1:Math.tanh(out*5),h=Math.sqrt(max(0,(len/2)**2-(d/2)**2))*way,mx=(x+tx)/2-dy*k/d*h,my=(y+ty)/2+dx*k/d*h
 for(const [c,z] of [[ink,w+10],[col,w]]){g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+(mx-x)*1.12,y+(my-y)*1.12,mx,my);g.quadraticCurveTo(mx+(tx-mx)*.12+(mx-x)*.12,my+(ty-my)*.12+(my-y)*.12,tx,ty);finish(null,c,z)}
 return [tx,ty,Math.atan2(ty-my,tx-mx)]
}
function hand(x,y,a,mode,col,flip){
 push(x,y,1,a-PI/2,1)
 const f=(fx,fy,X,Y,w=11)=>{line(fx,fy,X,Y,ink,w+8);line(fx,fy,X,Y,col,w)}
 if(mode==='open'){f(-9,8,-18,27);f(0,10,0,31);f(9,8,18,27);f(flip*-12,0,flip*-26,8)}
 if(mode==='point'){f(2,10,2,40,10);f(flip*-10,2,flip*-19,12)}
 if(mode==='flat'){f(-7,8,-10,24);f(6,8,9,24)}
 if(mode==='thumb')f(flip*-6,-3,flip*-10,-29,12)
 oval(0,4,18,17,col,ink,4.5)
 if(mode==='open'||mode==='flat')oval(0,4,14,13,col)
 if(mode==='grip')for(let i of [-1,0,1])line(i*8,8,i*8,16,ink,3)
 out()
}
function eye(x,y,rx,ry,p,side,skin,slit){
 const open=p.open*(p.blink??1)
 if(open<.14){const up=p.low>.5?1:p.low<-.5?0:-.45
  if(up===0){path(side>0?`M${x+15} ${y-12} L${x-12} ${y} L${x+15} ${y+12}`:`M${x-15} ${y-12} L${x+12} ${y} L${x-15} ${y+12}`,null,slit?milk:ink,6)}
  else {g.beginPath();g.moveTo(x-rx,y+4*up);g.quadraticCurveTo(x,y-24*up,x+rx,y+4*up);finish(null,slit?milk:ink,6)}
  return}
 const big=max(1,open);g.save();g.beginPath();g.ellipse(x,y,rx*(1+(big-1)*.5),ry*big,0,0,T);g.save();g.clip()
 rect(x-40,y-50,80,100,milk)
 const X=x+p.px*rx*.48,Y=y+p.py*ry*.45,pr=p.pup
 if(slit)oval(X,Y,10.5*pr,17*pr,ink);else oval(X,Y,11.5*pr,15.5*pr,ink)
 dot(X-3.5,Y-7*pr,4.3*min(1,pr+.2),paper)
 const tilt=side*p.ba*.62
 if(open<1){push(x,y-ry+2*ry*(1-open),1,tilt);rect(-50,-80,100,80,skin);line(-40,0,40,0,ink,5);out()}
 if(p.low>0){push(x,y+ry-ry*.85*p.low);oval(0,34,44,34,skin,ink,4);out()}
 g.restore();g.beginPath();g.ellipse(x,y,rx*(1+(big-1)*.5),ry*big,0,0,T);finish(null,ink,4);g.restore()
}
function brow(x,y,side,p,col,w){
 const up=min(15,p.bh)+(p.asym*side>0?abs(p.asym)*11:-abs(p.asym)*4)
 push(x,y-up,1,side*p.ba);g.beginPath();g.moveTo(-w,3);g.quadraticCurveTo(0,-6-abs(p.asym)*2,w,3);finish(null,col,8);out()
}
function mouth(x,y,p,voice,t,base){
 const v=p.talk*voice,gape=max(p.gp*(v>.05?.45:1),v*.95),W=base*p.mw*(1-.24*v*(.5+.5*sin(t*23)))*(1-.12*max(0,gape-.5)),sm=p.sm,cy=-sm*8,sk=p.asym*5
 if(gape<.09){g.beginPath();g.moveTo(x-W,y+cy+sk);g.quadraticCurveTo(x,y+sm*13,x+W,y+cy-sk);finish(null,ink,5);return}
 const h=9+gape*25,round=clamp((.86-p.mw)*6)*clamp((gape-.6)*3),shape=()=>{if(round>.5){g.beginPath();g.ellipse(x,y+h*.5-2,W*.78,h*.62,0,0,T);return}g.beginPath();g.moveTo(x-W,y+cy*.8+sk);g.quadraticCurveTo(x,y+sm*6-3,x+W,y+cy*.8-sk);g.bezierCurveTo(x+W*.92,y+h,x+W*.45,y+h+4,x,y+h+4);g.bezierCurveTo(x-W*.45,y+h+4,x-W*.92,y+h,x-W,y+cy*.8+sk);g.closePath()}
 g.save();shape();g.fillStyle='#5b1a2b';g.fill();g.clip();oval(x,y+h+3,W*.62,h*.45,'#f2788a')
 if(p.teeth){rect(x-W-4,y-16,2*W+8,p.teeth>1?14+h*.45:18,paper);if(p.teeth>1){rect(x-W-4,y+h*.45,2*W+8,40,paper);line(x-W,y+h*.42,x+W,y+h*.42,ink,3)}}
 g.restore();shape();finish(null,ink,5)
}
function ears(who,p,lag){
 for(const d of [-1,1]){
  const far=d>0?1:-1,X=d*(58-(far>0?14*p.turn:-2*p.turn))-p.turn*7
  push(X,-50,d,(p.ear<0?-p.ear*.62:-p.ear*.12)+lag*d*.5+(p.asym<0&&d>0?.5:0),1)
  if(who==='pip'){path('M-30 12 L25 -47 Q31 -50 31 -40 L27 26Z','#ef733a',ink,6);path('M-10 1 L20 -30 L18 12Z',plum)}
  else{path('M-32 12 L17 -39 Q26 -46 27 -33 L30 28Z',ink,ink,5);path('M-9 -2 L16 -25 L17 10Z','#eb8268')}
  out()}
}
function headPip(p,t,voice,lag){
 const k=p.turn,s=k*23,jaw=max(p.gp*.8,voice)*13,skin='#ef733a'
 if(k<.86){
  ears('pip',p,lag)
  g.beginPath();g.moveTo(-83,-15);g.quadraticCurveTo(-84,-54,-48,-62);g.quadraticCurveTo(0,-76,48,-62);g.quadraticCurveTo(84,-54,83,-15);g.lineTo(106-20*k,6);g.quadraticCurveTo(66,68+jaw,s*.4,65+jaw);g.quadraticCurveTo(-61,68+jaw,-106,7);g.closePath();finish(skin,ink,6)
  g.save();g.clip();push(s);g.beginPath();g.moveTo(0,8);g.quadraticCurveTo(34,-6,112-s,9);g.lineTo(100,110);g.lineTo(-130,110);g.lineTo(-108-s,9);g.quadraticCurveTo(-34,-6,0,8);finish(milk);out();g.restore()
  g.beginPath();g.moveTo(-106,7);g.quadraticCurveTo(-61,68+jaw,s*.4,65+jaw);g.quadraticCurveTo(66,68+jaw,106-20*k,6);finish(null,ink,6)
  for(const d of [-1,1])oval(s+d*(66-(d>0?17*k:0)),21,11,6,pink)
  for(const d of [-1,1]){const w=d>0?1-.24*k:1;eye(s+d*(33-(d>0?5*k:0)),-13,17.5*w,21,p,d,skin);brow(s+d*(33-(d>0?5*k:0)),-41,d,p,plum,15*w)}
  push(s*1.42,0);path('M-14 17 Q0 11 15 17 Q2 41 -14 17Z',ink);oval(-4,18,4,2.2,'#ffffffb0');mouth(0,42,p,voice,t,22);out()
 }else{
  push(-16,-52,1,(p.ear<0?-.9*-p.ear:-.05)-lag*.5);path('M-30 14 L-8 -52 Q-2 -58 3 -49 L25 18Z',skin,ink,6);path('M-14 8 L-5 -31 L11 10Z',plum);out()
  g.beginPath();g.moveTo(-68,-18);g.quadraticCurveTo(-66,-68,-8,-70);g.quadraticCurveTo(48,-68,60,-26);g.quadraticCurveTo(74,-6,116,4);g.quadraticCurveTo(136,14,122,28);g.lineTo(104,33);g.quadraticCurveTo(76,52+jaw,30,58+jaw);g.quadraticCurveTo(-20,66+jaw*.4,-50,46);g.lineTo(-90,42);g.closePath();finish(skin,ink,6)
  g.save();g.clip();path('M132 22 Q74 6 36 14 Q-8 20 -100 52 L-40 120 L132 120Z',milk);g.restore()
  g.beginPath();g.moveTo(-68,-18);g.quadraticCurveTo(-66,-68,-8,-70);g.quadraticCurveTo(48,-68,60,-26);g.quadraticCurveTo(74,-6,116,4);g.quadraticCurveTo(136,14,122,28);g.lineTo(104,33);g.quadraticCurveTo(76,52+jaw,30,58+jaw);g.quadraticCurveTo(-20,66+jaw*.4,-50,46);g.lineTo(-90,42);g.closePath();finish(null,ink,6)
  oval(121,7,14,10,ink);oval(28,23,11,6,pink);eye(37,-16,14,20,p,1,skin);brow(37,-44,1,p,plum,15)
  push(78,34,.8,.06);mouth(0,0,p,voice,t,21);out()
 }
 push(-6+k*9,-66,1,.05-lag*.85)
 path('M-58 0 V-40 C-115 -47 -81 -114 -43 -87 Q-25 -145 23 -113 Q41 -110 45 -89 C91 -107 103 -50 60 -40 V0Z',paper,ink,5)
 for(let i=-1;i<2;i++)line(i*29,-27,i*31,-46,'#e4cba8',5)
 rect(-64,-23,128,30,milk,7,ink,5);out()
}
function headVale(p,t,voice,lag){
 const k=p.turn,s=k*24,jaw=max(p.gp*.8,voice)*12
 if(k<.86){
  ears('vale',p,lag)
  g.beginPath();g.moveTo(-90,-5);g.quadraticCurveTo(-90,-60,-46,-66);g.quadraticCurveTo(0,-74,46,-66);g.quadraticCurveTo(90,-60,90,-5);g.quadraticCurveTo(98,63+jaw,0,63+jaw);g.quadraticCurveTo(-98,63+jaw,-90,-5);finish(ink,ink)
  oval(s*1.35,30+jaw*.35,43,25+jaw*.45,milk)
  for(const d of [-1,1]){const w=d>0?1-.24*k:1,X=s+d*(37-(d>0?6*k:0));eye(X,-11,20*w,22.5,p,d,'#1e4654',1);brow(X,-41,d,p,'#9cc9c4',16*w)
   for(const i of [-1,1])line(s+d*56,25+i*5,s+d*(100-(d>0?14*k:0)),25+i*13+4*sin(t*2+d),'#6d8f97',3)}
  push(s*1.42,0);path('M-10 11 Q0 7 10 11 L1 21Z',red,ink,2);mouth(0,34,p,voice,t,20);out()
 }else{
  push(-20,-52,1,(p.ear<0?p.ear*.9:-.05)-lag*.5);path('M-30 14 L-8 -44 Q-1 -52 4 -40 L26 18Z',ink,ink,5);path('M-13 4 L-4 -25 L11 8Z','#eb8268');out()
  g.beginPath();g.moveTo(-76,-5);g.quadraticCurveTo(-76,-66,-8,-70);g.quadraticCurveTo(50,-68,65,-24);g.quadraticCurveTo(72,-6,94,2);g.quadraticCurveTo(112,16,98,34);g.quadraticCurveTo(62,60+jaw,0,63+jaw*.6);g.quadraticCurveTo(-76,60,-76,-5);finish(ink,ink)
  oval(72,27+jaw*.3,32,21+jaw*.4,milk);path('M91 1 Q104 0 106 9 L96 16Z',red,ink,2)
  eye(38,-13,16,22,p,1,'#1e4654',1);brow(38,-43,1,p,'#9cc9c4',15);for(const i of [-1,1])line(52,28+i*4,14,29+i*12,'#6d8f97',3)
  push(76,32,.8,.05);mouth(0,0,p,voice,t,19);out()
 }
 push(-7+k*9,-73,1,-.09-lag*.7)
 path('M-58 1 L-76 -29 Q-30 -61 62 -39 L63 -12 L51 3Z',teal,ink,6);path('M-59 -14 Q-11 -25 60 -16 L55 1 L-59 6Z',sun,ink,4)
 path('M-58 3 Q10 -7 63 -1 Q104 8 53 13 Q-21 10 -58 3Z',deep,ink,5);dot(0,-22,14,gold,ink,3);star(0,-23,11,milk,null);out()
}
function figure(who,p,t,voice=0,old=p,prop=null){
 const P=who==='pip',seed=P?0:1.7,vx=(p.x-old.x)*p.face/p.s,vy=(p.y-old.y)/p.s
 const lag=clamp(.5+((p.ht+p.lean)-(old.ht+old.lean))*1.1+vx*.004)-.5
 // Feet follow distance travelled, so a planted foot never slides.
 const walk=clamp((abs(vx)-4)/9)*(p.air?0:1),dist=p.face*p.x/p.s,st=[p.FL,p.FR].map((f,i)=>{
  const c=(((dist/152+i/2)%1)+1)%1,w=c<.5?[38-152*c,0]:[-38+76*smooth((c-.5)*2),-24*sin(PI*(c-.5)*2)];return [mix(f[0],w[0],walk),mix(f[1],w[1],walk)]})
 if(p.air<-4)for(const f of st)f[1]+=max(-14,p.air*.12)
 const stepbob=walk*4*abs(cos(dist/152*T))
 g.save();g.translate(p.x+(p.shake?p.shake*sin(t*71):0),p.y);g.scale(p.s*(p.face<0?-1:1)*Math.max(.55,abs(p.face)),p.s)
 g.scale(1-(p.sq+.006*sin(t*2.3+seed))*.7,1+p.sq+.006*sin(t*2.3+seed))
 const hipY=-36+p.crouch-stepbob,lean=p.lean+walk*.09
 const rot=(x,y)=>[x*cos(lean)-y*sin(lean),hipY+x*sin(lean)+y*cos(lean)],B=p.body
 push(...rot(P?-28:-46+12*B,2),1,lean*.5+p.tail*.5+.09*sin(t*2.6+seed)-vx*.006-vy*.004)
 if(P){path('M0 0 C-100 26 -143 -41 -124 -105 Q-104 -72 -67 -79 Q0 -88 0 0Z','#e36435',ink,6);path('M-124 -105 Q-136 -34 -88 -14 L-94 -48 L-78 -46 L-91 -71 L-78 -78 Q-113 -75 -124 -105Z',milk,ink,4)}
 else{path('M0 0 C-96 17 -103 -53 -66 -61 C-44 -65 -45 -35 -65 -36',null,ink,26);path('M-66 -61 C-44 -65 -45 -35 -65 -36',null,milk,13)}
 out()
 for(const i of [1,0]){const [hx,hy]=rot((i?20:-20)*(1-.45*B),2),f=st[i]
  limb(hx,hy,f[0],f[1]-10,max(34,Math.hypot(f[0]-hx,f[1]-10-hy)+3),-9,P?17:15,P?'#20404b':deep)
  push(f[0]+4,f[1]-9,1,f[1]<-3?-.25:0);if(P)oval(0,0,28,12,ink);else{oval(0,0,28,13,ink);oval(7,3,16,7,milk)}out()}
 const [LX,LY]=rot(-43+22*B,-77),[RX,RY]=rot(43-13*B,-77),arm=P?'#ee7936':deep,paw=P?'#8a4a43':milk
 const paws=[],drawArm=(sx,sy,q,m,side,late)=>{const h=limb(sx,sy,q[0],q[1]-stepbob*.6,98,side,P?21:20,arm)
  if(!P){push(h[0],h[1],1,h[2]-PI/2);rect(-14,-15,28,9,sun,2,ink,3);out()}
  if(late)paws.push(()=>hand(h[0],h[1],h[2],m,paw,side));else hand(h[0],h[1],h[2],m,paw,side);return h}
 const swingArm=(q,m,i)=>m==='rest'?[mix(q[0],i*18+34*sin(dist/152*T+(i>0?PI:0)),walk),mix(q[1],-58,walk)]:q
 const LL=swingArm(p.L,p.lh,-1),RR=swingArm(p.R,p.rh,1)
 if(B>.55)drawArm(RX,RY,RR,p.rh,1)
 push(0,hipY,1,lean);push(0,0,1-.17*B,0,1)
 if(P){path('M-42 -93 Q-73 -8 -57 9 H59 Q70 -61 33 -93Z',jam,ink,6);push(17*B);path('M-30 -83 L-46 0 Q0 17 45 0 L27 -83Z',milk,ink,4);star(0,-34,17,red,ink,3);out()}
 else{path('M-55 -90 Q-93 9 -52 18 Q1 28 55 18 Q92 9 57 -90Z',teal,ink,6);push(17*B);path('M-51 -75 L-24 -26 L0 -42 L25 -26 L54 -75',aqua,ink,4);for(let Y of [-21,3])dot(0,Y,6,sun,ink,2);out()}
 out();out()
 const [HX,HY]=rot(p.hx+4*B,-137+p.hy)
 push(HX,HY-voice*4,1,lean*.35+p.ht+.035*voice*sin(t*9));(P?headPip:headVale)(p,t,voice,lag)
 if(p.mark)p.mark(p.turn*(P?33:34),P?42:34)
 if(!P){push(-p.turn*4,58+4*max(p.gp*.8,voice));path('M-42 3 L-27 46 L-5 24 L-13 0Z',red,ink,4);rect(-59,-8,118,20,red,9,ink,5);out()}
 out()
 const hr=B<=.55?drawArm(RX,RY,RR,p.rh,1,1):RR,hl=drawArm(LX,LY,LL,p.lh,-1,1)
 if(prop)prop(hl,hr)
 paws.forEach(f=>f())
 g.restore()
}
// Play an acting track. prop(leftHand,rightHand) draws a held object between body and hands.
function actor(who,keys,voice=0,prop=null){
 if(who!=='pip'&&who!=='vale')throw Error('Choose pip or vale.')
 const p=play(keys,t),old=play(keys,t-.08),n=who==='pip'?3.1:3.7,b=(t+(who==='pip'?.4:1.9))%n
 p.blink=b<.14?abs(b-.07)/.07:1
 const ground=p.y-(p.air||0),k=1/(1-(p.air||0)/260);if(!p.noshadow)oval(p.x,ground+2,96*p.s*k,12*p.s*k,'#08202d4d')
 figure(who,p,t,voice,old,prop);return p
}
// Shared gestures. Spread one into a pose, then override what differs.
const HANDS={
 hips:{L:[-58,-66],R:[52,-66],lh:'grip',rh:'grip'},
 fold:{L:[-22,-84],R:[22,-90],lh:'grip',rh:'grip'},
 think:{R:[38,-122],rh:'fist',L:[-56,-64],lh:'grip'},
 gasp:{L:[-84,-150],R:[84,-156],lh:'open',rh:'open'},
 cheer:{L:[-88,-206],R:[88,-206],lh:'open',rh:'open'},
 slump:{L:[-30,-24],R:[46,-24],lh:'rest',rh:'rest',crouch:9,lean:.14,ht:.22}
}
// Stage point to a hand target, for touching something in the scene.
const reach=(p,x,y)=>[(x-p.x)*(p.face??1)/(p.s??1),(y-p.y)/(p.s??1)]
module.exports=(ctx,sec)=>{g=ctx;t=sec;station(ctx,sec);return {actor,reach,FACES,HANDS}}
Object.assign(module.exports,{play,FACES,HANDS})
