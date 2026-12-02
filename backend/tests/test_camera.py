from types import SimpleNamespace
from threading import Event
import cv2
import numpy as np
import pytest
from app import camera


class FakeCapture:
    def __init__(self, available):
        self.available = available
        self.released = False

    def isOpened(self):
        return self.available

    def set(self,*args):
        return True

    def read(self):
        return True,np.zeros((80,120,3),dtype=np.uint8)

    def release(self):
        self.released = True


class FakeDetector:
    def __enter__(self):
        return self

    def __exit__(self,*args):
        pass

    def detect_for_video(self,image,stamp):
        return SimpleNamespace(pose_landmarks=[])


@pytest.mark.parametrize("available",[True,False])
def test_capture_cleanup(monkeypatch,tmp_path,available):
    model = tmp_path/"test.task"
    model.touch()
    cap = FakeCapture(available)
    monkeypatch.setattr(camera,"MODEL",model)
    monkeypatch.setattr(cv2,"VideoCapture",lambda *args:cap)
    monkeypatch.setattr(camera.mp.tasks.vision.PoseLandmarker,"create_from_options",lambda options:FakeDetector())
    stream = camera.frames(Event())
    if available:
        points,jpeg = next(stream)
        assert not points
        assert cv2.imdecode(np.frombuffer(jpeg,np.uint8),cv2.IMREAD_COLOR).shape==(80,120,3)
        stream.close()
    else:
        with pytest.raises(RuntimeError,match="Camera unavailable"):
            next(stream)
    assert cap.released
