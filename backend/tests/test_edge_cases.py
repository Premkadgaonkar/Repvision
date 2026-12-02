import pytest
from app.session import Workout
from app.vision.rules import Counter, Point
from tests.test_rules import CASES


def feed(counter, sequence):
    for n, points in enumerate(sequence):
        counter.update(points,n*.12)


def test_right_side_and_short_dropout():
    home, change = CASES["curl"]
    right = lambda pose: {i+1:p for i,p in pose.items()}
    up,down = right(home),right(home|change)
    counter = Counter("curl")
    feed(counter,[up,up,down,down,{},up,up])
    assert counter.reps == 1


def test_alignment_break_discards_partial_pushup():
    home, change = CASES["pushup"]
    counter = Counter("pushup")
    feed(counter,[home,home,home|change,home|change,home|{27:Point(2,2)},home,home])
    assert counter.reps == 0


def test_jack_requires_both_arms():
    home, change = CASES["jack"]
    counter = Counter("jack")
    partial = home|change|{15:home[15]}
    feed(counter,[home,home,partial,partial,home,home])
    assert counter.reps == 0


def test_failed_save_can_retry_without_losing_reps():
    attempts = []
    def source(stop):
        yield {}, b"jpeg"
        stop.wait(5)
    def save(row):
        attempts.append(row)
        if len(attempts)==1:
            raise OSError("Disk full")
    workout = Workout(source,save)
    workout.start("squat",5)
    workout.command("pause")
    with pytest.raises(OSError):
        workout.finish()
    assert workout.snapshot()["status"]=="stopping"
    workout.finish()
    assert attempts[0]["id"] == attempts[1]["id"]
    assert attempts[0]["duration"] == attempts[1]["duration"]
