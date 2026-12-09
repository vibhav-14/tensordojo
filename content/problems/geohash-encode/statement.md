A ride-hailing service can index pickup coordinates by geohash so that points in the same recursively divided region share a prefix. Encode one latitude and longitude as a geohash string of the requested length.

## Formula

1. Start with a longitude interval of $[-180,180]$ and a latitude interval of $[-90,90]$. Keep the two intervals separate.
2. Alternate axes, beginning with longitude. For each bit, bisect the active interval. If the coordinate is strictly below its midpoint, emit `0` and keep the lower half. Otherwise emit `1` and keep the upper half. An exact midpoint always takes the upper half.
3. Read each consecutive group of five bits as a binary number, with the earliest bit most significant. Use that number as a zero-based index into `0123456789bcdefghjkmnpqrstuvwxyz`.
4. Append one character per group. Keep the axis alternation and current intervals across character boundaries. Stop after producing `precision` characters.

## Input

- `latitude` and `longitude` are finite coordinates in decimal degrees, north and east positive.
- `precision` is the number of output characters.

## Output

A lowercase string of exactly `precision` characters from the stated alphabet.

## Examples

Input: `latitude = 0, longitude = 0, precision = 1`

Output: `"s"`

The first two midpoints are exactly zero, so the first two bits are `1`. The next three bits are `0`, and `11000` selects the character at index 24.

Input: `latitude = -27.875, longitude = 144.3125, precision = 5`

Output: `"r5n97"`

The coordinate is south of the equator and east of the prime meridian, so the first two bits are `1` for longitude and `0` for latitude. Continue narrowing both intervals until 25 bits have been assigned.

## Constraints

- The coordinate endpoints are valid. Encode `180` and `-180` independently. There is no longitude wrapping or special pole handling.
- `precision` is an integer from 1 through 12.
- Use ordinary midpoint comparisons with the supplied numbers. Do not round coordinates, expand a midpoint into a tolerance band or swap the two axes.
- The output string must match exactly.
