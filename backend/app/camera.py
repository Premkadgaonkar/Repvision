import os
import time
from pathlib import Path
import cv2
import mediapipe as mp
from .vision.rules import Point

MODEL = Path(__file__).resolve().parents[1] / "models/pose_landmarker_lite.task"
BONES = [(11,12),(11,13),(13,15),(12,14),(14,16),(11,23),(12,24),
         (23,24),(23,25),(25,27),(24,26),(26,28),(27,31),(28,32)]


def frames(stop):
    if not MODEL.is_file():
        raise RuntimeError("Pose model missing. Run scripts/setup.ps1.")
    vision = mp.tasks.vision
    options = vision.PoseLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path=str(MODEL)),
        running_mode=vision.RunningMode.VIDEO, num_poses=1)
    with vision.PoseLandmarker.create_from_options(options) as model:
        cap = cv2.VideoCapture(int(os.getenv("CAMERA_INDEX", "0")), cv2.CAP_DSHOW if os.name == "nt" else cv2.CAP_ANY)
        try:
            if not cap.isOpened():
                raise RuntimeError("Camera unavailable. Check Windows camera permissions, camera index and other apps.")
            cap.set(cv2.CAP_PROP_FRAME_WIDTH, int(os.getenv("FRAME_WIDTH","640")))
            cap.set(cv2.CAP_PROP_FRAME_HEIGHT, int(os.getenv("FRAME_HEIGHT","480")))
            last_ms = -1
            while not stop.is_set():
                ok, frame = cap.read()
                if not ok:
                    raise RuntimeError("Camera disconnected. Save this session and reconnect the camera.")
                h, w = frame.shape[:2]
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                stamp = max(last_ms+1, time.monotonic_ns()//1_000_000)
                result = model.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB,data=rgb),stamp)
                last_ms = stamp
                points = {}
                if result.pose_landmarks:
                    for i, p in enumerate(result.pose_landmarks[0]):
                        if 0 <= p.x < 1 and 0 <= p.y < 1:
                            points[i] = Point(p.x*w,p.y*h,min(p.visibility,p.presence))
                pixels = {i:(round(p.x),round(p.y)) for i,p in points.items() if p.visibility >= .55}
                for a,b in BONES:
                    if a in pixels and b in pixels:
                        cv2.line(frame,pixels[a],pixels[b],(80,230,160),2,cv2.LINE_AA)
                for xy in pixels.values():
                    cv2.circle(frame,xy,3,(255,245,220),-1)
                ok, jpeg = cv2.imencode(".jpg",cv2.flip(frame,1),[cv2.IMWRITE_JPEG_QUALITY,78])
                if not ok:
                    raise RuntimeError("Camera image could not be encoded.")
                yield points, jpeg.tobytes()
        finally:
            cap.release()
