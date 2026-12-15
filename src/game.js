import {detailCar} from './finish.js'
import {actor,glow,helicopter,policeMark,flashers} from './actors.js'
import {paintMap,mapScreen,route,address,snap} from './navigation.js'
import * as T from 'three'
import {city,stores,H,B,roads,blocks,obstacles,ramps,obstruct,near,clamp,rng,pick,dist,sin,cos,PI,abs,min,max,hypot} from './world.js'
import {car,person} from './models.js'
const el=id=>document.getElementById(id)
const storeKey='coast-67-v1'
let saved={}
try{saved=JSON.parse(localStorage.getItem(storeKey))||{}}catch{}
let cash=Number(saved.cash)||0,job=Number(saved.job)||0,sound=saved.sound!==false,upgrade=!!saved.upgrade
let wins=Number(saved.wins)||0,heists=true,loot=0,grabbing=0,dispatch=0,getaway=null,closestCop=Infinity,reinforce=0
let chosen=(Number(saved.chosen)||0)%stores.length
const currentStore=()=>stores[chosen]
const atShop=()=>!vehicle&&heists&&!loot&&dist(player,currentStore())<3.3
function save(){try{localStorage.setItem(storeKey,JSON.stringify({cash,job,upgrade,sound,wins,chosen}))}catch{}}
const scene=new T.Scene(),cam=new T.PerspectiveCamera(62,1,.09,970)
const jobs=[
 ['First Run',500,[[291,153,'Pick up the parcel'],[291,0,'Head up Ocean Drive'],[192,0,'Deliver to the hotel']]],
 ['Borrowed Wheels',850,[[192,-96,'Reach the valet stand'],[192,-96,'Take another car','swap'],[0,-96,'Deliver the car','clear']]],
 ['Heat Wave',1200,[[0,-192,'Collect the take','heat'],[-192,-192,'Cross downtown'],[-192,96,'Reach the hideout','clear']]],
 ['Against Time',1500,[[-192,192,'Start the time trial','timer'],[-96,192,'Take the next gate'],[-96,0,'Head north'],[96,0,'Turn east'],[96,192,'Race to the finish']]],
 ['Last Sunset',2400,[[96,288,'Meet the crew','heat'],[288,288,'Hit the coast'],[288,-192,'Head to North Beach'],[96,-192,'Cross to the plaza'],[0,0,'Drop off the cash','clear']]]
]
const colors=[0xef2646,0xf98b30,0xffda64,0x42d9c0,0x4973cd,0xe7e3d4,0x55396f,0x1e2338]
let low=false,renderer,world,player,vehicle,hero,goalRing,beam,mode='title',back='title',keys={},orbit=0,tilt=0,lookTime=0,cameraHeading=0
let elapsed=0,walking=0,hp=100,heat=0,cool=0,arrest=0,inv=0,stage=0,swapping=null,remaining=-1,toastTime=0,free=false,nav=null
let cars=[],walkers=[],cops=[],speed=0,air=0,vy=0,last=0,coarse=matchMedia('(pointer:coarse)').matches
const point=()=>vehicle||player,angleDiff=(a,b)=>Math.atan2(sin(a-b),cos(a-b))
const show=(id,b)=>el(id).hidden=!b
const set=(id,t)=>{if(el(id).textContent!==String(t))el(id).textContent=t}
let audio,master,engine,engineGain,siren,sirenGain,rotorNoise,rotorGain
function unlock(){
 if(!sound||!window.AudioContext)return
 if(!audio){
  audio=new AudioContext();master=audio.createGain();master.connect(audio.destination)
  const osc=(type)=>{
   let o=audio.createOscillator(),g=audio.createGain()
   o.type=type;o.connect(g);g.gain.value=0;g.connect(master);o.start()
   return [o,g]
  }
  ;[engine,engineGain]=osc('triangle');[siren,sirenGain]=osc('sine');[rotorNoise,rotorGain]=osc('triangle');rotorNoise.frequency.value=69
 }
 audio.resume();master.gain.value=.55
}
function tone(freq=520,duration=.22,end=880){
 if(!audio||!sound)return
 let o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
 o.type='triangle';o.frequency.value=freq;o.frequency.exponentialRampToValueAtTime(end,t+duration)
 g.gain.value=.25;g.gain.exponentialRampToValueAtTime(.001,t+duration)
 o.connect(g);g.connect(master);o.start();o.stop(t+duration)
}
function effects(){
 if(!audio)return
 let v=abs(speed),t=audio.currentTime
 rotorGain.gain.setTargetAtTime(mode==='game'&&helicopterUnit?.obj.visible?.074:0,t,.12)
 rotorNoise.frequency.setTargetAtTime(65+sin(elapsed*52)*18,t,.008)
 engine.frequency.setTargetAtTime(49+v*2.5+(v%12)*3,t,.08)
 engineGain.gain.setTargetAtTime(vehicle&&mode==='game'?.12+v*.002:0,t,.08)
 siren.frequency.setTargetAtTime(670+sin(elapsed*6)*220,t,.06)
 sirenGain.gain.setTargetAtTime(mode==='game'&&cops.length?.055*max(0,1-min(...cops.map(p=>dist(point(),p)))/112):0,t,.12)
}
function muteIcon(){el('waves').setAttribute('d',sound?'M15 8q4 4 0 8m3-11q7 7 0 14':'m15 9 6 6m0-6-6 6');el('sound').setAttribute('aria-pressed',String(sound))}
muteIcon()
el('sound').onclick=()=>{sound=!sound;if(sound){unlock();tone()}else if(master)master.gain.value=0;muteIcon();save()}
el('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{el('full').hidden=true}}
if(!document.fullscreenEnabled)show('full',false)
function notify(text,time=2.6){set('toast',text);show('toast',true);toastTime=time}
function switchMode(s){
 mode=s;keys={};effects()
 el('modal').classList.toggle('cartography',s==='map')
 if(s!=='game'&&document.pointerLockElement)document.exitPointerLock()
 if(s==='game')grab()
 show('tools',s!=='map')
 show('title',s==='title'||(s==='help'&&back==='title'));show('hud',s==='game');show('pause',s==='game')
 show('modal',!['game','title'].includes(s));last=performance.now()
 if(s==='game')document.activeElement?.blur()
}
function panel(title,html,buttons){
 set('heading',title);el('content').innerHTML=html;el('actions').replaceChildren()
 for(let [label,fn] of buttons){
  let b=document.createElement('button');b.className='action'+(el('actions').childElementCount?' secondary':'')
  b.textContent=label;b.onclick=fn;el('actions').appendChild(b)
 }
 el('actions').firstChild?.focus({preventScroll:true})
}
function rows(arr){return arr.map(([k,v])=>'<div class="row"><span>'+k+'</span><b>'+v+'</b></div>').join('')}
function controls(){
 back=mode;switchMode('help')
 panel('Controls',rows([['Drive or move','W A S D / Arrows'],['Brake and reverse','S'],['Handbrake or jump','Space'],['Enter or exit a car','E'],['Rob a register','Hold E on foot'],['Sprint on foot','Shift'],['Look around','Mouse / touch drag'],['Arc blaster or pulse','Click / F'],['Switch mode','Q'],['Release mouse','Esc'],['Look back','C'],['Horn','H'],['City map','M'],['Recover to road','R'],['Pause','Esc / P']])+(coarse?'<p>Use the arrows to steer and move. Tap the radar to open the map.</p>':''),[['Back',closePanel]])
}
function resume(){switchMode('game')}
function pause(){
 switchMode('pause')
 panel('Paused',rows([['Robberies',wins],['Side jobs',job+' / '+jobs.length],['Wallet','$'+cash.toLocaleString('en-US')]]),[
 ['Resume',resume],['City map',mapView],['Controls',controls],['Garage',garage],
 ...(!loot&&!heat?[[heists?'Side jobs':free?'Robberies':'Free roam',()=>{
   if(heists){heists=false;free=false}else if(!free){free=true}else{heists=true;free=false}
   stage=0;remaining=-1;nav=null;resume()}]]:[]),
 ...(job>=jobs.length&&!heists?[["Replay jobs",()=>{job=stage=0;free=false;save();resume()}]]:[]),
 ['Main menu',()=>{el('start').querySelector('span').textContent='Continue';switchMode('title')}]
 ])
}
function garage(){
 switchMode('garage')
 function buy(amount,fn){if(cash<amount){set('heading','Need $'+(amount-cash));return}cash-=amount;fn();save();garage();tone()}
 let actions=[]
 if(vehicle&&vehicle.health<100)actions.push(['Repair • $150',()=>buy(150,()=>vehicle.health=100)])
 if(!upgrade)actions.push(['Engine tune • $750',()=>buy(750,()=>upgrade=true)])
 if(vehicle)actions.push(['Respray • $100',()=>buy(100,()=>{
  const old=vehicle,n=car(scene,old.x,old.z,old.a,colors[(colors.indexOf(old.color)+1)%colors.length],old.type)
  detailCar(n);n.health=old.health;n.own=true;scene.remove(old.obj);cars[cars.indexOf(old)]=n;vehicle=getaway=n;speed=0
 })])
 panel('Garage',rows([['Wallet','$'+cash],['Vehicle',vehicle?['Coupe','Sedan','Van'][vehicle.type]+' · '+Math.ceil(vehicle.health)+'%':'On foot'],['Engine',upgrade?'Tuned':'Stock']]),[...actions,['Back',pause]])
}
function mapView(){
 switchMode('map')
 panel('Port Sol',`<div class="mapframe"><canvas width="1440" height="1440" id="bigmap"></canvas><div class="mapZoom"><button id="minus" aria-label="Zoom out">−</button><button id="plus" aria-label="Zoom in">+</button><button id="fit" aria-label="Reset zoom">⛶</button></div></div><div class="legend"><h1>Port Sol</h1><p id="guide"></p><div id="targets"></div><div class="key"><span><b>C</b>   Getaway car</span><span><b>P</b>   Pursuit</span><span><b>P</b>   Patrol</span><span><b>»</b>   Stunt ramp</span></div><button id="clearNav">Clear waypoint</button><button class="action" id="mapResume">Resume</button></div>`,[])
 function redraw(){
  drawMap(el('bigmap'),true)
  for(let [i,b] of [...el('targets').children].entries())b.classList.toggle('active',heists&&i===chosen)
  show('clearNav',!!nav)
  set('guide',nav?'Waypoint • '+address(nav):heat?'Pursuit active. Tap the map to route.':'Choose a job or tap the map to set a route.')
 }
 function select(p,i){
  if(i>=0&&!loot&&!heat){chosen=i;heists=true;free=false;remaining=-1;stage=0;nav=null}
  else{
   nav={x:clamp(p.x,-297,323),z:clamp(p.z,-297,297)}
   if(obstruct(nav.x,nav.z,.42))nav=snap(nav)
  }
  redraw()
 }
 for(let [i,o] of stores.entries()){
  let b=document.createElement('button');b.className='store';b.innerHTML='<i>'+(i+1)+'</i>'+o.name+'<b>$'+o.pay.toLocaleString('en-US')+'</b>'
  b.onclick=()=>select(o,i);el('targets').appendChild(b)
 }
 el('clearNav').onclick=()=>{nav=null;redraw()}
 el('mapResume').onclick=resume
 mapScreen(redraw,select)
}
function closePanel(){
 if(mode==='help'&&back==='title')switchMode('title')
 else if(['help','garage'].includes(mode))pause()
 else resume()
}
el('pause').onclick=pause;el('close').onclick=closePanel;el('help').onclick=controls;el('modal').onclick=e=>{if(e.target===el('modal'))closePanel()}
function resize(){
 if(!renderer)return
 cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
 renderer.setPixelRatio(min(devicePixelRatio,1.5,Math.sqrt((low?630000:2400000)/(innerWidth*innerHeight))))
 renderer.setSize(innerWidth,innerHeight,false)
}
addEventListener('resize',resize)
function init(){
 const canvas=el('scene'),options={powerPreference:'high-performance'}
 const probe=document.createElement('canvas').getContext('webgl2',options),info=probe?.getExtension('WEBGL_debug_renderer_info')
 low=!!(info&&/swiftshader|llvmpipe|software/i.test(probe.getParameter(info.UNMASKED_RENDERER_WEBGL)))
 probe?.getExtension('WEBGL_lose_context')?.loseContext()
 renderer=new T.WebGLRenderer({canvas,antialias:!low,...options})
 renderer.shadowMap.enabled=!low;renderer.shadowMap.type=T.PCFSoftShadowMap
 resize();world=city(scene,low)
 lawInit()
 const first=currentStore()
 player={x:first.x+12.5,z:first.z,a:-PI/2};cameraHeading=player.a;hero=actor(scene)
 getaway=car(scene,first.x+12.5,first.z-4.2,0,colors[0]);getaway.own=true;detailCar(getaway);cars.push(getaway);vehicle=null
 for(let r of roads)for(let i=0;i<9;i++){
  const s=i%2?1:-1,vertical=i%4<2,pos=-275+(i*121+r*5+2304)%552
  const x=vertical?r+s*2.55:pos,z=vertical?pos:r+s*2.55
  if(dist({x,z},getaway)<32||vertical&&x>288&&pos>80)continue
  let c=car(scene,x,z,vertical?(s>0?0:PI):s*PI/2,pick(colors),pick([0,1,1,2]))
  c.bot=true;c.cruise=8+rng()*8;cars.push(c)
 }
 for(let j=0;j<36;j++){
  const p=blocks[j],s=j%2?1:-1
  cars.push(car(scene,p.x+(j>=30?-40.5:40.5*s),p.z+12,s>0?PI:0,pick(colors),j%3))
  for(let i=0;i<3;i++){
   let man=person(scene,0,0)
   man.block=p;man.t=rng()*288;man.rate=.7+rng()*1.2;walkers.push(man)
  }
 }
 cars.push(car(scene,198,-107,0,0xffb034,0))
 const gold=new T.MeshBasicMaterial({color:0xffde4f,transparent:true,opacity:.91,side:T.DoubleSide})
 goalRing=new T.Mesh(new T.TorusGeometry(5,.17,8,48),gold);goalRing.rotation.x=PI/2;scene.add(goalRing)
 beam=new T.Mesh(new T.CylinderGeometry(4.96,4.96,2.5,36,1,true),new T.MeshBasicMaterial({color:0xffbc28,transparent:true,opacity:.21,depthWrite:false,side:T.DoubleSide}));scene.add(beam)
}
el('start').onclick=()=>{
 grab();unlock();tone(280,.31,650)
 if(renderer&&world){resume();return}
 el('start').disabled=true;set('status','Starting the engine…');show('status',true)
 setTimeout(()=>{
  try{init();resume();requestAnimationFrame(frame)}
  catch(err){console.error(err);set('status','3D could not start. Enable WebGL 2 and reload.')}
 },40)
}
el('start').disabled=false;show('status',false)
if(wins>0)el('start').querySelector('span').textContent='Continue'
let helicopterUnit,elapsedChase=0,searchTime=0,heatClock=0,pulseClock=0,power=100,tool=0,recoil=0
const parked=[],officers=[],effects3D=[],memories=[],tags=[]
function patrol(x,z,a){
 const c=car(scene,x,z,a,0x172039,3)
 policeMark(c);c.baseX=x;c.baseZ=z;c.parked=true;c.stun=0;c.v=0;c.delay=.45+rng()*.46;c.think=0;c.turn=0;c.lastTarget={x,z}
 return c
}
function spawnOfficer(x,z,home){
 const m=actor(scene,true)
 Object.assign(m,{x,z,cop:true,a:PI/2,stun:0,think:0,step:0,home,look:PI/2,delay:.46+rng()*.32})
 m.animate(x,z,m.a,0);officers.push(m);return m
}
function lawInit(){
 for(let o of stores){
  const c=patrol(o.x+12.7,o.z+9.6,0);parked.push(c)
  spawnOfficer(o.x+7.75,o.z+4.61,c)
 }
 helicopterUnit=helicopter(scene)
 for(let part of [helicopterUnit.obj,helicopterUnit.cone,helicopterUnit.disk])part.visible=false
 for(let i=0;i<10;i++){const tag=document.createElement('span');tag.hidden=true;el('policeTags').appendChild(tag);tags.push(tag)}
}
function spawnCruiser(n){
 let p=point(),a=p.a,dx=sin(a),dz=-cos(a),vertical=abs(dz)>abs(dx)
 if(!vehicle){vertical=abs(p.x-near(p.x))<abs(p.z-near(p.z));dx=1;dz=-1}
 const side=n%2?1:-1
 let x,z
 if(vertical){x=near(p.x)+side*2.8;z=p.z+side*Math.sign(dz||1)*(n===1?53:n===2?79:117)}
 else{z=near(p.z)+side*2.8;x=p.x+side*Math.sign(dx||1)*(n===1?53:n===2?79:117)}
 if(abs(x)>294||abs(z)>294||n>2){
  x=near(p.x);z=near(p.z)
  if(vertical)x+=x>0?-85:85;else z+=z>0?-85:85
 }
 const c=patrol(x,z,Math.atan2(p.x-x,z-p.z));c.parked=false;c.v=9;cops.push(c)
}
function gainHeat(amount=1){
 if(!heat){elapsedChase=heatClock=0;memories.length=0}
 heat=min(5,heat+amount);cool=0;searchTime=0
 const closest=parked.slice().sort((a,b)=>dist(point(),a)-dist(point(),b))[0]
 if(!cops.length&&closest&&dist(point(),closest)<65){
  closest.parked=false;cops.push(closest)
 }
 while(cops.length<min(6,heat+1))spawnCruiser(cops.length)
}
function release(){
 for(const c of cops){
  if(parked.includes(c)){
   c.x=c.baseX;c.z=c.baseZ;c.a=0;c.parked=true;c.v=c.stun=0
  }else scene.remove(c.obj)
 }
 for(let m of officers){m.x=m.home.baseX-4.95;m.z=m.home.baseZ-4.99;m.stun=0;m.a=PI/2}
 cops=[];heat=0;arrest=0;cool=0;elapsedChase=0;dispatch=0
}
function recall(seconds){
 for(let i=memories.length-1;i>=0;i--)if(memories[i].time<=elapsed-seconds)return memories[i]
 return memories[0]||point()
}
function approach(c,dt,i){
 const p=point(),d=dist(p,c)
 c.stun=max(0,c.stun-dt);c.think-=dt
 if(c.think<=0){
  let target=recall(c.delay)
  if(i>1&&d>42&&vehicle){
   let x=target.x+sin(target.a)*min(59,abs(speed)*1.2),z=target.z-cos(target.a)*min(59,abs(speed)*1.2)
   if(!obstruct(x,z,1))target={x,z}
  }
  if(d>25&&abs(c.z-target.z)>10&&abs(c.x-target.x)>10){
   const path=route(c,target)
   target=path.slice(1).find(o=>dist(c,o)>9)||target
  }
  c.lastTarget=target;c.think=.18+rng()*.14
 }
 const t=c.lastTarget,delta=angleDiff(Math.atan2(t.x-c.x,c.z-t.z),c.a)
 const top=27+heat*2.7+(d>52?5:0)
 let desired=dispatch>.75||c.stun>0?0:min(top,d*2.8)*(abs(delta)>1.16?.19:abs(delta)>.55?.59:1)
 c.v+=clamp(desired-c.v,-29*dt,13.5*dt)
 let turn=clamp(delta*1.8,-1.95,1.95)
 c.turn+=clamp(turn-c.turn,-dt*4,dt*4)
 if(c.stun<=0&&dispatch<=.75)c.a+=c.turn*dt*(1-.48*clamp(c.v/42,0,1))
 const X=c.x+sin(c.a)*c.v*dt,Z=c.z-cos(c.a)*c.v*dt
 const avoid=cops.some(k=>k!==c&&dist({x:X,z:Z},k)<3.4&&dist({x:X,z:Z},k)<dist(c,k))
 if(d>(vehicle?4.5:2.85)&&!avoid&&!carTouch(c,p.x,p.z,vehicle?1.26:.45)){
  if(move(c,X-c.x,Z-c.z,1.04)){
   c.v*=.7;c.a+=Math.sign(delta||1)*dt*.76
  }
 }else c.v*=.89
 if(d<5.3&&abs(speed)>11&&c.stun<=0)damage(5)
 flashers(c,elapsed,true);sync(c)
}
function pursue(dt){
 const p=point()
 dispatch=max(0,dispatch-dt);reinforce-=dt
 for(let c of parked)if(c.parked){sync(c);flashers(c,elapsed,false)}
 if(heat){
  elapsedChase+=dt;heatClock+=dt
  memories.push({x:p.x,z:p.z,a:p.a,time:elapsed});while(memories.length>1&&memories[0].time<elapsed-1.6)memories.shift()
  if(heatClock>34&&heat<5&&cool<2){gainHeat();heatClock=0;notify('Reinforcements inbound',1.45)}
 }
 const airborne=heat>0&&(heat>=3||elapsedChase>5.5)
 if(airborne)helicopterUnit.update({...p,velocity:speed},elapsed,dt)
 for(let mesh of [helicopterUnit.obj,helicopterUnit.cone,helicopterUnit.disk])mesh.visible=airborne
 let close=Infinity,officerDistance=Infinity
 for(let [i,c] of cops.entries()){
  approach(c,dt,i)
  if(c.stun<=0)close=min(close,dist(p,c))
 }
 for(const m of officers){
  m.stun=max(0,m.stun-dt);m.think-=dt
  let d=dist(p,m)
  m.obj.visible=d<94
  if(!m.obj.visible)continue
  let chasing=heat&&d<58&&(!vehicle||abs(speed)<7)
  if(chasing&&m.stun<=0){
   if(m.think<=0){
    let t=recall(m.delay)
    const shop=stores.find(o=>dist(t,o)<5.2)
    if(shop&&abs(m.z-shop.z)>2.9&&m.x>shop.x+4)t={x:shop.x+6.68,z:shop.z}
    m.look=Math.atan2(t.x-m.x,m.z-t.z);m.think=.24+rng()*.18
   }
   m.a+=clamp(angleDiff(m.look,m.a),-dt*3.65,dt*3.65)
   let stride=dispatch>1.2?1.65:5.75
   if(d>(vehicle?2.98:1.04)){
    let dx=sin(m.a)*stride*dt,dz=-cos(m.a)*stride*dt
    if(!cars.some(c=>carTouch(c,m.x+dx,m.z+dz,.3))&&!parked.some(c=>carTouch(c,m.x+dx,m.z+dz,.3)))move(m,dx,dz,.32)
    m.step+=dt*12
   }
   officerDistance=min(d,officerDistance)
  }
  m.animate(m.x,m.z,m.a,chasing&&!m.stun?sin(m.step)*.62:0,0,false,elapsed)
  m.obj.rotation.z=m.stun?.47:0
 }
 closestCop=min(close,officerDistance)
 if(!heat)return
 if(reinforce<0&&close>62&&elapsedChase>4&&cool<4){
  const index=cops.findIndex(c=>!parked.includes(c)&&dist(p,c)>147)
  if(index>=0){
   const old=cops.splice(index,1)[0];scene.remove(old.obj);spawnCruiser(3);reinforce=13
  }
 }
 const cornered=officerDistance<(vehicle?3.5:1.75)||(close<(vehicle?5.8:3.15)&&dispatch<=0)
 arrest=clamp(arrest+dt*(cornered&&abs(speed)<6.2?1:-1.05),0,3.1)
 if(arrest>3){respawn('Busted');return}
 const clear=closestCop>57+heat*4&&(!loot||vehicle)&&dispatch<=0
 cool=clamp(cool+(clear?dt:-dt*1.45),0,30)
 if(cool>escapeTime())escape()
}
const escapeTime=()=>8+heat*1.12
function policeHUD(){
 let i=0
 const tag=(o,text,hot,h)=>{
  if(i>=tags.length||dist(point(),o)>79)return
  let v=new T.Vector3(o.x,h,o.z).project(cam)
  if(v.z>1||v.z<0||abs(v.x)>.96||abs(v.y)>.88)return
  let node=tags[i++];node.hidden=false;node.className=hot?'hot':''
  node.style.left=(v.x+1)*50+'%';node.style.top=(1-v.y)*50+'%'
  node.textContent=(o.stun>0?'STUNNED':text)+'  '+Math.round(dist(point(),o))+' m'
 }
 for(let m of officers)if(dist(m,point())<30)tag(m,'OFFICER',heat,2.22)
 for(let c of cops)tag(c,'POLICE',true,2.62)
 for(let c of parked)if(c.parked&&dist(c,point())<24)tag(c,'PATROL',false,2.42)
 for(;i<tags.length;i++)tags[i].hidden=true
}
function actionFX(dt){
 pulseClock=max(0,pulseClock-dt);recoil=max(0,recoil-dt)
 power=min(100,power+dt*(pulseClock?2:12))
 if(keys.f&&!vehicle&&!pulseClock&&power>=(tool?40:17)){
  const p=player
  power-=tool?40:17;pulseClock=tool?.91:.27;recoil=.23
  if(!heat)gainHeat(1)
  const from=new T.Vector3(p.x+.29*cos(p.a),1.47+air,p.z+.29*sin(p.a))
  const targets=[...officers,...cops]
  let effect
  if(tool){
   effect=new T.Mesh(new T.TorusGeometry(1,.042,6,64),new T.MeshBasicMaterial({color:0xff6cca,transparent:true}))
   effect.rotation.x=PI/2;effect.position.set(p.x,.54,p.z)
   for(let c of targets)if(dist(p,c)<11)c.stun=2.85
   tone(523,.4,64)
  }else{
   const aim=new T.Vector3();cam.getWorldDirection(aim)
   let best=null,r=47
   for(let c of targets){
    const d=dist(p,c),angle=Math.atan2(c.x-p.x,p.z-c.z)
    if(d<r&&abs(angleDiff(angle,p.a))<.097+.6/max(1,d)&&abs(aim.y)<.64){best=c;r=d}
   }
   const to=best?new T.Vector3(best.x,1.27,best.z):cam.position.clone().addScaledVector(aim,50)
   const dir=to.clone().sub(from).normalize()
   for(let j=.5;j<r;j+=.36){
    let v=from.clone().addScaledVector(dir,j)
    if(v.y<.08||obstruct(v.x,v.z,.01,true)){to.copy(v);best=null;break}
   }
   if(best){best.stun=2.15;best.v=0}
   effect=new T.Mesh(new T.CylinderGeometry(.041,.026,from.distanceTo(to),7),new T.MeshBasicMaterial({color:0x63ffff,transparent:true}))
   effect.position.lerpVectors(from,to,.5);effect.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir)
   glow(effect,0,from.distanceTo(to)*.5,0x41eaff,1.64);tone(1020,.19,145)
  }
  scene.add(effect);effects3D.push({effect,t:0,ring:tool})
 }
 for(let i=effects3D.length-1;i>=0;i--){
  const fx=effects3D[i];fx.t+=dt
  const progress=fx.t/(fx.ring?.46:.16)
  fx.effect.material.opacity=1-progress
  if(fx.ring)fx.effect.scale.setScalar(1+progress*10)
  if(progress>=1){
   scene.remove(fx.effect);fx.effect.geometry.dispose();fx.effect.material.dispose()
   for(let c of fx.effect.children)c.material.dispose()
   effects3D.splice(i,1)
  }
 }
}
function escape(){
 if(loot){
  let pay=loot;cash+=pay;wins++;loot=grabbing=dispatch=0;chosen=(chosen+1)%stores.length;save()
  notify('Escaped!   +$'+pay.toLocaleString('en-US'),3.5)
  tone(445,.28,870);setTimeout(()=>tone(740,.35,1250),210)
 }else{notify('Patrol lost');tone()}
 release()
}
function respawn(reason){
 loot=grabbing=dispatch=0;release();hp=100;cash=max(0,cash-150);save()
 if(!vehicle){vehicle=getaway}
 Object.assign(vehicle,{x:291,z:245,a:0,health:100,own:true,bot:false});stage=0;remaining=-1
 cameraHeading=orbit=air=vy=speed=0;inv=2;notify(reason+' · Back at Ocean Drive',3)
}
function nearestCar(){
 let best=null,r=5.5
 for(const c of cars){let d=dist(player,c);if(d<r){r=d;best=c}}
 return best
}
function interact(){
 if(vehicle){
  if(abs(speed)>6||air>.25){notify('Slow down to exit');return}
  let c=vehicle
  for(let a of [c.a-PI/2,c.a+PI/2,c.a+PI]){
   let x=c.x+sin(a)*2.5,z=c.z-cos(a)*2.5
   if(!obstruct(x,z,.4)&&![...cars,...parked,...cops].some(k=>k!==c&&carTouch(k,x,z,.37))){getaway=c
    let heading=heists&&!loot&&dist(c,currentStore())<34?Math.atan2(currentStore().x-x,z-currentStore().z):c.a
    Object.assign(player,{x,z,a:heading});cameraHeading=heading;orbit=0;vehicle=null;speed=0;break}
  }
 }else{
  let c=nearestCar();if(!c){notify('Get closer to a car');return}
  if(!c.own){gainHeat();notify('Car taken · Lose the patrol')}
  if(!c.wheels)detailCar(c);speed=c.bot?c.cruise*.6:0;c.bot=false;c.own=true;vehicle=c;cameraHeading=c.a;orbit=0;air=vy=0
 }
 tone(155,.14,70)
}
function recover(){
 const p=point(),vertical=abs(p.x-near(p.x))<abs(p.z-near(p.z))
 if(vertical){p.x=near(p.x)+2.6;p.z=clamp(p.z,-287,287);p.a=p.z< -240?PI:0}
 else{p.z=near(p.z)+2.6;p.x=clamp(p.x,-287,287);p.a=p.x>240?-PI/2:PI/2}
 speed=air=vy=orbit=0;cameraHeading=p.a;notify('Back on the road',1.2)
}
function press(k){
 if(k==='escape'&&locked){document.exitPointerLock();return}
 if(k==='escape'||k==='p'){if(mode==='game')pause();else if(mode!=='title')closePanel();return}
 if(k==='m'&&(mode==='game'||mode==='map')){mode==='map'?resume():mapView();return}
 if(mode!=='game')return
 keys[k]=true
 if(k==='e'&&!atShop())interact()
 if(k==='r'&&!heat)recover()
 if(k==='q'&&!vehicle)tool=1-tool
 if(k==='h'&&vehicle)tone(286,.33,251)
 if(k===' '&&!vehicle&&air===0)vy=6
}
const key=e=>({arrowup:'w',arrowleft:'a',arrowright:'d',arrowdown:'s'})[e.key.toLowerCase()]||e.key.toLowerCase()
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey)return
 if(mode==='game')e.preventDefault()
 if(!e.repeat)press(key(e))
})
addEventListener('keyup',e=>delete keys[key(e)])
addEventListener('blur',()=>{keys={};if(mode==='game')pause()})
el('map').onclick=mapView
for(const b of document.querySelectorAll('[data-k]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(b.dataset.k)}
 b.onlostpointercapture=()=>delete keys[b.dataset.k]
}
let drag=null,locked=false,lockPending=false
function grab(){
 const c=el('scene')
 if(coarse||!c.requestPointerLock||document.pointerLockElement||lockPending)return
 lockPending=true
 try{const r=c.requestPointerLock();r?.catch(()=>lockPending=false)}catch{lockPending=false}
}
document.addEventListener('pointerlockerror',()=>lockPending=false)
document.addEventListener('pointerlockchange',()=>{
 const before=locked;locked=document.pointerLockElement===el('scene');lockPending=false
 if(before&&!locked&&mode==='game')pause()
})
function look(dx,dy){
 const d=clamp(dx,-160,160)*.0032
 if(vehicle)orbit+=d;else player.a=cameraHeading+=d
 tilt=clamp(tilt+dy*.0025,-.31,.93);lookTime=1.75
}
document.addEventListener('mousemove',e=>{if(locked&&mode==='game')look(e.movementX,e.movementY)})
el('scene').onpointerdown=e=>{
 if(mode!=='game')return
 if(locked){if(e.button===0)keys.f=true;return}
 if(e.pointerType==='mouse')grab()
 drag=[e.clientX,e.clientY];e.target.setPointerCapture(e.pointerId)
}
el('scene').onpointermove=e=>{
 if(locked||!drag)return
 look((e.clientX-drag[0])*1.9,(e.clientY-drag[1])*1.9);drag=[e.clientX,e.clientY]
}
addEventListener('pointerup',()=>{delete keys.f;drag=null})
el('scene').onlostpointercapture=()=>drag=null
function damage(n){
 if(inv>0)return
 if(vehicle)vehicle.health-=n;else hp-=n
 inv=.75;el('flash').style.opacity=.85;setTimeout(()=>el('flash').style.opacity=0,180);tone(135,.28,33)
 if((vehicle?vehicle.health:hp)<=0)respawn(vehicle?'Wrecked':'Knocked out')
}
function carTouch(c,x,z,r){
 const dx=x-c.x,dz=z-c.z
 if(abs(dx)>3+r||abs(dz)>3+r)return false
 return abs(dx*cos(c.a)+dz*sin(c.a))<1.08+r&&abs(dx*sin(c.a)-dz*cos(c.a))<2.32+r
}
function blocked(p,x,z,r){
 const motor=r>1,R=motor?1.07:r
 for(let off of motor?[-1.28,0,1.28]:[0]){
  let X=x+off*sin(p.a),Z=z-off*cos(p.a)
  if(obstruct(X,Z,R)||motor&&stores.some(o=>abs(o.x-X)<6.1&&abs(o.z-Z)<4.5))return true
  if(p!==player&&p!==vehicle)continue
  if(air<1.65){
   for(let c of [...cars,...parked,...cops])if(c!==vehicle&&carTouch(c,X,Z,R)&&dist({x:X,z:Z},c)<=dist({x:p.x+off*sin(p.a),z:p.z-off*cos(p.a)},c)){
    if(motor&&c.bot&&abs(speed)>8&&inv<=0&&elapsed>=(c.alarm||0)){c.alarm=elapsed+4;gainHeat()}
    return true
   }
  }
  for(let m of [...walkers,...officers])if(m.obj.visible&&abs(X-m.x)<R+.28&&abs(Z-m.z)<R+.28&&dist({x:X,z:Z},m)<=dist({x:p.x+off*sin(p.a),z:p.z-off*cos(p.a)},m)){
   if(motor&&abs(speed)>4){
    if(!m.cop&&heat<5&&inv<=0&&!m.flee)gainHeat()
    m.flee=2
   }
   return true
  }
 }
 return false
}
function move(p,dx,dz,r){
 let hit=false
 const n=max(1,Math.ceil(hypot(dx,dz)/.34))
 for(let i=0;i<n;i++){
  if(abs(dx)>.000001){if(!blocked(p,p.x+dx/n,p.z,r))p.x+=dx/n;else hit=true}
  if(abs(dz)>.000001){if(!blocked(p,p.x,p.z+dz/n,r))p.z+=dz/n;else hit=true}
 }
 return hit
}
function drive(dt){
 let p=point(),steer=Number(!!keys.d)-Number(!!keys.a),acc=Number(!!keys.w)-Number(!!keys.s)
 inv-=dt;lookTime-=dt
 if(vehicle){
  const top=[49,42,35][p.type]*(upgrade?1.2:1),slow=keys[' ']
  speed+=acc*(speed*acc<0?32:16-p.type*1.6)*dt
  speed=Math.sign(speed)*max(0,abs(speed)-(slow?27:acc?1.1:5.8)*dt)
  speed=clamp(speed,-15,top)
  if(abs(p.x-near(p.x))>10&&abs(p.z-near(p.z))>10)speed*=Math.pow(.55,dt)
  p.a+=steer*clamp(speed/6,-1,1)*(slow?2.6:2.09-min(1,abs(speed)*.022))*dt
  let hit=move(p,sin(p.a)*speed*dt,-cos(p.a)*speed*dt,1.36)
  if(hit&&abs(speed)<6&&steer)p.a+=steer*dt*.8*Math.sign(speed)
  if(hit){
   const impact=abs(speed);speed*=-.32
   if(impact>7)damage(impact*.63)
  }
  for(let r of ramps)if(abs(p.x-r.x)<2.35&&abs(p.z-r.z)<4&&air<.15&&vy<=0&&speed>9&&cos(p.a)>.7){
   vy=7+speed*.11;air=.18;cash+=50;save();notify('Stunt jump  +$50',1.7);break
  }
  cameraHeading+=angleDiff(p.a,cameraHeading)*(1-Math.exp(-dt*6.5))
  if(lookTime<0&&!drag){orbit*=Math.exp(-dt*4);tilt*=Math.exp(-dt*4)}
 }else{
  if(!locked)cameraHeading+=steer*dt*2.6
  player.a=cameraHeading;speed=acc*(keys.shift||coarse?8.4:4.5)
  const lateral=locked?steer*(keys.shift?7.2:4.5):0,adjust=acc&&lateral?.707:1
  move(p,(sin(p.a)*speed+cos(p.a)*lateral)*dt*adjust,(-cos(p.a)*speed+sin(p.a)*lateral)*dt*adjust,.345)
  walking+=dt*(speed||lateral)*1.85;orbit=0
  if(lateral&&!speed)speed=lateral
 }
 vy-=19*dt;air=max(0,air+vy*dt);if(!air)vy=0
 hero.obj.visible=!vehicle
 if(!vehicle)hero.animate(p.x,p.z,p.a,sin(walking)*(speed?.63:0),air+rampHeight(p),!!(recoil||keys.f),elapsed)
}
function rampHeight(p){
 const r=ramps.find(r=>abs(p.x-r.x)<2.34&&abs(p.z-r.z)<4.1)
 return r?max(0,.82-(p.z-r.z)*.19):0
}
function sync(c){
 c.obj.position.set(c.x,.075+max(rampHeight(c),vehicle===c?air:0),c.z)
 if(c.wheels){
  for(let w of c.wheels)w.rotation.x=-(elapsed*(vehicle===c?speed:0))/.41
  for(let l of c.flares)l.material.opacity=vehicle===c&&(keys.s||keys[' '])?1:.52
 }
 c.obj.rotation.y=-c.a;c.obj.rotation.x=vehicle===c?clamp(vy*.019,-.17,.17):0
 c.shade.visible=c!==vehicle||!air
 c.obj.visible=dist(point(),c)<(low?105:230)
}
function traffic(dt){
 let p=point()
 for(let c of cars){
  if(c.bot){
   let d=dist(p,c),brake=d<8&&abs((p.x-c.x)*cos(c.a)+(p.z-c.z)*sin(c.a))<2.38&&((p.x-c.x)*sin(c.a)-(p.z-c.z)*cos(c.a))>0
   const front={x:c.x+sin(c.a)*4.84,z:c.z-cos(c.a)*4.84}
   const obstacle=other=>c!==other&&abs(front.x-other.x)<2.32&&abs(front.z-other.z)<2.32
   const v=brake||d<110&&(cars.some(obstacle)||cops.some(obstacle))?0:c.cruise*dt
   c.x+=sin(c.a)*v;c.z-=cos(c.a)*v
   if(abs(c.x)>300)c.x=-Math.sign(c.x)*299
   if(abs(c.z)>300)c.z=-Math.sign(c.z)*299
  }
  sync(c)
 }
 for(let m of walkers){
  m.flee=max(0,(m.flee||0)-dt);m.t=(m.t+dt*m.rate)%288;let i=Math.floor(m.t/72),d=m.t%72-36
  let x=m.block.x+[d,36,-d,-36][i],z=m.block.z+[-36,d,36,-d][i]
  m.x=x;m.z=z;m.obj.visible=hypot(x-p.x,z-p.z)<(low?53:108)
  if(m.obj.visible){
   let flee=hypot(x-p.x,z-p.z)<5&&vehicle
   if(flee||m.flee)m.t=(m.t+dt*4)%288
   m.animate(x,z,(i+1)*PI/2,sin(m.t*4)*.47)
  }
 }
 pursue(dt)
}
function destination(){
 if(heists){
  if(loot)return vehicle?null:{x:getaway.x,z:getaway.z,kind:'car',text:'Get to the car'}
  return {...currentStore(),kind:'shop'}
 }
 let step=free?null:jobs[job]?.[2][stage]
 return step?{x:step[0],z:step[1],text:step[2],kind:step[3]}:null
}
function mission(dt){
 let p=point()
 if(nav&&dist(nav,p)<6){nav=null;notify('Waypoint reached')}
 if(heists){
  if(atShop()&&keys.e){
   grabbing+=dt
   if(grabbing>=1.65){
    const o=currentStore()
    loot=o.pay;grabbing=0;dispatch=3.9;reinforce=4.5;nav=null
    gainHeat(o.level);tone(295,.32,1000)
    player.a=cameraHeading=Math.atan2(getaway.x-player.x,player.z-getaway.z)
    orbit=tilt=0;notify('Alarm raised!   Get to the car',2.25)
   }
  }else grabbing=0
  return
 }
 if(remaining>=0){
  remaining-=dt
  if(remaining<=0){remaining=-1;stage=0;notify('Time’s up · Try again');return}
 }
 let g=destination();if(!g)return
 if(g.kind==='swap'){
  if(!vehicle||vehicle===swapping)return
 }else if(dist(p,g)>7.25||!vehicle)return
 if(g.kind==='clear'&&heat)return
 if(g.kind==='heat')gainHeat(2)
 if(g.kind==='timer')remaining=48
 if(job===1&&stage===0){swapping=vehicle;notify('Find another ride near the valet stand',3)}
 tone(650,.21,1050)
 if(++stage>=jobs[job][2].length){
  let pay=jobs[job][1];cash+=pay;job++;stage=0;remaining=-1;save()
  notify((job===jobs.length?'All jobs complete':'Job complete')+'  +$'+pay.toLocaleString('en-US'),3.5)
  setTimeout(()=>tone(850,.27,1340),160)
 }
}
function camera(dt){
 const p=point(),a=cameraHeading+orbit+(keys.c?PI:0)
 let follow=vehicle?7.55+abs(speed)*.038:3.45
 let h=(vehicle?3.38:loot&&dist(p,currentStore())<4.6?3.25:2.05)+max(0,rampHeight(p)-air)
 for(let r=.5;r<follow;r+=.32)if(obstruct(p.x-sin(a)*r,p.z+cos(a)*r,.2,true)){follow=max(.64,r-.35);break}
 cam.position.set(p.x-sin(a)*follow,air*.7+h+tilt*follow,p.z+cos(a)*follow)
 const offset=vehicle?0:.65
 const shiftX=offset*cos(a),shiftZ=offset*sin(a)
 if(!obstruct(cam.position.x+shiftX,cam.position.z+shiftZ,.1,true)){cam.position.x+=shiftX;cam.position.z+=shiftZ}
 cam.lookAt(p.x+sin(a)*5+shiftX*.5,air*.75+(vehicle?1.03:1.24)-tilt*4.5,p.z-cos(a)*5+shiftZ*.5)
 world.sun.position.set(p.x+70,78,p.z-55);world.sun.target.position.set(p.x,0,p.z)
 cam.fov=(cam.aspect<.85?76:62)+abs(speed)*.17;cam.updateProjectionMatrix();cam.updateMatrixWorld()
 for(const area of world.details){
  const d=dist(p,area)
  for(const o of area.pieces)o.visible=d<(low?177:350)
 }
 world.sky.position.copy(cam.position);world.water.offset.x=elapsed*.015
}
function drawMap(canvas,big=false){
 const police=[...parked.filter(c=>c.parked),...cops,...officers.filter(o=>heat&&o.obj.visible)]
 if(helicopterUnit.obj.visible)police.push(helicopterUnit.obj.position)
 paintMap(canvas,big,{p:point(),nav,g:destination(),police,car:!vehicle?getaway:null,heading:cameraHeading+orbit})
}
const rearCam=new T.PerspectiveCamera(37,3.65,.15,970),rearScene=new T.Scene(),hudCam=new T.OrthographicCamera(-1,1,1,-1,0,2)
const mirrorBuffer=new T.WebGLRenderTarget(512,140)
const pane=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:mirrorBuffer.texture,side:T.DoubleSide}))
pane.position.z=-1;pane.scale.x=-1;rearScene.add(pane)
let refreshMirror=0
function render(){
 renderer.render(scene,cam)
 const mirror=vehicle&&heat>0&&innerWidth>680&&innerHeight>410&&!keys.c
 show('mirror',mirror)
 el('chase').classList.toggle('below',!!mirror)
 if(!mirror)return
 const r=el('mirror').getBoundingClientRect(),p=vehicle
 if(elapsed>=refreshMirror){
  rearCam.position.set(p.x-sin(p.a)*2.63,1.91+air,p.z+cos(p.a)*2.63)
  rearCam.lookAt(p.x-sin(p.a)*27,1.14+air,p.z+cos(p.a)*27)
  world.reflection.visible=false;renderer.setRenderTarget(mirrorBuffer);renderer.render(scene,rearCam);renderer.setRenderTarget(null);world.reflection.visible=true
  refreshMirror=elapsed+(low?.22:.05)
 }
 const args=[r.left,innerHeight-r.bottom,r.width,r.height]
 renderer.setScissor(...args);renderer.setViewport(...args);renderer.setScissorTest(true)
 renderer.render(rearScene,hudCam)
 renderer.setScissorTest(false);renderer.setViewport(0,0,innerWidth,innerHeight)
}
const projected=new T.Vector3()
function hud(dt){
 hero.bag.visible=!!loot
 policeHUD()
 show('reticle',!vehicle);show('weapon',!vehicle)
 if(!vehicle){
  const title=tool?'WAVE PULSE':'ARC BLASTER'
  const info=title+' &nbsp; <strong>'+Math.floor(power)+'%</strong><small>'+(coarse?'Tap Fire to use':'Click / F   Fire   ·   Q   Switch')+'</small>'
  if(el('weapon').innerHTML!==info)el('weapon').innerHTML=info
 }
 for(let o of stores)o.cash.visible=o!==currentStore()||!loot
 let p=point(),g=destination(),target=nav||g,swap=g?.kind==='swap',goal=!!g&&!swap
 goalRing.visible=beam.visible=goal
 if(goal){
  let scale=g.kind==='shop'?.47:g.kind==='car'?.56:1
  goalRing.scale.setScalar(scale);beam.scale.set(scale,scale*.7,scale)
  goalRing.position.set(g.x,.26,g.z);beam.position.set(g.x,.26+.88*scale,g.z)
 }
 let showPin=false
 if(target&&(nav||goal)){
  projected.set(target.x,(dist(target,p)<26?2.75:4.4)+sin(elapsed*2)*.25,target.z).project(cam)
  if(projected.z>0&&projected.z<1&&abs(projected.x)<.91&&abs(projected.y)<.79&&dist(target,p)>(target.kind==='shop'?18:9)){
   showPin=true;el('pointer').style.left=(projected.x+1)*50+'%';el('pointer').style.top=(1-projected.y)*50+'%'
   el('pointer').style.background=nav?'#ff6b9e':'#ffda54'
   set('pointer',Math.round(dist(target,p))+' m')
  }
 }
 show('pointer',showPin)
 if(heists){
  const shop=currentStore()
  set('job',loot?'Getaway  •  $'+loot.toLocaleString('en-US'):shop.name+'  •  $'+shop.pay.toLocaleString('en-US'))
  set('objective',loot?vehicle?cool>.2?'Stay clear of patrols':'Lose the police':'Get back to your car':atShop()?grabbing?'Taking cash…':coarse?'Hold Rob to take the cash':'Hold E to rob the register':vehicle?(dist(p,g)<32?'Exit near the shop':'Drive to the store'):'Rob the register on foot')
 }else{
 set('job',g?jobs[job][0]+(remaining>=0?'  ·  '+Math.ceil(remaining)+'s':''):'Free roam')
 set('objective',g?(heat&&g.kind==='clear'?'Lose the patrol':!vehicle&&!swap?'Get in a car':g.text):nav?'Go to waypoint':'Explore Port Sol')
 }
 
 show('chase',!!(heat||grabbing))
 if(heat||grabbing){
  const bust=arrest>.12,progress=grabbing?grabbing/1.65:bust?arrest/3:cool/(escapeTime())
  set('alert',grabbing?'Taking cash':bust?'Getting busted':dispatch>0?'Police dispatched':cool>.1?'Escaping  ·  '+Math.ceil(escapeTime()-cool)+'s':(helicopterUnit.obj.visible?'Air support  ·  ':'In pursuit  ·  ')+(Number.isFinite(closestCop)?Math.round(closestCop)+' m':'Searching'))
  el('escape').style.width=clamp(progress*100,0,100)+'%';el('escape').style.background=bust?'#ff3860':grabbing?'#ffdc54':'#68fadc'
  el('lights').style.opacity=heat?max(0,1-closestCop/100)*.55:0
  el('lights').style.transform=Math.floor(elapsed*4)%2?'scaleX(-1)':'none'
 }else el('lights').style.opacity=0
 set('distance',goal?Math.round(dist(p,g))+' m':'')
 set('money','$'+cash.toLocaleString('en-US'));set('stars',heat?'★'.repeat(heat)+'☆'.repeat(5-heat):'')
 set('speed',vehicle?Math.round(abs(speed)*2.237):'');set('unit',vehicle?'MPH':'On foot')
 set('condition',vehicle?['Veloce GT','Miramar','Bayliner'][vehicle.type]:'Health')
 let life=vehicle?vehicle.health:hp
 el('life').style.width=life+'%';el('life').style.background=life>30?'#54efcb':'#ff386c'
 set('place',address(p))
 let tip=heists&&!vehicle&&!loot&&!atShop()&&dist(p,currentStore())<17?'W   Walk to the register':atShop()?'Hold E   Rob register':loot&&!vehicle?'Shift   Sprint    ·    E   Enter car':arrest>.3?'Busted in '+Math.ceil(3-arrest)+'s':heat&&vehicle?'C   Look back     ·     Space   Handbrake':!vehicle?nearestCar()?'E   Enter car':'Shift   Sprint     ·     Space   Jump':swap?'E   Exit and take another car':abs(speed)<1.5?'WASD   Drive     ·     E   Exit     ·     M   Map':''
 if(!locked&&!coarse&&!document.pointerLockElement&&mode==='game'&&!tip)tip='Click to capture mouse'
 set('tip',tip);show('tip',!!tip);toastTime-=dt;if(toastTime<=0)show('toast',false)
 if(coarse){document.querySelector('[data-k=f]').hidden=!!vehicle;document.querySelector('[data-k=q]').hidden=!!vehicle;setTouch('e',vehicle?'Exit':atShop()?'Rob':'Enter');setTouch(' ',vehicle?'Brake':'Jump')}
 drawMap(el('map'))
}
function setTouch(k,s){const b=document.querySelector('[data-k="'+k+'"]');if(b.textContent!==s)b.textContent=s}
function frame(now){
 requestAnimationFrame(frame);if(mode!=='game')return
 const dt=clamp((now-last)/1000,.001,.1);last=now;elapsed+=dt
 if(low&&elapsed>1.3&&dt>.084&&renderer.getPixelRatio()>.6){
  renderer.setPixelRatio(max(.6,renderer.getPixelRatio()-.04))
 }
 const ticks=Math.ceil(dt/.026)
 for(let i=0;i<ticks;i++){drive(dt/ticks);traffic(dt/ticks);mission(dt/ticks);actionFX(dt/ticks)}
 camera(dt);hud(dt);effects();render()
}
