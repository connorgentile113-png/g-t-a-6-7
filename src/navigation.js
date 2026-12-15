import {roads,stores,obstacles,blocks,ramps,near,dist,clamp,abs,min,max,PI} from './world.js'
export const avenues=['Gulf Drive','Calle Luna','Coral Street','Civic Avenue','Royal Boulevard','Marlin Road','Ocean Drive']
export const streets=['North Shore','Palmetto Road','Mirage Street','Sunset Boulevard','Bay Street','Flamingo Way','Quay Road']
const street=(o)=>o.vertical?avenues[roads.indexOf(o.x)]:streets[roads.indexOf(o.z)]
export function snap(p){
 const x=near(p.x),z=near(p.z)
 return abs(p.x-x)<abs(p.z-z)?{x,z:p.z,vertical:true}:{x:p.x,z,vertical:false}
}
export const address=p=>street(snap(p))
export function route(p,q){
 if(!q)return []
 if(dist(p,q)<26)return [p,q]
 let a=snap(p),b=snap(q),path=[p,a]
 if(a.vertical!==b.vertical)path.push(a.vertical?{x:a.x,z:b.z}:{x:b.x,z:a.z})
 else if(a.vertical&&a.x!==b.x){
  let z=roads.reduce((best,z)=>abs(z-a.z)+abs(z-b.z)<abs(best-a.z)+abs(best-b.z)?z:best,near(a.z))
  path.push({x:a.x,z},{x:b.x,z})
 }else if(!a.vertical&&a.z!==b.z){
  let x=roads.reduce((best,x)=>abs(x-a.x)+abs(x-b.x)<abs(best-a.x)+abs(best-b.x)?x:best,near(a.x))
  path.push({x,z:a.z},{x,z:b.z})
 }
 path.push(b,q);return path.filter((o,i)=>!i||dist(o,path[i-1])>.2)
}
const makeCanvas=(w,h=w)=>{let c=document.createElement('canvas');c.width=w;c.height=h;return c}
const sea='#153e54',road='#8191a5',edge='#111c31',gold='#ffdc52',mint='#65f7ce',red='#ff4965'
function line(c,p,color,width){
 c.beginPath();p.forEach(([x,y])=>c.lineTo(x,y));c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function label(c,str,x,y,size,color='#fff',stroke=2){
 c.textAlign='center';c.textBaseline='middle';c.font=size+'px ui,sans-serif'
 c.strokeStyle=edge;c.lineWidth=stroke;if(stroke)c.strokeText(str,x,y)
 c.fillStyle=color;c.fillText(str,x,y)
}
let atlas
function base(){
 let layer=makeCanvas(2760),c=layer.getContext('2d')
 c.scale(4,4);c.translate(345,345);c.fillStyle=sea;c.fillRect(-345,-345,690,690)
 const box=(x,z,w,h,color)=>{c.fillStyle=color;c.fillRect(x,z,w,h)}
 for(let a=21;a>0;a-=5){c.strokeStyle='#326176';c.lineWidth=.8;c.strokeRect(-305-a,-305-a,639+a*2,610+a*2)}
 box(-305,-305,639,610,'#d9b886');box(-304,-304,614,608,'#485671')
 for(let b of blocks){
  box(b.x-39,b.z-39,78,78,'#354057')
  box(b.x-36,b.z-36,72,72,b.park?'#267269':'#252d43')
  if(b.park){
   box(b.x-2,b.z-36,4,72,'#529483');box(b.x-36,b.z-2,72,4,'#529483')
  }
 }
 for(let o of obstacles)if(o.w>2&&o.d>2){
  box(o.x-o.w,o.z-o.d,o.w*2,o.d*2,'#424f67')
  box(o.x-o.w+1,o.z-o.d+1,o.w*2-2,o.d*2-2,'#333e55')
 }
 for(let r of roads){
  box(r-8,-302,16,604,road);box(-302,r-8,604,16,road)
 }
 c.setLineDash([2,2]);for(let r of roads){
  line(c,[[r,-300],[r,300]],'#c0ccda',.6);line(c,[[-300,r],[300,r]],'#c0ccda',.6)
 }c.setLineDash([])
 for(let [i,r] of roads.entries())for(let off of [-148,135]){
  label(c,streets[i].toUpperCase(),off,r,9.6,'#182138',0)
  c.save();c.translate(r,off);c.rotate(-PI/2);label(c,avenues[i].toUpperCase(),0,0,9.6,'#182138',0);c.restore()
 }
 for(let [x,z,name] of [[-185,-143,'WEST PALMS'],[103,-141,'NORTH BEACH'],[-49,42,'DOWNTOWN'],[-149,239,'SUNSET QUAY']]){
  label(c,name,x,z,13,'#d8e2e9',3)
 }
 c.save();c.translate(320,0);c.rotate(-PI/2);label(c,'P O R T   S O L    B E A C H',0,0,9,'#513b48',0);c.restore()
 return layer
}
const view={x:0,z:0,zoom:1}
export function mapScreen(draw,select){
 const c=document.getElementById('bigmap')
 const update=()=>{const maxOffset=345-345/view.zoom;for(const k of ['x','z'])view[k]=clamp(view[k],-maxOffset,maxOffset);draw()}
 function zoom(d){view.zoom=clamp(view.zoom*d,1,4);update()}
 document.getElementById('plus').onclick=()=>zoom(1.5);document.getElementById('minus').onclick=()=>zoom(1/1.5)
 document.getElementById('fit').onclick=()=>{view.zoom=1;update()}
 c.onwheel=e=>{e.preventDefault();zoom(e.deltaY>0?.8:1.25)}
 let start
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);start={x:e.clientX,y:e.clientY,a:view.x,b:view.z}}
 c.onpointermove=e=>{
  if(!start)return
  let s=690/(c.getBoundingClientRect().width*view.zoom)
  view.x=start.a-(e.clientX-start.x)*s;view.z=start.b-(e.clientY-start.y)*s;update()
 }
 c.onpointercancel=()=>start=null
 c.onpointerup=e=>{
  if(!start)return
  if(Math.hypot(e.clientX-start.x,e.clientY-start.y)<6){
   let r=c.getBoundingClientRect(),s=690/view.zoom
   let p={x:view.x+((e.clientX-r.left)/r.width-.5)*s,z:view.z+((e.clientY-r.top)/r.height-.5)*s}
   select(p,stores.findIndex(o=>dist(p,o)<18/view.zoom))
  }
  start=null
 }
 update()
}
export function paintMap(canvas,big,{p,nav,g,police,car,heading}){
 atlas ||=base()
 const c=canvas.getContext('2d'),w=canvas.width,k=w/(big?690/view.zoom:184),center=big?view:p
 c.fillStyle=sea;c.fillRect(0,0,w,w);c.save();c.translate(w/2,w/2);c.scale(k,k)
 if(!big)c.rotate(-heading)
 c.translate(-center.x,-center.z)
 c.drawImage(atlas,-345,-345,690,690)
 c.lineJoin=c.lineCap='round'
 const size=big?1/view.zoom:.46
 function pin(o,col,symbol,s=1,angle=0){
  c.save();c.translate(o.x,o.z);c.rotate((big?0:heading)+angle);c.scale(size*s,size*s)
  c.beginPath();c.arc(0,0,10,0,2*PI);c.fillStyle=col;c.fill();c.strokeStyle=edge;c.lineWidth=2.5;c.stroke()
  if(symbol)label(c,symbol,0,.4,15,edge,0)
  c.restore()
 }
 for(let o of ramps)pin(o,'#9fafff','»',.77)
 let target=nav||(g?.kind!=='swap'?g:null)
 if(target){
  let points=route(p,target).map(o=>[o.x,o.z])
  line(c,points,edge,8*size);line(c,points,nav?'#ff6ac2':gold,5*size)
 }
 for(let [i,o] of stores.entries())pin(o,g?.name===o.name?gold:'#ffa457',i+1)
 if(nav)pin(nav,'#ff6ac2','×')
 else if(target&&target.kind!=='shop')pin(target,gold,'!')
 if(car)pin(car,'#88ddff','C',.86)
 for(let o of police)if(big||dist(o,p)<76)pin(o,o.parked?'#60adff':red,'P',big?.84:1.17)
 c.save();c.translate(p.x,p.z);c.rotate(p.a);c.scale(size*1.4,size*1.4)
 c.beginPath();c.moveTo(0,-11);c.lineTo(7.5,7);c.lineTo(0,4);c.lineTo(-7.5,7);c.closePath()
 c.lineWidth=2;c.strokeStyle=edge;c.stroke();c.fillStyle='#fff';c.fill();c.restore()
 if(!big&&target&&dist(p,target)>78){
  let a=Math.atan2(target.z-p.z,target.x-p.x)
  pin({x:p.x+Math.cos(a)*78,z:p.z+Math.sin(a)*78},nav?'#ff6ac2':gold,'!',1.3)
 }
 c.restore()
 if(!big)label(c,'N',w/2-Math.sin(heading)*w*.425,w/2-Math.cos(heading)*w*.425,29,'#fff',5)
}
