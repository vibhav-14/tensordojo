_ALPHABET = "0123456789bcdefghjkmnpqrstuvwxyz"


def geohash_encode(latitude: float, longitude: float, precision: int) -> str:
    """Encode a point as a geohash."""
    intervals = [[-180.0, 180.0], [-90.0, 90.0]]
    coordinates = [longitude, latitude]
    characters = []
    axis = 0
    for _ in range(precision):
        value = 0
        for _ in range(5):
            bounds = intervals[axis]
            midpoint = (bounds[0] + bounds[1]) / 2
            value <<= 1
            if coordinates[axis] < midpoint:
                bounds[1] = midpoint
            else:
                value |= 1
                bounds[0] = midpoint
            axis = 1 - axis
        characters.append(_ALPHABET[value])
    return "".join(characters)
