from ..geometry import angle, classify


def curl(p, t):
    shoulder, elbow, wrist, hip = p
    if angle(elbow, shoulder, hip) > t["upper_arm"]:
        return "invalid", "Keep your upper arm beside your torso."
    phase = classify(angle(shoulder, elbow, wrist), t["flex"], t["extend"])
    return phase, "Curl fully, then extend your arm."
