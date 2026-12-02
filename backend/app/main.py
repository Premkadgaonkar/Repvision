import json
import os
import asyncio
from contextlib import asynccontextmanager
from datetime import datetime
from math import isfinite
from pathlib import Path
from typing import Literal
from dotenv import load_dotenv
from fastapi import FastAPI, Query, Request
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, ConfigDict, Field
from .camera import frames
from .database import Store
from .session import Conflict, Workout
from .vision.rules import RULES

ROOT = Path(__file__).resolve().parents[1]
Exercise = Literal["pushup","squat","curl","jack"]


class Start(BaseModel):
    model_config = ConfigDict(extra="forbid")
    exercise_type: Exercise
    target_repetitions: int = Field(default=10,ge=1,le=1000,strict=True)


class Live(BaseModel):
    status: str
    id: str | None = None
    exercise_type: Exercise | None = None
    target_repetitions: int = 0
    total_repetitions: int = 0
    duration: float = 0
    fps: float = 0
    visibility: float = 0
    feedback: str = ""
    stage: str = "seek"


class Record(Start):
    model_config = ConfigDict(from_attributes=True)
    id: str
    start_time: datetime
    end_time: datetime
    duration: float
    total_repetitions: int
    completion_status: str


class Totals(BaseModel):
    sessions: int
    reps: int
    seconds: float


class Bucket(Totals):
    key: str


class Statistics(Totals):
    exercises: list[Bucket]
    days: list[Bucket]


def build_app(db_path=None, source=frames):
    @asynccontextmanager
    async def lifespan(app):
        load_dotenv(ROOT/".env")
        config = json.loads(os.getenv("EXERCISE_THRESHOLDS","{}"))
        for name, values in config.items():
            defaults = RULES[name][2]
            if values.keys()-defaults.keys() or not all(isinstance(v,(int,float)) and isfinite(v) and v>0 for v in values.values()):
                raise ValueError(f"Invalid thresholds for {name}")
            merged = defaults | values
            if merged.get("flex",0)>=merged.get("extend",180) or merged.get("closed",0)>=merged.get("wide",2):
                raise ValueError(f"Overlapping thresholds for {name}")
        store = Store(db_path or os.getenv("DATABASE_PATH") or ROOT/"data/workouts.db")
        app.state.store = store
        workout = Workout(source,store.save,config)
        app.state.workout = workout
        try:
            yield
        finally:
            if workout.status != "idle":
                await asyncio.to_thread(workout.finish,False)
            store.engine.dispose()

    app = FastAPI(title="RepVision",version="1.0",lifespan=lifespan)

    @app.exception_handler(Conflict)
    async def conflict(request, exc):
        return JSONResponse({"detail":str(exc)},status_code=409)

    @app.get("/api/health")
    def health():
        return {"status":"ok"}

    @app.get("/api/exercises")
    def exercises():
        return [{"id":k,"instruction":v[3]} for k,v in RULES.items()]

    @app.post("/api/workout/start",response_model=Live)
    def start(body:Start):
        return app.state.workout.start(body.exercise_type,body.target_repetitions)

    @app.get("/api/workout/current",response_model=Live)
    def current():
        return app.state.workout.snapshot()

    @app.get("/api/workout/history",response_model=list[Record])
    def history(offset:int=Query(0,ge=0),limit:int=Query(30,ge=1,le=100)):
        return app.state.store.history(offset,limit)

    @app.get("/api/workout/statistics",response_model=Statistics)
    def statistics():
        return app.state.store.statistics()

    @app.post("/api/workout/{action}",response_model=Live)
    def command(action:Literal["pause","resume","reset","stop"]):
        w = app.state.workout
        return w.finish() if action=="stop" else w.command(action)

    @app.get("/api/video")
    async def video(request:Request):
        w = app.state.workout
        async def stream():
            last = -1
            while not await request.is_disconnected():
                with w.lock:
                    seq,frame,status = w.sequence,w.jpeg,w.status
                if status in {"idle","error","stopping"}:
                    break
                if frame and seq != last:
                    yield b"--frame\r\nContent-Type: image/jpeg\r\n\r\n"+frame+b"\r\n"
                    last = seq
                await asyncio.sleep(.015)
        return StreamingResponse(stream(),media_type="multipart/x-mixed-replace; boundary=frame",
                                 headers={"Cache-Control":"no-store"})
    return app

app = build_app()
