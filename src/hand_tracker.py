import math

def angle_2d(a, b, c):
    # 1. Subtract B from A, and B from C
    ba = (a[0]-b[0], a[1]-b[1])
    bc = (c[0]-b[0], c[1]-b[1])
    # 2. Dot product
    dot_product = (ba[0]*bc[0]) + (ba[1]*bc[1])
    # 3. Lengths using math.sqrt(...)
    len_ba= math.sqrt(ba[0]**2 + ba[1]**2 )
    len_bc= math.sqrt(bc[0]**2 + bc[1]**2 )
    # 4. Return math.degrees(math.acos(...))
    cos_ang = dot_product/(len_ba * len_bc)
    cos_ang = max(-1.0, min(1.0, cos_ang))
    deg = math.degrees(math.acos(cos_ang))
    return deg
print(f"{angle_2d((0, 0), (1, 0), (2, 0))} Degrees")


