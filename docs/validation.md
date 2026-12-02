# Validation and interview demo

## Automated coverage

The Python tests cover the standalone API, database, camera worker and exercise rules. The frontend counter tests exercise complete movement cycles and debounce behavior for all four exercises. Windows CI additionally grants a synthetic browser camera, starts and stops a workout, and verifies that history survives a page reload.

These tests do not measure real-world recognition accuracy. Pose tracking loads MediaPipe assets in the browser on the first workout; camera frames and pose data remain on the device.

## Physical-camera acceptance procedure

1. Open the hosted HTTPS studio or its localhost development server and allow camera access. Start one set of each exercise using the positioning instructions.
2. Verify that tracked lines follow the correct limbs in the mirrored preview. Perform five complete repetitions, two partial repetitions and a stationary hold. Compare manual and observed counts for each exercise.
3. Leave the frame mid-repetition for a second, then return to the starting position. The interrupted repetition should be discarded. Repeat in poor light and with a joint outside the image.
4. Pause for ten seconds. The preview should continue while the timer and counter hold. Resume, reset the count and finish. Reload the page and verify the saved workout remains in browser history.
5. Deny or revoke camera permission, then retry. The studio should report the camera failure and allow another attempt without saving a partial session.
6. For a performance report, record device, OS and browser. After a ten-second warmup, sample displayed FPS once a second for 60 seconds. Report the median and range; this measures recent in-browser pose-processing throughput.

## Interview walkthrough

Show how a squat moves from seek to ready to return and back to ready. Compare the hip-depth condition with the bilateral wrist/ankle rule for jumping jacks. Pause during a partial cycle and explain why resume requires a fresh starting position. Save a session, open history, and trace the dashboard totals to the record stored in this browser.
