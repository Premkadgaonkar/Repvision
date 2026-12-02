export const names = {pushup:'Push-ups',squat:'Squats',curl:'Bicep curls',jack:'Jumping jacks'}
const storageKey = 'repvision-workouts'

export function loadWorkouts(){
  const saved=localStorage.getItem(storageKey)
  if(!saved)return []
  const rows=JSON.parse(saved)
  if(!Array.isArray(rows))throw new Error('Saved workout history is invalid.')
  return rows
}

export function saveWorkout(record){
  const rows=[record,...loadWorkouts()]
  localStorage.setItem(storageKey,JSON.stringify(rows))
  return rows
}

export function summarize(rows){
  const exercises=new Map(Object.keys(names).map(id=>[id,{key:id,sessions:0,reps:0,seconds:0}]))
  const days=new Map()
  let reps=0,seconds=0
  for(const row of rows){
    reps+=row.total_repetitions
    seconds+=row.duration
    const exercise=exercises.get(row.exercise_type)
    if(exercise){
      exercise.sessions+=1
      exercise.reps+=row.total_repetitions
      exercise.seconds+=row.duration
    }
    const date=new Date(row.end_time)
    const key=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
    days.set(key,(days.get(key)||0)+row.total_repetitions)
  }
  return {sessions:rows.length,reps,seconds,exercises:[...exercises.values()],days:[...days].map(([key,value])=>({key,reps:value}))}
}

export function clock(seconds=0){
  const n=Math.floor(seconds)
  return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
}
export function activity(days, weekly=false, today=new Date()){
  const key=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
  const totals=new Map(days.map(d=>[d.key,d.reps]))
  const end=new Date(today)
  if(weekly) end.setDate(end.getDate()+(7-end.getDay())%7)
  return Array.from({length:weekly?6:7},(_,i)=>{
    const d=new Date(end)
    d.setDate(d.getDate()-(weekly?(5-i)*7:6-i))
    let reps=0
    for(let j=0;j<(weekly?7:1);j++){
      const day=new Date(d); day.setDate(day.getDate()-j); reps+=totals.get(key(day))||0
    }
    return {label:d.toLocaleDateString(undefined,weekly?{month:'short',day:'numeric'}:{weekday:'short'}),reps}
  })
}
