import * as T from 'three'
import {Batch,texture,sin,cos,PI,flat} from './world.js'
const metal=0x181d34,ink=0x151328,white=0xe6edfa,cyan=0x48f5ff
const sphere=new T.SphereGeometry(.5,12,9),taper=new T.CylinderGeometry(.48,.4,1,12)
const pool=texture(128,128,g=>{
 const v=g.createRadialGradient(64,64,0,64,64,64)
 for(let [d,a] of [[0,1],[.16,.72],[.4,.24],[1,0]])v.addColorStop(d,'rgba(255,255,255,'+a+')')
 g.fillStyle=v;g.fillRect(0,0,128,128)
})
export function glow(parent,x,y,z,color,size){
 const s=new T.Sprite(new T.SpriteMaterial({map:pool,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 s.position.set(x,y,z);s.scale.setScalar(size);parent.add(s);return s
}
const badge=texture(512,128,g=>{
 g.fillStyle='#f3f7ff';g.fillRect(0,0,512,128);g.fillStyle='#17213b';g.textAlign='center';g.font='italic 102px display,sans-serif';g.fillText('POLICE',256,108,498)
})
const decal=new T.Mesh(new T.PlaneGeometry(1.89,.45),new T.MeshBasicMaterial({map:badge}))
export function policeMark(c){
 const light=[]
 for(let s of [-1,1]){
  let tag=decal.clone();tag.position.set(s*1.041,.686,0);tag.rotation.y=s*PI/2;c.obj.add(tag)
  let col=s<0?0x208dff:0xff2139
  light.push(glow(c.obj,.45*s,1.91,0,col,3.35))
  let o=glow(c.obj,s*.77,.73,-2.415,0xffdf99,1.8)
  const road=new T.Mesh(new T.PlaneGeometry(5.9,7.4),new T.MeshBasicMaterial({color:col,map:pool,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  road.rotation.x=-PI/2;road.position.set(s*1.28,.12,0);c.obj.add(road);light.push(road)
 }
 const front=decal.clone();front.position.set(0,1.023,-1.78);front.scale.set(.7,.76,1);front.rotation.set(-1.44,PI,0);c.obj.add(front)
 c.lights=light
}
export function flashers(c,t,active){
 const on=Math.floor(t*5)%2
 for(let [j,b] of c.beacons.entries()){
  const lit=active&&j===on
  b.material.color.set(lit?(j?0xff2244:0x218bff):j?0xa91d35:0x2057bd)
  c.lights[j*2].visible=c.lights[j*2+1].visible=!!lit
 }
}
const cloth=texture(512,512,g=>{
 g.fillStyle='#00898d';g.fillRect(0,0,512,512)
 for(let i=0;i<43;i++){
  g.save();g.translate((i*213)%512,(i*157)%512);g.rotate(2.4*i)
  g.fillStyle=i%3?'#114558':'#fbd6a1'
  g.fillRect(-1,-47,2,105)
  for(let j=0;j<9;j++)for(let s of [-1,1]){
   g.beginPath();g.moveTo(0,36-j*10)
   g.quadraticCurveTo(25*s,38-j*10,(45-j*2)*s,-j*10)
   g.quadraticCurveTo(14*s,18-j*10,0,31-j*10);g.fill()
  }
  g.restore()
 }
})
cloth.repeat.set(1.5,.86);cloth.offset.x=.21
const shirtMat=new T.MeshPhongMaterial({map:cloth,shininess:3})
const shadow=new T.MeshBasicMaterial({color:0x0f1028,map:pool,transparent:true,depthWrite:false,opacity:.83})
const bodyMat=new T.MeshPhongMaterial({vertexColors:true,shininess:9,specular:0x3b2e33})
const ell=(b,...a)=>b.add(sphere,...a)
export function actor(scene,cop=false){
 const obj=new T.Group(),torso=new T.Group(),b=new Batch(),arms=[],legs=[],knees=[],hands=[]
 const skin=cop?0x9b573f:0xb56644,dark=cop?0x162642:0x252139,top=cop?0x213954:0x00898d
 const add=(o,b)=>{let m=b.mesh(bodyMat);o.add(m);m.castShadow=true;return m}
 const clothPart=(g,x,y,z,w,h,d)=>{
  const m=new T.Mesh(taper,shirtMat);m.scale.set(w,h,d);m.position.set(x,y,z);m.castShadow=true;g.add(m)
 }
 obj.add(torso)
 ell(b,0,.926,0,.44,.278,.318,dark)
 b.add(taper,0,1.19,0,.525,.495,.34,top)
 if(!cop)clothPart(torso,0,1.194,0,.555,.53,.37)
 ell(b,0,1.442,0,.539,.145,.315,top)
 b.tube(0,1.535,0,.166,.22,.155,skin)
 ell(b,0,1.691,-.019,.266,.351,.31,skin)
 ell(b,0,1.622,-.052,.235,.216,.265,skin)
 ell(b,0,1.604,-.09,.242,.158,.206,0x512a2b)
 ell(b,0,1.69,-.169,.058,.071,.072,skin)
 for(let s of [-1,1]){
  ell(b,s*.122,1.682,-.013,.054,.087,.047,skin)
  ell(b,s*.065,1.723,-.163,.132,.082,.046,ink,0,-s*.26)
  b.box(s*.122,1.733,-.075,.016,.023,.168,ink)
  b.box(s*.073,1.474,-.032,.145,.042,.19,top,0,s*.54,s*.22)
 }
 ell(b,0,1.8,.023,.303,.204,.317,ink)
 ell(b,0,1.733,.075,.273,.23,.17,ink)
 if(cop){
  b.tube(0,1.856,0,.326,.117,.32,metal)
  ell(b,0,1.825,-.115,.315,.036,.308,metal)
  b.box(0,1.865,-.162,.044,.046,.015,0xffd647)
  b.box(0,1.242,0,.424,.362,.338,0x141f37)
  b.box(.108,1.35,-.175,.062,.086,.024,0xffd54a)
  b.tube(0,1.005,0,.455,.075,.346,ink)
  const tag=decal.clone();tag.position.set(0,1.319,.174);tag.scale.set(.184,.18,1);torso.add(tag)
 }else{
  for(let j=0;j<23;j++)ell(b,sin(j*37)*.094,1.839+sin(j*1.35)*.018,cos(j*5)*.102,.085,.082,.092,j%2?0x271b2a:0x1f1724)
  b.tube(0,1.515,0,.221,.042,.187,0xffcb69)
 }
 add(torso,b)
 for(let s of [-1,1]){
  const a=new T.Group(),l=new T.Group(),knee=new T.Group(),hand=new T.Group()
  a.position.set(s*.268,1.408,0);torso.add(a);arms.push(a)
  const sleeve=new Batch()
  ell(sleeve,0,-.05,0,.168,.215,.198,top)
  sleeve.add(taper,0,-.127,0,.181,.258,.201,top)
  if(!cop)clothPart(a,0,-.143,0,.192,.25,.217)
  ell(sleeve,0,-.281,0,.121,.202,.132,skin);add(a,sleeve)
  hand.position.set(0,-.319,0);a.add(hand);hands.push(hand)
  const forearm=new Batch();forearm.add(taper,0,-.138,0,.13,.282,.135,skin);ell(forearm,0,-.301,-.011,.099,.151,.134,skin)
  if(s<0)forearm.tube(0,-.232,0,.121,.045,.129,0xe8a448)
  add(hand,forearm)
  l.position.set(.108*s,.921,0);obj.add(l);legs.push(l)
  const thigh=new Batch();thigh.add(taper,0,-.207,0,.223,.43,.299,dark);ell(thigh,0,-.403,0,.181,.22,.219,dark)
  thigh.box(s*.094,-.154,.012,.024,.14,.156,cop?0x142038:0x302b43)
  add(l,thigh)
  knee.position.set(0,-.415,0);l.add(knee);knees.push(knee)
  const shin=new Batch()
  shin.add(taper,0,-.183,.012,.175,.406,.222,dark)
  ell(shin,0,-.412,-.046,.176,.147,.331,cop?ink:white)
  ell(shin,0,-.456,-.054,.177,.071,.353,cop?metal:0xe2c9ac)
  add(knee,shin)
 }
 const bag=new T.Group(),pack=new Batch()
 ell(pack,0,1.104,.23,.582,.281,.33,0x241c32)
 for(let s of [-1,1])pack.tube(.157*s,1.104,.232,.295,.05,.342,0x544453,0,0,PI/2)
 pack.box(.071,1.361,.173,.066,.54,.038,0x2a253e,0,0,.69)
 add(bag,pack);torso.add(bag);bag.visible=false
 const device=new T.Group(),shell=new Batch(),energy=new Batch()
 if(!cop){
  ell(shell,0,-.307,-.114,.184,.182,.368,0x342555)
  for(let j=0;j<3;j++)energy.tube(0,-.304,-.11-j*.067,.183,.03,.179,cyan,PI/2)
  shell.tube(0,-.307,-.265,.135,.124,.137,0xf47252,PI/2)
  energy.tube(0,-.307,-.332,.102,.025,.101,cyan,PI/2)
  add(device,shell);device.add(energy.mesh(flat));hands[1].add(device)
  glow(device,0,-.308,-.232,cyan,.39)
 }
 let shade=new T.Mesh(new T.PlaneGeometry(1.3,1.53),shadow);shade.rotation.x=-PI/2;obj.add(shade)
 scene.add(obj)
 return {obj,bag,device,animate(x,z,a,step,y=0,active=false,t=0){
  obj.position.set(x,.064+y,z);obj.rotation.y=-a;shade.position.y=.14-y
  torso.position.y=.022*Math.abs(step)+.006*sin(t*3.5);torso.rotation.y=step*.16
  for(let i=0;i<2;i++){
   let phase=i?step:-step
   legs[i].rotation.x=phase;knees[i].rotation.x=-Math.max(0,.75*phase)
   arms[i].rotation.x=-phase*.69;hands[i].rotation.x=.19+Math.abs(phase)*.53
  }
  if(!cop){arms[1].rotation.x=active?1.19:.31;hands[1].rotation.x=active?.38:.47;device.rotation.x=active?-1.57:-.75}
 }}
}
export function helicopter(scene){
 let obj=new T.Group(),rotor=new T.Group(),body=new Batch(),bar=new Batch(),tail=new T.Group()
 ell(body,0,0,0,2.37,2.14,5.22,0x17243f);ell(body,0,-.32,.1,2.48,1.35,4.55,white)
 ell(body,0,.09,-1.17,2.23,1.62,3.16,0x254668)
 body.add(new T.CylinderGeometry(.175,.49,5.7,8),0,.41,4.14,1,1,1,metal,1.45)
 body.box(0,1.24,6.58,.14,2.35,.95,metal,.3)
 body.box(0,.876,5.98,3.28,.093,.54,white)
 body.tube(0,1.14,0,.176,.89,.176,metal)
 for(let s of [-1,1]){
  body.tube(s*.91,-1.37,0,.103,4.25,.104,metal,PI/2)
  for(let z of [-1,1])body.box(.77*s,-1.09,z,.094,.78,.113,metal,0,0,s*.41)
  body.box(1.18*s,0,0,.06,.65,1.25,0x223752)
  let tag=decal.clone();tag.position.set(1.21*s,-.47,0);tag.rotation.y=s*PI/2;obj.add(tag)
  glow(obj,s*1.22,.42,.94,s<0?0xff2049:0x308cff,1.8)
 }
 for(let j=0;j<2;j++)bar.box(0,0,0,11,.067,.24,ink,0,j*PI/2)
 rotor.add(bar.mesh());rotor.position.y=1.62
 const fan=new Batch();fan.box(0,0,0,.052,1.9,.14,ink);fan.box(0,0,0,.052,.14,1.9,ink)
 tail.add(fan.mesh());tail.position.set(.23,1.43,6.61)
 obj.add(body.mesh(),rotor,tail);scene.add(obj)
 const light=glow(obj,0,-.96,-1.36,0xfff2bc,2.2)
 const cone=new T.Mesh(new T.ConeGeometry(4,1,28,1,true),new T.MeshBasicMaterial({color:0xfff6bc,transparent:true,opacity:.068,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}))
 const disk=new T.Mesh(new T.PlaneGeometry(10,10),new T.MeshBasicMaterial({map:pool,color:0xffedaf,transparent:true,opacity:.85,depthWrite:false,blending:T.AdditiveBlending}))
 disk.rotation.x=-PI/2
 scene.add(cone,disk)
 return {obj,cone,disk,update(p,t,dt){
  const forward=29+Math.min(17,Math.abs(p.velocity||0)*.42)+4*sin(t*.7)
  const flank=13.2+3.6*sin(t*.73)
  let target=new T.Vector3(p.x+sin(p.a)*forward+cos(p.a)*flank,10.9+sin(t*1.36)*1.18,p.z-cos(p.a)*forward+sin(p.a)*flank)
  if(!obj.visible)obj.position.copy(target)
  obj.position.lerp(target,1-Math.exp(-dt*2.25))
  obj.rotation.y=Math.atan2(obj.position.x-p.x,obj.position.z-p.z)+.32;obj.rotation.z=.09*cos(t*.68)
  rotor.rotation.y=t*23;tail.rotation.x=t*34
  const from=light.getWorldPosition(new T.Vector3()),to=new T.Vector3(p.x+sin(t*2)*2,.21,p.z+cos(t*1.7)*2)
  disk.position.copy(to);cone.position.lerpVectors(from,to,.5)
  cone.scale.y=from.distanceTo(to);cone.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),from.sub(to).normalize())
 }}
}
