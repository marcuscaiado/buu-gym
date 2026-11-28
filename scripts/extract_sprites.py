"""Extract modular transparent PNG sprites from generated Buu sprite sheets."""

from __future__ import annotations

import os
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "assets"
CHECK_OUT = ROOT / "scratch_raw" / "extracted_check.png"

BODY_SHEET = Path(
    r"C:\Users\Marcus\.gemini\antigravity\brain\78a32fd0-4468-4a60-b138-f9edc37adb1d\majin_buu_body_sprite_kit_1795904459225.jpg"
)
CARDIO_SHEET = Path(
    r"C:\Users\Marcus\.gemini\antigravity\brain\78a32fd0-4468-4a60-b138-f9edc37adb1d\majin_buu_sprite_kit_sheet_1795904459229.jpg"
)


def is_bg_pixel(r: int, g: int, b: int, thresh: int = 232) -> bool:
    return min(r, g, b) >= thresh and (max(r, g, b) - min(r, g, b)) <= 24


def flood_remove_bg(
    img: Image.Image, seeds: list[tuple[int, int]] | None = None, thresh: int = 232
) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    visited = bytearray(w * h)
    q: deque[tuple[int, int]] = deque()

    if seeds is None:
        for x in range(w):
            q.append((x, 0))
            q.append((x, h - 1))
        for y in range(h):
            q.append((0, y))
            q.append((w - 1, y))
    else:
        for sx, sy in seeds:
            if 0 <= sx < w and 0 <= sy < h:
                q.append((sx, sy))

    while q:
        x, y = q.popleft()
        idx = y * w + x
        if visited[idx]:
            continue
        visited[idx] = 1
        r, g, b, a = px[x, y]
        if a == 0 or is_bg_pixel(r, g, b, thresh):
            px[x, y] = (255, 255, 255, 0)
            if x > 0 and not visited[idx - 1]:
                q.append((x - 1, y))
            if x + 1 < w and not visited[idx + 1]:
                q.append((x + 1, y))
            if y > 0 and not visited[idx - w]:
                q.append((x, y - 1))
            if y + 1 < h and not visited[idx + w]:
                q.append((x, y + 1))

    # Soft anti-aliased edge cleanup on opaque pixels touching transparent bg
    alpha_copy = [px[x, y][3] for y in range(h) for x in range(w)]
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if alpha_copy[y * w + x] == 0:
                continue
            has_bg_neighbor = (
                alpha_copy[(y - 1) * w + x] == 0
                or alpha_copy[(y + 1) * w + x] == 0
                or alpha_copy[y * w + (x - 1)] == 0
                or alpha_copy[y * w + (x + 1)] == 0
            )
            if has_bg_neighbor:
                r, g, b, _ = px[x, y]
                lum = (r + g + b) / 3.0
                if lum > 200:
                    # Fade bright JPEG halo pixels along outer edge
                    new_a = max(0, min(255, int((242 - lum) * 5.0)))
                    px[x, y] = (int(r * 0.85), int(g * 0.85), int(b * 0.85), new_a)
    return rgba


def find_components(rgba: Image.Image, min_pixels: int = 400) -> list[tuple[int, int, int, int]]:
    w, h = rgba.size
    px = rgba.load()
    visited = bytearray(w * h)
    boxes: list[tuple[int, int, int, int]] = []

    for y in range(h):
        for x in range(w):
            idx = y * w + x
            if visited[idx] or px[x, y][3] < 20:
                continue
            q = deque([(x, y)])
            visited[idx] = 1
            minx, miny, maxx, maxy = x, y, x, y
            count = 0
            while q:
                cx, cy = q.popleft()
                count += 1
                if cx < minx:
                    minx = cx
                if cx > maxx:
                    maxx = cx
                if cy < miny:
                    miny = cy
                if cy > maxy:
                    maxy = cy
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        nidx = ny * w + nx
                        if not visited[nidx] and px[nx, ny][3] >= 20:
                            visited[nidx] = 1
                            q.append((nx, ny))
            if count >= min_pixels:
                boxes.append((minx, miny, maxx + 1, maxy + 1))

    # Sort top-to-bottom (row bands of 360px), then left-to-right
    boxes.sort(key=lambda b: (b[1] // 360, b[0]))
    return boxes


def crop_and_save(
    rgba: Image.Image, box: tuple[int, int, int, int], dest: Path, max_dim: int = 380, pad: int = 6
) -> Image.Image:
    w, h = rgba.size
    x0 = max(0, box[0] - pad)
    y0 = max(0, box[1] - pad)
    x1 = min(w, box[2] + pad)
    y1 = min(h, box[3] + pad)
    cropped = rgba.crop((x0, y0, x1, y1))
    cw, ch = cropped.size
    scale = min(1.0, max_dim / max(cw, ch))
    if scale < 1.0:
        cropped = cropped.resize((max(1, int(cw * scale)), max(1, int(ch * scale))), Image.Resampling.LANCZOS)
    dest.parent.mkdir(parents=True, exist_ok=True)
    cropped.save(dest, "PNG")
    return cropped


def make_arm_capsules(_creased_arm: Image.Image) -> tuple[Image.Image, Image.Image]:
    """Produce seamless, cel-shaded rounded pink arm capsules matching the kit outline & palette."""
    def draw_capsule(w: int, h: int, pad: int = 8) -> Image.Image:
        # 4x supersampled for crisp anti-aliased outlines
        S = 4
        W, H = w * S, h * S
        img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        p = pad * S
        r = (W - 2 * p) // 2
        # Dark charcoal outline (#292530)
        d.rounded_rectangle([p, p, W - p, H - p], radius=r, fill=(41, 37, 48, 255))
        # Inner pink fill (#F39AB7)
        stroke = 6 * S
        d.rounded_rectangle(
            [p + stroke, p + stroke, W - p - stroke, H - p - stroke],
            radius=max(4, r - stroke),
            fill=(243, 154, 183, 255),
        )
        # Cel-shadow stripe along left/bottom (#D96891)
        shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        sd = ImageDraw.Draw(shadow)
        sd.rounded_rectangle(
            [p + stroke, p + stroke, W - p - stroke - 10 * S, H - p - stroke],
            radius=max(4, r - stroke),
            fill=(217, 104, 145, 190),
        )
        # Keep shadow only along left crescent by masking with shifted pink
        sd.rounded_rectangle(
            [p + stroke + 14 * S, p + stroke, W - p - stroke, H - p - stroke - 8 * S],
            radius=max(4, r - stroke),
            fill=(0, 0, 0, 0),
        )
        img = Image.alpha_composite(img, shadow)
        # Glossy vinyl highlight pill (#FFD3E2)
        hd = ImageDraw.Draw(img)
        hd.rounded_rectangle(
            [W // 2 - 4 * S, p + stroke + 10 * S, W // 2 + 12 * S, p + stroke + 44 * S],
            radius=8 * S,
            fill=(255, 211, 226, 200),
        )
        return img.resize((w, h), Image.Resampling.LANCZOS)

    upper = draw_capsule(110, 164)
    fore = draw_capsule(106, 158)
    return upper, fore


def clear_treadmill_inner_holes(treadmill: Image.Image) -> Image.Image:
    """Clear pure-white interior cutouts inside the treadmill frame (under handlebar / between posts)."""
    w, h = treadmill.size
    # Seed points inside the upper console gap and inner belt area
    seeds = [
        (int(w * 0.45), int(h * 0.36)),
        (int(w * 0.62), int(h * 0.42)),
        (int(w * 0.56), int(h * 0.62)),
    ]
    return flood_remove_bg(treadmill, seeds=seeds, thresh=236)


def main() -> None:
    saved: list[tuple[str, Image.Image]] = []

    # 1. Body & Limbs sheet
    body_raw = Image.open(BODY_SHEET)
    body_rgba = flood_remove_bg(body_raw)
    body_boxes = find_components(body_rgba, min_pixels=800)
    print(f"Body sheet components ({len(body_boxes)}): {body_boxes}")

    # Expected order:
    # 0: torso_bare, 1: trousers, 2: curved_arm, 3: two_part_arm
    # 4: glove_grip, 5: glove_boxing, 6: leg_boot
    if len(body_boxes) >= 7:
        saved.append(("torso_bare", crop_and_save(body_rgba, body_boxes[0], OUT / "characters/shared/torso_bare.png")))
        saved.append(("trousers", crop_and_save(body_rgba, body_boxes[1], OUT / "characters/shared/trousers.png")))
        saved.append(("glove_grip", crop_and_save(body_rgba, body_boxes[4], OUT / "characters/shared/glove_grip.png", max_dim=260)))
        saved.append(("glove_boxing", crop_and_save(body_rgba, body_boxes[5], OUT / "characters/boxing/glove_boxing.png", max_dim=300)))
        saved.append(("leg_boot", crop_and_save(body_rgba, body_boxes[6], OUT / "characters/shared/leg_boot.png", max_dim=300)))

        # Split two-part arm into upper and forearm
        creased = body_rgba.crop(body_boxes[3])
        upper, fore = make_arm_capsules(creased)
        upper.thumbnail((220, 220), Image.Resampling.LANCZOS)
        fore.thumbnail((220, 220), Image.Resampling.LANCZOS)
        upper.save(OUT / "characters/shared/arm_upper.png", "PNG")
        fore.save(OUT / "characters/shared/arm_forearm.png", "PNG")
        saved.append(("arm_upper", upper))
        saved.append(("arm_forearm", fore))

    # 2. Cardio sheet
    cardio_raw = Image.open(CARDIO_SHEET)
    cardio_rgba = flood_remove_bg(cardio_raw)
    cardio_boxes = find_components(cardio_rgba, min_pixels=800)
    print(f"Cardio sheet components ({len(cardio_boxes)}): {cardio_boxes}")

    # Expected order:
    # 0: torso_vest, 1: cape_left, 2: cape_right
    # 3: cape_knot, 4: treadmill_frame
    if len(cardio_boxes) >= 5:
        saved.append(("torso_vest", crop_and_save(cardio_rgba, cardio_boxes[0], OUT / "characters/cardio/torso_vest.png")))
        saved.append(("cape_left", crop_and_save(cardio_rgba, cardio_boxes[1], OUT / "characters/cardio/cape_left.png")))
        saved.append(("cape_right", crop_and_save(cardio_rgba, cardio_boxes[2], OUT / "characters/cardio/cape_right.png")))
        saved.append(("cape_knot", crop_and_save(cardio_rgba, cardio_boxes[3], OUT / "characters/cardio/cape_knot.png", max_dim=240)))

        treadmill_crop = cardio_rgba.crop(cardio_boxes[4])
        treadmill_clean = clear_treadmill_inner_holes(treadmill_crop)
        treadmill_clean.thumbnail((420, 420), Image.Resampling.LANCZOS)
        (OUT / "equipment").mkdir(parents=True, exist_ok=True)
        treadmill_clean.save(OUT / "equipment/treadmill_frame.png", "PNG")
        saved.append(("treadmill_frame", treadmill_clean))

    # Contact sheet for visual QA
    cols = 4
    cell = 220
    rows = (len(saved) + cols - 1) // cols
    sheet = Image.new("RGBA", (cols * cell, rows * cell), (235, 228, 218, 255))
    draw = ImageDraw.Draw(sheet)
    for i, (name, im) in enumerate(saved):
        r, c = divmod(i, cols)
        x0, y0 = c * cell, r * cell
        # Checkerboard subtle bg
        draw.rectangle([x0 + 4, y0 + 4, x0 + cell - 4, y0 + cell - 4], fill=(255, 248, 239, 255), outline=(180, 170, 160, 255))
        thumb = im.copy()
        thumb.thumbnail((cell - 28, cell - 40), Image.Resampling.LANCZOS)
        tx = x0 + (cell - thumb.width) // 2
        ty = y0 + (cell - 24 - thumb.height) // 2
        sheet.alpha_composite(thumb, (tx, ty))
        draw.text((x0 + 10, y0 + cell - 22), name, fill=(41, 37, 48, 255))

    CHECK_OUT.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(CHECK_OUT, "PNG")
    print(f"Saved {len(saved)} sprites and contact sheet to {CHECK_OUT}")


if __name__ == "__main__":
    main()
