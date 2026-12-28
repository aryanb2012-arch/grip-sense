import unittest
from src.geometry import (
    FINGER_JOINT_TRIPLETS,
    THUMB_JOINT_TRIPLETS,
    compute_hand_angles,
)


def _make_straight_hand_landmarks():
    """Return 21 synthetic normalized landmarks on a 1000x1000 frame where
    every finger extends straight upward (180 deg at every joint),
    and the thumb extends straight to the right (180 deg at cmc/mcp/ip).
    """
    pts = [(0.5, 0.9)] * 21  # index 0 = wrist at (0.5, 0.9)

    # Thumb: horizontal straight line to the right from wrist (0.5, 0.9)
    pts[1] = (0.6, 0.9)  # CMC
    pts[2] = (0.7, 0.9)  # MCP
    pts[3] = (0.8, 0.9)  # IP
    pts[4] = (0.9, 0.9)  # TIP

    # Four fingers: vertical straight lines upward from wrist (0.5, 0.9)
    for base in (5, 9, 13, 17):
        pts[base] = (0.5, 0.7)      # MCP
        pts[base + 1] = (0.5, 0.5)  # PIP
        pts[base + 2] = (0.5, 0.3)  # DIP
        pts[base + 3] = (0.5, 0.1)  # TIP

    return pts


class TestHandAngles(unittest.TestCase):
    def test_triplet_definitions_separate_thumb_and_fingers(self):
        self.assertEqual(
            set(FINGER_JOINT_TRIPLETS.keys()),
            {"index", "middle", "ring", "pinky"},
        )
        for finger, joints in FINGER_JOINT_TRIPLETS.items():
            self.assertEqual(set(joints.keys()), {"mcp", "pip", "dip"}, finger)

        self.assertEqual(set(THUMB_JOINT_TRIPLETS.keys()), {"cmc", "mcp", "ip"})

    def test_straight_hand_returns_180_for_all_joints(self):
        pts = _make_straight_hand_landmarks()
        result = compute_hand_angles(pts, 1000, 1000)

        for finger in ("index", "middle", "ring", "pinky"):
            for joint in ("mcp", "pip", "dip"):
                self.assertAlmostEqual(result["fingers"][finger][joint], 180.0, places=5)

        for joint in ("cmc", "mcp", "ip"):
            self.assertAlmostEqual(result["thumb"][joint], 180.0, places=5)

    def test_bent_index_pip_and_thumb_ip_90_degrees(self):
        pts = _make_straight_hand_landmarks()
        # Bend index DIP (7) to the right of PIP (6) -> 90 deg at index PIP
        pts[7] = (0.7, 0.5)
        # Bend thumb TIP (4) upward from IP (3) -> 90 deg at thumb IP
        pts[4] = (0.8, 0.8)

        result = compute_hand_angles(pts, 1000, 1000)
        self.assertAlmostEqual(result["fingers"]["index"]["pip"], 90.0, places=5)
        self.assertAlmostEqual(result["thumb"]["ip"], 90.0, places=5)
        # Other fingers remain unaffected
        self.assertAlmostEqual(result["fingers"]["middle"]["pip"], 180.0, places=5)

    def test_wrong_landmark_count_raises_value_error(self):
        with self.assertRaises(ValueError):
            compute_hand_angles([(0.0, 0.0)] * 20, 1000, 1000)


if __name__ == "__main__":
    unittest.main()
