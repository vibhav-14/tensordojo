import numpy as np


def tiled_matmul(
    left: list[list[int]],
    right: list[list[int]],
    tile_size: int,
) -> dict[str, list[list[int]] | int]:
    """Multiply two matrices in tiles and count the input tile loads."""
    a = np.asarray(left, dtype=np.int64)
    b = np.asarray(right, dtype=np.int64)
    rows, inner = a.shape
    cols = b.shape[1]
    product = np.zeros((rows, cols), dtype=np.int64)
    tile_loads = 0
    for row in range(0, rows, tile_size):
        row_slice = slice(row, row + tile_size)
        for col in range(0, cols, tile_size):
            col_slice = slice(col, col + tile_size)
            block = product[row_slice, col_slice]
            for start in range(0, inner, tile_size):
                shared = slice(start, start + tile_size)
                block += a[row_slice, shared] @ b[shared, col_slice]
                tile_loads += 2
    return {"product": product.tolist(), "tile_loads": tile_loads}
