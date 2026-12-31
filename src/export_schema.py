"""Versioned JSON export builder for Grip Sense -> Fusion 360 handoff.

Stage 6 exercise: implement `build_measurement_export` below, then run:
    python3 -m unittest discover -s tests -v

Design rule:
    Keep `measured_angles` strictly separate from `grip_dimensions`, which MUST
    stay empty (`{}`) until a calibrated millimeter sizing method is tested.
"""

from datetime import datetime, timezone
from typing import Any, Dict, Optional

SCHEMA_VERSION = "1.0.0"
VALID_HAND_SIDES = {"left", "right", "unknown"}


def _round_or_none(value: Optional[float], digits: int = 2) -> Optional[float]:
    return None if value is None else round(value, digits)


def build_measurement_export(
    hand_angles: Dict[str, Any],
    *,
    hand_side: str,
    image_width_px: int,
    image_height_px: int,
    calibration_method: str = "aspect_ratio_pixel_scaling_2d_uncalibrated_mm",
    captured_at_utc: Optional[str] = None,
) -> Dict[str, Any]:
    """Build a versioned JSON-serializable measurement payload for Fusion 360.

    TODO (your turn!):
        1. Normalize `hand_side` to lowercase and raise ValueError if not in VALID_HAND_SIDES.
        2. Validate `image_width_px > 0` and `image_height_px > 0` (raise ValueError otherwise).
        3. If `captured_at_utc` is None, set it to:
               datetime.now(timezone.utc).isoformat()
        4. Round every finger joint angle (`fingers[finger][joint]`) and thumb joint angle
           (`thumb[joint]`) to 2 decimal places using `_round_or_none(...)`.
        5. Return a dict with top-level keys:
             - "schema_version": SCHEMA_VERSION
             - "aid_design": "fingerless_forearm_to_pip_flat_tpu_wrap"
             - "units": {"angles": "deg", "dimensions": "mm"}
             - "capture": {
                   "hand_side": ...,
                   "captured_at_utc": ...,
                   "image_width_px": image_width_px,
                   "image_height_px": image_height_px,
                   "calibration_method": calibration_method,
                   "angle_convention": "interior_angle_deg_0_to_180",
               }
             - "measured_angles": {"fingers": ..., "thumb": ...}
             - "grip_dimensions": {}   # intentionally empty until sizing is validated
    """
    normalized_hand_side = hand_side.lower()
    if normalized_hand_side not in VALID_HAND_SIDES:
        raise ValueError("Invalid hand_side")

    if image_height_px <= 0:
        raise ValueError("Invalid")
    if image_width_px <= 0:
        raise ValueError("Invalid")
    if captured_at_utc is None:
         captured_at_utc = datetime.now(timezone.utc).isoformat()
    rounded_fingers = {
        finger: {joint: _round_or_none(angle) for joint, angle in joints.items()}
        for finger, joints in hand_angles["fingers"].items()
    }

    rounded_thumb = {
        joint: _round_or_none(angle)
        for joint, angle in hand_angles["thumb"].items()
    }
    dictionary = {
        "schema_version": SCHEMA_VERSION,
        "aid_design": "fingerless_forearm_to_pip_flat_tpu_wrap",
        "units": {"angles": "deg", "dimensions": "mm"},
        "capture": {
            "hand_side": normalized_hand_side,
            "captured_at_utc": captured_at_utc,
            "image_width_px": image_width_px,
            "image_height_px": image_height_px,
            "calibration_method": calibration_method,
            "angle_convention": "interior_angle_deg_0_to_180",
        },
        "measured_angles": {
            "fingers": rounded_fingers,
            "thumb": rounded_thumb,
        },
        "grip_dimensions": {},
    }
    return dictionary