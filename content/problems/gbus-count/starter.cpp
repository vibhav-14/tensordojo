#include <iostream>
#include <utility>
#include <vector>

int main() {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);

    int cases;
    std::cin >> cases;
    for (int tc = 1; tc <= cases; ++tc) {
        int n, p;
        std::cin >> n;
        std::vector<std::pair<int, int>> routes(n);
        for (auto& route : routes) {
            std::cin >> route.first >> route.second;
        }
        std::cin >> p;
        std::vector<int> cities(p);
        for (int& city : cities) {
            std::cin >> city;
        }
        // Print the counts for this case here.
    }
    return 0;
}
