# grip-sense

An open-source **Python + Fusion 360** pipeline that uses MediaPipe computer vision to measure hand joint mobility and automatically generate custom-fitted, low-cost 3D-printable arthritis aids.

🔗 **Live Testing Dashboard:** [View Website](https://grip-sense-bio-e.vercel.app)

---

## How It Works

1. **Computer Vision Tracking:** Captures live 21-point hand landmarks (finger MCP, PIP, DIP joints and thumb CMC, MCP, IP joints) via webcam using OpenCV and MediaPipe—in both Python and the browser.
2. **Joint Angle Calculation:** Computes interior joint angles from scratch using 2D vector geometry (dot product and magnitude) with floating-point clamping and non-square aspect-ratio correction, implemented identically in Python (`src/geometry.py`) and JavaScript (`webapp/js/geometry.js`).
3. **JSON Data Export:** Snapshots all measured finger and thumb joint angles to `grip_data.json` on keypress (`s`).
4. **Cross-Platform Validation:** Verifies both the Python and JavaScript geometry engines against the same shared test fixture (`tests/shared_angle_cases.json`).
5. **Parametric CAD Generation *(In Progress)*:** Maps measured joint mobility data to Fusion 360 parameters to export custom-fitted, 3D-printable ergonomic grip aids (focusing on comfortable, low-cost materials like TPU and PLA).

---

## Project Structure, Setup and Usage

```text
grip-sense/
├── fusion360/                  # Parametric CAD models for 3D-printable aids
├── grip-sense-docs/            # Research paper & project documentation
├── src/
│   ├── geometry.py             # Pure 2D hand geometry (Python)
│   └── hand_tracker.py         # Vector maths engine & live hand-tracking pipeline
├── tests/
│   ├── shared_angle_cases.json # Shared Python/JS validation test cases
│   ├── test_geometry.py
│   ├── test_hand_angles.py
│   └── test_shared_cases.py
├── webapp/
│   ├── index.html              # Live browser testing dashboard
│   ├── test-geometry.html      # In-browser unit test runner
│   ├── styles.css
│   └── js/
│       ├── app.js
│       ├── feedback.js
│       ├── geometry.js         # JavaScript port of src/geometry.py
│       ├── gripGeometry.js
│       ├── handTracker.js      # Live MediaPipe JS tracker
│       ├── math.js
│       └── viewer.js
├── grip_data.json              # Saved joint-angle snapshots
├── hand_landmarker.task        # MediaPipe Hand Landmarker model
├── requirements.txt            # Python dependencies
├── LICENSE
└── README.md

```
1. Install dependencies:
   ```bash
   pip install -r requirements.txt

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.


