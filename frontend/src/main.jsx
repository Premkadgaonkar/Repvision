import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Activity,ArrowUpRight,Camera,ChartNoAxesCombined,Clock3,Dumbbell,Focus,History,LayoutDashboard,Menu,Settings2,Target} from 'lucide-react'
import {BarChart,Bar,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts'
import {api,names,clock,activity} from './data'
import './style.css'

const nav=[['Dashboard',LayoutDashboard],['Live workout',Camera],['Exercises',Dumbbell],['History',History],['Analytics',ChartNoAxesCombined],['Settings',Settings2]]
const localDate=s=>new Date(s.endsWith('Z')||/[+-]\d\d:\d\d$/.test(s)?s:s+'Z').toLocaleString()
function HistoryTable({rows}){
 return rows.length?<div className="scroll"><table><thead><tr>{['Exercise','Completed','Reps / goal','Time','Result'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{rows.map(x=><tr key={x.id}><td>{names[x.exercise_type]}</td><td>{localDate(x.end_time)}</td><td>{x.total_repetitions} / {x.target_repetitions}</td><td>{clock(x.duration)}</td><td>{x.completion_status==='goal_met'?'Goal met':'Saved'}</td></tr>)}</tbody></table></div>:<p className="empty">Your first saved workout will appear here.</p>
}

function App(){
 const [page,go]=useState('Dashboard'),[menu,setMenu]=useState(false)
 const [live,setLive]=useState(null),[stats,setStats]=useState(null),[rows,setRows]=useState([]),[ex,setEx]=useState([])
 const [exercise,choose]=useState('squat'),[goal,setGoal]=useState(10),[offset,offsetTo]=useState(0)
 const [online,connect]=useState(false),[error,fail]=useState(''),[busy,wait]=useState(false),[revision,refresh]=useState(0)
 const [weekly,period]=useState(false),[theme,setTheme]=useState(localStorage.getItem('rv-theme')||'dark')
 useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem('rv-theme',theme)},[theme])
 useEffect(()=>{let active=true,timer
   async function tick(){try{const {data}=await api.get('/workout/current');if(active){setLive(data);connect(true)}}catch{if(active)connect(false)}
     if(active)timer=setTimeout(tick,500)}
   tick();return()=>{active=false;clearTimeout(timer)}
 },[revision])
 useEffect(()=>{if(!online)return;let active=true
   Promise.all([api.get('/workout/statistics'),api.get('/workout/history',{params:{offset,limit:10}}),api.get('/exercises')])
   .then(([s,h,e])=>{if(active){setStats(s.data);setRows(h.data);setEx(e.data)}})
   .catch(()=>{if(active)fail('Could not load workout records. Retry to reload.')})
   return()=>{active=false}
 },[online,offset,revision])
 const active=live && live.status!=='idle'
 function open(p){go(p);setMenu(false);if(p!=='History')offsetTo(0)}
 async function command(action){
   wait(true);fail('')
   try{const {data}=await api.post('/workout/'+action,action==='start'?{exercise_type:exercise,target_repetitions:Number(goal)}:undefined)
     setLive(data);refresh(v=>v+1);if(action==='stop')open('Dashboard')
   }catch(e){const msg=e.response?.data?.detail;fail(typeof msg==='string'?msg:'Command failed. Check the connection and repetition goal.')}
   finally{wait(false)}
 }
 const selected=active?live.exercise_type:exercise
 const controls=busy||!online
 const instruction=ex.find(x=>x.id===selected)?.instruction
 return <div className="shell"><aside className={menu?'shown':''}><div className="brand"><Activity/> RepVision</div><small>TRAINING STUDIO</small><nav>{nav.map(([p,I])=><button className={page===p?'selected':''} onClick={()=>open(p)} key={p}><I size={18}/>{p}</button>)}</nav><div className="local"><i className={online?'dot on':'dot'}/>{online?'Local backend connected':'Waiting for backend'}</div></aside><main>
 <header><button className="mobile" aria-label="Toggle navigation" onClick={()=>setMenu(!menu)}><Menu/></button><span>Workspace / <b>{page}</b></span><Focus size={20}/></header>
 <section className="heading"><div><small>REPVISION / STUDIO</small><h1>{page==='Dashboard'?'Training overview':page}</h1></div>{page==='Dashboard'&&<button className="primary" onClick={()=>open('Live workout')}>{active?'View session':'Start a workout'} <ArrowUpRight size={17}/></button>}</section>
 {!online&&<div role="status" className="notice">{live?'Connection lost. Reconnecting…':'Connecting to the local API on port 8000…'}</div>}
 {error&&<div role="alert" className="notice">{error} <button onClick={()=>{fail('');refresh(v=>v+1)}}>Retry</button></div>}
 {(page==='Dashboard'||page==='Analytics')&&<><div className="metrics">{[[Dumbbell,'Saved workouts',stats?.sessions],[Activity,'Total repetitions',stats?.reps],[Clock3,'Training time',stats?clock(stats.seconds):null]].map(([I,label,value])=><article key={label}><I/><small>{label}</small><strong>{value??'—'}</strong></article>)}</div>
 <section className="card"><div className="row"><div><small>VOLUME</small><h2>Training activity</h2></div><select aria-label="Activity period" value={weekly?'week':'day'} onChange={e=>period(e.target.value==='week')}><option value="day">Last 7 days</option><option value="week">Last 6 weeks</option></select></div>
 <div className="chart"><ResponsiveContainer><BarChart data={activity(stats?.days||[],weekly)}><CartesianGrid vertical={false} stroke="var(--line)"/><XAxis dataKey="label" tick={{fill:'var(--muted)'}}/><YAxis allowDecimals={false} width={34} tick={{fill:'var(--muted)'}}/><Tooltip contentStyle={{background:'var(--panel)'}}/><Bar name="Repetitions" dataKey="reps" radius={[5,5,0,0]} fill="var(--accent)" maxBarSize={40}/></BarChart></ResponsiveContainer></div></section>
 {page==='Dashboard'?<section className="card"><div className="row"><h2>Recent sessions</h2><button onClick={()=>open('History')}>View history ↗</button></div><HistoryTable rows={rows.slice(0,4)}/></section>:<section className="card"><h2>Volume by exercise</h2>{Object.entries(names).map(([id,name])=>{const item=stats?.exercises.find(r=>r.key===id);return <div className="metricrow" key={id}><b>{name}</b><span>{item?.sessions||0} sessions · {item?.reps||0} reps · {clock(item?.seconds)}</span></div>})}</section>}</>}
 {page==='Live workout'&&<div className="studio"><section className="card"><div className="row"><h2>Camera monitor</h2><small>{live?.fps||0} FPS</small></div><div className="monitor">{online&&active&&['running','paused'].includes(live.status)?<img src={'/api/video?session='+live.id} alt="Mirrored workout camera with tracked joints"/>:<div><Focus size={48}/><p>{active?live.feedback:'Camera opens when you start.'}</p></div>}</div><p className="feedback" aria-live="polite">{active?live.feedback:instruction}</p></section>
 <section className="card"><h2>Session controls</h2><label>Exercise<select disabled={!!active} value={selected} onChange={e=>choose(e.target.value)}>{Object.entries(names).map(([k,n])=><option value={k} key={k}>{n}</option>)}</select></label><label>Repetition goal<input type="number" min="1" max="1000" value={active?live.target_repetitions:goal} disabled={!!active} onChange={e=>setGoal(e.target.value)}/></label>
 <div className="counter">{live?.total_repetitions||0}<small> REPS</small></div><p>{clock(live?.duration)} elapsed · {Math.round((live?.visibility||0)*100)}% visibility</p><p>{active?live.status:'Ready'}</p>
 <div className="actions">{!active?<button className="primary" disabled={controls||!(goal>=1&&goal<=1000&&Number.isInteger(+goal))} onClick={()=>command('start')}>Start session</button>:<>{['running','paused'].includes(live.status)&&<><button disabled={controls} onClick={()=>command(live.status==='running'?'pause':'resume')}>{live.status==='running'?'Pause':'Resume'}</button><button disabled={controls} onClick={()=>command('reset')}>Reset reps</button></>}<button className="primary" disabled={controls} onClick={()=>command('stop')}>Stop &amp; save</button></>}</div></section></div>}
 {page==='Exercises'&&<div className="library">{ex.map(e=><section className="card" key={e.id}><Target/><h2>{names[e.id]}</h2><p>{e.instruction}</p><button disabled={!!active} onClick={()=>{choose(e.id);open('Live workout')}}>Train this exercise ↗</button></section>)}</div>}
 {page==='History'&&<section className="card"><HistoryTable rows={rows}/><div className="actions"><button disabled={!offset} onClick={()=>offsetTo(offset-10)}>Previous</button><button disabled={rows.length<10} onClick={()=>offsetTo(offset+10)}>Next</button></div></section>}
 {page==='Settings'&&<section className="card"><h2>Workspace preferences</h2><label>Appearance<select value={theme} onChange={e=>setTheme(e.target.value)}><option value="dark">Dark</option><option value="light">Light</option></select></label><h2>Capture settings</h2><p>Set CAMERA_INDEX, FRAME_WIDTH and FRAME_HEIGHT in backend/.env, then restart the backend. Camera frames stay in memory.</p></section>}
 </main></div>
}
createRoot(document.getElementById('root')).render(<App/>)
