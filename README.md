# grip-sense

An open-source **Python + Fusion 360** pipeline that uses MediaPipe computer vision to measure hand joint mobility and guide the parametric design of custom-fitted, low-cost 3D-printable arthritis aids.

🔗 **Live Testing Dashboard:** [View Website](https://grip-sense-bio-e.vercel.app)

---

## Physical Aid Design (v1)

Instead of a rigid full-hand cast or closed fingertip caps, the Grip Sense v1 aid is a **fingerless, goalkeeper-glove-style ergonomic sleeve**:

- **Coverage:** Extends from the **lower forearm**, across the **wrist** and **palm**, up to the **mid-fingers (around the PIP joints)** with the **fingertips trimmed open** for touch, typing, breathability, and everyday gripping.
- **Flat-Printed Wrap Architecture:** Modeled in Fusion 360 as a single parametric 2D flat pattern extruded in flexible TPU (with living-hinge palm relief slots, PIP finger cuffs, thumb cutout, and soft Velcro strap slots)—prints **100% flat with zero supports**, puts the smooth build-plate surface against the skin, and wraps on without painful pulling over swollen MCP/PIP knuckles.
- **TPU-First Multi-Material Build:** Flexible **TPU 95A** for the main wrap body, paired with an optional slide-in **PLA dorsal forearm/wrist stay** when extra wrist stability is needed (no dual-extruder printer required).
- **Parametric Inputs:** Driven primarily by measured **MCP and PIP joint angles** exported to `grip_data.json` (keeping measured angles strictly separate from linear tape-measure dimensions until a calibrated camera-sizing method is validated).

See [fusion360/DESIGN_SPEC.md](fusion360/DESIGN_SPEC.md) and [fusion360/parameters.template.json](fusion360/parameters.template.json) for the complete Fusion 360 lofting workflow, user parameters, and print settings.

---

## How It Works

1. **Computer Vision Tracking:** Captures live 21-point hand landmarks (finger MCP, PIP, DIP joints and thumb CMC, MCP, IP joints) via webcam using OpenCV and MediaPipe—in both Python (`src/`) and locally in the browser (`webapp/`, no video uploaded).
2. **Joint Angle Calculation:** Computes interior joint angles from scratch using 2D vector geometry (dot product and magnitude) with floating-point clamping, zero-length vector guards, and non-square aspect-ratio correction—implemented identically in Python (`src/geometry.py`) and JavaScript (`webapp/js/geometry.js`).
3. **JSON Data Export:** Snapshots measured finger and thumb joint angles locally to `grip_data.json` on keypress (`s`) while keeping personal hand data gitignored.
4. **Cross-Platform Validation:** Verifies both the Python and JavaScript geometry engines against the same shared test fixture (`tests/shared_angle_cases.json`).
5. **Parametric CAD Generation *(In Progress)*:** Maps measured MCP/PIP mobility data and linear sizing parameters to Fusion 360 User Parameters to generate the fingerless TPU forearm-to-PIP sleeve and optional PLA dorsal stay.

---

## Project Structure

```text
grip-sense/
├── fusion360/
│   ├── DESIGN_SPEC.md              # Option A flat-printed TPU wrap & PLA stay CAD spec
│   └── parameters.template.json    # Versioned JSON schema (angles separate from dimensions)
├── grip-sense-docs/                # Research paper & project documentation
├── src/
│   ├── export_schema.py            # Versioned Fusion 360 JSON export builder
│   ├── geometry.py                 # Pure 2D hand geometry (Python, all fingers + thumb)
│   ├── hand_tracker.py             # Live OpenCV + MediaPipe hand-tracking app
│   └── validation.py               # Goniometer comparison metrics (Mean Bias & RMSE)
├── tests/
│   ├── shared_angle_cases.json     # Shared Python/JS validation test cases
│   ├── test_export_schema.py
│   ├── test_geometry.py
│   ├── test_hand_angles.py
│   ├── test_shared_cases.py
│   └── test_validation.py
├── webapp/
│   ├── index.html                  # Live browser testing dashboard
│   ├── test-geometry.html          # In-browser shared JS unit test runner
│   ├── styles.css
│   └── js/
│       ├── app.js
│       ├── feedback.js
│       ├── geometry.js             # JavaScript port of src/geometry.py
│       ├── gripGeometry.js
│       ├── handTracker.js          # Local browser MediaPipe Tasks Vision tracker
│       ├── math.js
│       └── viewer.js
├── .gitignore                      # Keeps personal grip_data.json out of GitHub
├── hand_landmarker.task            # MediaPipe Hand Landmarker model
├── requirements.txt                # Python dependencies
├── LICENSE
└── README.md
```

---

## Setup & Usage

1. **Install Python dependencies:**
   ```bash
   pip install -r requirements.txt
   ```
2. **Run the Python unit tests (including shared JSON cases):**
   ```bash
   python3 -m unittest discover -s tests -v
   ```
3. **Run the live Python hand tracker:**
   ```bash
   python3 -m src.hand_tracker
   ```
   Press `s` to save a local snapshot to `grip_data.json` (gitignored), or `q` to quit.
4. **Run the web dashboard & JS shared tests locally:**
   ```bash
   python3 -m http.server 8000
   ```
   Open `http://localhost:8000/webapp/` for the dashboard or `http://localhost:8000/webapp/test-geometry.html` for the JS geometry tests.

---

## Design Decisions, Limitations & AI Use

- **Why separate maths from UI:** Pure geometry lives in `src/geometry.py` and `webapp/js/geometry.js` so tests run in milliseconds without camera hardware and both platforms share `tests/shared_angle_cases.json`.
- **Why treat the thumb separately:** Unlike the four fingers (MCP/PIP/DIP), the thumb has CMC/MCP/IP joints and moves out of the palm plane (opposition), causing higher 2D foreshortening error.
- **Known limitations:**
  - **2D projection foreshortening:** Camera-plane tilt distorts 2D joint angles; clinical goniometer validation (mean bias & RMSE) is planned before any sizing claims.
  - **Wrist-to-forearm angle:** MediaPipe Hand Landmarker stops at wrist landmark `0` (no elbow/forearm landmark), so v1 CAD uses a standard neutral `15°` wrist extension default unless extended with Pose Landmarker.
  - **Linear sizing:** Webcam landmarks are normalized `[0, 1]` coordinates without physical millimeter scale; sleeve circumferences and lengths currently require manual tape measurements.
- **How AI was used:** An AI coding assistant was used for repository auditing, test scaffolding, web 3D studio prototyping, CAD/printability review, and documentation structure, while core geometry/tracking logic and design decisions were implemented, tested, and verified by the author.

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.
