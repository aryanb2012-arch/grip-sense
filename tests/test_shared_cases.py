import json
import pathlib
import unittest
from src.geometry import angle_2d, angle_from_normalized

CASES_PATH = pathlib.Path(__file__).parent / "shared_angle_cases.json"


class TestSharedAngleCases(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with CASES_PATH.open("r", encoding="utf-8") as f:
            cls.fixture = json.load(f)

    def test_shared_angle_2d_cases(self):
        for case in self.fixture["angle_2d_cases"]:
            with self.subTest(case=case["name"]):
                actual = angle_2d(tuple(case["a"]), tuple(case["b"]), tuple(case["c"]))
                if case["expected"] is None:
                    self.assertIsNone(actual)
                else:
                    self.assertIsNotNone(actual)
                    self.assertAlmostEqual(actual, case["expected"], places=4)

    def test_shared_normalized_cases(self):
        for case in self.fixture["normalized_cases"]:
            with self.subTest(case=case["name"]):
                actual = angle_from_normalized(
                    tuple(case["a"]),
                    tuple(case["b"]),
                    tuple(case["c"]),
                    case["image_width"],
                    case["image_height"],
                )
                if case["expected"] is None:
                    self.assertIsNone(actual)
                else:
                    self.assertIsNotNone(actual)
                    self.assertAlmostEqual(actual, case["expected"], places=4)


if __name__ == "__main__":
    unittest.main()
