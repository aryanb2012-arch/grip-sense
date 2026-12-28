# grip-sense

An open-source **Python + Fusion 360** pipeline that uses MediaPipe computer vision to measure hand joint mobility and automatically generate custom-fitted, low-cost 3D-printable arthritis aids.

🔗 **Live Testing Dashboard:** [View Website](https://grip-sense-bio-e.vercel.app)  

---

## How It Works

1. **Computer Vision Tracking:** Captures live hand landmarks (MCP, PIP, and DIP joints) via webcam using OpenCV and MediaPipe.
2. **Joint Angle Calculation:** Computes finger flexion angles from scratch using 2D vector geometry (dot product and magnitude) with floating-point clamping.
3. **JSON Data Export:** Snapshots both the interior joint angle and clinical flexion (`180 - interior_angle`) to `grip_data.json` on keypress.
4. **Parametric CAD Generation*(In Progress)*:** Maps measured joint mobility data to Fusion 360 parameters to export custom-fitted, 3D-printable ergonomic grip aids.

---

## Project Structure, Setup and Usage

```text
grip-sense/
├── src/
│   └── hand_tracker.py   # Vector maths engine & hand-tracking pipeline
├── fusion360/            # Parametric CAD models for 3D-printable aids
├── requirements.txt      # Python dependencies
├── LICENSE
└── README.md
```
1. Install dependencies:
   ```bash
   pip install -r requirements.txt

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.


