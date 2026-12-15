import {paintwork} from './finish.js'
import * as T from 'three'
import {Batch,lit,flat,texture,PI,sin,cos,pick} from './world.js'
const tire=0x171627,glass=0x22213b,steel=0xa2aec4,white=0xfff5de
const shadowMap=texture(128,128,g=>{
 let s=g.createRadialGradient(64,64,8,64,64,64)
 s.addColorStop(0,'#160b2afa');s.addColorStop(.65,'#170f28c8');s.addColorStop(1,'#190c2700')
 g.fillStyle=s;g.fillRect(0,0,128,128)
})
const shadowMat=new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false})
const square=new T.PlaneGeometry()
function shadow(parent,w,h){
 const s=new T.Mesh(square,shadowMat);s.scale.set(w,h,1);s.position.y=.17;s.rotation.x=-PI/2;parent.add(s);return s
}
const styles=new Map()
function coachwork(c,type){
 let b=new Batch(),l=new Batch(),sports=type===0,van=type===2,police=type===3
 let h=van?1.96:sports?1.28:1.51,W=sports?1.095:1
 // Eight-sided tapered body panels, from sill up to belt line
 let rings=[[.25,W-.08,2.19,2.18],[.42,W,2.37,2.31],[.68,W,2.36,2.3],[.93,W-.04,2.06,2.21]].map(([y,w,n,r],k)=>[
 [-w+.14,y-(k===3?.21:0),-n],[w-.14,y-(k===3?.21:0),-n],[w,y-(k===3?.16:0),-n+.19],[w,y,r-.19],[w-.14,y,r],[-w+.14,y,r],[-w,y,r-.19],[-w,y-(k===3?.16:0),-n+.19]])
 for(let i=1;i<4;i++)for(let j=0;j<8;j++){
  const k=(j+1)%8;b.face(rings[i-1][j],rings[i][j],rings[i][k],rings[i-1][k],i===1?tire:c)
 }
 b.face(...[0,1,4,5].map(i=>rings[3][i]),c)
 for(let s of [-1,1]){
  b.box(s*(W-.12),.824,0,.22,.18,4.02,c,-.026)
  b.box(s*W,.42,0,.1,.16,2.08,c)
  b.box(s*W,.65,.62,.045,.055,.27,steel)
  b.box(s*1.086,1,-.7,.29,.12,.19,c)
  b.box(s*1.086,1,-.597,.21,.085,.013,steel)
  for(let z of [-1.47,1.48]){
   b.tube(s*(W-.11),.407,z,.8,.33,.8,tire,0,0,PI/2)
   b.tube(s*(W+.07),.407,z,.545,.04,.545,steel,0,0,PI/2)
   b.tube(s*(W+.095),.407,z,.444,.04,.444,glass,0,0,PI/2)
   for(let j=0;j<5;j++)b.box(s*(W+.122),.407,z,.016,.48,.055,steel,j*PI/5)
  }
 }
 let f=sports?-1.38:-1.22,r=van?2.08:1.68,F=van?-.72:-.49,R=van?1.93:sports?.52:.86
 let w=W-.16,k=w-.13
 b.face([-w,.85,f],[w,.85,f],[k,h,F],[-k,h,F],0x344263)
 b.face([w,.89,r],[-w,.89,r],[-k,h,R],[k,h,R],glass)
 b.box(0,h+.015,(R+F)/2,k*2+.09,.074,R-F+.07,c)
 for(let s of [-1,1]){
  b.face([w*s,.86,f],[s*w,.89,r],[s*k,h,R],[s*k,h,F],0x242944)
  b.face([s*(w+.015),.86,f],[s*(w+.015),.86,f+.13],[s*(k+.015),h,F+.11],[s*(k+.015),h,F],c)
  b.face([s*(w+.015),.89,r-.34],[s*(w+.015),.89,r],[s*(k+.015),h,R],[s*(k+.015),h,R-.17],c)
  if(!sports)b.box(s*(k+.06),1.18,.23,.1,.67,.12,tire,0,0,s*.19)
  l.box(s*.69,.62,-2.364,.49,.15,.04,0xfff5b2)
  b.box(s*.69,.34,2.282,.285,.127,.17,steel)
  b.box(s*.69,.34,2.374,.24,.086,.03,tire)
 }
 if(sports){
  for(let j=0;j<7;j++)b.box(0,h-.019-j*.046,R+j*.14,w*1.89,.041,.116,0x292038,.16)
  for(let s of [-1,1])b.box(s*.74,1,2,.055,.21,.26,tire)
  b.box(0,1.12,2.045,2.2,.073,.31,c,-.09)
  b.box(0,1.077,2.12,2.16,.05,.19,tire)
 }
 b.box(0,.704,2.279,1.91,.33,.1,tire)
 b.box(0,.48,2.297,1.94,.11,.07,c)
 b.box(0,.51,-2.356,1.23,.14,.04,tire)
 for(let s of [-1,1])for(let i=0;i<3;i++){
  l.box(s*(.39+i*.205),.731,2.34,.177,.156,.022,i===2?0xff6033:0xff153f)
  b.box(s*(.39+i*.205),.731,2.355,.182,.023,.01,tire)
 }
 l.box(0,.675,2.34,.48,.211,.015,0xffedb0)
 for(let j=-2;j<=2;j++)b.box(j*.072,.682,2.351,.044,.105,.015,tire)
 if(police){
  b.box(0,1.6,0,1.55,.12,.34,glass)
  for(let s of [-1,1])b.box(s*1.006,.678,0,.044,.45,1.96,white)
 }
 return [b.mesh(paintwork()),l.mesh(flat)]
}
export function car(scene,x,z,a,color,type=0){
 const obj=new T.Group(),key=color+'-'+type
 if(!styles.has(key))styles.set(key,coachwork(color,type))
 for(let part of styles.get(key)){const copy=part.clone();copy.castShadow=true;copy.receiveShadow=true;obj.add(copy)}
 const shade=shadow(obj,3.9,6.8),beacons=[]
 if(type===3)for(let s of [-1,1]){
  let b=new T.Mesh(new T.BoxGeometry(.63,.2,.32),new T.MeshBasicMaterial({color:s===1?0xff2455:0x2288ff}))
  b.position.set(s*.395,1.75,0);obj.add(b);beacons.push(b)
 }
 obj.position.set(x,0,z);obj.rotation.y=-a;scene.add(obj)
 return {obj,x,z,a,color,type,speed:0,shade,beacons,health:100,own:false,bot:false}
}
export function person(scene,x,z,player=false){
 let obj=new T.Group(),body=new Batch(),legs=[],arms=[]
 const skin=player?0xbc704d:pick([0xcc8257,0x8d503e,0xeeb48d]),top=player?0x00bcb6:pick([0xff446e,0xffae34,0x43bdbb,0xffefdb,0x775dc3])
 body.box(0,1.17,0,.49,.62,.285,top)
 body.box(0,.903,0,.449,.15,.29,0x2c2442)
 body.tube(0,1.513,0,.18,.22,.18,skin)
 body.box(0,1.715,0,.32,.38,.325,skin)
 body.box(0,1.891,.014,.35,.161,.366,tire)
 body.box(0,1.796,.132,.339,.188,.12,tire)
 body.box(0,1.752,-.169,.344,.092,.053,tire)
 if(player)for(let j=0;j<13;j++){
  let xx=sin(8*j)*.18,yy=.968+j*.037
  body.box(xx,yy,.149,.053,.097,.013,0xffe7b2,0,0,j*.91)
 }
 obj.add(body.mesh())
 for(let s of [-1,1]){
  let a=new Batch();a.box(0,-.205,0,.17,.414,.211,top);a.box(0,-.534,-.029,.137,.347,.15,skin,.14)
  let arm=a.mesh();arm.position.set(s*.315,1.46,0);arms.push(arm);obj.add(arm)
  let l=new Batch();l.box(0,-.361,0,.194,.739,.241,0x292542);l.box(0,-.782,-.061,.203,.124,.36,white)
  let leg=l.mesh();leg.position.set(.122*s,.874,0);legs.push(leg);obj.add(leg)
 }
 let bag
 if(player){
  const pack=new Batch()
  pack.box(0,1.07,.26,.59,.28,.26,0x211e34)
  pack.box(0,1.21,.26,.53,.07,.24,0x34324a)
  for(let s of [-1,1])pack.box(s*.16,1.07,.26,.045,.31,.28,0x8e6c59)
  pack.box(.065,1.356,.172,.053,.46,.037,0x262236,0,0,.67)
  bag=pack.mesh();bag.visible=false;obj.add(bag)
 }
 const shade=shadow(obj,1.5,1.24)
 scene.add(obj)
 return {x,z,obj,bag,animate(x,z,a,step,y=0){
  obj.position.set(x,y+.09,z);obj.rotation.y=-a;shade.position.y=.081-y
  legs[0].rotation.x=arms[1].rotation.x=step
  legs[1].rotation.x=arms[0].rotation.x=-step
 }}
}
