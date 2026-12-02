# Validation and interview demo

## Evidence from the rebuild

The workspace started empty. Python 3.13, NumPy, OpenCV and MediaPipe were available. The exercise tests use synthetic joint positions, and the camera tests substitute a capture device and landmark detector. Those tests cover geometry, handling of uncertain observations, endpoint order, debounce, JPEG encoding and release paths. They do not measure recognition accuracy on people.

The package registries were inaccessible in the development workspace. A clean Windows installation, the API/database tests, browser integration and physical capture require a connected installation or the configured GitHub Actions job. CI uses Python 3.12. It initializes the downloaded Lite model, drives the real React interface against FastAPI and SQLite with synthetic video, and produces dashboard screenshots for the showcase.

## Physical-camera acceptance procedure

1. Open the local studio and start one set of each exercise. Use the view specified by the exercise. Verify that tracked lines follow the correct limbs in the mirrored preview.
2. Perform five complete repetitions, two partial repetitions and a stationary hold. Write down manual and observed counts for each exercise. Test the other side for unilateral tracking.
3. Leave the frame mid-repetition for a second, then return to the starting position. The interrupted repetition should be discarded. Repeat in poor light and with a joint outside the image.
4. Pause for ten seconds. The preview should continue while the timer and counter hold. Resume, reset the count and finish. Refresh and restart the API to verify saved history.
5. Close any app holding the webcam, then test a disconnected or invalid camera index. Check the visible error and save/discard the interrupted run by saving it or shutting down the API. Save releases the device before the next session.
6. For a performance report, record laptop CPU, OS, camera and resolution. After a ten-second warmup, sample the displayed FPS once a second for 60 seconds. Report the median and range alongside the configuration. The displayed metric measures capture, inference, annotation and JPEG encoding throughput. Browser display rate can differ.
7. Disable network access after setup and repeat a session. Disconnect the backend separately and verify the frontend connection indicator.

## Interview walkthrough

Show how a squat moves from seek to ready to return and back to ready. Compare the hip-depth condition with the bilateral wrist/ankle rule for jumping jacks. Pause during a partial cycle and explain why resume requires a fresh starting position. Save a session, open history, and trace an aggregate chart back to the persisted row. Use the static replay on Pages when a webcam is unavailable.
