from statistics import median
from .geometry import Point, angle, visible
from .exercises.curl import curl
from .exercises.jack import jack
from .exercises.squat import squat
from .exercises.pushup import pushup


# Left-side joint IDs follow the MediaPipe 33-landmark topology.
RULES = {
    "pushup": (pushup, [11,13,15,23,27], {"flex":95,"extend":157,"alignment":155}, "Use a side view with shoulders, hands and ankles visible."),
    "squat": (squat, [11,23,25,27], {"flex":100,"extend":163,"hip_flex":125,"hip_extend":150}, "Stand sideways with hips, knees and ankles visible."),
    "curl": (curl, [11,13,15,23], {"flex":55,"extend":155,"upper_arm":35}, "Use a side view. Keep the working elbow close to your body."),
    "jack": (jack, [11,12,15,16,27,28], {"raise":0.45,"lower":0.3,"wide":1.6,"closed":1.15}, "Face the camera and leave room above your head and beside your feet.")
}


class Counter:
    def __init__(self, exercise, overrides=None):
        self.rule, self.ids, defaults, self.feedback = RULES[exercise]
        self.settings = defaults | (overrides or {})
        self.bilateral = exercise == "jack"
        self.reps = 0
        self.confidence = 0
        self.reset_motion()

    def reset_motion(self):
        self.stage = "seek"
        self.candidate = None
        self.since = 0
        self.side = None
        self.last_seen = None

    def update(self, points, now):
        if self.last_seen is not None and now - self.last_seen > .45:
            self.reset_motion()
        sides = [0] if self.bilateral else [0, 1]
        if self.side is not None:
            sides = [self.side]
        choices = []
        for side in sides:
            ids = [i + side for i in self.ids]
            if visible(points, ids):
                joints = [points[i] for i in ids]
                choices.append((median(p.visibility for p in joints), side, joints))
        if not choices:
            self.candidate = None
            self.confidence = 0
            self.feedback = "Person not detected." if not points else "Step into frame and improve lighting."
            return
        self.confidence, self.side, joints = max(choices, key=lambda item: item[0])
        self.last_seen = now
        try:
            phase, self.feedback = self.rule(joints, self.settings)
        except ValueError:
            phase, self.feedback = "invalid", "Adjust your view so joints are distinct."
        if phase == "invalid":
            self.reset_motion()
            return
        if phase != self.candidate:
            self.candidate, self.since = phase, now
            return
        if now - self.since < .09:
            return
        if phase == "home":
            if self.stage == "return":
                self.reps += 1
                self.feedback = "Complete repetition."
            self.stage = "ready"
        elif phase == "bent" and self.stage == "ready":
            self.stage = "return"
