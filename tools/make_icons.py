"""生成灶边 PWA 图标（Pillow）。运行：python tools/make_icons.py"""

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "icons"
OUT.mkdir(exist_ok=True)

BG = (31, 77, 60)
BG_LIGHT = (43, 96, 78)
CREAM = (255, 248, 236)
CREAM_DARK = (234, 219, 199)
ORANGE = (233, 120, 74)
ORANGE_LIGHT = (248, 164, 122)
AMBER = (242, 181, 107)


def bezier(p0, p1, p2, p3, steps=40):
    points = []
    for i in range(steps + 1):
        t = i / steps
        u = 1 - t
        x = u**3 * p0[0] + 3 * u**2 * t * p1[0] + 3 * u * t**2 * p2[0] + t**3 * p3[0]
        y = u**3 * p0[1] + 3 * u**2 * t * p1[1] + 3 * u * t**2 * p2[1] + t**3 * p3[1]
        points.append((x, y))
    return points


def smooth_stroke(draw, points, color, width, density=8):
    """用一串重叠圆点描边，避免 PIL 折线在拐点出现毛刺。"""
    r = width / 2
    for i in range(len(points) - 1):
        x0, y0 = points[i]
        x1, y1 = points[i + 1]
        for step in range(density):
            t = step / density
            px = x0 + (x1 - x0) * t
            py = y0 + (y1 - y0) * t
            draw.ellipse((px - r, py - r, px + r, py + r), fill=color)
    px, py = points[-1]
    draw.ellipse((px - r, py - r, px + r, py + r), fill=color)


def draw_steam(draw, x, top, bottom, color, width):
    points = (
        bezier((x, bottom), (x - 46, bottom - 58), (x - 48, bottom - 76), (x - 12, bottom - 112), 24)
        + bezier((x - 12, bottom - 112), (x + 30, bottom - 154), (x + 40, bottom - 196), (x - 6, top), 24)
    )
    smooth_stroke(draw, points, color, width)


def curved_polygon(draw, segments, fill):
    points = []
    for p0, p1, p2, p3 in segments:
        points.extend(bezier(p0, p1, p2, p3)[:-1])
    points.append(segments[-1][3])
    draw.polygon(points, fill=fill)


def make_master():
    # 4x 超采样画布，最后缩放得到干净的边缘
    size = 1024
    img = Image.new("RGB", (size, size), BG)
    draw = ImageDraw.Draw(img)

    # 左上柔光与右下深色渐变块，让图标有一点层次
    draw.ellipse((-340, -420, 620, 540), fill=BG_LIGHT)
    draw.ellipse((-520, -620, 540, 440), fill=(38, 86, 69))
    draw.ellipse((500, 600, 1320, 1420), fill=(27, 68, 53))

    # 蒸汽
    draw_steam(draw, 362, 244, 437, AMBER, 38)
    draw_steam(draw, 512, 232, 424, AMBER, 38)
    draw_steam(draw, 662, 248, 441, ORANGE_LIGHT, 38)

    # 碗身：下半椭圆 + 厚碗沿
    draw.pieslice((218, 336, 806, 846), start=0, end=180, fill=CREAM)
    draw.arc((276, 408, 748, 808), start=16, end=164, fill=CREAM_DARK, width=20)
    draw.rounded_rectangle((170, 510, 854, 598), radius=44, fill=CREAM)

    # 碗底浅影
    draw.arc((382, 728, 642, 812), start=18, end=162, fill=(242, 228, 210), width=18)

    # 右上角的一枚橙色叶子
    curved_polygon(draw, [
        ((664, 354), (660, 280), (732, 230), (806, 222)),
        ((806, 222), (812, 298), (770, 356), (692, 362)),
        ((692, 362), (680, 362), (670, 360), (664, 354)),
    ], ORANGE)
    # 叶脉
    vein = bezier((684, 348), (714, 308), (750, 274), (790, 244))
    smooth_stroke(draw, vein, ORANGE_LIGHT, 12, 4)

    return img


def save_resized(img, path, size):
    resized = img.resize((size, size), Image.Resampling.LANCZOS)
    resized.save(path, format="PNG", optimize=True)


def main():
    master = make_master()
    save_resized(master, OUT / "icon-192.png", 192)
    save_resized(master, OUT / "icon-512.png", 512)
    save_resized(master, OUT / "apple-touch-icon.png", 180)

    # maskable：把主体缩小到安全区内（80%），底色填满整个方形
    maskable = Image.new("RGB", (1024, 1024), BG)
    art = master.resize((860, 860), Image.Resampling.LANCZOS)
    maskable.paste(art, (82, 82))
    save_resized(maskable, OUT / "icon-maskable-512.png", 512)

    print("icons written to", OUT)


if __name__ == "__main__":
    main()
