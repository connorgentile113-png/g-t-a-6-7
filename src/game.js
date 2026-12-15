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
let cars=[],walkers=[],cops=[],coins=[],speed=0,air=0,vy=0,last=0,coarse=matchMedia('(pointer:coarse)').matches
const point=()=>vehicle||player,angleDiff=(a,b)=>Math.atan2(sin(a-b),cos(a-b))
const show=(id,b)=>el(id).hidden=!b
const set=(id,t)=>{if(el(id).textContent!==String(t))el(id).textContent=t}
let audio,master,engine,engineGain,siren,sirenGain
function unlock(){
 if(!sound||!window.AudioContext)return
 if(!audio){
  audio=new AudioContext();master=audio.createGain();master.connect(audio.destination)
  const osc=(type)=>{
   let o=audio.createOscillator(),g=audio.createGain()
   o.type=type;o.connect(g);g.gain.value=0;g.connect(master);o.start()
   return [o,g]
  }
  ;[engine,engineGain]=osc('triangle');[siren,sirenGain]=osc('sine')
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
 panel('Controls',rows([['Drive or move','W A S D / Arrows'],['Brake and reverse','S'],['Handbrake or jump','Space'],['Enter or exit a car','E'],['Rob a register','Hold E on foot'],['Sprint on foot','Shift'],['Look around','Drag'],['Look back','C'],['Horn','H'],['City map','M'],['Recover to road','R'],['Pause','Esc / P']])+(coarse?'<p>Use the arrows to steer and move. Tap the radar to open the map.</p>':''),[['Back',closePanel]])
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
  n.health=old.health;n.own=true;scene.remove(old.obj);cars[cars.indexOf(old)]=n;vehicle=getaway=n;speed=0
 })])
 panel('Garage',rows([['Wallet','$'+cash],['Vehicle',vehicle?['Coupe','Sedan','Van'][vehicle.type]+' · '+Math.ceil(vehicle.health)+'%':'On foot'],['Engine',upgrade?'Tuned':'Stock']]),[...actions,['Back',pause]])
}
function mapView(){
 switchMode('map')
 panel('Port Sol','<canvas width="720" height="720" id="bigmap"></canvas>'+rows([['Gold • Target','Mint • Cash'],['Tap a store to target it','Orange • Store'],['Red • Patrol','Pink • Waypoint']]),[['Resume',resume],['Back',pause]])
 drawMap(el('bigmap'),true)
 el('bigmap').onclick=e=>{
  const rect=e.target.getBoundingClientRect()
  nav={x:clamp(((e.clientX-rect.left)/rect.width-.5)*690,-298,321),z:clamp(((e.clientY-rect.top)/rect.height-.5)*690,-297,297)}
  const shop=stores.find(o=>dist(o,nav)<20)
  if(shop&&!loot&&!heat){chosen=stores.indexOf(shop);heists=true;free=false;remaining=-1;stage=0;nav=null;drawMap(el('bigmap'),true);return}
  if(obstruct(nav.x,nav.z,1)){if(abs(near(nav.x)-nav.x)<abs(near(nav.z)-nav.z))nav.x=near(nav.x);else nav.z=near(nav.z)}
  drawMap(el('bigmap'),true)
 }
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
 renderer.setPixelRatio(min(devicePixelRatio,1.5,Math.sqrt((low?330000:1800000)/(innerWidth*innerHeight))))
 renderer.setSize(innerWidth,innerHeight,false)
}
addEventListener('resize',resize)
function init(){
 const canvas=el('scene'),options={powerPreference:'high-performance'}
 const probe=document.createElement('canvas').getContext('webgl2',options),info=probe?.getExtension('WEBGL_debug_renderer_info')
 low=!!(info&&/swiftshader|llvmpipe|software/i.test(probe.getParameter(info.UNMASKED_RENDERER_WEBGL)))
 probe?.getExtension('WEBGL_lose_context')?.loseContext()
 renderer=new T.WebGLRenderer({canvas,antialias:!low,...options})
 resize();world=city(scene,low)
 const first=currentStore()
 player={x:first.x+12.5,z:first.z,a:-PI/2};cameraHeading=player.a;hero=person(scene,player.x,player.z,true)
 getaway=car(scene,first.x+12.5,first.z-4.2,0,colors[0]);getaway.own=true;cars.push(getaway);vehicle=null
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
 const money=new T.TorusGeometry(.66,.134,6,14),mint=new T.MeshBasicMaterial({color:0x4fffc1})
 for(let i=0;i<22;i++){
  let block=blocks[(i*13)%36],x=block.x+36,z=block.z-12
  let obj=new T.Mesh(money,mint);scene.add(obj);coins.push({obj,x,z})
 }
 const gold=new T.MeshBasicMaterial({color:0xffde4f,transparent:true,opacity:.91,side:T.DoubleSide})
 goalRing=new T.Mesh(new T.TorusGeometry(5,.17,8,48),gold);goalRing.rotation.x=PI/2;scene.add(goalRing)
 beam=new T.Mesh(new T.CylinderGeometry(4.96,4.96,2.5,36,1,true),new T.MeshBasicMaterial({color:0xffbc28,transparent:true,opacity:.21,depthWrite:false,side:T.DoubleSide}));scene.add(beam)
}
el('start').onclick=()=>{
 unlock();tone(280,.31,650)
 if(renderer&&world){resume();return}
 el('start').disabled=true;set('status','Starting the engine…');show('status',true)
 setTimeout(()=>{
  try{init();resume();requestAnimationFrame(frame)}
  catch(err){console.error(err);set('status','3D could not start. Enable WebGL 2 and reload.')}
 },40)
}
el('start').disabled=false;show('status',false)
if(wins>0)el('start').querySelector('span').textContent='Continue'
function gainHeat(amount=1){
 heat=min(5,heat+amount);cool=0
 while(cops.length<min(4,heat)){
  let p=point(),n=cops.length,axis=abs(near(p.x)-p.x)<abs(near(p.z)-p.z)
  let dx=axis?0:((n%2?1:-1)*58),dz=axis?((n%2?-1:1)*58):0
  if(abs(p.x+dx)>298)dx*=-1
  if(abs(p.z+dz)>298)dz*=-1
  let cx=axis?near(p.x)-3+n*2:p.x+dx,cz=axis?p.z+dz:near(p.z)+2-n*2
  if(loot&&n<2){
   cx=near(p.x)+(n?2.6:-2.6);cz=p.z+(n?88:-88)
   if(abs(cz)>294){cz=near(p.z)+(n?2.6:-2.6);cx=near(p.x)+(p.x>0?-88:88)}
  }
  let cop=car(scene,cx,cz,Math.atan2(p.x-cx,cz-p.z),0x202035,3)
  cops.push(cop)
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
function release(){for(let c of cops)scene.remove(c.obj);cops=[];heat=0;arrest=0;cool=0}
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
   if(!obstruct(x,z,.4)){getaway=c
    let heading=heists&&!loot&&dist(c,currentStore())<34?Math.atan2(currentStore().x-x,z-currentStore().z):c.a
    Object.assign(player,{x,z,a:heading});cameraHeading=heading;orbit=0;vehicle=null;speed=0;break}
  }
 }else{
  let c=nearestCar();if(!c){notify('Get closer to a car');return}
  if(!c.own){gainHeat();notify('Car taken · Lose the patrol')}
  speed=c.bot?c.cruise*.6:0;c.bot=false;c.own=true;vehicle=c;cameraHeading=c.a;orbit=0;air=vy=0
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
 if(k==='escape'||k==='p'){if(mode==='game')pause();else if(mode!=='title')closePanel();return}
 if(k==='m'&&(mode==='game'||mode==='map')){mode==='map'?resume():mapView();return}
 if(mode!=='game')return
 keys[k]=true
 if(k==='e'&&!atShop())interact()
 if(k==='r'&&!loot)recover()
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
let drag=null
el('scene').onpointerdown=e=>{if(mode==='game'){drag=[e.clientX,e.clientY];e.target.setPointerCapture(e.pointerId)}}
el('scene').onpointermove=e=>{
 if(!drag)return
 let d=(e.clientX-drag[0])*.007
 if(vehicle)orbit-=d;else{cameraHeading-=d;player.a=cameraHeading}
 tilt=clamp(tilt+(e.clientY-drag[1])*.007,-.24,.65)
 drag=[e.clientX,e.clientY];lookTime=1.4
}
el('scene').onlostpointercapture=()=>drag=null
function damage(n){
 if(inv>0)return
 if(vehicle)vehicle.health-=n;else hp-=n
 inv=.75;el('flash').style.opacity=.85;setTimeout(()=>el('flash').style.opacity=0,180);tone(135,.28,33)
 if((vehicle?vehicle.health:hp)<=0)respawn(vehicle?'Wrecked':'Knocked out')
}
function move(p,dx,dz,r){
 let hit=false
 if(!obstruct(p.x+dx,p.z,r)&&!(r>1&&stores.some(o=>abs(o.x-p.x-dx)<6.8&&abs(o.z-p.z)<5)))p.x+=dx;else hit=true
 if(!obstruct(p.x,p.z+dz,r)&&!(r>1&&stores.some(o=>abs(o.x-p.x)<6.8&&abs(o.z-p.z-dz)<5)))p.z+=dz;else hit=true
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
  cameraHeading+=steer*dt*2.6
  player.a=cameraHeading;speed=acc*(keys.shift||coarse?8.4:4.5)
  move(p,sin(p.a)*speed*dt,-cos(p.a)*speed*dt,.37);walking+=dt*speed*1.85;orbit=0
 }
 vy-=19*dt;air=max(0,air+vy*dt);if(!air)vy=0
 hero.obj.visible=!vehicle
 if(!vehicle)hero.animate(p.x,p.z,p.a,sin(walking)*(speed?.72:0),air)
}
function sync(c){
 c.obj.position.set(c.x,vehicle===c?air+.075:.075,c.z)
 c.obj.rotation.y=-c.a;c.obj.rotation.x=vehicle===c?clamp(vy*.019,-.17,.17):0
 c.shade.visible=c!==vehicle||!air
 c.obj.visible=dist(point(),c)<(low?105:230)
}
function traffic(dt){
 let p=point()
 for(let c of cars){
  if(c.bot){
   let d=dist(p,c),brake=d<9&&((p.x-c.x)*sin(c.a)-(p.z-c.z)*cos(c.a))>0
   const v=brake?0:c.cruise*dt
   c.x+=sin(c.a)*v;c.z-=cos(c.a)*v
   if(abs(c.x)>300)c.x=-Math.sign(c.x)*299
   if(abs(c.z)>300)c.z=-Math.sign(c.z)*299
  }
  if(c!==vehicle&&air<1&&dist(p,c)<(vehicle?3:1.64)){
   let dx=p.x-c.x,dz=p.z-c.z,l=hypot(dx,dz)||1
   if(vehicle){
    if(abs(speed)>8&&inv<=0){if(c.bot&&heat<5)gainHeat();damage(5+abs(speed)*.22)}
    move(p,dx/l*.25,dz/l*.25,1.25);speed*=-.3
   }else if(c.bot){move(p,dx/l*.28,dz/l*.28,.38);damage(8)}
  }
  sync(c)
 }
 for(let m of walkers){
  m.t=(m.t+dt*m.rate)%288;let i=Math.floor(m.t/72),d=m.t%72-36
  let x=m.block.x+[d,36,-d,-36][i],z=m.block.z+[-36,d,36,-d][i]
  m.obj.visible=hypot(x-p.x,z-p.z)<(low?53:108)
  if(m.obj.visible){
   let flee=hypot(x-p.x,z-p.z)<5&&vehicle
   if(flee)m.t=(m.t+dt*4)%288
   m.animate(x,z,(i+1)*PI/2,sin(m.t*4)*.47)
  }
 }
 let closest=Infinity
 dispatch=max(0,dispatch-dt);reinforce-=dt
 for(let [i,c] of cops.entries()){
  let d=dist(p,c);closest=min(closest,d)
  let tx=p.x,tz=p.z
  // Route patrols along the nearest cross street when a block separates them.
  if(abs(p.x-c.x)>13&&abs(p.z-c.z)>13){
   if(abs(c.x-near(c.x))<8&&abs(c.z-near(c.z))>8){tx=near(c.x);tz=near(p.z)}
   else if(abs(c.z-near(c.z))<8&&abs(c.x-near(c.x))>8){tz=near(c.z);tx=near(p.x)}
   else if(abs(p.z-c.z)>abs(p.x-c.x))tx=near(c.x)
   else tz=near(c.z)
  }
  const desired=Math.atan2(tx-c.x,c.z-tz)
  c.a+=clamp(angleDiff(desired,c.a),-dt*4,dt*4)
  let v=dispatch>0?0:min(18+heat*2.45,d*2.25)*dt
  if(d>2.7&&move(c,sin(c.a)*v,-cos(c.a)*v,1.05))c.a+=dt*3
  if(d<3.6&&abs(speed)>9)damage(6)
  sync(c)
  c.beacons.forEach((b,j)=>{let on=(Math.floor(elapsed*8)+j)%2;b.material.color.set(on?(j?0xff2045:0x228aff):0x231943);b.scale.set(on?1.21:1,on?1.24:1,1)})
 }
 closestCop=closest
 if(heat){
  if(loot&&reinforce<0&&closest>61&&cool<4&&heat>=3){
   const c=cops.find(c=>dist(p,c)>104)
   if(c){
    const vertical=abs(cos(p.a))>.7,side=p.x>0?-1:1
    c.x=vertical?near(p.x)+side*50:clamp(near(p.x)+Math.sign(sin(p.a))*B,-288,288)
    c.z=vertical?clamp(near(p.z)-Math.sign(cos(p.a))*B,-288,288):near(p.z)+(p.z>0?-50:50)
    reinforce=10
   }
  }
  arrest=clamp(arrest+dt*(closest<5&&abs(speed)<5?1:-1.5),0,3.1)
  if(arrest>3){respawn('Busted');return}
  cool=closest>48&&(!loot||vehicle)&&dispatch<=0?cool+dt:max(0,cool-dt*1.5)
  if(cool>5+heat*1.55)escape()
 }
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
 for(let [i,c] of coins.entries()){
  if(!c.obj.visible)continue
  c.obj.position.set(c.x,1.2+sin(elapsed*2+i)*.3,c.z);c.obj.rotation.y=elapsed*2+i
  if(dist(p,c)<2.9){c.obj.visible=false;cash+=100;save();notify('Street stash  +$100',1.65);tone(760,.25,1360)}
 }
 if(nav&&dist(nav,p)<6){nav=null;notify('Waypoint reached')}
 if(heists){
  if(atShop()&&keys.e){
   grabbing+=dt
   if(grabbing>=1.65){
    const o=currentStore()
    loot=o.pay;grabbing=0;dispatch=3.3;reinforce=4.5;nav=null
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
 let follow=vehicle?7.55+abs(speed)*.038:4.6
 let h=vehicle?3.38:2.23
 for(let r=.5;r<follow;r+=.32)if(obstruct(p.x-sin(a)*r,p.z+cos(a)*r,.2,true)){follow=max(.64,r-.35);break}
 cam.position.set(p.x-sin(a)*follow,air*.7+h+tilt*follow,p.z+cos(a)*follow)
 cam.lookAt(p.x+sin(a)*5,air*.75+(vehicle?1.03:1.44),p.z-cos(a)*5)
 cam.fov=(cam.aspect<.85?76:62)+abs(speed)*.17;cam.updateProjectionMatrix();cam.updateMatrixWorld()
 for(const area of world.details){
  const d=dist(p,area)
  for(const o of area.pieces)o.visible=d<(low?177:350)
 }
 world.sky.position.copy(cam.position);world.water.offset.x=elapsed*.015
}
function drawMap(canvas,big=false){
 let ctx=canvas.getContext('2d'),w=canvas.width,p=point(),k=w/(big?690:212)
 ctx.fillStyle='#26748d';ctx.fillRect(0,0,w,w);ctx.save()
 ctx.translate(w/2,w/2);ctx.scale(k,k)
 if(!big){ctx.rotate(-cameraHeading);ctx.translate(-p.x,-p.z)}
 function rect(x,z,a,b,c){ctx.fillStyle=c;ctx.fillRect(x,z,a,b)}
 rect(-307,-307,641,614,'#cba592');rect(-303,-303,604,606,'#574b6b')
 for(let r of roads){rect(r-9,-301,18,602,'#a399ae');rect(-301,r-9,602,18,'#a399ae')}
 for(let b of blocks)rect(b.x-38,b.z-38,76,76,b.park?'#35846c':'#332b49')
 function dot(x,z,r,color){
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,z,r,0,PI*2);ctx.fill();ctx.lineWidth=1.3;ctx.strokeStyle='#251735';ctx.stroke()
 }
 for(let o of stores)dot(o.x,o.z,big?9:3.6,'#ff874e')
 for(let c of coins)if(c.obj.visible)dot(c.x,c.z,big?5:2.6,'#51efb3')
 for(let c of cops)dot(c.x,c.z,big?6:4.4,'#ff405e')
 let g=destination()
 function route(t,col){
  let d=dist(t,p),scale=big?1:min(1,94/d)
  ctx.beginPath();ctx.moveTo(p.x,p.z);ctx.lineTo(t.x,t.z);ctx.lineWidth=big?4:1.6;ctx.strokeStyle=col;ctx.setLineDash([3,3]);ctx.stroke();ctx.setLineDash([])
  dot(p.x+(t.x-p.x)*scale,p.z+(t.z-p.z)*scale,big?9:5,col)
 }
 if(g&&g.kind!=='swap')route(g,'#ffdb50')
 if(nav)route(nav,'#ff468c')
 if(!big){
  ctx.save();ctx.translate(p.x,p.z);ctx.rotate(cameraHeading)
  ctx.fillStyle='#fff';ctx.font='bold 14px sans-serif';ctx.textAlign='center'
  ctx.fillText('N',sin(-cameraHeading)*89,-cos(cameraHeading)*89+4);ctx.restore()
 }
 ctx.translate(p.x,p.z);ctx.rotate(p.a);if(big)ctx.scale(2,2)
 ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(7.5,7);ctx.lineTo(0,4);ctx.lineTo(-7.5,7);ctx.closePath()
 ctx.lineWidth=2;ctx.strokeStyle='#191327';ctx.stroke();ctx.fillStyle='#fff';ctx.fill();ctx.restore()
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
  renderer.setRenderTarget(mirrorBuffer);renderer.render(scene,rearCam);renderer.setRenderTarget(null)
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
  if(projected.z>0&&projected.z<1&&abs(projected.x)<.91&&abs(projected.y)<.79&&dist(target,p)>9){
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
 set('objective',g?(heat&&g.kind==='clear'?'Lose the patrol':!vehicle&&!swap?'Get in a car':g.text):nav?'Go to waypoint':'Find the mint street stashes')
 }
 
 show('chase',!!(heat||grabbing))
 if(heat||grabbing){
  const bust=arrest>.12,progress=grabbing?grabbing/1.65:bust?arrest/3:cool/(5+heat*1.55)
  set('alert',grabbing?'Taking cash':bust?'Getting busted':dispatch>0?'Police dispatched':cool>.1?'Escaping  ·  '+Math.ceil(5+heat*1.55-cool)+'s':'In pursuit  ·  '+Math.round(closestCop)+' m')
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
 set('place',p.x>242?'Ocean Drive':p.z>163?'Sunset Quay':p.x< -140?'West Palms':p.z< -116?'North Beach':'Downtown')
 let tip=heists&&!vehicle&&!loot&&!atShop()&&dist(p,currentStore())<17?'W   Walk to the register':atShop()?'Hold E   Rob register':loot&&!vehicle?'Shift   Sprint    ·    E   Enter car':arrest>.3?'Busted in '+Math.ceil(3-arrest)+'s':heat&&vehicle?'C   Look back     ·     Space   Handbrake':!vehicle?nearestCar()?'E   Enter car':'Shift   Sprint     ·     Space   Jump':swap?'E   Exit and take another car':abs(speed)<1.5?'WASD   Drive     ·     E   Exit     ·     M   Map':''
 set('tip',tip);show('tip',!!tip);toastTime-=dt;if(toastTime<=0)show('toast',false)
 if(coarse){setTouch('e',vehicle?'Exit':atShop()?'Rob':'Enter');setTouch(' ',vehicle?'Brake':'Jump')}
 drawMap(el('map'))
}
function setTouch(k,s){const b=document.querySelector('[data-k="'+k+'"]');if(b.textContent!==s)b.textContent=s}
function frame(now){
 requestAnimationFrame(frame);if(mode!=='game')return
 const dt=clamp((now-last)/1000,.001,.1);last=now;elapsed+=dt
 const ticks=Math.ceil(dt/.021)
 for(let i=0;i<ticks;i++){drive(dt/ticks);traffic(dt/ticks);mission(dt/ticks)}
 camera(dt);hud(dt);effects();render()
}
