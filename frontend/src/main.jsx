import React,{useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Activity,ArrowUpRight,Camera,ChartNoAxesCombined,Clock3,Dumbbell,Focus,History,LayoutDashboard,Menu,Settings2,Target} from 'lucide-react'
import {BarChart,Bar,CartesianGrid,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts'
import {clock,activity,loadWorkouts,names,saveWorkout,summarize} from './data'
import {exerciseList,startBrowserWorkout} from './browser-studio'
import './style.css'

const nav=[['Dashboard',LayoutDashboard],['Live workout',Camera],['Exercises',Dumbbell],['History',History],['Analytics',ChartNoAxesCombined],['Settings',Settings2]]
const localDate=s=>new Date(s.endsWith('Z')||/[+-]\d\d:\d\d$/.test(s)?s:s+'Z').toLocaleString()

function HistoryTable({rows}){
  return rows.length?<div className="scroll"><table><thead><tr>{['Exercise','Completed','Reps / goal','Time','Result'].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{rows.map(x=><tr key={x.id}><td>{names[x.exercise_type]}</td><td>{localDate(x.end_time)}</td><td>{x.total_repetitions} / {x.target_repetitions}</td><td>{clock(x.duration)}</td><td>{x.completion_status==='goal_met'?'Goal met':'Saved'}</td></tr>)}</tbody></table></div>:<p className="empty">Your first saved workout will appear here.</p>
}

function App(){
  const [page,go]=useState('Dashboard'),[menu,setMenu]=useState(false)
  const [rows,setRows]=useState(()=>loadWorkouts())
  const [live,setLive]=useState({status:'idle'}),[exercise,choose]=useState('squat'),[goal,setGoal]=useState(10),[offset,offsetTo]=useState(0)
  const [error,fail]=useState(''),[busy,wait]=useState(false),[cameraReady,setCameraReady]=useState(false)
  const [weekly,period]=useState(false),[theme,setTheme]=useState(localStorage.getItem('rv-theme')||'dark')
  const videoRef=useRef(null),canvasRef=useRef(null),controllerRef=useRef(null)
  const stats=summarize(rows),ex=exerciseList
  const active=live.status!=='idle'
  const selected=active?live.exercise_type:exercise
  const instruction=ex.find(item=>item.id===selected)?.instruction
  const visibleRows=rows.slice(offset,offset+10)

  useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem('rv-theme',theme)},[theme])

  function open(nextPage){
    go(nextPage)
    setMenu(false)
    if(nextPage!=='History')offsetTo(0)
  }

  async function command(action){
    wait(true)
    fail('')
    try{
      if(action==='start'){
        const controller=await startBrowserWorkout(videoRef.current,canvasRef.current,exercise,Number(goal),setLive)
        controllerRef.current=controller
        setLive(controller.snapshot())
        setCameraReady(true)
      }else{
        const controller=controllerRef.current
        if(!controller)throw new Error('No active browser workout.')
        if(action==='stop'){
          const record=controller.stop()
          controllerRef.current=null
          setCameraReady(false)
          setLive({status:'idle'})
          setRows(saveWorkout(record))
          open('Dashboard')
        }else{
          controller[action]()
          setLive(controller.snapshot())
        }
      }
    }catch(cause){
      fail(cause instanceof Error?cause.message:'The workout could not be completed.')
    }finally{
      wait(false)
    }
  }

  const controls=busy
  return <div className="shell">
    <aside className={menu?'shown':''}>
      <div className="brand"><Activity/> RepVision</div>
      <small>BROWSER WORKOUTS</small>
      <nav>{nav.map(([label,Icon])=><button className={page===label?'selected':''} onClick={()=>open(label)} key={label}><Icon size={18}/>{label}</button>)}</nav>
      <div className="local"><i className="dot on"/>Camera stays on this device</div>
    </aside>
    <main>
      <header><button className="mobile" aria-label="Toggle navigation" onClick={()=>setMenu(!menu)}><Menu/></button><span>Workspace / <b>{page}</b></span><Focus size={20}/></header>
      <section className="heading"><div><small>REPVISION / STUDIO</small><h1>{page==='Dashboard'?'Training overview':page}</h1></div>{page==='Dashboard'&&<button className="primary" onClick={()=>open('Live workout')}>{active?'View session':'Start a workout'} <ArrowUpRight size={17}/></button>}</section>
      {error&&<div role="alert" className="notice">{error}</div>}
      {(page==='Dashboard'||page==='Analytics')&&<><div className="metrics">{[[Dumbbell,'Saved workouts',stats.sessions],[Activity,'Total repetitions',stats.reps],[Clock3,'Training time',clock(stats.seconds)]].map(([Icon,label,value])=><article key={label}><Icon/><small>{label}</small><strong>{value}</strong></article>)}</div>
        <section className="card"><div className="row"><div><small>VOLUME</small><h2>Training activity</h2></div><select aria-label="Activity period" value={weekly?'week':'day'} onChange={event=>period(event.target.value==='week')}><option value="day">Last 7 days</option><option value="week">Last 6 weeks</option></select></div>
          <div className="chart"><ResponsiveContainer><BarChart data={activity(stats.days,weekly)}><CartesianGrid vertical={false} stroke="var(--line)"/><XAxis dataKey="label" tick={{fill:'var(--muted)'}}/><YAxis allowDecimals={false} width={34} tick={{fill:'var(--muted)'}}/><Tooltip contentStyle={{background:'var(--panel)'}}/><Bar name="Repetitions" dataKey="reps" radius={[5,5,0,0]} fill="var(--accent)" maxBarSize={40}/></BarChart></ResponsiveContainer></div>
        </section>
        {page==='Dashboard'?<section className="card"><div className="row"><h2>Recent sessions</h2><button onClick={()=>open('History')}>View history ↗</button></div><HistoryTable rows={rows.slice(0,4)}/></section>:<section className="card"><h2>Volume by exercise</h2>{stats.exercises.map(item=><div className="metricrow" key={item.key}><b>{names[item.key]}</b><span>{item.sessions} sessions · {item.reps} reps · {clock(item.seconds)}</span></div>)}</section>}
      </>}
      <div className={`studio${page==='Live workout'?'':' studio-hidden'}`} aria-hidden={page!=='Live workout'} inert={page!=='Live workout'}>
        <section className="card"><div className="row"><h2>Camera monitor</h2><small>{live.fps||0} FPS</small></div>
          <div className={`monitor${cameraReady?' camera-active':''}`}>
            <video ref={videoRef} className="camera-feed" muted playsInline aria-label="Browser webcam preview"/>
            <canvas ref={canvasRef} className="tracking-overlay" aria-hidden="true"/>
            {!cameraReady&&<div className="camera-placeholder"><Focus size={48}/><p>{active?live.feedback:'Camera opens when you start.'}</p></div>}
          </div>
          <p className="feedback" aria-live="polite">{active?live.feedback:instruction}</p>
        </section>
        <section className="card"><h2>Session controls</h2><label>Exercise<select disabled={active||busy} value={selected} onChange={event=>choose(event.target.value)}>{Object.entries(names).map(([id,name])=><option value={id} key={id}>{name}</option>)}</select></label>
          <label>Repetition goal<input type="number" min="1" max="1000" value={active?live.target_repetitions:goal} disabled={active||busy} onChange={event=>setGoal(event.target.value)}/></label>
          <div className="counter">{live.total_repetitions||0}<small> REPS</small></div><p>{clock(live.duration)} elapsed · {Math.round((live.visibility||0)*100)}% visibility</p><p>{active?live.status:'Ready'}</p>
          <div className="actions">{!active?<button className="primary" disabled={controls||!(goal>=1&&goal<=1000&&Number.isInteger(+goal))} onClick={()=>command('start')}>Start session</button>:<>{['running','paused'].includes(live.status)&&<><button disabled={controls} onClick={()=>command(live.status==='running'?'pause':'resume')}>{live.status==='running'?'Pause':'Resume'}</button><button disabled={controls} onClick={()=>command('reset')}>Reset reps</button></>}<button className="primary" disabled={controls} onClick={()=>command('stop')}>Stop &amp; save</button></>}</div>
        </section>
      </div>
      {page==='Exercises'&&<div className="library">{ex.map(item=><section className="card" key={item.id}><Target/><h2>{names[item.id]}</h2><p>{item.instruction}</p><button disabled={active||busy} onClick={()=>{choose(item.id);open('Live workout')}}>Train this exercise ↗</button></section>)}</div>}
      {page==='History'&&<section className="card"><HistoryTable rows={visibleRows}/><div className="actions"><button disabled={!offset} onClick={()=>offsetTo(Math.max(0,offset-10))}>Previous</button><button disabled={offset+10>=rows.length} onClick={()=>offsetTo(offset+10)}>Next</button></div></section>}
      {page==='Settings'&&<section className="card"><h2>Workspace preferences</h2><label>Appearance<select value={theme} onChange={event=>setTheme(event.target.value)}><option value="dark">Dark</option><option value="light">Light</option></select></label><h2>Camera and privacy</h2><p>Pose tracking runs in your browser. Camera frames stay on this device, and workout history is saved in this browser. The pose model downloads when you start your first workout.</p></section>}
    </main>
  </div>
}

createRoot(document.getElementById('root')).render(<App/>)
