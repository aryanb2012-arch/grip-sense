import unittest
from src.validation import compute_mean_bias, compute_rmse


class TestValidationMetrics(unittest.TestCase):
    """Algebraic unit tests for Mean Bias and RMSE (synthetic math checks only,
    not real clinical measurements).
    """

    def test_zero_error(self):
        cam = [30.0, 60.0, 90.0]
        gon = [30.0, 60.0, 90.0]
        self.assertAlmostEqual(compute_mean_bias(cam, gon), 0.0, places=6)
        self.assertAlmostEqual(compute_rmse(cam, gon), 0.0, places=6)

    def test_constant_positive_bias(self):
        # Camera reads consistently +5 deg higher than goniometer
        cam = [15.0, 35.0, 65.0]
        gon = [10.0, 30.0, 60.0]
        self.assertAlmostEqual(compute_mean_bias(cam, gon), 5.0, places=6)
        self.assertAlmostEqual(compute_rmse(cam, gon), 5.0, places=6)

    def test_canceling_errors_show_zero_bias_but_nonzero_rmse(self):
        # +10 and -10 cancel in mean bias, but RMSE captures the 10 deg spread
        cam = [20.0, 0.0]
        gon = [10.0, 10.0]
        self.assertAlmostEqual(compute_mean_bias(cam, gon), 0.0, places=6)
        self.assertAlmostEqual(compute_rmse(cam, gon), 10.0, places=6)

    def test_mismatched_or_empty_inputs_raise_value_error(self):
        with self.assertRaises(ValueError):
            compute_mean_bias([], [])
        with self.assertRaises(ValueError):
            compute_rmse([], [])
        with self.assertRaises(ValueError):
            compute_mean_bias([10.0, 20.0], [10.0])
        with self.assertRaises(ValueError):
            compute_rmse([10.0, 20.0], [10.0])


if __name__ == "__main__":
    unittest.main()
