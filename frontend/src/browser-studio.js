const modelUrl = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'
const wasmUrl = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm'
const bones = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,31],[28,32]]
const rules = {
  pushup: {ids:[11,13,15,23,27],settings:{flex:95,extend:157,alignment:155},instruction:'Use a side view with shoulders, hands and ankles visible.'},
  squat: {ids:[11,23,25,27],settings:{flex:100,extend:163,hip_flex:125,hip_extend:150},instruction:'Stand sideways with hips, knees and ankles visible.'},
  curl: {ids:[11,13,15,23],settings:{flex:55,extend:155,upper_arm:35},instruction:'Use a side view. Keep the working elbow close to your body.'},
  jack: {ids:[11,12,15,16,27,28],settings:{raise:0.45,lower:0.3,wide:1.6,closed:1.15},instruction:'Face the camera and leave room above your head and beside your feet.'}
}

export const exerciseList = Object.entries(rules).map(([id, value]) => ({id, instruction:value.instruction}))

function angle(a,b,c) {
  const ux=a.x-b.x, uy=a.y-b.y, vx=c.x-b.x, vy=c.y-b.y
  const length=Math.hypot(ux,uy)*Math.hypot(vx,vy)
  if(length<1e-6) throw new RangeError('Overlapping joints')
  const ratio=Math.max(-1,Math.min(1,(ux*vx+uy*vy)/length))
  return Math.acos(ratio)*180/Math.PI
}

function classify(value, low, high) {
  if(value<=low) return 'bent'
  if(value>=high) return 'home'
  return 'moving'
}

function visible(points, ids) {
  return ids.every(id => {
    const point=points[id]
    return point && Number.isFinite(point.x) && Number.isFinite(point.y) && point.visibility>=0.55 && point.visibility<=1
  })
}

function phaseFor(exercise, points, settings) {
  if(exercise==='pushup') {
    const [shoulder,elbow,wrist,hip,ankle]=points
    if(angle(shoulder,hip,ankle)<settings.alignment) return ['invalid','Keep your back straight.']
    return [classify(angle(shoulder,elbow,wrist),settings.flex,settings.extend),'Lower your chest, then extend your arms fully.']
  }
  if(exercise==='squat') {
    const [shoulder,hip,knee,ankle]=points
    const kneeAngle=angle(hip,knee,ankle), hipAngle=angle(shoulder,hip,knee)
    let phase=classify(kneeAngle,settings.flex,settings.extend)
    if(phase==='bent'&&hipAngle>settings.hip_flex) phase='moving'
    if(phase==='home'&&hipAngle<settings.hip_extend) phase='moving'
    return [phase,'Bend at your hips and knees, then stand tall.']
  }
  if(exercise==='curl') {
    const [shoulder,elbow,wrist,hip]=points
    if(angle(elbow,shoulder,hip)>settings.upper_arm) return ['invalid','Keep your upper arm beside your torso.']
    return [classify(angle(shoulder,elbow,wrist),settings.flex,settings.extend),'Curl fully, then extend your arm.']
  }
  const [leftShoulder,rightShoulder,leftWrist,rightWrist,leftAnkle,rightAnkle]=points
  const width=Math.hypot(leftShoulder.x-rightShoulder.x,leftShoulder.y-rightShoulder.y)
  if(width<1) throw new RangeError('Face the camera')
  const spread=Math.abs(leftAnkle.x-rightAnkle.x)/width
  const height=Math.min(leftShoulder.y-leftWrist.y,rightShoulder.y-rightWrist.y)/width
  if(height>settings.raise&&spread>=settings.wide) return ['bent','Bring your feet together and lower both arms.']
  if(Math.max(leftShoulder.y-leftWrist.y,rightShoulder.y-rightWrist.y)<-settings.lower*width&&spread<=settings.closed) return ['home','Jump wide and raise both arms.']
  return ['moving','Move your arms and legs together.']
}

export class PoseCounter {
  constructor(exercise) {
    const rule=rules[exercise]
    if(!rule) throw new RangeError(`Unsupported exercise: ${exercise}`)
    this.exercise=exercise
    this.ids=rule.ids
    this.settings=rule.settings
    this.bilateral=exercise==='jack'
    this.reps=0
    this.confidence=0
    this.feedback=rule.instruction
    this.resetMotion()
  }

  resetMotion() {
    this.stage='seek'
    this.candidate=null
    this.since=0
    this.side=null
    this.lastSeen=null
  }

  update(points, now) {
    if(this.lastSeen!==null&&now-this.lastSeen>0.45) this.resetMotion()
    let sides=this.bilateral?[0]:[0,1]
    if(this.side!==null) sides=[this.side]
    const choices=[]
    for(const side of sides) {
      const ids=this.ids.map(id=>id+side)
      if(visible(points,ids)) {
        const joints=ids.map(id=>points[id])
        const confidenceValues=joints.map(point=>point.visibility).sort((a,b)=>a-b)
        const middle=Math.floor(confidenceValues.length/2)
        const confidence=confidenceValues.length%2?confidenceValues[middle]:(confidenceValues[middle-1]+confidenceValues[middle])/2
        choices.push({confidence,side,joints})
      }
    }
    if(!choices.length) {
      this.candidate=null
      this.confidence=0
      this.feedback=Object.keys(points).length?'Step into frame and improve lighting.':'Person not detected.'
      return
    }
    choices.sort((a,b)=>b.confidence-a.confidence)
    const choice=choices[0]
    this.confidence=choice.confidence
    this.side=choice.side
    this.lastSeen=now
    let phase
    try {
      [phase,this.feedback]=phaseFor(this.exercise,choice.joints,this.settings)
    } catch(error) {
      if(!(error instanceof RangeError)) throw error
      phase='invalid'
      this.feedback='Adjust your view so joints are distinct.'
    }
    if(phase==='invalid') {
      this.resetMotion()
      return
    }
    if(phase!==this.candidate) {
      this.candidate=phase
      this.since=now
      return
    }
    if(now-this.since<0.09) return
    if(phase==='home') {
      if(this.stage==='return') {
        this.reps+=1
        this.feedback='Complete repetition.'
      }
      this.stage='ready'
    } else if(phase==='bent'&&this.stage==='ready') {
      this.stage='return'
    }
  }
}

let landmarkerPromise
function getLandmarker() {
  if(!landmarkerPromise) {
    landmarkerPromise=import('@mediapipe/tasks-vision')
      .then(({FilesetResolver,PoseLandmarker})=>FilesetResolver.forVisionTasks(wasmUrl)
        .then(fileset=>PoseLandmarker.createFromOptions(fileset,{
          baseOptions:{modelAssetPath:modelUrl},
          runningMode:'VIDEO',
          numPoses:1
        })))
      .catch(error=>{
        landmarkerPromise=null
        throw new Error(`Could not load the pose model. Check your internet connection and retry. ${error.message}`)
      })
  }
  return landmarkerPromise
}

function drawOverlay(canvas, landmarks, width, height) {
  if(canvas.width!==width||canvas.height!==height) {
    canvas.width=width
    canvas.height=height
  }
  const ctx=canvas.getContext('2d')
  ctx.clearRect(0,0,width,height)
  const points=landmarks.map(p=>({
    x:p.x*width,
    y:p.y*height,
    visibility:p.x>=0&&p.x<1&&p.y>=0&&p.y<1?Math.min(p.visibility??1,p.presence??1):0
  }))
  ctx.strokeStyle='#50e6a3'
  ctx.lineWidth=Math.max(2,width/320)
  for(const [a,b] of bones) {
    if(points[a].visibility>=0.55&&points[b].visibility>=0.55) {
      ctx.beginPath()
      ctx.moveTo(points[a].x,points[a].y)
      ctx.lineTo(points[b].x,points[b].y)
      ctx.stroke()
    }
  }
  ctx.fillStyle='#fff5dc'
  for(const point of points) {
    if(point.visibility>=0.55) {
      ctx.beginPath()
      ctx.arc(point.x,point.y,Math.max(3,width/200),0,Math.PI*2)
      ctx.fill()
    }
  }
  return points
}

export async function startBrowserWorkout(video, canvas, exercise, goal, onUpdate) {
  if(!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access requires HTTPS and a supported browser.')
  const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:640},height:{ideal:480}}})
  try {
    video.srcObject=stream
    await video.play()
    const landmarker=await getLandmarker()
    const counter=new PoseCounter(exercise)
    const started=new Date()
    let status='running', accumulated=0, tick=performance.now(), fps=0, closed=false, frameId=0, lastFrame=0
    const frameTimes=[]
    const elapsed=now=>accumulated+(status==='running'?(now-tick)/1000:0)
    const snapshot=()=>({
      status,
      id:'browser-session',
      exercise_type:exercise,
      target_repetitions:goal,
      total_repetitions:counter.reps,
      duration:Math.round(elapsed(performance.now())*100)/100,
      fps,
      visibility:counter.confidence,
      feedback:counter.feedback,
      stage:counter.stage
    })
    const publish=()=>onUpdate(snapshot())
    const processFrame=now=>{
      if(closed) return
      if(video.readyState>=HTMLMediaElement.HAVE_CURRENT_DATA&&video.videoWidth&&now-lastFrame>=100) {
        const result=landmarker.detectForVideo(video,now)
        const landmarks=result.landmarks?.[0]||[]
        const points=landmarks.length?drawOverlay(canvas,landmarks,video.videoWidth,video.videoHeight):{}
        if(landmarks.length) {
          const pointMap=Object.fromEntries(points.map((point,index)=>[index,point]))
          if(status==='running') counter.update(pointMap,now/1000)
        } else if(status==='running') {
          counter.update({},now/1000)
        }
        frameTimes.push(now)
        if(frameTimes.length>25) frameTimes.shift()
        if(frameTimes.length>1&&now>frameTimes[0]) fps=Math.round((frameTimes.length-1)*1000/(now-frameTimes[0])*10)/10
        lastFrame=now
        publish()
      }
      frameId=requestAnimationFrame(processFrame)
    }
    frameId=requestAnimationFrame(processFrame)
    const stopCamera=()=>{
      closed=true
      cancelAnimationFrame(frameId)
      for(const track of stream.getTracks()) track.stop()
      video.srcObject=null
      canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height)
    }
    return {
      snapshot,
      pause() {
        accumulated=elapsed(performance.now())
        status='paused'
        counter.resetMotion()
        publish()
      },
      resume() {
        tick=performance.now()
        status='running'
        counter.resetMotion()
        publish()
      },
      reset() {
        counter.reps=0
        counter.resetMotion()
        publish()
      },
      stop() {
        const ended=new Date()
        const record={
          id:crypto.randomUUID(),
          exercise_type:exercise,
          target_repetitions:goal,
          start_time:started.toISOString(),
          end_time:ended.toISOString(),
          duration:Math.round(elapsed(performance.now())*100)/100,
          total_repetitions:counter.reps,
          completion_status:counter.reps>=goal?'goal_met':'ended'
        }
        stopCamera()
        status='idle'
        return record
      }
    }
  } catch(error) {
    for(const track of stream.getTracks()) track.stop()
    video.srcObject=null
    throw error
  }
}
