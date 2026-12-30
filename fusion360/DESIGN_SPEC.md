# Grip Sense — Fusion 360 CAD & Printing Specification (v1)

## 1. Physical Aid Concept: Flat-Printed Fingerless TPU Wrap + Slide-In PLA Dorsal Stay (Option A)

Instead of a rigid full-hand cast or a difficult-to-print closed tubular glove, the Grip Sense v1 aid is a **fingerless, goalkeeper-glove-style ergonomic wrap sleeve** modeled as a **flat-printed parametric TPU pattern** with an optional **slide-in rigid PLA dorsal stay**:

- **Coverage:** Runs from the **lower forearm** (~80–100 mm proximal to the wrist), across the **wrist** and **palm**, up to the **mid-fingers (around the PIP joints)**.
- **Open Fingertips:** All fingertips (distal to the PIP joints) remain completely open for touch, typing, breathability, and natural everyday gripping.
- **Flat-Pattern Wrap Architecture:**
  - The user lays their hand/forearm onto the smooth build-plate side of the TPU wrap and fastens it with 2–3 soft Velcro/elastic straps—**zero painful pulling over swollen MCP/PIP knuckles**.
  - **Zero 3D-print supports:** Prints completely flat on the build plate, eliminating rough internal support marks and fragile multi-branch 3D lofts in Fusion 360.
- **TPU-First Multi-Material Build (No Dual Extruder Needed):**
  1. **Main Wrap Body — Flexible TPU (95A recommended):** 2.0–2.6 mm flat shell with flex/living-hinge relief slots along the palm/MCP fold, mid-finger cuffs ending at the PIP joints, thumb cutout, and ventilation holes.
  2. **Optional Dorsal Wrist/Forearm Stay — Rigid PLA:** A separate lightweight spline that slides into a TPU keeper channel on the back of the forearm/wrist when extra stability is needed.

---

## 2. Fusion 360 Parametric Modeling Workflow (Single Flat Sketch + Extrude)

Modeling flat in the `XY` plane keeps Fusion 360 parametric updates rock-solid (no broken organic lofts or failed fillets):

1. **Master 2D Flat Pattern Sketch (`XY` Plane):**
   - **Lower Forearm Zone:** Flat width = `forearm_circumference_mm - wrap_gap_mm`, height = `forearm_length_mm`.
   - **Wrist Transition Zone:** Tapers smoothly to `wrist_circumference_mm - wrap_gap_mm`.
   - **Palm & Thumb Cutout Zone:** Expands to `palm_circumference_mm - wrap_gap_mm` with a rounded **thumb cutout** positioned using `thumb_clearance_deg` and palm length.
   - **Mid-Finger PIP Cuffs:** Four smooth proximal-phalanx finger loops/tabs extending by `pip_trim_offset_mm` (stopping around the PIP joints so fingertips stay completely open), with cuff clearance driven by measured **MCP & PIP flexion angles** from `grip_data.json`.
   - **Flex & Breathability Cutouts:** Living-hinge relief slots across the palm/MCP crease (width/spacing tuned to measured MCP/PIP stiffness) plus rounded ventilation openings.
   - **Strap Slots:** `20 mm × 3.5 mm` rectangular slots along the outer wrap edge for soft Velcro/elastic straps.
2. **Extrude & Fillet:**
   - **Extrude** the flat pattern upward by `tpu_wall_thickness_mm` (default `2.2 mm`).
   - Add **rounded fillets** (`>= 1.0 mm`) on all skin-facing edges, finger openings, and thumb cutout rims so nothing chafes.
3. **TPU Dorsal Stay Keeper Loops (Optional):**
   - Add two low-profile arched keeper bridges (or stitched/bonded Velcro loops) on the top (outer) surface of the forearm/wrist region to hold the slide-in PLA stay.
4. **Separate Rigid PLA Dorsal Stay Component:**
   - Model a simple contoured spline (`pla_stay_thickness_mm = 3.0 mm`, width `18–22 mm`) with a gentle `wrist_extension_deg` (default `15°` neutral) when printed on its side—slides cleanly into the dorsal keeper channel with `0.4 mm` clearance.

---

## 3. Parameter Mapping (`grip_data.json` → Fusion 360 User Parameters)

Measured **joint angles** are kept strictly separate from **linear sizing dimensions** until a calibrated camera-to-millimeter sizing method is validated.

### A. Angle-Driven Parameters (from `grip_data.json`)

| Fusion 360 Parameter | Source in `grip_data.json` | Role in Flat-Wrap Geometry |
|---|---|---|
| `mcp_flexion_target_deg` | `measured_angles.fingers.*.mcp` | Tunes palm-fold flex slot spacing/width so the wrap bends effortlessly at the user's comfortable MCP range |
| `pip_relief_angle_deg` | `measured_angles.fingers.*.pip` | Tunes mid-finger cuff opening clearance near the PIP joints so stiff joints are never pinched |
| `thumb_clearance_deg` | `measured_angles.thumb.cmc`, `mcp` | Adjusts thumb cutout placement/angle (flagged as lower-accuracy in 2D due to out-of-plane opposition) |
| `wrist_extension_deg` | Default `15.0°` *(not yet measured by 21 hand landmarks)* | Sets the gentle functional neutral curve on the optional rigid PLA dorsal stay |

> **Why DIP angles are not primary drivers:** Because the sleeve terminates around the PIP joints with fingertips open, DIP flexion does not constrain the wrap geometry.

### B. Linear Sizing Parameters (Manual Tape Measure for v1)

| Fusion 360 Parameter | Unit | How to Measure (Flexible Tape Measure) |
|---|---|---|
| `forearm_circumference_mm` | `mm` | Around lower forearm ~80–100 mm below wrist crease |
| `wrist_circumference_mm` | `mm` | Snug around wrist bone (ulnar styloid) |
| `palm_circumference_mm` | `mm` | Around palm across MCP knuckles (index to pinky side) |
| `forearm_length_mm` | `mm` | Lower forearm cuff edge to wrist crease (typically `80–100 mm`) |
| `palm_length_mm` | `mm` | Wrist crease to MCP knuckle line |
| `pip_trim_offset_mm` | `mm` | MCP knuckle line to mid-finger PIP trim line |
| `wrap_gap_mm` | `mm` | Small adjustable gap along the strap closure edge (default `10–15 mm`) |

### C. Print & Material Parameters

| Fusion 360 Parameter | Recommended v1 Value | Notes |
|---|---|---|
| `tpu_wall_thickness_mm` | `2.2 mm` | Flexible, breathable wrap in TPU 95A (prints flat, 0 supports) |
| `pla_stay_thickness_mm` | `3.0 mm` | Optional slide-in dorsal forearm/wrist stabilizer |
| `stay_fit_clearance_mm` | `0.4 mm` | Slide-in tolerance between PLA stay and TPU keeper channel |
| `strap_slot_width_mm` | `20.0 mm` | Fits standard 20 mm soft Velcro / hook-and-loop straps |

---

## 4. 3D Printing Guidelines (Zero-Support Flat TPU + Optional PLA Stay)

- **TPU 95A Wrap Body:**
  - Orientation: **100% flat on the build plate** (zero supports, fast ~1.5–2 hr print).
  - Skin comfort: Place the **smooth build-plate side against the wearer's skin**.
  - Settings: `0.20 mm` layer height · `3` perimeters · `15–20%` gyroid infill · `25–35 mm/s` print speed.
- **PLA Dorsal Stay (Optional):**
  - Orientation: Print **on its side** so layer lines run continuously along the length of the forearm/wrist for maximum bending strength.
  - Settings: `0.20 mm` layer height · `3` walls · `20%` infill.
- **Fit Check:** Smooth any rim seams near the thumb web and PIP cuffs before extended wear.
