"""Geometry uses pixel coordinates so frame aspect ratio cannot distort angles."""
from dataclasses import dataclass
from math import acos, degrees, isfinite
import numpy as np


@dataclass(frozen=True)
class Point:
    x: float
    y: float
    visibility: float = 1.0


def angle(a, b, c):
    u = np.array([a.x - b.x, a.y - b.y])
    v = np.array([c.x - b.x, c.y - b.y])
    length = np.linalg.norm(u) * np.linalg.norm(v)
    if length < 1e-6:
        raise ValueError("Overlapping joints")
    return degrees(acos(float(np.clip(np.dot(u, v) / length, -1, 1))))


def classify(value, low, high):
    if value <= low:
        return "bent"
    if value >= high:
        return "home"
    return "moving"


def visible(points, ids):
    return all(i in points and isfinite(points[i].x) and isfinite(points[i].y)
               and 0.55 <= points[i].visibility <= 1 for i in ids)


