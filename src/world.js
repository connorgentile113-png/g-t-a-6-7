import {horizon,puddles,streetscape} from './finish.js'
import * as T from 'three'
export const stores=[
 [5,5,'Palm Mart',1250,2,0x43f3c4],
 [3,4,'Rico’s',1800,2,0xff5489],
 [1,3,'Gold Star',2600,3,0xffcd49],
 [0,1,'Mint',3250,4,0x43f3c4],
 [3,0,'Pearl',4150,4,0xec89ff],
 [5,2,'Sol Bank',6000,5,0xffdc4d]
].map(([i,j,name,pay,level,color])=>({i,j,name,pay,level,color,x:i*96-211,z:j*96-257.6}))
export const H=288, B=96, roads=Array.from({length:7},(_,i)=>i*B-H)
export const blocks=[], obstacles=[],parks=[], ramps=[], signs=[]
export const {sin,cos,PI,abs,min,max,hypot}=Math
let seed=873
export const rng=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
export const pick=a=>a[Math.floor(rng()*a.length)]
export const clamp=(n,a,b)=>max(a,min(b,n))
export const near=n=>clamp(Math.round(n/B)*B,-H,H)
export const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const bins=new Map()
function indexWorld(){
 for(let o of obstacles){
  for(let x=Math.floor((o.x-o.w-3)/12);x<=Math.floor((o.x+o.w+3)/12);x++)
   for(let z=Math.floor((o.z-o.d-3)/12);z<=Math.floor((o.z+o.d+3)/12);z++){
    let key=x*1000+z;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(o)
   }
 }
}
export function obstruct(x,z,r=0,camera=false){
 if(x< -300.6+r||x>329-r||abs(z)>300.6-r)return true
 return bins.get(Math.floor(x/12)*1000+Math.floor(z/12))?.some(o=>(!camera||!o.counter&&!o.prop)&&abs(x-o.x)<o.w+r&&abs(z-o.z)<o.d+r)
}
export function texture(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h
 draw(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=1;return t
}
const white=new T.Color(),v=new T.Vector3(),n=new T.Vector3(),m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler()
const cube=new T.BoxGeometry(),cyl=new T.CylinderGeometry(.5,.5,1,10),orb=new T.IcosahedronGeometry(.5,0)
export class Batch {
 constructor(){this.p=[];this.n=[];this.c=[];this.i=[];this.u=[]}
 add(g,x,y,z,w,h,d,c,rx=0,ry=0,rz=0){
  const k=this.p.length/3,C=white.set(c),a=g.attributes
  q.setFromEuler(e.set(rx,ry,rz,'YXZ'))
  for(let i=0;i<a.position.count;i++){
   v.fromBufferAttribute(a.position,i);v.set(v.x*w,v.y*h,v.z*d).applyQuaternion(q)
   n.fromBufferAttribute(a.normal,i).applyQuaternion(q)
   this.p.push(v.x+x,v.y+y,v.z+z);this.n.push(n.x,n.y,n.z);this.c.push(C.r,C.g,C.b)
   this.u.push(a.uv.getX(i),a.uv.getY(i))
  }
  if(g.index)for(const j of g.index.array)this.i.push(k+j)
  else for(let j=0;j<a.position.count;j++)this.i.push(k+j)
 }
 box(...args){this.add(cube,...args)}
 tube(...args){this.add(cyl,...args)}
 ball(...args){this.add(orb,...args)}
 face(a,b,c,d,col,u=1,t=1){
  let k=this.p.length/3,C=white.set(col)
  v.set(...b).sub(n.set(...a)).cross(new T.Vector3(...c).sub(n)).normalize()
  for(let pt of [a,b,c,d]){this.p.push(...pt);this.n.push(v.x,v.y,v.z);this.c.push(C.r,C.g,C.b)}
  this.i.push(k,k+1,k+2,k,k+2,k+3);this.u.push(0,0,u,0,u,t,0,t)
 }
 mesh(material=lit){
  const g=new T.BufferGeometry()
  for(const [key,a,len] of [['position',this.p,3],['normal',this.n,3],['color',this.c,3],['uv',this.u,2]])g.setAttribute(key,new T.Float32BufferAttribute(a,len))
  g.setIndex(this.i)
  return new T.Mesh(g,material)
 }
}
export const lit=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),flat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
export function city(scene,low){
 const details=[]
 const sky=horizon(scene);scene.fog=new T.FogExp2(0xdf9487,.00375)
 scene.add(new T.HemisphereLight(0xffedfd,0xb296de,1.43))
 const sun=new T.DirectionalLight(0xffdbab,2.45);sun.position.set(70,78,-55);scene.add(sun)
 const asphalt=texture(256,256,(g,w,h)=>{
  for(let i=0;i<w*h;i++){let s=rng()*25;g.fillStyle='rgb('+(42+s)+','+(42+s)+','+(57+s)+')';g.fillRect(i%w,i>>8,1,1)}
 })
 function plane(x,y,z,w,d,color,map,repeat=1){
  const obj=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({color,map:map||null}))
  if(map)map.repeat.set(repeat,repeat)
  obj.rotation.x=-PI/2;obj.position.set(x,y,z);scene.add(obj);return obj
 }
 const pavement=plane(0,0,0,615,617,0xffffff,asphalt,55)
 pavement.material=new T.MeshPhongMaterial({map:asphalt,color:0xddd8ef,specular:0x424052,shininess:14})
 pavement.receiveShadow=true
 plane(317,-.08,0,39,618,0xe7ae83)
 const water=texture(1024,512,g=>{
  g.fillStyle='#3f98ae';g.fillRect(0,0,1024,512)
  for(let i=0;i<1750;i++){g.fillStyle=pick(['#6aaaae','#4988a8','#9cc5c1','#f6ceab']);g.fillRect(rng()*1024,rng()*512,rng()*35,1+rng()*2)}
 })
 const ocean=plane(0,-.5,0,1600,1600,0x6b6181,water,19)
 ocean.material.fog=false
 const atlas=window.cityAtlas
 const tiles=[0,1,2,3].map(i=>{
  const w=atlas.width/2,h=atlas.height/2
  let map=texture(768,768,g=>g.drawImage(atlas,(i%2)*w+4,Math.floor(i/2)*h+6,w-8,h-12,0,0,768,768))
  map.anisotropy=low?1:4
  return new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide})
 })
 const facades=[tiles[2],tiles[3],tiles[3],tiles[2]]
 const glass=new Batch(),food=new Batch()
 const frond=texture(256,256,g=>{
  g.strokeStyle='#fff';g.lineWidth=5
  g.beginPath();g.moveTo(0,255);g.lineTo(256,255);g.stroke()
  for(let i=0;i<26;i++){
   let t=i/26,x=t*256
   g.beginPath();g.moveTo(x,256);g.quadraticCurveTo(x+6,40,x+20,2+(i*33)%37);g.lineTo(x+12,256);g.fillStyle='white';g.fill()
  }
 })
 const leafMat=new T.MeshLambertMaterial({map:frond,vertexColors:true,side:T.DoubleSide,alphaTest:.36})
 let b=new Batch(),mark=new Batch(),leaves=new Batch(),sh=new Batch()
 function stripe(x,y,z,w,h,d,col){mark.face([x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2],col)}
 const shade=(x,z,w,d,h=.035)=>sh.face([x-w,h,z-d],[x-w,h,z+d],[x+w,h,z+d],[x+w,h,z-d],0x241633)
 function palm(x,z,height=7+rng()*4){
  obstacles.push({x,z,w:.255,d:.255,prop:true})
  b.tube(x,height/2,z,.35,height,.35,0x77534b)
  b.tube(x,.48,z,.54,1,.54,0x634545)
  for(let i=0;i<(low?8:11);i++){
   let a=i*2.4,r=(2+rng()*2)*height/9,s=sin(a),c=cos(a),h=height+rng()*.6,dy=i%2?.35:1.25
   let col=pick([0x106658,0x218265,0x317859,0x18475a,0x175254])
   const pt=(f,o)=>[x+s*r*f+c*o,h+sin(f*PI)*.8+f*(dy-1.42)-abs(o)*.53,z+c*r*f-s*o]
   for(let j of [-1,1])for(let k=0;k<(low?2:3);k++){
    let t=k/(low?2:3),l=t+1/(low?2:3)
    leaves.face(pt(t,0),pt(l,0),pt(l,.57*j*sin(l*PI)),pt(t,.57*j*sin(t*PI)),col)
   }
  }
  const dx=height*.67,dz=height*.43
  sh.face([x,.179,z-.13],[x-dx,.179,z+dz-.13],[x-dx,.179,z+dz+.13],[x,.179,z+.13],0x241633)
  for(let i=0;i<8;i++){
   let a=i*2.4,r=height*.32
   const pt=(f,o)=>[x-dx+sin(a)*r*f+cos(a)*o,.18,z+dz+cos(a)*r*f-sin(a)*o]
   sh.face(pt(0,0),pt(.5,.43),pt(1,0),pt(.5,-.43),0x241633)
  }
 }
 const neon=[0x47efe1,0xff488b,0xffb837,0x9a6cfa]
 const names=['PULSE','Sol Club','MARLIN','HOTEL','SUNDOWN','MOTEL','OASIS','DINER','MIRAGE','FLAMINGO','HAVANA','VISTA']
 function sign(x,y,z,text,color,angle=0,width=10){
  const t=texture(512,128,g=>{
   g.fillStyle='#231c3a';g.fillRect(0,0,512,128);g.fillStyle='#'+color.toString(16).padStart(6,'0')
   g.fillRect(4,5,504,4);g.fillRect(4,119,504,4);g.textAlign='center';g.font='italic 82px display, sans-serif';g.shadowBlur=16;g.shadowColor=g.fillStyle;g.fillText(text,256,97,472)
  })
  let o=new T.Mesh(new T.PlaneGeometry(width,width*.25),new T.MeshBasicMaterial({map:t}));o.rotation.y=angle;o.position.set(x,y,z);scene.add(o)
 }
 function shop(o){
  let {x,z,name,color}=o
  // Three solid walls, a recessed, walkable sales floor and an open street entrance.
  const solid=(X,Z,w,d,h,col)=>{
   b.box(X,h/2,Z,w,h,d,col);obstacles.push({x:X,z:Z,w:w/2,d:d/2})
  }
  solid(x-14,z,20,29,6,0xe7a5a4)
  b.box(x, .145,z,10,.06,29,0xf5d7b1)
  b.box(x-9.5,5.82,z,29,.48,30,0x5a4a66)
  for(let i=-4;i<=4;i++)b.box(x+i,.18,z,.025,.016,7.8,0xad9389)
  for(let i=-3;i<=3;i++)b.box(x,.18,z+i,9,.015,.024,0xa8918e)
  for(let k of [-2,0,2])mark.box(x,5.51,z+k,7,.075,.22,0xfff4d0)
  for(let k of [-1,1]){
   const Z=z+9.25*k,X=x+5.153
   glass.face([X,.62,Z+4.7],[X,.62,Z-4.7],[X,3.98,Z-4.7],[X,3.98,Z+4.7],0xffffff,2,1)
   const A=z+3.14*k
   food.face([x-3,.3,A],[x+3.7,.3,A],[x+3.7,2.94,A],[x-3,2.94,A],0xffffff,2.3,1)
   obstacles.push({x:x+.35,z:z+k*3.58,w:3.42,d:.47})
  }
  food.face([x-3.76,.2,z+3.5],[x-3.76,.2,z-3.5],[x-3.76,2.65,z-3.5],[x-3.76,2.65,z+3.5],0x9999ae,2.6,1)
  b.box(x+5.5,4.75,z,1.42,1.57,29.8,0x291e35)
  b.box(x+5.9,4.02,z,1.75,.16,29.8,0x20172a)
  mark.box(x+6.8,4.04,z,.09,.075,29.9,color)
  for(let i of [-1,1]){
   const Z=z+i*4.47
   b.box(x+5.28,2.06,Z,.72,4.1,.86,0x1e2535)
   for(let j of [-.24,.24])mark.box(x+5.65,2.12,Z+j,.025,3.86,.054,color)
   b.box(x+5.65,.48,z+i*7,1.18,.93,3.5,0x734c54)
   obstacles.push({x:x+5.65,z:z+i*7,w:.61,d:1.8})
   for(let k=0;k<13;k++)b.ball(x+5.65+.33*sin(k*2),1.02+.22*sin(k),z+i*7-1.5+k*.25,.75,.98,.8,k%2?0x25765b:0x315749)
  }
  for(let k of [-1,1])for(let i=0;i<3;i++)mark.box(x+6.24,4.51+i*.21,z+k*9.5,.038,.066,8.6,color)
  b.box(x-8,6.58,z,16,1.1,18,0xbe838e)
  for(let s of [-1,1]){
   solid(x+.3,z+s*9.25,9.4,10.5,5.75,0xebbbad)
   b.box(x+5.05,2.31,z+s*9.25,.18,3.38,9.4,0x263b55)
   for(let k of [5,8,11,14])b.box(x+5.17,2.31,z+s*k,.13,3.7,.12,0xffedc9)
   mark.box(x+5.24,3.61,z+s*9.25,.15,.13,9.3,color)
   mark.box(x+5.11,2.13,z+s*4.03,.15,4.26,.17,color)
   b.box(x+5,4.27,z+s*9.1,2,.2,10.8,0x392840)
   b.box(x+.36,1.47,z+s*3.68,6.7,2.94,.57,0x393451)
   for(let h of [.45,1.2,1.95,2.7]){
    b.box(x+.36,h,z+s*3.37,6.8,.08,.28,0xffeace)
    for(let k=0;k<10;k++)b.box(x-2.42+k*.61,h+.24,z+s*3.32,.39,.42,.26,[0xe95168,0x48c6cd,0xffac46,0x997ada][(k+Math.floor(h*4))%4])
   }
  }
  for(let k=0;k<8;k++){
   b.box(x-3.91,1.44,z-3.4+k,.18,2.88,.91,0x373856)
   mark.box(x-3.8,2.67,z-3.4+k,.08,.11,.79,color)
  }
  b.box(x-1.39,.57,z,1.2,1.14,5,0x463451)
  obstacles.push({x:x-1.39,z,w:.6,d:2.5,counter:true})
  b.box(x-1.39,1.16,z,1.33,.13,5.1,0xffdcba)
  b.box(x-1.37,1.51,z+.95,.36,.66,.91,0x1d1c32)
  mark.box(x-1.18,1.61,z+.95,.04,.3,.67,0x8cffbd)
  const cash=new Batch()
  for(let k=0;k<3;k++){
   cash.box(x-1.1,1.27+.096*k,z-.28,.36,.095,.7,0x7cdb8b)
   cash.box(x-1.1,1.27+.096*k,z-.28,.373,.097,.12,0xffefb8)
  }
  o.cash=cash.mesh();scene.add(o.cash)
  for(let s of [-1,1])mark.box(x+5.29,.56,z+s*9.3,.17,.16,10.6,color)
  mark.box(x+5.29,5.72,z,.17,.16,29.6,color)
  sign(x+6.84,4.89,z,name.toUpperCase(),color,PI/2,8.1)
  sign(x-3.69,3.96,z,'CASHIER',0xffd15e,PI/2,5.6)
 }
 function building(f,x,z,w,d,h,style){
  let a=x-w/2,c=x+w/2,y=z-d/2,t=z+d/2,L=4
  const tint=pick([0xffdad0,0xf9f1e4,0xc1e6e7,0xf5b0a9,0xd3bfdf,0xffdfaa])
  let accent=pick(neon)
  obstacles.push({x,z,w:w/2+.23,d:d/2+.23})
  shade(x-1.4,z+.8,w/2+1.6,d/2+1)
  b.box(x,2,z,w,4,d,0x363251)
  for(let s of [-1,1]){
   const Z=z+s*(d/2+.015),X=x+s*(w/2+.015)
   glass.face([a,.18,Z],[c,.18,Z],[c,3.55,Z],[a,3.55,Z],0xaba4bc,Math.round(w/5),1)
   glass.face([X,.18,y],[X,.18,t],[X,3.55,t],[X,3.55,y],0xaca4c2,Math.round(d/5),1)
  }
  b.box(x,L,z,w+.75,.52,d+.75,tint)
  mark.box(x,L-.41,z,w+.76,.19,d+.76,accent)
  for(let s of [-1,1]){
   for(let j=-w/2+.45;j<w/2;j+=5)b.box(x+j,2,z+s*d/2,.6,4,.5,tint)
   for(let j=-d/2+.45;j<d/2;j+=5)b.box(x+s*w/2,2,z+j,.5,4,.6,tint)
  }
  let v=max(1,Math.round((h-L)/3.5))/4,u=Math.round(w/3.6)/4,m=Math.round(d/3.6)/4
  f.face([a,L,t],[c,L,t],[c,h,t],[a,h,t],tint,u,v)
  f.face([c,L,y],[a,L,y],[a,h,y],[c,h,y],tint,u,v)
  f.face([a,L,y],[a,L,t],[a,h,t],[a,h,y],tint,m,v)
  f.face([c,L,t],[c,L,y],[c,h,y],[c,h,t],tint,m,v)
  b.box(x,h,z,w+.7,.62,d+.7,tint)
  b.box(x+2,h+1,z,w*.45,2,d*.4,0xad97a9)
  if(style===3||h>40)mark.box(x,h-.52,z,w+.1,.36,d+.1,accent)
 }
 for(let r of roads){
  for(let i=-304;i<305;i+=8){
   if(abs(i-near(i))<11)continue
   for(let s of [-1,1]){
    for(let a of [0,1]){
     let line=(off,w,l,col)=>stripe(a?i:r+off,.022,a?r+off:i,a?l:w,.016,a?w:l,col)
     line(s*.19,.11,8,0xf5b257);line(s*4.5,.115,3.5,0xe3cacf);line(s*8.65,.16,8,0xf5daca)
    }
   }
  }
  for(let z of roads){
   for(let i=-7;i<=7;i+=1.4)for(let s of [-1,1]){
    stripe(r+i,.018,z+s*10.8,.68,.02,2.9,0xdac4c7);stripe(r+s*10.8,.018,z+i,2.9,.02,.68,0xdac4c7)
   }
   for(let s of [-1,1]){
    let x=r+s*10.1,t=z+s*10.1
    obstacles.push({x,z:t,w:.15,d:.15,prop:true})
    b.box(x,3,t,.15,6,.15,0x39314c);b.box(x-s*2.9,5.93,t,5.8,.13,.13,0x39314c)
    b.box(x-s*5.5,5.44,t,.56,1.43,.47,0x282440)
    for(let k=0;k<3;k++)mark.box(x-s*5.5,5.93-k*.48,t,.32,.3,.49,[0xff4462,0x99654e,0x49ecc5][k])
   }
  }
 }
 scene.add(mark.mesh(flat),b.mesh());mark=new Batch();b=new Batch()
 for(let i=0;i<6;i++)for(let j=0;j<6;j++){
  let x=-H+48+i*B,z=-H+48+j*B,f=new Batch(),style=Math.floor(rng()*4),park=(i*5+j*3)%11===3&&!stores.some(o=>i===o.i&&j===o.j)
  blocks.push({x,z,park})
  b.box(x,.06,z,78,.12,78,0xd0acaa)
  b.box(x,.105,z,70,.07,70,park?0x619c75:0xaf959b)
  for(let s of [-1,1]){
   for(let off of [-27,-4,23])palm(x+s*37,z+off)
   for(let off of [-23,14])palm(x+off,z+s*37)
   b.box(x+s*38.9,.14,z,.23,.13,77.9,0xffdfca)
   b.box(x,.14,z+s*38.9,77.9,.13,.23,0xffdfca)
   for(let k of [-16,16]){
    obstacles.push({x:x+k,z:z+s*36.5,w:.15,d:.15,prop:true})
    b.box(x+k,3.2,z+s*36.5,.13,6.4,.13,0x433859)
    b.box(x+k,6.36,z+s*38,.13,.13,3,0x433859)
    mark.box(x+k,6.3,z+s*39.5,.65,.19,1.2,0xffefa2)
   }
  }
  if(park){
   parks.push({x,z})
   b.box(x,.15,z,8,.04,72,0xe7bf99);b.box(x,.15,z,72,.04,8,0xe7bf99)
   for(let k=0;k<16;k++)palm(x+(rng()-.5)*55,z+(rng()-.5)*55)
  }else{
   for(let s of [-1,1])for(let t of [-1,1]){
    let w=24+rng()*8,d=24+rng()*8,h=8+Math.floor(rng()*((i===5||j===5)?4:i>1&&i<5&&j<4?17:7))*3.6
    let X=x+s*17.6,Z=z+t*17.6
    const store=stores.find(o=>o.i===i&&o.j===j)
    if(s===1&&t===-1&&store){shop(store);continue}
    building(f,X,Z,w,d,h,style)
    if(s===1&&t===1)sign(X,5.3,Z+d/2+.54,pick(names),pick(neon))
    if(s===1&&i===5)sign(X+w/2+.55,6,Z,pick(names),pick(neon),PI/2)
   }
   scene.add(f.mesh(facades[style]))
  }
  const pieces=[b.mesh(),mark.mesh(flat),leaves.mesh(leafMat)]
  scene.add(...pieces);details.push({x,z,pieces})
  b=new Batch();mark=new Batch();leaves=new Batch()
 }
 b.box(303,.06,0,12,.12,616,0xbd9488)
 for(let j=-302;j<306;j+=14){
  palm(300,j,8+rng()*4)
  if(j%3===0){
   obstacles.push({x:316,z:j,w:.15,d:.15,prop:true},{x:317,z:j+1,w:1.15,d:.39,prop:true});let col=pick(neon);b.tube(316,1.36,j,.09,2.72,.09,0xdbcda6)
   b.add(new T.ConeGeometry(2.1,.88,10),316,2.62,j,1,1,1,col)
   b.box(317,.23,j+1,2.3,.32,.75,0xffdfc8)
  }
 }
 for(let j=-292;j<304;j+=8){
  for(let [x,z,w,d] of [[-301,j,.5,8],[j,-301,8,.5],[j,301,8,.5]])b.box(x,.48,z,w,.96,d,0xe0a28e)
 }
 for(let [x,z] of [[281,135],[89,-144],[-103,48],[-199,242],[185,48],[-7,-240]]){
  ramps.push({x,z});b.box(x,.75,z,4.6,.22,8.2,0x58445b,.19)
  for(let n=-3;n<4;n+=1.25)for(let s of [-1,1])mark.box(x+s*.89,.91-n*.19,z+n,2.15,.055,.39,0xffc446,.19,-s*.46)
 }
 scene.add(b.mesh(),mark.mesh(flat),leaves.mesh(leafMat),sh.mesh(new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide})))
 scene.add(glass.mesh(tiles[0]),food.mesh(tiles[1]))
 streetscape(scene,low)
 indexWorld()
 if(!low){
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
  Object.assign(sun.shadow.camera,{left:-54,right:54,bottom:-54,top:54,near:.5,far:230})
  sun.shadow.bias=-.00022;sun.shadow.normalBias=.032
  scene.add(sun.target)
  scene.traverse(o=>{if(o.isMesh&&!o.material.transparent&&o!==sky){
   if(o.material===lit||o.material===leafMat||tiles.includes(o.material))o.castShadow=true
   if(o.material===lit)o.receiveShadow=true
  }})
 }
 const reflection=puddles(scene,low)
 return {sky,water,details,sun,reflection}
}
