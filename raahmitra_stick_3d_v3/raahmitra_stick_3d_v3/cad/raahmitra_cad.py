"""
Raah Mitra smart stick - parametric 3D-printable model (CadQuery)  v3
v3: J-shaped crook grip, printed as two halves (grip_left / grip_right)
v2: 1 x 18650, TP4056 Type-C + MT3608 bay, no buzzer, no torch
Units: mm.  Z = stick axis (up).  +Y = front face (pod side).  +X = right.
Handle body bottom at z=0.  Shaft socket below z=0.

Printed parts (PETG/ASA unless noted):
  handle_front, handle_rear   - electronics body, split at Y=0; clamps the 22 mm tube and the grip spigot
  grip_left, grip_right       - J-crook grip in two halves split on the X=0 plane; print seam-face down, no supports
  pod_shell, pod_lid          - LiDAR + torch pod, pivots on M4 hinge, locked by M3 in arc slot
  height_collar, collar_knob  - telescopic height lock (22 mm outer tube / 19 mm inner tube)
  stop_plug                   - goes in top of inner tube; slides in outer tube, can't pass collar
  tip_tpu                     - TPU ground tip for the 19 mm tube
  button_cap_A, button_cap_B  - tactile caps (A = dot, B = ridges)
"""
import math
import cadquery as cq

# ------------------------------------------------------------------ parameters
W, D, HB = 54.0, 48.0, 124.0      # electronics body outer (X, Y, Z)
WALL = 2.4
GR = 16.0                         # grip tube outer radius (32 mm)
G_BORE = 11.0                     # wire bore radius in the straight hand section
G_BORE_TOP = 222.0
J_Z = 230.0                       # straight hand section ends / hook starts
J_RC = 42.0                       # hook centre-line radius (inner opening 52 mm)
J_TAIL = 30.0                     # hook tail length (down from the arc end)
SOCK_H = 45.0                     # socket below body
TUBE_OUT = 22.0                   # outer aluminium tube OD (1 mm wall)
TUBE_IN = 19.0                    # inner aluminium tube OD (1 mm wall)
SOCK_BORE = 21.9 / 2              # slightly under 22 -> halves clamp the tube

HINGE = (33.0, 72.0)              # pod hinge axis (y, z), axis along X
SLOT_R = 12.0                     # lock-screw arc radius
PITCH_MIN, PITCH_MAX = 20, 60     # pod pitch range (deg, beam tipped down vs shaft normal)

POD_X = 21.5                      # pod half width (43 mm)
POD_Y0, POD_Y1 = 28.0, 54.0
POD_Z0, POD_Z1 = 66.0, 120.0

LUG_X0, LUG_X1 = 22.5, 27.0       # hinge lugs (each side)

# ---- v2 electronics bay (TP4056 Type-C + MT3608, 1 x 18650)
BAY_FLOOR = 4.0                   # top of the floor ledge
TP_X0, TP_X1 = -17.8, -0.3        # TP4056 Type-C board 28 x 17.5, USB-C at the rear wall
TP_LEN = 28.0
USB_Z = BAY_FLOOR + 1.6 + 1.6     # USB-C centre height
MT_X0, MT_X1 = 0.7, 17.7          # MT3608 board 36 x 17
MT_LEN = 36.0


def cyl(r, h, pnt, d):
    return cq.Workplane("XY").add(cq.Solid.makeCylinder(r, h, cq.Vector(*pnt), cq.Vector(*d)))


def cyl_x(r, y, z, x0=-40, length=80):
    return cyl(r, length, (x0, y, z), (1, 0, 0))


def cyl_y(r, x, z, y0, length):
    return cyl(r, length, (x, y0, z), (0, 1, 0))


def box(x0, x1, y0, y1, z0, z1):
    return (cq.Workplane("XY")
            .box(x1 - x0, y1 - y0, z1 - z0, centered=False)
            .translate((x0, y0, z0)))


def hexprism(af, depth, center, axis="Y"):
    """Hex nut trap, across-flats af."""
    r = af / math.sqrt(3)
    if axis == "Y":
        wp = cq.Workplane("XZ").polygon(6, 2 * r).extrude(-depth)
    else:
        wp = cq.Workplane("YZ").polygon(6, 2 * r).extrude(depth)
    return wp.translate(center)


# ================================================================== HANDLE
NECK_TOP = 138.0                  # body neck top; grip spigot goes in from here
SPIG_R = 11.4                     # grip spigot radius
SPIG_Z0 = 112.0


def spigot_profile(r, z0, h, flat=1.6):
    """D-shaped cylinder (flat on -X side) so the grip can't rotate."""
    c = cyl(r, h, (0, 0, z0), (0, 0, 1))
    return c.cut(box(-r - 1, -r + flat, -r - 1, r + 1, z0 - 1, z0 + h + 1))


def build_body():
    body = (cq.Workplane("XY").box(W, D, HB, centered=(True, True, False))
            .edges("|Z").fillet(10).edges("<Z").fillet(3))
    neck = cq.Workplane("XY").add(cq.Solid.makeCone(23.0, GR + 0.6, NECK_TOP - (HB - 12), cq.Vector(0, 0, HB - 12)))
    socket = (box(-20, 20, -17, 17, -SOCK_H, 4).edges("|Z").fillet(8))
    lugs = (box(LUG_X0, LUG_X1, 20, 48, 56, 84).edges("|X").fillet(6)
            .union(box(-LUG_X1, -LUG_X0, 20, 48, 56, 84).edges("|X").fillet(6)))
    h = body.union(neck).union(socket).union(lugs)

    cav = (box(-W / 2 + WALL, W / 2 - WALL, -D / 2 + WALL, D / 2 - WALL, WALL, HB - WALL)
           .edges("|Z").fillet(4.0))
    sock_bore = cyl(SOCK_BORE, SOCK_H - 3, (0, 0, -SOCK_H), (0, 0, 1))
    spig_bore = spigot_profile(SPIG_R + 0.15, SPIG_Z0 - 2, NECK_TOP - SPIG_Z0 + 4)
    h = h.cut(cav).cut(sock_bore).cut(spig_bore)

    bosses = None
    for x in (-21.5, 21.5):
        for z in (8.0, 116.0):
            b = cyl_y(3.6, x, z, -D / 2 + WALL - 0.5, D - 2 * WALL + 1)
            bosses = b if bosses is None else bosses.union(b)
    for x in (-14.5, 14.5):
        for z in (38.0, 112.0):
            bosses = bosses.union(cyl_y(3.0, x, z, D / 2 - WALL - 4.0, 4.5))
    # 1-cell 18650 holder cradle (rear half)
    for z in (33.5, 113.5):
        bosses = bosses.union(box(-12.0, 12.0, -D / 2 + WALL - 0.5, -D / 2 + WALL + 6, z - 1.0, z + 1.0))
    for x in (-12.2, 12.2):
        bosses = bosses.union(box(x - 1.0, x + 1.0, -D / 2 + WALL - 0.5, -D / 2 + WALL + 5, 40.0, 106.0))
    # floor ledge for TP4056 (left) and MT3608 (right)
    bosses = bosses.union(box(-18.0, 18.0, -D / 2 + WALL - 0.5, 19.0, WALL - 0.5, BAY_FLOOR))
    # divider rib between the two boards
    bosses = bosses.union(box(-0.25, 0.25, -12.0, 4.0, BAY_FLOOR, BAY_FLOOR + 4.0))
    h = h.union(bosses)
    # keep the spigot bore clear of bosses
    h = h.cut(spigot_profile(SPIG_R + 0.15, SPIG_Z0 - 2, NECK_TOP - SPIG_Z0 + 4))

    cuts = []
    for x in (-21.5, 21.5):
        for z in (8.0, 116.0):
            cuts.append(cyl_y(1.7, x, z, -40, 80))
            cuts.append(cyl_y(3.1, x, z, -D / 2 - 1, 4.0))
            cuts.append(cyl_y(2.05, x, z, 0, 6.0))
    for x in (-14.5, 14.5):
        for z in (38.0, 112.0):
            cuts.append(cyl_y(1.25, x, z, D / 2 - WALL - 4.5, 4.5))
    for x in (-15.0, 15.0):
        for z in (-12.0, -33.0):
            cuts.append(cyl_y(1.7, x, z, -20, 40))
            cuts.append(cyl_y(3.1, x, z, 17 - 3.0, 4.0))
            cuts.append(hexprism(5.7, 6.2, (x, -20.0, z), "Y"))
    cuts.append(cyl_x(1.7, 0, -22.0))
    # neck cross-bolt through body neck and both grip halves (X axis, M3 x 40): also clamps the halves
    cuts.append(cyl_x(1.7, 0, 129.0, -30, 60))
    cuts.append(cyl_x(3.1, 0, 129.0, 15.0, 10))
    cuts.append(hexprism(5.7, 8.2, (-25.0, 0, 129.0), "X"))
    cuts.append(cyl_y(5.0, 0, 100.0, D / 2 - WALL - 1, WALL + 2))
    cuts.append(cyl_x(2.2, HINGE[0], HINGE[1]))
    for a in range(PITCH_MIN, PITCH_MAX + 1):
        ar = math.radians(a)
        cuts.append(cyl_x(1.7, HINGE[0] + SLOT_R * math.cos(ar), HINGE[1] - SLOT_R * math.sin(ar)))
    # rear wall: TP4056 USB-C port and slide switch
    cuts.append(box(TP_X0 + 3.95, TP_X1 - 3.95, -D / 2 - 1, -D / 2 + WALL + 1, USB_Z - 2.1, USB_Z + 2.1).edges("|Y").fillet(1.5))
    cuts.append(box(-3.2, 3.2, -D / 2 - 1, -D / 2 + WALL + 1, 20.4, 23.6))       # switch actuator
    cuts.append(cyl_y(1.1, -7.5, 22.0, -D / 2 - 1, WALL + 2))                       # switch screw
    cuts.append(cyl_y(1.1, 7.5, 22.0, -D / 2 - 1, WALL + 2))
    for c in cuts:
        h = h.cut(c)
    return h


J_JOINTS = [(0.0, 234.0), (-J_RC, J_Z + J_RC), (-2 * J_RC, J_Z - 4.0)]   # (y, z) of M3 joint screws


def build_grip_solid():
    path = (cq.Workplane("YZ").moveTo(0, NECK_TOP).lineTo(0, J_Z)
            .threePointArc((-J_RC, J_Z + J_RC), (-2 * J_RC, J_Z))
            .lineTo(-2 * J_RC, J_Z - J_TAIL))
    g = cq.Workplane("XY").workplane(offset=NECK_TOP).circle(GR).sweep(path, transition="round")
    g = g.union(cq.Workplane("XY").add(cq.Solid.makeSphere(GR, cq.Vector(0, -2 * J_RC, J_Z - J_TAIL), angleDegrees1=-90, angleDegrees2=90)))
    for zr in (150, 166, 182):                                            # finger ridges
        g = g.union(cq.Workplane("XY").add(cq.Solid.makeTorus(GR, 1.2, cq.Vector(0, 0, zr))))
    g = g.union(spigot_profile(SPIG_R, SPIG_Z0, NECK_TOP - SPIG_Z0 + 1))
    g = g.cut(cyl(8.0, NECK_TOP - SPIG_Z0 + 2, (0, 0, SPIG_Z0 - 1), (0, 0, 1)))      # wire passage
    g = g.cut(cyl(G_BORE, G_BORE_TOP - (NECK_TOP + 2), (0, 0, NECK_TOP + 2), (0, 0, 1)))
    g = g.cut(cq.Workplane("XY").add(cq.Solid.makeCone(8.0, G_BORE, 4.0, cq.Vector(0, 0, NECK_TOP - 2))))
    cuts = [
        cyl_x(1.7, 0, 129.0, -30, 60),                                    # neck cross-bolt
        cyl_y(4.0, 0, 216.0, 8, 12),                                      # button A (front, thumb)
        cyl(4.0, 12, (8, 0, 200.0), (1, 0, 0)),                           # button B (right side)
        cyl_y(5.25, 0, 175.0, -(GR - 1.4), GR - 1.4 - G_BORE + 0.5),      # vibration motor pocket (palm side)
        cyl_x(2.75, -2 * J_RC, J_Z - J_TAIL + 4.0),                       # wrist-strap hole in the hook tail
    ]
    for c in cuts:
        g = g.cut(c)
    return g


def build_grip():
    g = build_grip_solid()
    left = g.intersect(box(-40, 0, -150, 60, 90, 320))
    right = g.intersect(box(0, 40, -150, 60, 90, 320))
    for (y, z) in J_JOINTS:
        left = left.cut(cyl_x(1.7, y, z, -30, 30)).cut(cyl_x(3.1, y, z, -30, 30 - GR + 3.2))   # M3 clearance + head counterbore
        right = right.cut(cyl_x(2.05, y, z, -1, 6.5))                                         # M3 heat-set insert
    return left, right


# ================================================================== POD (frame at pitch 0)
LID_SCREWS = ((-16.0, 115.0), (16.0, 115.0), (0.0, 82.0))   # v3: bottom screw moved clear of the M4 hinge bolt


def build_pod():
    shell = (box(-POD_X, POD_X, POD_Y0, POD_Y1, POD_Z0, POD_Z1).edges().fillet(4))
    cav = box(-POD_X + 2, POD_X - 2, POD_Y0 - 1, POD_Y1 - 3.5, POD_Z0 + 2, POD_Z1 - 2)
    shell = shell.cut(cav)
    # features inside
    adds = []
    # hinge bosses
    for s in (-1, 1):
        x0 = POD_X - 6.5 if s > 0 else -POD_X
        adds.append(cyl(4.6, 6.5, (x0, HINGE[0], HINGE[1]), (1, 0, 0)))
        adds.append(cyl(3.6, 6.0, ((POD_X - 6.0) if s > 0 else -POD_X, HINGE[0] + SLOT_R, HINGE[1]), (1, 0, 0)))
    # TF-Luna shelf + top stop (sensor 35 x 21.25 x 12.5 behind window)
    lz0 = 103.0 - 21.25 / 2
    adds.append(box(-POD_X + 1.5, POD_X - 1.5, POD_Y1 - 3.5 - 13.0, POD_Y1 - 3.5, lz0 - 3.0, lz0))
    adds.append(box(-POD_X + 1.5, -17.6, POD_Y1 - 3.5 - 13.0, POD_Y1 - 3.5, lz0, lz0 + 21.6))
    adds.append(box(17.6, POD_X - 1.5, POD_Y1 - 3.5 - 13.0, POD_Y1 - 3.5, lz0, lz0 + 21.6))
    # lid screw bosses
    for (x, z) in LID_SCREWS:
        adds.append(cyl_y(3.0, x, z, POD_Y0 + 2.0, 5.0))
    # v3: ribs tie the lid-screw bosses into the walls (they floated free in v2)
    for x in (-16.0, 16.0):
        adds.append(box(x - 3.0, x + 3.0, POD_Y0 + 2.0, POD_Y0 + 7.0, 115.0, POD_Z1 - 1.0))
    adds.append(box(-3.0, 3.0, POD_Y0 + 2.0, POD_Y1 - 3.5 - 12.0, 82.0, 103.0 - 21.25 / 2))
    for a in adds:
        shell = shell.union(a)
    cuts = [
        box(-17.0, 17.0, POD_Y1 - 4, POD_Y1 + 1, 103 - 10, 103 + 10),              # LiDAR window
        box(-20.0, 20.0, POD_Y1 - 3.6, POD_Y1 - 2.0, 103 - 13, 103 + 13),          # 2 mm IR-acrylic recess
        cyl_x(2.2, HINGE[0], HINGE[1]),                                             # M4 hinge
    ]
    for s in (-1, 1):
        x0 = POD_X - 5.5 if s > 0 else -POD_X - 0.1
        cuts.append(cyl(2.05, 5.6, (x0, HINGE[0] + SLOT_R, HINGE[1]), (1, 0, 0)))  # M3 insert
    for (x, z) in LID_SCREWS:
        cuts.append(cyl_y(1.25, x, z, POD_Y0 + 2.0, 5.0))
    for c in cuts:
        shell = shell.cut(c)

    lid = box(-POD_X + 2.15, POD_X - 2.15, POD_Y0, POD_Y0 + 2.0, POD_Z0 + 2.15, POD_Z1 - 2.15)
    lid = lid.union(box(-POD_X + 0.5, POD_X - 0.5, POD_Y0 - 1.2, POD_Y0, POD_Z0 + 0.5, POD_Z1 - 0.5)
                    .edges("|Y").fillet(3.5))
    for (x, z) in LID_SCREWS:
        lid = lid.cut(cyl_y(1.5, x, z, POD_Y0 - 2, 5)).cut(cyl_y(2.7, x, z, POD_Y0 - 2, 1.6))
    lid = lid.cut(cyl_y(4.0, 0, 100.0, POD_Y0 - 2, 5))           # cable exit
    # clearance notch for hinge bosses
    for s in (-1, 1):
        lid = lid.cut(cyl(5.2, 9, ((POD_X - 7.5) if s > 0 else -POD_X - 1.5, HINGE[0], HINGE[1]), (1, 0, 0)))
    return shell, lid


# ================================================================== HEIGHT SYSTEM
def build_collar():
    H = 50.0
    c = cq.Workplane("XY").circle(17.0).extrude(H)
    ears = box(-7, 7, 12, 26, 0, 24).edges("|Z").fillet(2)
    c = c.union(ears)
    c = c.faces(">Z").edges().fillet(2)
    c = c.cut(cyl(TUBE_OUT / 2 + 0.15, 26, (0, 0, 25.0), (0, 0, 1)))      # outer tube socket
    c = c.cut(cyl(TUBE_IN / 2 + 0.2, H + 2, (0, 0, -1), (0, 0, 1)))       # inner tube bore
    c = c.cut(box(-1.0, 1.0, 0, 30, -1, 24.0))                              # clamp slit
    c = c.cut(cyl_x(2.75, 19.5, 12.0))                                       # M5 bolt
    c = c.cut(hexprism(8.1, 6.5, (-10.0, 19.5, 12.0), axis="X"))            # M5 nut trap (left ear)
    c = c.cut(cyl_x(1.7, 0, 38.0))                                           # pin through outer tube
    return c


def build_knob():
    k = cq.Workplane("XY").circle(9.0).extrude(10)
    wings = box(-17, 17, -4, 4, 0, 10).edges("|Z").fillet(3.5)
    k = k.union(wings).edges(">Z").fillet(1.5)
    k = k.cut(cq.Workplane("XY").polygon(6, 8.1 / math.cos(math.pi / 6)).extrude(4.2))   # M5 head
    k = k.cut(cyl(2.75, 12, (0, 0, -1), (0, 0, 1)))
    return k


def build_stop_plug():
    p = cq.Workplane("XY").circle(19.8 / 2).extrude(5)                       # rides in outer tube (ID 20)
    p = p.union(cq.Workplane("XY").circle(16.9 / 2).extrude(-18))            # into inner tube (ID 17)
    p = p.cut(cyl(3.0, 30, (0, 0, -20), (0, 0, 1)))
    p = p.edges(">Z").chamfer(0.8)
    return p


def build_tip():
    t = cq.Workplane("XY").circle(14.0).extrude(42).edges("<Z").fillet(10)
    t = t.cut(cyl(TUBE_IN / 2 + 0.1, 32, (0, 0, 11), (0, 0, 1)))
    for z in (14, 20, 26, 32):
        t = t.cut(cq.Workplane("XY").add(cq.Solid.makeTorus(14.0, 0.9, cq.Vector(0, 0, z))))
    return t


def build_caps():
    def cap():
        c = cq.Workplane("XY").circle(5.6).extrude(2.6).edges(">Z").fillet(1.0)
        c = c.union(cq.Workplane("XY").circle(3.6).extrude(-6.0))
        return c
    a = cap().union(cq.Workplane("XY").add(cq.Solid.makeSphere(1.4, cq.Vector(0, 0, 2.6))))
    b = cap()
    for dx in (-2.4, 0, 2.4):
        b = b.union(box(dx - 0.5, dx + 0.5, -3.5, 3.5, 2.0, 3.4))
    return a, b


# ================================================================== DUMMY COMPONENTS (for checks/renders)
def dummies():
    d = {}
    ri = -D / 2 + WALL                     # rear inner wall
    # 1 x 18650 in a single holder (rear half)
    d["battery_holder"] = box(-10.5, 10.5, ri + 0.2, ri + 20.2, 35.0, 112.0)
    d["cells"] = cyl(9.1, 65, (0, ri + 10.2, 41.0), (0, 0, 1))
    # TP4056 Type-C (28 x 17.5) on the floor ledge, USB-C through the rear wall
    d["tp4056"] = box(TP_X0, TP_X1, ri, ri + TP_LEN, BAY_FLOOR, BAY_FLOOR + 1.6)
    cx = (TP_X0 + TP_X1) / 2
    d["tp_usbc"] = box(cx - 4.5, cx + 4.5, ri - 0.8, ri + 6.7, BAY_FLOOR + 1.6, BAY_FLOOR + 4.8)
    d["tp_chip"] = box(cx - 2.5, cx + 2.5, ri + 12, ri + 17, BAY_FLOOR + 1.6, BAY_FLOOR + 3.0)
    # MT3608 (36 x 17) on the floor ledge
    d["mt3608"] = box(MT_X0, MT_X1, -MT_LEN / 2, MT_LEN / 2, BAY_FLOOR, BAY_FLOOR + 1.6)
    d["mt_coil"] = box(MT_X0 + 5, MT_X0 + 12, -8, -1, BAY_FLOOR + 1.6, BAY_FLOOR + 5.6)
    d["mt_pot"] = box(MT_X0 + 7, MT_X0 + 16, 4, 13, BAY_FLOOR + 1.6, BAY_FLOOR + 6.5)
    # slide switch behind the rear wall
    d["switch"] = box(-6.0, 6.0, ri + 0.1, ri + 5.5, 19.5, 24.5)
    # perfboard (front half) + ESP32-S3 N16R8 board on female headers + MPU6050
    py = D / 2 - WALL - 4.0                # perfboard back face
    d["perfboard"] = box(-17.5, 17.5, py - 1.6, py, 35.0, 115.0)
    hy0 = py - 1.6 - 8.5                   # female header top
    d["headers"] = box(-14.0, -11.4, hy0, py - 1.6, 48.5, 104.5).union(box(11.4, 14.0, hy0, py - 1.6, 48.5, 104.5))
    d["esp32s3"] = box(-14.5, 14.5, hy0 - 1.6, hy0, 48.5, 106.5)
    d["esp32_module"] = box(-9.0, 9.0, hy0 - 1.6 - 3.2, hy0 - 1.6, 85.5, 111.0)
    d["esp_usbc"] = box(-13.0, -4.0, hy0 - 1.6 - 3.2, hy0 - 1.6, 47.7, 55.0).union(box(4.0, 13.0, hy0 - 1.6 - 3.2, hy0 - 1.6, 47.7, 55.0))
    d["mpu6050"] = box(-8.0, 8.0, py - 1.6 - 4.2, py - 1.6 - 2.6, 58.0, 79.0)
    # JST-XH sockets on the perfboard bottom strip: pod 4-pin, grip 5-pin, power 2-pin
    d["jst_pod"] = box(-17.0, -5.5, py - 1.6 - 7.0, py - 1.6, 36.5, 42.5)
    d["jst_grip"] = box(-4.5, 9.0, py - 1.6 - 7.0, py - 1.6, 36.5, 42.5)
    d["jst_pwr"] = box(9.5, 17.0, py - 1.6 - 7.0, py - 1.6, 36.5, 42.5)        # 3-pin: 5V, GND, BATT sense
    # mated plugs
    d["plug_pod"] = box(-16.8, -5.7, py - 1.6 - 13.5, py - 1.6 - 7.0, 37.0, 42.0)
    d["plug_grip"] = box(-4.3, 8.8, py - 1.6 - 13.5, py - 1.6 - 7.0, 37.0, 42.0)
    d["plug_pwr"] = box(9.7, 16.8, py - 1.6 - 13.5, py - 1.6 - 7.0, 37.0, 42.0)
    # grip parts
    d["vib_motor"] = cyl(5.0, 2.7, (0, -G_BORE - 2.3, 175.0), (0, 1, 0))
    d["switch_A"] = box(-6, 6, 4.5, 8.5, 210, 222)
    d["switch_B"] = box(4.5, 8.5, -6, 6, 194, 206)
    # pod parts (pitch-0 frame)
    lz0 = 103.0 - 21.25 / 2
    d["tf_luna"] = box(-17.5, 17.5, POD_Y1 - 3.6 - 12.5, POD_Y1 - 3.6, lz0, lz0 + 21.25)
    d["acrylic"] = box(-19.8, 19.8, POD_Y1 - 3.6, POD_Y1 - 2.0, 103 - 12.8, 103 + 12.8)
    return d


POD_DUMMIES = {"tf_luna", "acrylic"}


def rot_pod(shape, pitch_deg):
    """Tip the pod beam down by pitch_deg about the hinge axis."""
    return shape.rotate((0, HINGE[0], HINGE[1]), (1, HINGE[0], HINGE[1]), -pitch_deg)


def build_all():
    body = build_body()
    front = body.intersect(box(-60, 60, 0, 80, -60, 270))
    rear = body.intersect(box(-60, 60, -80, 0, -60, 270))
    pod, lid = build_pod()
    cap_a, cap_b = build_caps()
    gl, gr = build_grip()
    return {
        "handle_front": front, "handle_rear": rear, "grip_left": gl, "grip_right": gr,
        "pod_shell": pod, "pod_lid": lid,
        "height_collar": build_collar(), "collar_knob": build_knob(),
        "stop_plug": build_stop_plug(), "tip_tpu": build_tip(),
        "button_cap_A": cap_a, "button_cap_B": cap_b,
    }
