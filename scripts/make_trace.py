"""Regenerate the static site's replay from actual counter output."""
import json
import sys
from pathlib import Path
root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/"backend"))
from app.vision.rules import Counter, Point
home = {11:Point(0,-2),23:Point(0,0),25:Point(0,2),27:Point(0,4)}
bent = home | {25:Point(2,0),27:Point(2,2)}
trace = []
counter = Counter("squat")
for i, pose in enumerate(["Stand tall"]*3+["Reach depth"]*3+["Stand tall"]*3):
    counter.update(bent if pose=="Reach depth" else home,i*.12)
    trace.append(dict(pose=pose,stage=counter.stage,reps=counter.reps))
(root/"showcase/trace.js").write_text("export default "+json.dumps(trace,indent=2)+"\n",encoding="utf-8")
