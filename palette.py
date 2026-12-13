"""palette.py — 从图片里量出真实的主色与明暗统计，输出 JSON。

由宿主调用：python palette.py <图片路径> [...]
输出形如：
{
  "colors": [{"hex": "#1b2547", "share": 0.31, "name": null}, ...],
  "luminance": 0.18,      # 平均相对亮度 0–1
  "saturation": 0.42,     # 平均饱和度 0–1
  "contrast": 0.71        # 亮度标准差 / 0.5，越大越"高对比"
}
"""

from __future__ import annotations

import colorsys
import json
import sys

try:
    from PIL import Image, ImageFilter, ImageStat
except ImportError:  # pragma: no cover - 环境缺 Pillow 时给出明确错误
    print(json.dumps({"error": "Pillow not installed"}))
    raise SystemExit(1)


def _structure_features(image: Image.Image) -> dict:
    """构图层面的量：留白、密度、对称、平衡、明暗结构。全部落在 0–1。"""
    gray = image.convert("L")

    # 信息密度：边缘强度均值
    edges = gray.filter(ImageFilter.FIND_EDGES)
    edge_density = ImageStat.Stat(edges).mean[0] / 255

    # 留白：把图缩到 32×32，数那些和周围几乎没差的块
    small = gray.resize((32, 32))
    pixels = list(small.getdata())
    flat = 0
    for y in range(32):
        for x in range(32):
            here = pixels[y * 32 + x]
            neighbours = [
                pixels[min(31, y + dy) * 32 + min(31, x + dx)]
                for dy in (-1, 0, 1)
                for dx in (-1, 0, 1)
            ]
            if max(neighbours) - min(neighbours) < 6:
                flat += 1
    negative_space = flat / (32 * 32)

    # 对称：左右半图差异
    width, height = gray.size
    left = gray.crop((0, 0, width // 2, height)).resize((64, 64))
    right = gray.crop((width - width // 2, 0, width, height)).resize((64, 64)).transpose(Image.FLIP_LEFT_RIGHT)
    diff = ImageStat.Stat(
        Image.frombytes("L", (64, 64), bytes(abs(a - b) for a, b in zip(left.tobytes(), right.tobytes())))
    ).mean[0]
    symmetry = 1 - diff / 255

    # 平衡：亮度质心离画面中心多远
    small_gray = gray.resize((32, 32))
    values = list(small_gray.getdata())
    total = sum(values) or 1
    cx = sum((index % 32) * value for index, value in enumerate(values)) / total
    cy = sum((index // 32) * value for index, value in enumerate(values)) / total
    offset = (((cx - 15.5) ** 2 + (cy - 15.5) ** 2) ** 0.5) / 22.6
    balance = 1 - min(1.0, offset)

    # 明暗结构：多少像素落在极暗或极亮（越大越接近"高对比/双峰"）
    histogram = gray.histogram()
    dark = sum(histogram[:64])
    bright = sum(histogram[192:])
    bimodal = (dark + bright) / max(1, sum(histogram))

    return {
        "edgeDensity": round(edge_density, 3),
        "negativeSpace": round(negative_space, 3),
        "symmetry": round(symmetry, 3),
        "balance": round(balance, 3),
        "bimodal": round(bimodal, 3),
        "aspect": round(width / height, 3) if height else 1.0,
    }


def _trim_bars(image: Image.Image) -> Image.Image:
    """裁掉上下/左右的纯色黑边（视频letterbox），最多各裁 25%。"""
    width, height = image.size
    small = image.convert("L").resize((48, 48))
    rows = [list(small.crop((0, y, 48, y + 1)).getdata()) for y in range(48)]
    cols = [list(small.crop((x, 0, x + 1, 48)).getdata()) for x in range(48)]

    def is_bar(values: list[int]) -> bool:
        return max(values) - min(values) < 8

    top = 0
    while top < 12 and is_bar(rows[top]):
        top += 1
    bottom = 47
    while bottom > 35 and is_bar(rows[bottom]):
        bottom -= 1
    left = 0
    while left < 12 and is_bar(cols[left]):
        left += 1
    right = 47
    while right > 35 and is_bar(cols[right]):
        right -= 1

    if top == 0 and bottom == 47 and left == 0 and right == 47:
        return image
    box = (
        int(left / 48 * width),
        int(top / 48 * height),
        int((right + 1) / 48 * width),
        int((bottom + 1) / 48 * height),
    )
    if box[2] - box[0] < width * 0.3 or box[3] - box[1] < height * 0.3:
        return image
    return image.crop(box)


def _merge_similar(colors: list[dict], threshold: int = 28) -> list[dict]:
    """把肉眼几乎分不出的颜色合并（#fefffd 和 #fdfdfc 不该各占一席）。"""
    merged: list[dict] = []
    for color in colors:
        value = color["hex"].lstrip("#")
        rgb = tuple(int(value[index : index + 2], 16) for index in (0, 2, 4))
        for existing in merged:
            raw = existing["hex"].lstrip("#")
            other = tuple(int(raw[index : index + 2], 16) for index in (0, 2, 4))
            if sum(abs(a - b) for a, b in zip(rgb, other)) <= threshold:
                existing["share"] += color["share"]
                break
        else:
            merged.append(dict(color))
    return merged


def measure(path: str, max_side: int = 256, colors: int = 6) -> dict:
    with Image.open(path) as image:
        image = image.convert("RGB")
        image = _trim_bars(image)
        image.thumbnail((max_side, max_side))

        # 主色：中位切分量化，比直接取直方图更接近人眼看到的"块面"
        quantized = image.quantize(colors=colors, method=Image.Quantize.MEDIANCUT)
        palette = quantized.getpalette() or []
        counts = quantized.getcolors() or []
        total = sum(count for count, _ in counts) or 1
        ranked = sorted(counts, key=lambda pair: pair[0], reverse=True)[:colors]

        result_colors = []
        for count, index in ranked:
            red, green, blue = palette[index * 3 : index * 3 + 3]
            result_colors.append(
                {
                    "hex": f"#{red:02x}{green:02x}{blue:02x}",
                    "share": round(count / total, 3),
                }
            )

        result_colors = _merge_similar(result_colors)

        # 明度与饱和度：用缩小后的像素统计，够用且快
        pixels = list(image.getdata())
        luminances = []
        saturations = []
        for red, green, blue in pixels:
            hue, light, sat = colorsys.rgb_to_hls(red / 255, green / 255, blue / 255)
            del hue
            luminances.append(light)
            saturations.append(sat)

        count = len(luminances) or 1
        mean_lum = sum(luminances) / count
        mean_sat = sum(saturations) / count
        variance = sum((value - mean_lum) ** 2 for value in luminances) / count
        deviation = variance**0.5

        features = _structure_features(image)

        return {
            "colors": result_colors,
            "luminance": round(mean_lum, 3),
            "saturation": round(mean_sat, 3),
            "contrast": round(min(1.0, deviation / 0.5), 3),
            "features": features,
        }


def main() -> None:
    paths = sys.argv[1:]
    if not paths:
        print(json.dumps({"error": "no input files"}))
        raise SystemExit(1)

    merged: dict[str, float] = {}
    lums = []
    sats = []
    contrasts = []
    feature_sums: dict[str, float] = {}
    feature_count = 0
    for path in paths:
        try:
            stats = measure(path)
        except Exception as error:  # 单张失败不影响整批
            print(f"warning: {path}: {error}", file=sys.stderr)
            continue
        lums.append(stats["luminance"])
        sats.append(stats["saturation"])
        contrasts.append(stats["contrast"])
        for name, value in stats.get("features", {}).items():
            feature_sums[name] = feature_sums.get(name, 0.0) + value
        feature_count += 1
        for color in stats["colors"]:
            merged[color["hex"]] = merged.get(color["hex"], 0.0) + color["share"]

    if not merged:
        print(json.dumps({"error": "no readable images"}))
        raise SystemExit(1)

    combined = _merge_similar([{"hex": hex_value, "share": share} for hex_value, share in merged.items()])
    ranked = sorted(combined, key=lambda color: color["share"], reverse=True)[:6]
    total = sum(color["share"] for color in ranked) or 1

    print(
        json.dumps(
            {
                "colors": [{"hex": color["hex"], "share": round(color["share"] / total, 3)} for color in ranked],
                "luminance": round(sum(lums) / len(lums), 3),
                "saturation": round(sum(sats) / len(sats), 3),
                "contrast": round(sum(contrasts) / len(contrasts), 3),
                "features": {
                    name: round(total_value / feature_count, 3)
                    for name, total_value in feature_sums.items()
                },
                "samples": len(lums),
            },
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()
