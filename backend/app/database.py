from datetime import datetime
from pathlib import Path
from sqlalchemy import DateTime, Float, Integer, String, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, Session


class Base(DeclarativeBase):
    pass


class WorkoutSession(Base):
    __tablename__ = "workout_sessions"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    exercise_type: Mapped[str] = mapped_column(String, index=True)
    start_time: Mapped[datetime] = mapped_column(DateTime)
    end_time: Mapped[datetime] = mapped_column(DateTime,index=True)
    duration: Mapped[float] = mapped_column(Float)
    total_repetitions: Mapped[int] = mapped_column(Integer)
    target_repetitions: Mapped[int] = mapped_column(Integer)
    completion_status: Mapped[str] = mapped_column(String)


class Store:
    def __init__(self, path):
        path = Path(path).resolve()
        path.parent.mkdir(parents=True,exist_ok=True)
        self.engine = create_engine(f"sqlite:///{path.as_posix()}",connect_args={"timeout":10})
        Base.metadata.create_all(self.engine)

    def save(self,row):
        with Session(self.engine) as db, db.begin():
            db.merge(WorkoutSession(**row))

    def history(self,offset=0,limit=30):
        with Session(self.engine) as db:
            return list(db.scalars(select(WorkoutSession).order_by(
                WorkoutSession.end_time.desc(),WorkoutSession.id).offset(offset).limit(limit)))

    def statistics(self):
        from sqlalchemy import func
        w = WorkoutSession
        with Session(self.engine) as db:
            totals = [func.count(),func.coalesce(func.sum(w.total_repetitions),0),
                      func.coalesce(func.sum(w.duration),0)]
            def grouped(key):
                return [dict(key=str(k),sessions=n,reps=r,seconds=s) for k,n,r,s in
                        db.execute(select(key,*totals).group_by(key).order_by(key))]
            n,r,s = db.execute(select(*totals).select_from(w)).one()
            return dict(sessions=n,reps=r,seconds=s,exercises=grouped(w.exercise_type),
                        days=grouped(func.date(w.end_time,"localtime")))
