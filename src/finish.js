import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {Batch,texture,PI,flat,cos,sin,obstacles,roads} from './world.js'
import {glow} from './actors.js'
import {avenues,streets} from './navigation.js'
let pano,paint
const skyUV=`
vec3 skyColor(vec3 d){
 float u=fract(.5+atan(d.x,-d.z)/6.283185-.036);
 float v=.429+asin(clamp(d.y,-1.,1.))*.47;
 return texture2D(panorama,vec2(u,clamp(v,.01,.99))).rgb;
}`
export function horizon(scene){
 pano=texture(2048,1024,g=>g.drawImage(window.sunset,0,0,2048,1024))
 const sky=new T.Mesh(new T.SphereGeometry(780,40,32),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{panorama:{value:pano}},
  vertexShader:'varying vec3 V;void main(){V=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 V;uniform sampler2D panorama;${skyUV}
   void main(){
    vec3 d=normalize(V);vec3 color=skyColor(d);
    color+=vec3(1.,.3,.055)*.26*exp(-length(d-normalize(vec3(.228,.056,-1.)))*12.);
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
   }`
 }))
 scene.add(sky)
 paint=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:60,specular:0xd3a88a})
 paint.onBeforeCompile=s=>{
  s.uniforms.panorama={value:pano}
  s.fragmentShader='uniform sampler2D panorama;\n'+skyUV+'\n'+s.fragmentShader
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 eye=normalize(vViewPosition);
   vec3 reflectDir=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
   vec3 sc=skyColor(reflectDir);
   float edge=pow(1.-abs(dot(normal,eye)),3.);
   outgoingLight=outgoingLight*vec3(.98,.96,1.)+sc*(.18+edge*.63)*(.47+vColor.rgb)+vec3(.24,.24,.34)*edge;
   #include <opaque_fragment>`)
 }
 return sky
}
export const paintwork=()=>paint
export function puddles(scene,low){
 const road=new Reflector(new T.PlaneGeometry(610,610),{textureWidth:low?300:704,textureHeight:low?172:400,multisample:0,clipBias:.0003})
 road.rotation.x=-PI/2;road.position.y=.011
 const m=road.material
 m.transparent=true;m.depthWrite=false;m.uniforms.grain={value:texture(512,512,g=>{
  let data=g.createImageData(512,512)
  for(let i=0;i<data.data.length;i+=4){
   let n=Math.random()*255;data.data.set([n,Math.random()*255,155,255],i)
  }
  g.putImageData(data,0,0)
 })}
 m.vertexShader=m.vertexShader.replace('void main() {','varying vec2 floorUV;void main() { floorUV=position.xy;')
 m.fragmentShader=`
 varying vec4 vUv;
 varying vec2 floorUV;
 uniform sampler2D grain;
 uniform sampler2D tDiffuse;
 void main(){
  vec2 uv=vUv.xy/vUv.w;
  vec2 fleck=texture2D(grain,floorUV*.065).rg-.32;
  vec2 pool=texture2D(grain,floorUV*vec2(.00048,.001)).rg;
  vec2 warped=uv+vec2(fleck.x*.005,fleck.y*.045);
  vec3 value=texture2D(tDiffuse,warped).rgb;
  value+=texture2D(tDiffuse,warped+vec2(0.,.019)).rgb;
  value+=texture2D(tDiffuse,warped-vec2(0.,.019)).rgb;
  float amount=clamp(.075+pool.x*.32+fleck.r*.17,.04,.36);
  gl_FragColor=vec4(value/3.,amount);
  #include <colorspace_fragment>
 }`
 const update=road.onBeforeRender
 let then=-Infinity
 road.onBeforeRender=(renderer,sc,camera,...args)=>{
  if(renderer.getRenderTarget()||!camera.isPerspectiveCamera)return
  const now=performance.now()
  if(now-then<(low?180:20))return
  then=now;update.call(road,renderer,sc,camera,...args)
 }
 road.renderOrder=-3
 scene.add(road)
 return road
}
const wheelCache=new Map()
function wheel(style){
 if(!wheelCache.has(style)){
  const w=new Batch(),axle=0x3f4457
  const tube=(r,d,x,c)=>w.add(new T.CylinderGeometry(.5,.5,1,28),x,0,0,r,d,r,c,0,0,PI/2)
  tube(.807,.313,0,0x0d0c13);tube(.604,.33,0,0xc9d1d8);tube(.55,.336,0,0x17192a);tube(.438,.34,0,axle)
  for(let j=0;j<10;j++){
   const a=j*PI/5
   w.box(0,.151*cos(a),.151*sin(a),.352,.25,.024,style?0xc4c9d4:0xe2caad,a+.17)
  }
  tube(.15,.356,0,0x212536);tube(.099,.36,0,0xe3cf93)
  wheelCache.set(style,w.mesh(paint))
 }
 return wheelCache.get(style).clone()
}
const plateTex=texture(256,96,g=>{
 g.fillStyle='#131b32';g.fillRect(0,0,256,96);g.fillStyle='#ffe69c'
 g.font='bold 20px sans-serif';g.textAlign='center';g.fillText('PORT SOL',128,24)
 g.font='55px display';g.fillText('OUTRUN',128,82)
})
const plate=new T.Mesh(new T.PlaneGeometry(.527,.2),new T.MeshBasicMaterial({map:plateTex}))
export function detailCar(c){
 const {obj,type}=c,w=type===0?1.095:1
 c.wheels=[];c.flares=[]
 const body=new Batch(),lamp=new Batch()
 for(let s of [-1,1]){
  for(let z of [-1.47,1.48]){
   let tire=wheel(type);tire.position.set((w-.039)*s,.407,z);obj.add(tire);c.wheels.push(tire)
   for(let j=0;j<9;j++){
    let a=(j-4)*.34
    body.box(s*(w+.012),.38+.444*cos(a),z+.444*sin(a),.079,.037,.171,c.color,a)
   }
  }
  body.box(s*(w+.032),.51,0,.022,.047,2.1,0x121224)
  for(let j=0;j<4;j++)body.box(s*(w+.044),.654,.59+j*.084,.035,.242,.045,0x1d1424,.29)
  for(let j=0;j<2;j++){
   body.tube(s*(.639+j*.19),.327,2.349,.168,.186,.168,0xbeb4aa,PI/2)
   body.tube(s*(.639+j*.19),.327,2.447,.127,.02,.127,0x100d15,PI/2)
  }
  for(let j=0;j<3;j++){
   lamp.box(s*(.385+j*.205),.773,2.37,.166,.023,.023,0xff9c62)
   lamp.box(s*(.385+j*.205),.677,2.37,.166,.017,.023,0xff4262)
  }
  c.flares.push(glow(obj,s*.61,.72,2.412,0xff1434,1.14))
 }
 for(let i=-3;i<=3;i++)body.box(i*.135,.32,2.312,.028,.179,.22,0x121121,.24)
 const badge=plate.clone();badge.position.set(0,.672,2.379)
 let m=body.mesh(paint);m.castShadow=true;obj.add(m,lamp.mesh(flat),badge)
}
export function streetscape(scene,low){
 let lamp=new Batch(),b=new Batch()
 const signs=new Map()
 const fixedSign=(name,x,z,a)=>{
  if(!signs.has(name)){
   const tex=texture(512,128,g=>{
    g.fillStyle='#075653';g.fillRect(0,0,512,128);g.strokeStyle='#d8eee4';g.lineWidth=8;g.strokeRect(4,4,504,120)
    g.font='76px ui';g.fillStyle='#faf6dc';g.textAlign='center';g.fillText(name,256,91,470)
   })
   signs.set(name,new T.Mesh(new T.PlaneGeometry(3.6,.9),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide})))
  }
  let o=signs.get(name).clone();o.position.set(x,4.94,z);o.rotation.y=a;scene.add(o)
 }
 for(let [i,x] of roads.entries())for(let [j,z] of roads.entries()){
  fixedSign(streets[j],x+7.49,z+10.15,0)
  fixedSign(avenues[i],x-10.15,z-7.49,PI/2)
  b.box(x-10.15,5.44,z-7.49,.12,.13,5.4,0x312840)
 }
 for(let z=-282;z<301;z+=24){
  if(Math.abs(z%96)<10)continue
  const x=297.95
  obstacles.push({x,z,w:.17,d:.17,prop:true})
  b.tube(x,3.67,z,.156,7.34,.156,0x302940)
  b.tube(x,.52,z,.402,1.04,.402,0x232442)
  b.box(x-1.37,7.4,z,2.88,.116,.14,0x27223b,0,0,-.15)
  b.box(x-3.01,7.61,z,1.4,.17,.54,0x211e2d)
  lamp.box(x-3.01,7.486,z,1.23,.084,.43,0xffefae)
  glow(scene,x-3,7.34,z,0xffb665,3.9)
  const banner=texture(128,256,g=>{
   let grad=g.createLinearGradient(0,0,128,256);grad.addColorStop(0,'#ff3677');grad.addColorStop(.6,'#ad2886');grad.addColorStop(1,'#2c1960')
   g.fillStyle=grad;g.fillRect(0,0,128,256);g.fillStyle='#ffdb5c';g.beginPath();g.arc(64,70,46,0,Math.PI*2);g.fill()
   g.fillStyle='#211435';for(let k=0;k<6;k++)g.fillRect(0,72+k*10,128,2+k)
   g.fillRect(0,128,128,4);g.fillStyle='#fff';g.font='38px brush';g.textAlign='center';g.fillText('Port',64,176);g.fillText('Sol',64,219)
  })
  const flag=new T.Mesh(new T.PlaneGeometry(1.13,2.26),new T.MeshBasicMaterial({map:banner,side:T.DoubleSide}))
  flag.position.set(x+.63,5.16,z);scene.add(flag)
  b.box(x+.58,6.32,z,1.4,.07,.07,0x2a1c3a)
 }
 for(let z=-275;z<300;z+=43){
  let x=304.5
  for(let k=0;k<5;k++)b.box(x+.09*k,.56,z,.085,.1,2.43,0x9f6551)
  for(let k=0;k<4;k++)b.box(x+.42,.73+.11*k,z,.08,.085,2.43,0xa56852)
  for(let s of [-1,1])b.box(x+.2,.27,z+s,.46,.53,.083,0x2c2941)
  obstacles.push({x:x+.21,z,w:.31,d:1.26,prop:true})
 }
 const structure=b.mesh();structure.castShadow=true;scene.add(structure,lamp.mesh(flat))
}
