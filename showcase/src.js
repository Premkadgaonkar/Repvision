import trace from './trace.js'
const get=id=>document.getElementById(id)
const frame=get('frame')
frame.max=trace.length-1
function show(){
 const v=trace[Number(frame.value)]
 get('pose').textContent=v.pose
 get('reps').textContent=v.reps+' reps'
 get('stage').textContent='Counter state · '+v.stage
}
let timer
frame.oninput=()=>{clearInterval(timer);show()}
get('play').onclick=()=>{clearInterval(timer);frame.value=0;show();timer=setInterval(()=>{
 frame.value=Number(frame.value)+1;show();if(+frame.value===trace.length-1)clearInterval(timer)
},250)}
show()
const repo=import.meta.env?.VITE_REPOSITORY
if(repo)get('repo').href='https://github.com/'+repo
if(import.meta.env?.VITE_SCREENSHOTS==='1'){
 const h=document.createElement('h2');h.textContent='Inside the studio';get('screens').append(h)
 for(const page of ['dashboard','live']){
  const img=new Image();img.src=import.meta.env.BASE_URL+'screens/'+page+'.png'
  img.alt=page==='dashboard'?'Dashboard before the first saved session':'Live workout controls before opening the camera'
  get('screens').append(img)
 }
}
