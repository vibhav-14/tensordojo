#include <iostream>
#include <utility>
#include <vector>

int main() {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);

    int cases;
    std::cin >> cases;
    for (int tc = 1; tc <= cases; ++tc) {
        int n, q;
        std::cin >> n >> q;
        std::vector<int> doors(n - 1);
        for (int& door : doors) {
            std::cin >> door;
        }
        std::vector<std::pair<int, int>> queries(q);
        for (auto& query : queries) {
            std::cin >> query.first >> query.second;
        }
        // Print the answer for this case here.
    }
    return 0;
}
