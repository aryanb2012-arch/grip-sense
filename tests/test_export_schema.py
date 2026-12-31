import json
import unittest
from src.export_schema import SCHEMA_VERSION, build_measurement_export


def _sample_hand_angles():
    return {
        "fingers": {
            "index": {"mcp": 165.1234, "pip": 142.5678, "dip": 170.0},
            "middle": {"mcp": 160.0, "pip": None, "dip": 168.4},
            "ring": {"mcp": 158.9, "pip": 140.2, "dip": 166.1},
            "pinky": {"mcp": 155.0, "pip": 138.0, "dip": 162.5},
        },
        "thumb": {
            "cmc": 150.333,
            "mcp": 145.666,
            "ip": 172.111,
        },
    }


class TestExportSchema(unittest.TestCase):
    def test_builds_versioned_payload_with_empty_grip_dimensions(self):
        payload = build_measurement_export(
            _sample_hand_angles(),
            hand_side="Right",
            image_width_px=1280,
            image_height_px=720,
            captured_at_utc="2026-12-31T10:00:00+00:00",
        )

        # Must be JSON-serializable
        encoded = json.dumps(payload)
        self.assertIsInstance(encoded, str)

        self.assertEqual(payload["schema_version"], SCHEMA_VERSION)
        self.assertEqual(payload["units"], {"angles": "deg", "dimensions": "mm"})
        self.assertEqual(payload["capture"]["hand_side"], "right")
        self.assertEqual(payload["capture"]["image_width_px"], 1280)
        self.assertEqual(payload["capture"]["image_height_px"], 720)
        self.assertEqual(
            payload["capture"]["calibration_method"],
            "aspect_ratio_pixel_scaling_2d_uncalibrated_mm",
        )

        # Angles rounded to 2 decimal places, None preserved
        self.assertEqual(payload["measured_angles"]["fingers"]["index"]["mcp"], 165.12)
        self.assertEqual(payload["measured_angles"]["fingers"]["index"]["pip"], 142.57)
        self.assertIsNone(payload["measured_angles"]["fingers"]["middle"]["pip"])
        self.assertEqual(payload["measured_angles"]["thumb"]["cmc"], 150.33)

        # Grip dimensions strictly separated and empty until validated
        self.assertEqual(payload["grip_dimensions"], {})

    def test_invalid_hand_side_raises_value_error(self):
        with self.assertRaises(ValueError):
            build_measurement_export(
                _sample_hand_angles(),
                hand_side="both",
                image_width_px=640,
                image_height_px=480,
            )

    def test_invalid_image_dimensions_raise_value_error(self):
        with self.assertRaises(ValueError):
            build_measurement_export(
                _sample_hand_angles(),
                hand_side="left",
                image_width_px=0,
                image_height_px=480,
            )


if __name__ == "__main__":
    unittest.main()
