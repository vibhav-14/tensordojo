A wildlife observatory collects short audio clips from remote recorders. Most uploads happen near dawn, but the archive holds every clip for a full year. Size the receiving service and its archive.

## Input

- `daily_users` — Number of active recorders per day.
- `requests_per_user` — Uploads from each active recorder per day.
- `payload_bytes` — Bytes retained per upload.
- `peak_factor` — Peak traffic as a multiple of average traffic.
- `server_rps` — Requests per second one server can handle.

## Output

Return a dictionary with `average_rps` and `peak_rps` in requests per second, `yearly_bytes` as an integer and `servers` as the minimum whole number of servers needed at peak.

## Rules

1. Multiply the daily user count by the uploads per user to obtain daily requests. Use 86,400 seconds per day. Divide daily requests by that number for the average rate, then multiply the rate by `peak_factor` for the peak. Return both rates unrounded.
2. Store one payload per request for 365 identical days. Count only the payload bytes. A busier hour changes when the requests arrive, leaving the daily total unchanged.
3. Assume traffic divides evenly across servers. Round the peak rate divided by `server_rps` up to a whole number exactly once. An exact fit needs no spare server. To avoid a spurious extra server from floating-point roundoff, use integer arithmetic for this count. Zero traffic needs zero servers. A zero-byte upload still consumes one request.

## Examples

```text
daily_users = 10800
requests_per_user = 4
payload_bytes = 128
peak_factor = 5
server_rps = 2
Output: {"average_rps": 0.5, "peak_rps": 2.5, "yearly_bytes": 2018304000, "servers": 2}
```

The recorders send 43,200 uploads daily. The average is 0.5 requests per second and the peak is 2.5. A single server can receive only 2. The archive adds 5,529,600 bytes per day.

```text
daily_users = 86400
requests_per_user = 2
payload_bytes = 50
peak_factor = 3
server_rps = 3
Output: {"average_rps": 2.0, "peak_rps": 6.0, "yearly_bytes": 3153600000, "servers": 2}
```

There are 172,800 uploads daily. The peak reaches 6 requests per second and two servers can take exactly 6. The archive receives 8,640,000 bytes per day.

## Constraints

- All inputs are integers. There are 0 to 10,000,000 active users and 0 to 500 requests per user per day.
- Each payload contains 0 to 4,096 bytes. The peak factor ranges from 1 to 30 and each server handles 1 to 100,000 requests per second.
- The judge uses relative tolerance `1e-6` and absolute tolerance `1e-8`.
