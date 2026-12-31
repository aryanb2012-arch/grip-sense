"""Goniometer vs. webcam validation metrics (Mean Bias & RMSE).

Stage 5 exercise: implement `compute_mean_bias` and `compute_rmse` below,
then run:
    python3 -m unittest discover -s tests -v

Note: Never commit personal hand measurement CSVs to GitHub — store real trials
inside `data/` (which is gitignored).
"""

import csv
import math
from pathlib import Path
from typing import Dict, List, Sequence


def compute_mean_bias(
    camera_deg: Sequence[float],
    goniometer_deg: Sequence[float],
) -> float:
    """Return mean signed error: mean(camera_i - goniometer_i) in degrees.

    Positive bias means the camera reads higher than the goniometer.
    Negative bias means the camera reads lower than the goniometer.

    TODO (your turn!):
        1. Validate both sequences are non-empty and have the same length
           (raise ValueError otherwise).
        2. Compute errors = [c - g for c, g in zip(camera_deg, goniometer_deg)].
        3. Return sum(errors) / len(errors).
    """
    if len(camera_deg) != len(goniometer_deg):
        raise ValueError("camera_deg and goniometer_deg must have the same length.")
    if len(camera_deg) == 0:
        raise ValueError("Input sequences must be non-empty.")

    errors = [c - g for c, g in zip(camera_deg, goniometer_deg)]
    return sum(errors)/len(errors)


def compute_rmse(
    camera_deg: Sequence[float],
    goniometer_deg: Sequence[float],
) -> float:
    """Return Root Mean Square Error: sqrt(mean((camera_i - goniometer_i)^2)) in degrees.

    TODO (your turn!):
        1. Validate both sequences are non-empty and have the same length
           (raise ValueError otherwise).
        2. Compute squared_errors = [(c - g) ** 2 for c, g in zip(camera_deg, goniometer_deg)].
        3. Return math.sqrt(sum(squared_errors) / len(squared_errors)).
    """
    if len(camera_deg) != len(goniometer_deg):
        raise ValueError("Fail")
    if len(camera_deg) == 0:
        raise ValueError("Fail")
    squared_errors = [(c - g) ** 2 for c, g in zip(camera_deg, goniometer_deg)]
    return math.sqrt(sum(squared_errors) / len(squared_errors))


def evaluate_csv(csv_path: Path) -> Dict[str, float]:
    """Load a local CSV with columns `camera_deg` and `goniometer_deg` and
    return sample count `n`, `mean_bias_deg`, and `rmse_deg`.
    """
    camera_vals: List[float] = []
    goniometer_vals: List[float] = []
    with Path(csv_path).open("r", encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            camera_vals.append(float(row["camera_deg"]))
            goniometer_vals.append(float(row["goniometer_deg"]))

    return {
        "n": len(camera_vals),
        "mean_bias_deg": compute_mean_bias(camera_vals, goniometer_vals),
        "rmse_deg": compute_rmse(camera_vals, goniometer_vals),
    }
