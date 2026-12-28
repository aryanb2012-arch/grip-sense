"""Pure 2D geometry helpers for Grip Sense (no webcam, no OpenCV, no MediaPipe).

Stage 2 exercise: implement `angle_2d` and `angle_from_normalized` below,
then run:
    python3 -m unittest discover -s tests -v
"""

import math
from typing import Optional, Tuple

Point2D = Tuple[float, float]

FINGER_JOINT_TRIPLETS = {
    "index": {
        "mcp": (0,5,6),
        "pip": (5,6,7),
        "dip": (6,7,8),
    },
    "middle": {
        "mcp": (0,9,10),
        "pip": (9,10,11),
        "dip": (10,11,12),
    },
    "ring": {
        "mcp": (0,13,14),
        "pip": (13,14,15),
        "dip": (14,15,16),
    },
    "pinky": {
        "mcp": (0,17,18),
        "pip": (17,18,19),
        "dip": (18,19,20),
    },
}

THUMB_JOINT_TRIPLETS = {
    "cmc": (0,1,2),
    "mcp": (1,2,3),
    "ip": (2,3,4),
}


def angle_2d(a: Point2D, b: Point2D, c: Point2D) -> Optional[float]:
    """Return the interior angle ABC in degrees [0, 180], or None if a vector has zero length.

    Args:
        a: First point (e.g., MCP) in consistent physical/pixel units.
        b: Vertex point (e.g., PIP) where the angle is measured.
        c: Third point (e.g., DIP) in the same units as `a` and `b`.

    TODO (your turn!):
        1. Compute vectors ba = a - b and bc = c - b.
        2. Compute their lengths len_ba and len_bc.
        3. Guard against zero-length vectors (e.g., overlapping points): return None.
        4. Compute dot product, divide by (len_ba * len_bc), clamp to [-1.0, 1.0].
        5. Return math.degrees(math.acos(cos_ang)).
    """
    ba = (a[0]-b[0], a[1]-b[1])
    bc = (c[0]-b[0], c[1]-b[1])
    len_ba= math.sqrt(ba[0]**2 + ba[1]**2 )
    len_bc= math.sqrt(bc[0]**2 + bc[1]**2 )
    if len_ba == 0 or len_bc == 0:
        return None
    dot_product = (ba[0]*bc[0]) + (ba[1]*bc[1])
    cos_ang = dot_product/(len_ba * len_bc)
    cos_ang = max(-1.0, min(1.0, cos_ang))
    deg = math.degrees(math.acos(cos_ang))
    return deg


def angle_from_normalized(
    a: Point2D,
    b: Point2D,
    c: Point2D,
    image_width: float,
    image_height: float,
) -> Optional[float]:
    """Compute interior angle ABC from MediaPipe normalized [0, 1] landmarks,
    correcting for non-square image aspect ratio.

    TODO (your turn!):
        1. Validate that image_width > 0 and image_height > 0 (raise ValueError otherwise).
        2. Scale each point's (x, y) into pixel space: (x * image_width, y * image_height).
        3. Delegate to `angle_2d(...)` and return the result.
    """
    if image_width <= 0 or image_height <= 0:
         raise ValueError("image_width and image_height must be positive")
    a_px = (a[0] * image_width, a[1] * image_height)
    b_px = (b[0] * image_width, b[1] * image_height)
    c_px = (c[0] * image_width, c[1] * image_height)
    return angle_2d(a_px, b_px, c_px)

def compute_hand_angles(landmarks, image_width, image_height):
    if len(landmarks) != 21:
        raise ValueError("Expected 21 hand landmarks")
    fingers = {}
    for finger_name, joints in FINGER_JOINT_TRIPLETS.items():
        fingers[finger_name] = {}
        for joint_name, (i,j,k) in joints.items():
            fingers[finger_name][joint_name] = angle_from_normalized(
                landmarks[i],
                landmarks[j],
                landmarks[k],
                image_width,
                image_height,
        )
    thumb = {}
    for joint_name, (i,j,k) in THUMB_JOINT_TRIPLETS.items():
        thumb[joint_name] = angle_from_normalized(
            landmarks[i],
            landmarks[j],
            landmarks[k],
            image_width,
            image_height,
        )
    return {
        "fingers": fingers,
        "thumb": thumb,
    }




