// Realistic contest solutions for the similarity tests: originals, disguised copies of them,
// and independent solutions to the same problem written in a different style.

/** Maximum subarray sum, Kadane's algorithm. */
export const PY_KADANE = `import sys

def read_ints():
    return list(map(int, sys.stdin.readline().split()))

def best_subarray(values):
    best = values[0]
    running = 0
    for v in values:
        running = max(v, running + v)
        if running > best:
            best = running
    return best

def main():
    n = int(sys.stdin.readline())
    values = read_ints()
    print(best_subarray(values[:n]))

main()
`;

/** PY_KADANE with every name changed, comments added, spacing changed, functions reordered. */
export const PY_KADANE_DISGUISED = `import sys

# entry point
def solve():
    count = int( sys.stdin.readline() )
    arr = get_numbers()   # the array
    print( max_sum(arr[:count]) )


def max_sum(arr):
    """Largest sum of a contiguous block."""
    answer = arr[0]
    cur = 0
    for x in arr:
        cur = max(x, cur + x)   # extend or restart
        if cur > answer:
            answer = cur
    return answer


def get_numbers():
    return list(map(int, sys.stdin.readline().split()))

solve()
`;

/** Maximum subarray sum, independently: prefix sums and the smallest prefix seen so far. */
export const PY_PREFIX_MIN = `n = int(input())
a = [int(t) for t in input().split()]
prefix = 0
lowest = 0
answer = None
for i in range(n):
    prefix += a[i]
    candidate = prefix - lowest
    if answer is None or candidate > answer:
        answer = candidate
    lowest = min(lowest, prefix)
print(answer)
`;

/** Shortest path in a grid maze, BFS with a distance matrix. */
export const PY_BFS_MATRIX = `from collections import deque
import sys

def main():
    data = sys.stdin.read().split()
    rows, cols = int(data[0]), int(data[1])
    grid = data[2:2 + rows]
    dist = [[-1] * cols for _ in range(rows)]
    dist[0][0] = 0
    queue = deque([(0, 0)])
    while queue:
        r, c = queue.popleft()
        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nr, nc = r + dr, c + dc
            if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] == '.' and dist[nr][nc] < 0:
                dist[nr][nc] = dist[r][c] + 1
                queue.append((nr, nc))
    print(dist[rows - 1][cols - 1])

main()
`;

/** Shortest path in a grid maze, independently: level by level over a frontier list. */
export const PY_BFS_LEVELS = `h, w = map(int, input().split())
maze = [input().strip() for _ in range(h)]
seen = {(0, 0)}
frontier = [(0, 0)]
steps = 0
found = h == 1 and w == 1
while frontier and not found:
    steps += 1
    upcoming = []
    for y, x in frontier:
        for ny, nx in [(y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)]:
            if ny < 0 or nx < 0 or ny >= h or nx >= w:
                continue
            if maze[ny][nx] == '#' or (ny, nx) in seen:
                continue
            if (ny, nx) == (h - 1, w - 1):
                found = True
            seen.add((ny, nx))
            upcoming.append((ny, nx))
    frontier = upcoming
print(steps if found else -1)
`;

/** Longest subarray with sum at most S, two pointers. */
export const CPP_WINDOW = `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int n;
    long long s;
    cin >> n >> s;
    vector<long long> a(n);
    for (auto &x : a) cin >> x;
    int best = 0;
    long long sum = 0;
    int left = 0;
    for (int right = 0; right < n; right++) {
        sum += a[right];
        while (sum > s) {
            sum -= a[left];
            left++;
        }
        best = max(best, right - left + 1);
    }
    cout << best << "\\n";
    return 0;
}
`;

/** CPP_WINDOW renamed, re-commented, reformatted, with the loop body moved into a helper. */
export const CPP_WINDOW_DISGUISED = `#include <bits/stdc++.h>
using namespace std;
// sliding window solution
int main()
{
    ios::sync_with_stdio(false); cin.tie(nullptr);
    int len; long long limit;
    cin >> len >> limit;
    vector<long long> v(len);
    for (auto &e : v) cin >> e;   /* read input */
    int res = 0;
    long long total = 0;
    int lo = 0;
    for (int hi = 0; hi < len; hi++)
    {
        total += v[hi];
        while (total > limit)
        {
            total -= v[lo];
            lo++;
        }
        res = max(res, hi - lo + 1);
    }
    cout << res << "\\n";
    return 0;
}
`;

/** Longest subarray with sum at most S, independently: prefix sums and binary search. */
export const CPP_BINARY_SEARCH = `#include <cstdio>
#include <vector>
#include <algorithm>

typedef long long ll;

static bool fits(const std::vector<ll>& pre, int len, ll cap) {
    for (size_t i = len; i < pre.size(); ++i)
        if (pre[i] - pre[i - len] <= cap) return true;
    return false;
}

int main() {
    int n; ll cap;
    if (scanf("%d %lld", &n, &cap) != 2) return 0;
    std::vector<ll> pre(n + 1, 0);
    for (int i = 1; i <= n; ++i) {
        ll v; scanf("%lld", &v);
        pre[i] = pre[i - 1] + v;
    }
    int lo = 0, hi = n;
    while (lo < hi) {
        int mid = (lo + hi + 1) / 2;
        if (fits(pre, mid, cap)) lo = mid; else hi = mid - 1;
    }
    printf("%d\\n", lo);
}
`;

/** Dijkstra from node 1, with a priority queue of (distance, node) pairs. */
export const CPP_DIJKSTRA = `#include <bits/stdc++.h>
using namespace std;
typedef long long ll;
const ll INF = LLONG_MAX;

int main() {
    int n, m;
    scanf("%d %d", &n, &m);
    vector<vector<pair<int, ll>>> adj(n + 1);
    for (int i = 0; i < m; i++) {
        int u, v; ll w;
        scanf("%d %d %lld", &u, &v, &w);
        adj[u].push_back({v, w});
        adj[v].push_back({u, w});
    }
    vector<ll> dist(n + 1, INF);
    priority_queue<pair<ll, int>, vector<pair<ll, int>>, greater<pair<ll, int>>> pq;
    dist[1] = 0;
    pq.push({0, 1});
    while (!pq.empty()) {
        auto [d, u] = pq.top();
        pq.pop();
        if (d != dist[u]) continue;
        for (auto [v, w] : adj[u]) {
            if (dist[u] + w < dist[v]) {
                dist[v] = dist[u] + w;
                pq.push({dist[v], v});
            }
        }
    }
    for (int i = 1; i <= n; i++) printf("%lld ", dist[i] == INF ? -1 : dist[i]);
    printf("\\n");
}
`;

/** Shortest paths from node 1, independently: a set as the queue and adjacency by struct. */
export const CPP_DIJKSTRA_SET = `#include <iostream>
#include <set>
#include <vector>

struct Edge { int to; long long cost; };

int main() {
    std::ios::sync_with_stdio(false);
    int nodes, edges;
    std::cin >> nodes >> edges;
    std::vector<std::vector<Edge>> graph(nodes);
    while (edges--) {
        int a, b; long long c;
        std::cin >> a >> b >> c;
        graph[a - 1].push_back(Edge{b - 1, c});
        graph[b - 1].push_back(Edge{a - 1, c});
    }
    const long long UNSEEN = -1;
    std::vector<long long> best(nodes, UNSEEN);
    std::set<std::pair<long long, int>> open;
    best[0] = 0;
    open.insert({0, 0});
    while (!open.empty()) {
        auto it = open.begin();
        long long here = it->first;
        int node = it->second;
        open.erase(it);
        for (const Edge& e : graph[node]) {
            long long via = here + e.cost;
            if (best[e.to] == UNSEEN || via < best[e.to]) {
                if (best[e.to] != UNSEEN) open.erase({best[e.to], e.to});
                best[e.to] = via;
                open.insert({via, e.to});
            }
        }
    }
    for (int i = 0; i < nodes; i++) std::cout << best[i] << (i + 1 < nodes ? ' ' : '\\n');
}
`;

/** Starter code handed out with a problem: input parsing and the function to fill in. */
export const PY_STARTER = `import sys

def read_input():
    data = sys.stdin.read().split()
    n = int(data[0])
    values = [int(x) for x in data[1:1 + n]]
    queries = [int(x) for x in data[1 + n:]]
    return n, values, queries

def solve(n, values, queries):
    # TODO: write your solution here
    pass

def main():
    n, values, queries = read_input()
    for answer in solve(n, values, queries):
        print(answer)

main()
`;

/** Two independent solutions filled into PY_STARTER: sorting with bisect, and counting. */
export const PY_STARTER_FILLED_BISECT = PY_STARTER.replace(
  `    # TODO: write your solution here
    pass`,
  `    ordered = sorted(values)
    out = []
    for q in queries:
        out.append(bisect.bisect_right(ordered, q))
    return out`,
).replace("import sys", "import sys\nimport bisect");

export const PY_STARTER_FILLED_COUNTING = PY_STARTER.replace(
  `    # TODO: write your solution here
    pass`,
  `    limit = max(values + queries) + 1
    tally = [0] * (limit + 1)
    for v in values:
        tally[v] += 1
    running = 0
    at_most = []
    for count in tally:
        running += count
        at_most.append(running)
    return [at_most[q] for q in queries]`,
);
