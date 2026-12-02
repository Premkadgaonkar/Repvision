import axios from 'axios'
export const api = axios.create({baseURL:'/api',timeout:6000})
export const names = {pushup:'Push-ups',squat:'Squats',curl:'Bicep curls',jack:'Jumping jacks'}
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
