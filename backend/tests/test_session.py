import threading
import pytest
from app.session import Workout, Conflict


def test_lifecycle_and_cleanup():
    released = threading.Event()
    rows = []
    def source(stop):
        try:
            yield {},b"jpeg"
            stop.wait(3)
        finally:
            released.set()
    w = Workout(source,rows.append)
    w.start("curl",8)
    with pytest.raises(Conflict):
        w.start("jack",3)
    w.command("pause")
    assert w.elapsed() == w.elapsed()
    w.command("resume")
    w.command("reset")
    assert w.finish()["status"]=="idle"
    assert released.is_set() and len(rows)==1
    assert rows[0]["target_repetitions"]==8
    with pytest.raises(Conflict):
        w.finish()

def test_camera_failure():
    def broken(stop):
        raise RuntimeError("Camera unavailable")
        yield
    w = Workout(broken,lambda row:None)
    w.start("squat",2)
    w.thread.join(1)
    assert w.snapshot()["feedback"]=="Camera unavailable"
    assert w.snapshot()["status"]=="error"
    w.finish()
