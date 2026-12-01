import sys, time
sys.path.insert(0, '.')
import cadquery as cq
from raahmitra_cad import *
t=time.time()
parts = build_all()
for n,p in parts.items():
    s = p.val()
    print(f"{n:15s} valid={s.isValid()} vol={s.Volume()/1000:.1f} cm3  bb={tuple(round(v,1) for v in (s.BoundingBox().xlen,s.BoundingBox().ylen,s.BoundingBox().zlen))}")
print("t",time.time()-t)
import pickle
for n,p in parts.items():
    cq.exporters.export(p, f"out/{n}.step")
