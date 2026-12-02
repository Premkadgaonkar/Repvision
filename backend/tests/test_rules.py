import pytest
from app.vision.rules import Counter, Point, angle, visible

P = Point
CASES = {
 "curl": ({11:P(0,0),13:P(0,2),15:P(0,4),23:P(0,6)}, {15:P(1,0)}),
 "squat": ({11:P(0,-2),23:P(0,0),25:P(0,2),27:P(0,4)}, {25:P(2,0),27:P(2,2)}),
 "pushup": ({11:P(0,0),13:P(0,2),15:P(0,4),23:P(2,0),27:P(4,0)}, {15:P(2,2)}),
 "jack": ({11:P(0,0),12:P(10,0),15:P(0,8),16:P(10,8),27:P(1,20),28:P(9,20)}, {15:P(0,-9),16:P(10,-9),27:P(-6,20),28:P(16,20)})
}

def test_geometry():
    assert angle(P(1,0), P(0,0), P(0,1)) == pytest.approx(90)
    with pytest.raises(ValueError):
        angle(P(0,0), P(0,0), P(1,0))
    assert not visible({1:P(float("nan"),0)}, [1])
    assert not visible({1:P(1,0,.3)}, [1])

@pytest.mark.parametrize("name", CASES)
def test_cycles(name):
    home, change = CASES[name]
    bent = home | change
    c = Counter(name)
    frames = [bent,bent,home,home,home,bent,home,home,bent,bent,home,home,home]
    for i, frame in enumerate(frames):
        c.update(frame, i*.12)
    assert c.reps == 1
    c.update(bent,1.58)
    c.update(bent,1.7)
    c.update({},2.3)
    c.update(home,2.4)
    c.update(home,2.52)
    assert c.reps == 1
