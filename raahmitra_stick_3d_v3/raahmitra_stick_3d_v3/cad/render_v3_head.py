import sys, os
sys.path.insert(0, '.')
import cadquery as cq
import vtk
from raahmitra_cad import *

OUT = "out_v3"
os.makedirs(OUT, exist_ok=True)
PITCH = 40
EXT = 300  # inner tube extension below collar (mm)

parts = build_all()
dm = dummies()

# ---------------------------------------------------------- export printable STL/STEP
for n, p in parts.items():
    cq.exporters.export(p, f"{OUT}/{n}.stl", tolerance=0.05, angularTolerance=0.15)
    cq.exporters.export(p, f"{OUT}/{n}.step")


def tube(od, idd, z0, length):
    return (cq.Workplane("XY").circle(od / 2).circle(idd / 2).extrude(length).translate((0, 0, z0)))


# ---------------------------------------------------------- assembly placement
COLLAR_Z = -668.0
inner_bottom = COLLAR_Z - EXT
asm = {}
asm["handle_front"] = parts["handle_front"]
asm["handle_rear"] = parts["handle_rear"]
asm["grip_left"] = parts["grip_left"]
asm["grip_right"] = parts["grip_right"]
asm["pod_shell"] = rot_pod(parts["pod_shell"], PITCH)
asm["pod_lid"] = rot_pod(parts["pod_lid"], PITCH)
asm["cap_A"] = parts["button_cap_A"].rotate((0, 0, 0), (1, 0, 0), -90).translate((0, GR, 216.0))
asm["cap_B"] = parts["button_cap_B"].rotate((0, 0, 0), (0, 1, 0), 90).translate((GR, 0, 200.0))
asm["outer_tube"] = tube(22, 20, -643, 640)
asm["collar"] = parts["height_collar"].translate((0, 0, COLLAR_Z))
asm["knob"] = parts["collar_knob"].rotate((0, 0, 0), (0, 1, 0), 90).translate((7.2, 19.5, COLLAR_Z + 12))
asm["inner_tube"] = tube(19, 17, inner_bottom, 580)
asm["stop_plug"] = parts["stop_plug"].translate((0, 0, inner_bottom + 580))
asm["tip"] = parts["tip_tpu"].translate((0, 0, inner_bottom - 11))
for n, s in dm.items():
    asm["dm_" + n] = rot_pod(s, PITCH) if n in POD_DUMMIES else s

C = {
    "print": (0.90, 0.88, 0.84), "gripR": (0.84, 0.82, 0.78), "pod": (0.95, 0.55, 0.15), "alu": (0.78, 0.80, 0.83),
    "tpu": (0.12, 0.12, 0.13), "board": (0.10, 0.45, 0.25), "cell": (0.20, 0.45, 0.85),
    "holder": (0.15, 0.15, 0.17), "chip": (0.75, 0.75, 0.78), "lidar": (0.20, 0.20, 0.22),
    "acrylic": (0.25, 0.10, 0.10), "led": (0.98, 0.95, 0.70), "red": (0.85, 0.20, 0.20),
    "motor": (0.65, 0.65, 0.68), "caps": (0.95, 0.55, 0.15),
    "tpblue": (0.16, 0.36, 0.78), "white": (0.95, 0.95, 0.92), "cellwrap": (0.20, 0.62, 0.45),
}
COLOR = {
    "handle_front": "print", "handle_rear": "print", "grip_left": "print", "grip_right": "gripR", "pod_shell": "pod", "pod_lid": "pod",
    "cap_A": "caps", "cap_B": "caps", "outer_tube": "alu", "inner_tube": "alu", "collar": "pod",
    "knob": "tpu", "stop_plug": "pod", "tip": "tpu",
    "dm_battery_holder": "holder", "dm_cells": "cell", "dm_ip5306": "red", "dm_switch": "tpu",
    "dm_perfboard": "board", "dm_esp32s3": "board", "dm_esp32_module": "chip", "dm_mpu6050": "cell",
    "dm_vib_motor": "motor", "dm_buzzer": "tpu", "dm_switch_A": "tpu", "dm_switch_B": "tpu",
    "dm_tf_luna": "lidar", "dm_acrylic": "acrylic", "dm_led_lens": "led", "dm_led_star": "chip",
    "dm_tp4056": "tpblue", "dm_tp_usbc": "chip", "dm_tp_chip": "tpu", "dm_mt3608": "tpblue", "dm_mt_coil": "tpu",
    "dm_mt_pot": "cell", "dm_headers": "tpu", "dm_esp_usbc": "chip", "dm_jst_pod": "white", "dm_jst_grip": "white",
    "dm_jst_pwr": "white", "dm_plug_pod": "white", "dm_plug_grip": "white", "dm_plug_pwr": "white", "dm_esp32s3": "tpu", "dm_battery_holder": "holder", "dm_cells": "cellwrap",
}

_cache = {}


def polydata(name, shape):
    if name in _cache:
        return _cache[name]
    fn = f"/tmp/r_{name}.stl"
    cq.exporters.export(shape, fn, tolerance=0.08, angularTolerance=0.2)
    rd = vtk.vtkSTLReader(); rd.SetFileName(fn); rd.Update()
    nm = vtk.vtkPolyDataNormals(); nm.SetInputConnection(rd.GetOutputPort())
    nm.SetFeatureAngle(35); nm.SplittingOn(); nm.Update()
    _cache[name] = nm.GetOutput()
    return _cache[name]


def actor(name, shape=None, offset=(0, 0, 0), opacity=1.0, key=None):
    pd = polydata(key or name, shape if shape is not None else asm[name])
    m = vtk.vtkPolyDataMapper(); m.SetInputData(pd)
    a = vtk.vtkActor(); a.SetMapper(m)
    col = C[COLOR.get(name, "print")]
    pr = a.GetProperty(); pr.SetColor(*col); pr.SetOpacity(opacity)
    pr.SetAmbient(0.25); pr.SetDiffuse(0.75); pr.SetSpecular(0.15); pr.SetSpecularPower(20)
    a.SetPosition(*offset)
    return a


def label(ren, text, world, disp_offset):
    cap = vtk.vtkCaptionActor2D()
    cap.SetCaption(text)
    cap.SetAttachmentPoint(*world)
    cap.BorderOff(); cap.LeaderOn(); cap.ThreeDimensionalLeaderOff()
    cap.GetCaptionTextProperty().SetFontSize(15)
    cap.GetCaptionTextProperty().SetColor(0.1, 0.1, 0.12)
    cap.GetCaptionTextProperty().BoldOff(); cap.GetCaptionTextProperty().ItalicOff()
    cap.GetCaptionTextProperty().ShadowOff()
    cap.GetCaptionTextProperty().SetJustificationToLeft()
    cap.GetCaptionTextProperty().SetFontFamilyToArial()
    cap.GetTextActor().SetTextScaleModeToNone()
    cap.SetPosition(*disp_offset)
    cap.SetWidth(0.32); cap.SetHeight(0.04)
    cap.GetProperty().SetColor(0.35, 0.35, 0.38)
    cap.SetLeaderGlyphSize(0.0)
    ren.AddActor2D(cap)


from PIL import Image, ImageDraw, ImageFont
FONT = "/usr/share/fonts/opentype/inter/Inter-Regular.otf"
FONTB = "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf"


def edges_actor(name, offset=(0, 0, 0), color=(0.35, 0.36, 0.40), shape=None, width=1.6):
    pd = polydata(name, shape if shape is not None else asm[name])
    fe = vtk.vtkFeatureEdges(); fe.SetInputData(pd)
    fe.BoundaryEdgesOn(); fe.FeatureEdgesOn(); fe.SetFeatureAngle(40)
    fe.ManifoldEdgesOff(); fe.NonManifoldEdgesOff(); fe.Update()
    m = vtk.vtkPolyDataMapper(); m.SetInputData(fe.GetOutput()); m.ScalarVisibilityOff()
    a = vtk.vtkActor(); a.SetMapper(m)
    a.GetProperty().SetColor(*color); a.GetProperty().SetLineWidth(width)
    a.SetPosition(*offset)
    return a


def render(actors, fn, cam_pos, focal, up=(0, 0, 1), size=(1400, 1400), zoom=1.0,
           labels=(), parallel=False, title=None, subtitle=None, frame_actors=None, margin=(0, 0), wcy=-0.04):
    rw = vtk.vtkRenderWindow(); rw.SetOffScreenRendering(1); rw.SetSize(*size)
    rw.SetMultiSamples(8)
    ren = vtk.vtkRenderer(); rw.AddRenderer(ren)
    ren.SetBackground(1, 1, 1)
    ren.SetUseDepthPeeling(1); ren.SetMaximumNumberOfPeels(40); ren.SetOcclusionRatio(0.0)
    # viewport leaves room for label columns
    ml, mr = margin
    for a in (frame_actors or actors):
        ren.AddActor(a)
    cam = ren.GetActiveCamera()
    cam.SetPosition(*cam_pos); cam.SetFocalPoint(*focal); cam.SetViewUp(*up)
    if parallel:
        cam.ParallelProjectionOn()
    ren.ResetCamera()
    cam.Zoom(zoom)
    u = (ml + 1.0 - mr) / 2.0
    cam.SetWindowCenter(-(2 * u - 1), wcy)
    if frame_actors:
        for a in actors:
            if a not in frame_actors:
                ren.AddActor(a)
    ren.ResetCameraClippingRange()
    lk = vtk.vtkLightKit(); lk.SetKeyLightIntensity(0.85); lk.AddLightsToRenderer(ren)
    rw.Render()
    pts = []
    for (t, w, side) in labels:
        c = vtk.vtkCoordinate(); c.SetCoordinateSystemToWorld(); c.SetValue(*w)
        x, y = c.GetComputedDisplayValue(ren)
        pts.append((t, x, size[1] - y, side))
    w2 = vtk.vtkWindowToImageFilter(); w2.SetInput(rw); w2.ReadFrontBufferOff(); w2.Update()
    pw = vtk.vtkPNGWriter(); pw.SetFileName(fn); pw.SetInputConnection(w2.GetOutputPort()); pw.Write()
    img = Image.open(fn).convert("RGB")
    d = ImageDraw.Draw(img)
    ft = ImageFont.truetype(FONT, 21); fb = ImageFont.truetype(FONTB, 30); fs = ImageFont.truetype(FONT, 20)
    if title:
        d.text((36, 26), title, font=fb, fill=(25, 25, 30))
    if subtitle:
        d.text((36, 66), subtitle, font=fs, fill=(95, 95, 100))
    for side in ("L", "R"):
        group = sorted([p for p in pts if p[3] == side], key=lambda p: p[2])
        if not group:
            continue
        top, bot = 120, size[1] - 40
        n = len(group)
        step = (bot - top) / max(n, 1)
        for i, (t, x, y, _) in enumerate(group):
            ly = top + step * (i + 0.5)
            ly = min(max(ly, y - 260), y + 260) if False else ly
            tw = d.textlength(t, font=ft)
            if side == "L":
                tx = 30; ex = 30 + tw + 10
            else:
                tx = size[0] - 30 - tw; ex = tx - 10
            d.line([(ex, ly), (x, y)], fill=(120, 120, 128), width=2)
            d.ellipse([x - 5, y - 5, x + 5, y + 5], fill=(230, 110, 20))
            d.text((tx, ly - 13), t, font=ft, fill=(30, 30, 35))
    img.save(fn)
    print("wrote", fn)


