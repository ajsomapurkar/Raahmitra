exec(open('render_v3_head.py').read())
short_tube = tube(22, 20, -45, 60)
names = ["handle_front", "handle_rear", "grip_left", "grip_right", "pod_shell", "pod_lid", "cap_A", "cap_B"]
hn = [actor(n) for n in names] + [actor("outer_tube", shape=short_tube, key="tube_short")]
# 1. handle exterior, 3/4 view
render(hn, f"{OUT}/v3_handle_jgrip.png", (420, 300, 230), (0, -20, 130), size=(1600, 1600), zoom=1.05, wcy=0.12,
       labels=[("Button A (thumb) - ask / describe", (0, GR + 2, 216), "R"),
               ("Button B (side) - battery / repeat / SOS", (GR + 2, 0, 200), "R"),
               ("J hook: hang on wrist, chair or table edge", (0, -2 * J_RC + 10, J_Z + J_RC + 8), "L"),
               ("Wrist-strap hole (hook tail)", (GR, -2 * J_RC, J_Z - J_TAIL + 4), "L"),
               ("Grip halves joined by 3 x M3 + neck bolt", (GR, -J_RC, J_Z + J_RC), "L"),
               ("LiDAR pod (20-60 deg)", (0, 52, 100), "R"),
               ("Clamp socket on 22 mm tube", (20, 0, -25), "R")],
       margin=(0.30, 0.30), title="Handle module v3: J grip", subtitle="Straight 32 mm hand section with buttons; hook curves to the rear")
# 2. side view (dimensions read)
render(hn, f"{OUT}/v3_side.png", (900, 0, 150), (0, -20, 120), size=(1400, 1600), zoom=1.15, parallel=True, wcy=0.05,
       labels=[("Hook top 288 mm above handle base", (0, -J_RC, J_Z + J_RC + GR), "L"),
               ("Hook opening 52 mm", (0, -J_RC, J_Z - 10), "L"),
               ("Hand section 32 mm dia, 92 mm long", (0, 0, 185), "R"),
               ("Pod (front)", (0, 54, 100), "R")],
       margin=(0.28, 0.28), title="Side view (front is right)", subtitle="Grip spans 117 mm front-to-back")
# 3. one half laid flat as printed (seam face down)
for nm, ang, lab in (("grip_right", -90, "grip_right: flat seam face on the bed; insert holes open at the bed side"),
                     ("grip_left", 90, "grip_left: flat seam face on the bed; screw counterbores face up")):
    h = parts[nm].rotate((0, 0, 0), (0, 1, 0), ang)
    bb = h.val().BoundingBox()
    h = h.translate((-(bb.xmin + bb.xmax) / 2, -(bb.ymin + bb.ymax) / 2, -bb.zmin))
    bb = h.val().BoundingBox()
    bed = box(-110, 110, -110, 110, -1.5, 0)
    ba = actor("bed", shape=bed, key="bed"); ba.GetProperty().SetColor(0.80, 0.83, 0.86)
    render([actor(nm, shape=h, key=nm + "_flat"), ba], f"{OUT}/v3_{nm}_on_bed.png", (-60, -260, 420), (0, 0, 0),
           size=(1500, 1200), zoom=1.15, wcy=0.0,
           labels=[(lab, (0, 0, bb.zmax), "L")], margin=(0.0, 0.0),
           title=f"{nm}.stl on a 220 x 220 mm bed", subtitle=f"Footprint {bb.xlen:.0f} x {bb.ylen:.0f} mm, height {bb.zlen:.0f} mm. One half per print; no supports")
