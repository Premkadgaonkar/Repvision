import test from 'node:test'
import assert from 'node:assert/strict'
import {PoseCounter} from '../src/browser-studio.js'

const point=(x,y)=>({x,y,visibility:1})
const cases={
  curl:[{11:point(0,0),13:point(0,2),15:point(0,4),23:point(0,6)},{15:point(1,0)}],
  squat:[{11:point(0,-2),23:point(0,0),25:point(0,2),27:point(0,4)},{25:point(2,0),27:point(2,2)}],
  pushup:[{11:point(0,0),13:point(0,2),15:point(0,4),23:point(2,0),27:point(4,0)},{15:point(2,2)}],
  jack:[{11:point(0,0),12:point(10,0),15:point(0,8),16:point(10,8),27:point(1,20),28:point(9,20)},{15:point(0,-9),16:point(10,-9),27:point(-6,20),28:point(16,20)}]
}

for(const [exercise,[home,change]] of Object.entries(cases)){
  test(`${exercise} counts only a complete stable movement`,()=>{
    const counter=new PoseCounter(exercise)
    const bent={...home,...change}
    const frames=[bent,bent,home,home,home,bent,home,home,bent,bent,home,home,home]
    frames.forEach((frame,index)=>counter.update(frame,index*0.12))
    assert.equal(counter.reps,1)
    counter.update(bent,1.58)
    counter.update(bent,1.7)
    counter.update({},2.3)
    counter.update(home,2.4)
    counter.update(home,2.52)
    assert.equal(counter.reps,1)
  })
}
