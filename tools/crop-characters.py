"""캐릭터 PNG의 투명 여백을 잘라 낸다.

같은 캐릭터의 평온·조급·광기 세 장은 **같은 상자**로 자른다(포즈가 바뀌어도
캐릭터 크기가 튀지 않게). 위·좌·우에는 12px 여유를 두고, 아래는 발끝에 딱 맞춘다.
"""
from pathlib import Path
from PIL import Image

PAD = 12
ROOT = Path(__file__).resolve().parent.parent / "assets" / "characters"
FAMILIES = {
    "mom": ("mom_calm", "mom_urgent", "mom_frenzy"),
    "professor": ("professor_calm", "professor_urgent", "professor_frenzy"),
    "boss": ("boss_calm", "boss_urgent", "boss_frenzy"),
    "coach": ("coach_calm", "coach_urgent", "coach_frenzy"),
    "roommate": ("roommate_calm", "roommate_urgent", "roommate_frenzy"),
    "ex": ("ex_calm", "ex_urgent", "ex_frenzy"),
}


def box(names):
    left = top = 10**9
    right = bottom = -1
    for name in names:
        b = Image.open(ROOT / f"{name}.png").convert("RGBA").getbbox()
        if not b:
            raise SystemExit(f"{name}: 내용이 비어 있음")
        left, top = min(left, b[0]), min(top, b[1])
        right, bottom = max(right, b[2]), max(bottom, b[3])
    return (
        max(0, left - PAD),
        max(0, top - PAD),
        min(768, right + PAD),
        min(768, bottom),
    )


for family, names in FAMILIES.items():
    crop = box(names)
    for name in names:
        im = Image.open(ROOT / f"{name}.png").convert("RGBA")
        out = im.crop(crop)
        # 원본과 같은 팔레트 PNG로 줄여 저장한다(번들 크기 3배 차이).
        out = out.quantize(colors=256, method=Image.FASTOCTREE)
        out.save(ROOT / f"{name}.png", optimize=True)
        print(f"{name:20s} {im.size} -> {out.size}  bbox={crop}")
