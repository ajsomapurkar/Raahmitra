# Raah Mitra smart stick: 3D model v3 (J grip)

## What changed from v2
- **J-shaped grip.** A straight 32 mm hand section keeps Button A (thumb), Button B (side) and the vibration motor. A J hook curves to the rear above it, so the stick can hang on a wrist, chair back or table edge. The wrist-strap hole is in the hook tail.
- **The grip is now two halves:** `grip_left.stl` and `grip_right.stl`, split down the middle. Each half prints flat side down with no supports. They're held together by the neck bolt and 3 × M3 screws into heat-set inserts.
- **Neck bolt now runs side to side (X axis)**, so it clamps both grip halves. Use an M3 × 40 bolt and nut.
- **Pod shell fix:** the 3 lid-screw bosses were not joined to the walls in v2 and would have printed as loose pieces. They're now tied in with ribs. The bottom lid screw moved up (z 71 → 82) to clear the M4 hinge bolt. `pod_lid.stl` changed to match.
- Every other part is the same as v2.

## Print list
| File | Qty | Material | On the bed | Supports |
|---|---|---|---|---|
| grip_left.stl | 1 | PETG or ASA | Flat seam face down | None |
| grip_right.stl | 1 | PETG or ASA | Flat seam face down | None |
| handle_front.stl | 1 | PETG or ASA | Split face down | None |
| handle_rear.stl | 1 | PETG or ASA | Split face down | None |
| pod_shell.stl | 1 | PETG/ASA (orange) | Front face down | None |
| pod_lid.stl | 1 | PETG/ASA | Flat, lip down | None |
| height_collar.stl | 1 | PETG/ASA | Standing, wide bore up | None |
| collar_knob.stl | 1 | PETG/ASA | Flat, hex pocket down | None |
| stop_plug.stl | 1 | PETG | Flange down | None |
| tip_tpu.stl | 1 | TPU 95A | Open end up | None |
| button_cap_A / _B.stl | 1 each | PETG | Head down | None |

On a 220 × 220 mm bed, print **one grip half per job**: each needs 176 × 117 mm.

**Settings:** 0.2 mm layers, 0.4 mm nozzle, PETG 240 °C / bed 80 °C. Use 5 walls and 30% gyroid for every part except the grip halves; use **4 walls and 20% gyroid** for the grip halves to save weight.

**Material and time (estimates; your slicer gives the real numbers):** about 375 g PETG + 18 g TPU, roughly 28–32 hours in total.

## New hardware for the grip
- 3 × M3 heat-set inserts (5 mm long), pressed into grip_right from the flat face
- 3 × M3 × 16 socket head screws, through grip_left
- 1 × M3 × 40 + nut for the neck bolt (replaces the M3 × 35 cross-pin)
- Optional: a thin bead of glue on the seam before screwing

## Assembly (grip)
1. Press the 3 inserts into grip_right (soldering iron at about 220 °C).
2. Put the switches in their holes (A sits on the seam, B in the right half) and the vibration motor in the palm pocket. Run the 5-wire grip cable down the bore and out through the spigot.
3. Close the halves and fit the 3 M3 × 16 screws.
4. Push the spigot into the handle neck (the flat side lines up) and fit the M3 × 40 neck bolt.

## Key dimensions (mm)
- Grip tube: 32 diameter. Hand section 92 long (neck top to hook start).
- Hook: centre-line radius 42, inner opening 52, tail 30 long with a rounded end.
- Grip spans 117 front to back; hook top is 288 above the handle base.
- Stick length: 967–1447 from tip to hook top. The hand position is the same as v2.
