from datetime import datetime
from app.database import Store

def test_grouping_and_repeat_save(tmp_path):
    store = Store(tmp_path/"nested"/"history.db")
    stamp = datetime(2026,6,1,12)
    first = dict(id="one",exercise_type="curl",start_time=stamp,end_time=stamp,duration=12.4,
                 total_repetitions=5,target_repetitions=5,completion_status="goal_met")
    store.save(first)
    store.save(first)
    store.save(first|dict(id="two",exercise_type="squat",total_repetitions=8))
    totals = store.statistics()
    assert (totals["sessions"],totals["reps"],totals["seconds"]) == (2,13,24.8)
    assert {r["key"]:r["reps"] for r in totals["exercises"]} == {"curl":5,"squat":8}
    assert totals["days"][0]["reps"] == 13
    assert len(store.history(offset=1,limit=1))==1
    store.engine.dispose()
