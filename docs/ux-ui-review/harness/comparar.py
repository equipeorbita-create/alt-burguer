# Junta "antes" e "depois" lado a lado. Uso: python3 comparar.py <screenshots> <saida>
import sys, os
from PIL import Image
d, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
for vp in ("desktop", "mobile"):
    for f in sorted(os.listdir(f"{d}/depois/{vp}")):
        a, b = f"{d}/antes/{vp}/{f}", f"{d}/depois/{vp}/{f}"
        if not os.path.exists(a): continue
        A, B = Image.open(a).convert("RGB"), Image.open(b).convert("RGB"); g = 24
        im = Image.new("RGB", (A.width + B.width + g, max(A.height, B.height)), (136, 136, 136))
        im.paste(A, (0, 0)); im.paste(B, (A.width + g, 0)); im.save(f"{out}/{f[:-4]}-{vp}.png", optimize=True)
print(len(os.listdir(out)))
