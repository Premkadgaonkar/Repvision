from ..geometry import angle, classify


def squat(p, t):
    shoulder, hip, knee, ankle = p
    knee_angle = angle(hip, knee, ankle)
    hip_angle = angle(shoulder, hip, knee)
    phase = classify(knee_angle, t["flex"], t["extend"])
    if phase == "bent" and hip_angle > t["hip_flex"]:
        phase = "moving"
    if phase == "home" and hip_angle < t["hip_extend"]:
        phase = "moving"
    return phase, "Bend at your hips and knees, then stand tall."
