from ..geometry import angle, classify


def pushup(p, t):
    shoulder, elbow, wrist, hip, ankle = p
    if angle(shoulder, hip, ankle) < t["alignment"]:
        return "invalid", "Keep your back straight."
    phase = classify(angle(shoulder, elbow, wrist), t["flex"], t["extend"])
    return phase, "Lower your chest, then extend your arms fully."
