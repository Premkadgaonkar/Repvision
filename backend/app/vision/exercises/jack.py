from math import hypot


def jack(p, t):
    ls, rs, lw, rw, la, ra = p
    width = hypot(ls.x-rs.x, ls.y-rs.y)
    if width < 1:
        raise ValueError("Face the camera")
    spread = abs(la.x-ra.x) / width
    height = min(ls.y-lw.y, rs.y-rw.y) / width
    if height > t["raise"] and spread >= t["wide"]:
        return "bent", "Bring your feet together and lower both arms."
    if max(ls.y-lw.y, rs.y-rw.y) < -t["lower"]*width and spread <= t["closed"]:
        return "home", "Jump wide and raise both arms."
    return "moving", "Move your arms and legs together."
