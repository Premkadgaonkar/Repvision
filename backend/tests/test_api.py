from fastapi.testclient import TestClient
from app.main import build_app

def source(stop):
    yield {}, b"jpeg"
    stop.wait(5)

def test_api_and_persistence(tmp_path):
    db = tmp_path/"sessions.db"
    with TestClient(build_app(db,source)) as client:
        assert client.get("/api/health").is_success
        assert len(client.get("/api/exercises").json())==4
        assert client.post("/api/workout/start",json={"exercise_type":"walk"}).status_code==422
        assert client.post("/api/workout/pause").status_code==409
        assert client.post("/api/workout/start",json={"exercise_type":"jack","target_repetitions":5}).is_success
        for action in ["pause","resume","reset","stop"]:
            assert client.post("/api/workout/"+action).is_success
        assert client.get("/api/workout/current").json()["status"]=="idle"
    with TestClient(build_app(db,source)) as client:
        assert client.get("/api/workout/history").json()[0]["exercise_type"]=="jack"
        assert client.get("/api/workout/statistics").json()["sessions"]==1
