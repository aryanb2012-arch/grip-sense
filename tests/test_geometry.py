import unittest
from src.geometry import angle_2d, angle_from_normalized


class TestGeometry(unittest.TestCase):
    def test_right_angle_90_degrees(self):
        # BA = (0, 1), BC = (1, 0) -> 90 degrees
        deg = angle_2d((0.0, 1.0), (0.0, 0.0), (1.0, 0.0))
        self.assertIsNotNone(deg)
        self.assertAlmostEqual(deg, 90.0, places=5)

    def test_straight_line_180_degrees(self):
        # Points on a line -> 180 degrees
        deg = angle_2d((0.0, 0.0), (1.0, 0.0), (2.0, 0.0))
        self.assertIsNotNone(deg)
        self.assertAlmostEqual(deg, 180.0, places=5)

    def test_folded_back_0_degrees(self):
        # Both rays point in the same direction -> 0 degrees
        deg = angle_2d((2.0, 0.0), (0.0, 0.0), (1.0, 0.0))
        self.assertIsNotNone(deg)
        self.assertAlmostEqual(deg, 0.0, places=5)

    def test_overlapping_points_return_none(self):
        # Zero-length BA vector
        self.assertIsNone(angle_2d((1.0, 1.0), (1.0, 1.0), (2.0, 1.0)))
        # Zero-length BC vector
        self.assertIsNone(angle_2d((0.0, 1.0), (1.0, 1.0), (1.0, 1.0)))
        # All three points identical
        self.assertIsNone(angle_2d((0.5, 0.5), (0.5, 0.5), (0.5, 0.5)))

    def test_non_square_frame_preserves_true_90_degrees(self):
        # On a 1600x900 (16:9) frame, a 45-degree diagonal segment in pixel space:
        # Vertex at pixel (800, 450) -> normalized (0.5, 0.5)
        # Point A at pixel (900, 550) -> (+100px, +100px) -> normalized (900/1600, 550/900)
        # Point C at pixel (900, 350) -> (+100px, -100px) -> normalized (900/1600, 350/900)
        # True angle in pixel space is 90°, whereas raw normalized coords give ~60.5°!
        w, h = 1600, 900
        a_norm = (900 / w, 550 / h)
        b_norm = (800 / w, 450 / h)
        c_norm = (900 / w, 350 / h)

        deg = angle_from_normalized(a_norm, b_norm, c_norm, w, h)
        self.assertIsNotNone(deg)
        self.assertAlmostEqual(deg, 90.0, places=5)

    def test_invalid_frame_dimensions_raise_value_error(self):
        with self.assertRaises(ValueError):
            angle_from_normalized((0.0, 0.0), (0.5, 0.5), (1.0, 0.0), 0, 900)
        with self.assertRaises(ValueError):
            angle_from_normalized((0.0, 0.0), (0.5, 0.5), (1.0, 0.0), 1600, -10)


if __name__ == "__main__":
    unittest.main()
