from fractions import Fraction


def quantize_dequantize(
    weights: list[list[float]],
) -> dict[str, list]:
    """Quantise each row to symmetric int8 codes, reconstruct it and measure its error."""
    codes = []
    reconstructed = []
    mse = []
    for row in weights:
        values = [Fraction(str(value)) for value in row]
        peak = max(abs(value) for value in values)
        scale = peak / 127 if peak else Fraction(1)
        integers = [round(value / scale) for value in values]
        restored = [code * scale for code in integers]
        squared_error = sum((x - y) ** 2 for x, y in zip(values, restored))
        codes.append(integers)
        reconstructed.append([float(value) for value in restored])
        mse.append(float(squared_error / len(row)))
    return {"codes": codes, "reconstructed": reconstructed, "mse": mse}
