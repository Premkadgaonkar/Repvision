"""Test-only app with a generated video frame and isolated SQLite file."""
import tempfile
import cv2
import numpy as np
from pathlib import Path
from app.main import build_app

def source(stop):
    image = np.zeros((240,320,3),dtype=np.uint8)
    ok,jpeg = cv2.imencode(".jpg",image)
    assert ok
    while not stop.wait(.04):
        yield {},jpeg.tobytes()

directory = tempfile.TemporaryDirectory()
app = build_app(Path(directory.name)/"test.db",source)
