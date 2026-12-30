# Grip Sense — Fusion 360 CAD & Printing Specification (v1)

## 1. Physical Aid Concept: Fingerless Forearm-to-PIP Ergonomic Sleeve (Option B)

Instead of a rigid full-hand cast or closed fingertip caps, the Grip Sense v1 aid is a **fingerless, goalkeeper-glove-style ergonomic sleeve** modeled as an **open-back 3D-lofted C-shell** with an optional **snap-in rigid dorsal stay**:

- **Coverage:** Runs from the **lower forearm** (~80–100 mm proximal to the wrist), across the **wrist** and **palm**, up to the **mid-fingers (around the PIP joints)**.
- **Open Fingertips:** All fingertips (distal to the PIP joints) are completely open for tactile sensation, typing, breathability, and natural everyday gripping.
- **Open-Back C-Shell Architecture:** Rather than a fully closed tube (which is painful to pull over swollen arthritic MCP/PIP knuckles and hard to print without internal supports), the sleeve leaves an open seam along the ulnar/dorsal edge and secures comfortably with 2–3 soft Velcro/elastic straps.
- **Multi-Material / TPU-First Build (No Dual Extruder Needed):**
  1. **Main Sleeve Body — Flexible TPU (95A recommended):** Provides soft, compliant support across the forearm, wrist, palm arch, and proximal finger cuffs.
  2. **Optional Dorsal Wrist/Forearm Stay — Rigid PLA:** A separate lightweight spline that snaps/slides into retaining loops on the back of the forearm and wrist when extra wrist stability is needed.

---

## 2. Fusion 360 Parametric Modeling Workflow (4-Plane Loft)

Using **4 parallel/angled Offset Construction Planes** keeps the parametric loft stable and prevents self-intersecting surfaces when User Parameters update:

1. **Plane 1 — Lower Forearm (`Z = 0`):** Open C-shaped cross-section ellipse driven by `forearm_circumference_mm` and `open_seam_gap_mm`.
2. **Plane 2 — Wrist (`Z = forearm_length_mm`):** Narrower C-section driven by `wrist_circumference_mm`, tilted by `wrist_extension_deg` (default `15°` functional neutral).
3. **Plane 3 — Palm / MCP Knuckles (`Z = forearm_length_mm + palm_length_mm`):** Wider ergonomic arch driven by `palm_width_mm` and palm curvature derived from measured **MCP angles** (`grip_data.json`), with a smooth side cutout for the **thumb** (CMC/MCP clearance).
4. **Plane 4 — Mid-Finger PIP Trim (`Z = total_sleeve_length_mm`):** Terminates just before/at the **PIP joints** (trimming off DIP and fingertips), with finger opening clearance driven by measured **MCP & PIP flexion angles** and `finger_cuff_clearance_mm`.
5. **Shell & Features:**
   - **Loft** the 4 open-C profiles (Surface Loft → **Thicken** outward by `tpu_wall_thickness_mm`, e.g., `2.4 mm`) so the inner skin-contact surface stays smooth.
   - Add **rounded fillets** (`>= 1.2 mm`) on every rim (especially PIP finger openings, thumb cutout, and forearm cuff) to eliminate skin chafing.
   - Add **strap slots** (`20 mm × 3.5 mm`) along the open seam edge and **breathability cutouts** over non-load-bearing palm/forearm zones.
   - Model the **PLA Dorsal Stay** as a separate component offset `0.4 mm` from the dorsal forearm-to-wrist surface (`pla_stay_thickness_mm = 3.0 mm`), held by two TPU keeper loops.

---

## 3. Parameter Mapping (`grip_data.json` → Fusion 360 User Parameters)

Measured **joint angles** are kept strictly separate from **linear sizing dimensions** until a calibrated camera-to-millimeter sizing method is validated.

### A. Angle-Driven Parameters (from `grip_data.json`)

| Fusion 360 Parameter | Source in `grip_data.json` | Role in Sleeve Geometry |
|---|---|---|
| `mcp_flexion_target_deg` | `measured_angles.fingers.*.mcp` | Sets the resting palm-to-finger arch curvature across the MCP line |
| `pip_relief_angle_deg` | `measured_angles.fingers.*.pip` | Shapes the mid-finger cuff flare/opening near the PIP joints so stiff joints aren't pinched |
| `thumb_clearance_deg` | `measured_angles.thumb.cmc`, `mcp` | Adjusts thumb cutout angle (flagged as lower-accuracy in 2D due to out-of-plane opposition) |
| `wrist_extension_deg` | Default `15.0°` *(not yet measured by 21 hand landmarks)* | Sets neutral functional wrist extension along the forearm-to-palm loft |

> **Why DIP angles are not primary drivers:** Because the sleeve terminates at the mid-fingers (around the PIP joints) with open fingertips, DIP flexion does not constrain the shell geometry.

### B. Linear Sizing Parameters (Manual Tape Measure for v1)

| Fusion 360 Parameter | Unit | How to Measure (Flexible Tape Measure) |
|---|---|---|
| `forearm_circumference_mm` | `mm` | Around lower forearm ~80–100 mm below wrist crease |
| `wrist_circumference_mm` | `mm` | Snug around wrist bone (ulnar styloid) |
| `palm_width_mm` | `mm` | Across MCP knuckles (index to pinky side) |
| `forearm_length_mm` | `mm` | Lower forearm cuff edge to wrist crease (typically `80–100 mm`) |
| `palm_length_mm` | `mm` | Wrist crease to MCP knuckle line |
| `pip_trim_offset_mm` | `mm` | MCP knuckle line to mid-finger PIP trim line |
| `open_seam_gap_mm` | `mm` | Opening width along ulnar/dorsal edge for easy donning (default `15–20 mm`) |

### C. Print & Material Parameters

| Fusion 360 Parameter | Recommended v1 Value | Notes |
|---|---|---|
| `tpu_wall_thickness_mm` | `2.4 mm` | Flexible yet supportive in TPU 95A (2–3 perimeters) |
| `pla_stay_thickness_mm` | `3.0 mm` | Optional snap-in dorsal forearm/wrist stabilizer |
| `stay_fit_clearance_mm` | `0.4 mm` | Slide-in tolerance between PLA stay and TPU keeper loops |
| `strap_slot_width_mm` | `20.0 mm` | Fits standard 20 mm soft Velcro / hook-and-loop straps |

---

## 4. 3D Printing Guidelines (TPU-First + Optional PLA Stay)

- **TPU 95A Sleeve:** Print upright on the flat **lower forearm rim** with a `5–8 mm` brim for bed adhesion. Because the C-shell is open-backed and terminates at the PIP line (no closed finger domes), internal supports are minimized or eliminated.
  - Layer height: `0.20 mm` · Perimeters: `3` · Infill: `15–20%` gyroid · Print speed: slow/steady (`25–35 mm/s`) for clean TPU extrusion.
- **PLA Dorsal Stay (Optional):** Print flat on its side (`0.20 mm` layer height, `3` walls, `20%` infill) so layer lines run along the length of the wrist for maximum bending strength.
- **Skin Comfort:** Deburr all edges and verify zero sharp seams near the thumb web and PIP openings before extended wear.
