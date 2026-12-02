"""One camera owner per process. Commands serialize separately from frame updates."""
import logging
import threading
import time
from collections import deque
from contextlib import closing
from datetime import datetime, timezone
from uuid import uuid4
from .vision.rules import Counter

class Conflict(ValueError):
    pass


class Workout:
    def __init__(self, source, save, thresholds=None):
        self.source, self.save = source, save
        self.thresholds = thresholds or {}
        self.lock = threading.RLock()
        self.commands = threading.Lock()
        self.status = "idle"
        self.thread = None
        self.jpeg = None
        self.sequence = 0

    def elapsed(self):
        return self.accumulated + (time.monotonic()-self.tick if self.status == "running" else 0)

    def snapshot(self):
        with self.lock:
            if self.status == "idle":
                return {"status":"idle"}
            return dict(status=self.status,id=self.id,exercise_type=self.exercise,
                        target_repetitions=self.goal,total_repetitions=self.counter.reps,
                        duration=round(self.elapsed(),2),fps=self.fps,visibility=self.counter.confidence,
                        feedback=self.error or self.counter.feedback,stage=self.counter.stage)

    def start(self, exercise, goal):
        with self.commands, self.lock:
            if self.status != "idle":
                raise Conflict("Save the current session first.")
            self.exercise, self.goal = exercise, goal
            self.counter = Counter(exercise,self.thresholds.get(exercise))
            self.id = str(uuid4())
            self.started = datetime.now(timezone.utc)
            self.accumulated = self.fps = 0
            self.tick = time.monotonic()
            self.status, self.error = "running", None
            self.stop_event = threading.Event()
            self.thread = threading.Thread(target=self.run,daemon=True,name="pose-camera")
            self.thread.start()
            return self.snapshot()

    def run(self):
        times = deque(maxlen=25)
        try:
            with closing(self.source(self.stop_event)) as source:
                for points, jpeg in source:
                    now = time.monotonic()
                    times.append(now)
                    with self.lock:
                        if self.stop_event.is_set():
                            break
                        self.jpeg = jpeg
                        self.sequence += 1
                        if len(times)>1 and now > times[0]:
                            self.fps = round((len(times)-1)/(now-times[0]),1)
                        if self.status == "running":
                            self.counter.update(points,now)
        except Exception as exc:
            logging.exception("Camera worker stopped")
            with self.lock:
                self.accumulated = self.elapsed()
                self.status, self.error, self.fps = "error", str(exc), 0
                self.jpeg = None

    def command(self, name):
        with self.commands, self.lock:
            expected = {"pause":{"running"},"resume":{"paused"},"reset":{"paused","running"}}
            if self.status not in expected[name]:
                raise Conflict(f"Cannot {name} while {self.status}.")
            if name == "pause":
                self.accumulated = self.elapsed()
                self.status = "paused"
            elif name == "resume":
                self.tick = time.monotonic()
                self.status = "running"
            else:
                self.counter.reps = 0
            self.counter.reset_motion()
            return self.snapshot()

    def finish(self, persist=True):
        with self.commands:
            with self.lock:
                if self.status == "idle":
                    raise Conflict("No active workout.")
                if self.status != "stopping":
                    self.ended = datetime.now(timezone.utc)
                self.accumulated = self.elapsed()
                self.status = "stopping"
                self.stop_event.set()
            self.thread.join(timeout=8)
            with self.lock:
                if self.thread.is_alive():
                    raise Conflict("Camera is still shutting down. Retry Save.")
                if persist:
                    row = dict(id=self.id, exercise_type=self.exercise,start_time=self.started,
                               end_time=self.ended,duration=round(self.accumulated,2),
                               total_repetitions=self.counter.reps,target_repetitions=self.goal,
                               completion_status="goal_met" if self.counter.reps >= self.goal else "ended")
                    self.save(row)
                self.jpeg = None
                self.status = "idle"
                return self.snapshot()
