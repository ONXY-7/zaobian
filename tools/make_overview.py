"""把 6 张 390×844 的应用截图排成一张功能总览图。运行：python tools/make_overview.py"""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "screenshots"

W, H = 960, 1540
BG = (246, 241, 232)
INK = (30, 45, 39)
MUTED = (102, 116, 108)
GREEN = (31, 77, 60)
ORANGE = (227, 105, 61)

FONT_BOLD = r"C:\Windows\Fonts\msyhbd.ttc"
FONT_REG = r"C:\Windows\Fonts\msyh.ttc"
FONT_SERIF = r"C:\Windows\Fonts\simsun.ttc"

items = [
    ("final-home.png", "首页 · 今晚推荐与今日概览"),
    ("final-recipes.png", "菜谱 · 按现有食材智能配菜"),
    ("final-detail-missing-ingredients.png", "详情 · 缺什么、已有多少逐项标注"),
    ("final-pantry.png", "食材库 · 数量、分类、到期日"),
    ("final-ledger.png", "账本 · 买菜与用餐分开记"),
    ("final-ai-import-preview.png", "AI 总结导入 · 预览确认后入库"),
]


def font(path, size):
    return ImageFont.truetype(path, size)


def rounded_paste(base, image, xy, radius=22, border=(226, 216, 201), border_width=2):
    x, y = xy
    mask = Image.new("L", image.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, image.width - 1, image.height - 1), radius=radius, fill=255)
    base.paste(image, (x, y), mask)
    ImageDraw.Draw(base).rounded_rectangle(
        (x, y, x + image.width - 1, y + image.height - 1),
        radius=radius,
        outline=border,
        width=border_width,
    )


def main():
    canvas = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(canvas)

    # 顶部装饰与标题
    draw.ellipse((-120, -160, 300, 260), fill=(237, 229, 216))
    draw.ellipse((720, -180, 1100, 220), fill=(234, 226, 213))
    draw.rounded_rectangle((44, 40, 92, 88), radius=14, fill=GREEN)
    # 简化版碗形标记
    draw.pieslice((52, 59, 84, 91), start=0, end=180, fill=(255, 248, 236))
    draw.rounded_rectangle((49, 65, 87, 74), radius=4, fill=(255, 248, 236))
    draw.line([(60, 57), (58, 50)], fill=(242, 181, 107), width=3)
    draw.line([(68, 57), (66, 50)], fill=(242, 181, 107), width=3)
    draw.line([(76, 57), (74, 50)], fill=(242, 181, 107), width=3)

    draw.text((106, 38), "灶边", font=font(FONT_SERIF, 34), fill=INK)
    draw.text((110, 79), "ZAOBIAN · 家庭餐桌小管家", font=font(FONT_REG, 13), fill=MUTED)
    draw.text((46, 122), "把冰箱里的，变成今晚的。", font=font(FONT_BOLD, 36), fill=INK)
    draw.text((48, 176), "食材库存  /  智能配菜  /  餐费账本  /  AI 菜谱导入", font=font(FONT_REG, 17), fill=MUTED)

    phone_w, phone_h = 264, 571
    gap_x = 38
    left = (W - (phone_w * 3 + gap_x * 2)) // 2
    top = 226
    row_gap = 640
    cap_font = font(FONT_BOLD, 17)

    for i, (filename, caption) in enumerate(items):
        col, row = i % 3, i // 3
        x = left + col * (phone_w + gap_x)
        y = top + row * row_gap
        src = Image.open(SHOTS / filename).convert("RGB")
        resized = src.resize((phone_w, phone_h), Image.Resampling.LANCZOS)
        rounded_paste(canvas, resized, (x, y), radius=22)
        # 小圆点 + 说明
        draw.ellipse((x + 6, y + phone_h + 20, x + 16, y + phone_h + 30), fill=ORANGE if row == 0 else GREEN)
        draw.text((x + 24, y + phone_h + 11), caption, font=cap_font, fill=INK)

    draw.text((W // 2, H - 38), "好好吃饭，认真生活。", font=font(FONT_REG, 16), fill=MUTED, anchor="mm")

    out = SHOTS / "overview.png"
    canvas.save(out, format="PNG", optimize=True)
    print("overview written to", out, canvas.size)


if __name__ == "__main__":
    main()
