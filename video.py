"""video.py — 从有序帧序列里量出剪辑节奏。

不做真正的镜头切分（那需要逐帧解码），而是在采样帧上算：
- 变化强度：相邻采样帧的平均差异
- 突变次数：明显高于平均的跳变（近似切点）
- 亮度节奏：亮度序列的均值与波动
- 色彩漂移：首尾色相变化

输入：按时间顺序的帧文件路径列表。
输出：JSON。
"""

from __future__ import annotations

import colorsys
import json
import sys

try:
    from PIL import Image, ImageChops, ImageStat
except ImportError:  # pragma: no cover
    print(json.dumps({"error": "Pillow not installed"}))
    raise SystemExit(1)

SIZE = (48, 48)  # 足够判断"变了没有"，又够快


def load(path: str) -> Image.Image | None:
    try:
        with Image.open(path) as image:
            return image.convert("RGB").resize(SIZE)
    except Exception:
        return None


def mean_diff(first: Image.Image, second: Image.Image) -> float:
    diff = ImageChops.difference(first, second)
    return sum(ImageStat.Stat(diff).mean) / 3 / 255


def brightness(image: Image.Image) -> float:
    return ImageStat.Stat(image.convert("L")).mean[0] / 255


def dominant_hue(image: Image.Image) -> float | None:
    quantized = image.quantize(colors=4)
    palette = quantized.getpalette() or []
    color = (quantized.getcolors() or [(1, 0)])
    index = max(color)[1]
    red, green, blue = palette[index * 3 : index * 3 + 3]
    hue, _, sat = colorsys.rgb_to_hls(red / 255, green / 255, blue / 255)
    return hue * 360 if sat > 0.15 else None


def main() -> None:
    paths = sys.argv[1:]
    frames = [frame for frame in (load(path) for path in paths) if frame is not None]
    if len(frames) < 2:
        print(json.dumps({"error": "need at least 2 readable frames"}))
        raise SystemExit(1)

    diffs = [mean_diff(frames[index], frames[index + 1]) for index in range(len(frames) - 1)]
    brightness_series = [brightness(frame) for frame in frames]

    mean_change = sum(diffs) / len(diffs)
    peak = max(diffs)
    # "明显跳变"定义为平均值 2.2 倍以上，且不低于 0.08——低于这个量级就是噪声
    threshold = max(0.08, mean_change * 2.2)
    jumps = sum(1 for value in diffs if value >= threshold)

    mean_brightness = sum(brightness_series) / len(brightness_series)
    spread = (sum((value - mean_brightness) ** 2 for value in brightness_series) / len(brightness_series)) ** 0.5

    hues = [hue for hue in (dominant_hue(frame) for frame in (frames[0], frames[-1])) if hue is not None]
    drift = None
    if len(hues) == 2:
        delta = abs(hues[0] - hues[1])
        drift = round(min(delta, 360 - delta), 1)

    print(
        json.dumps(
            {
                "frames": len(frames),
                "meanChange": round(mean_change, 4),
                "peakChange": round(peak, 4),
                "jumps": jumps,
                "jumpRate": round(jumps / max(1, len(frames)), 3),
                "brightness": round(mean_brightness, 3),
                "brightnessSwing": round(spread, 3),
                "hueDrift": drift,
            },
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()