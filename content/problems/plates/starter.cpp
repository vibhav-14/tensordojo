#include <iostream>
#include <vector>

int main() {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);

    int cases;
    std::cin >> cases;
    for (int tc = 1; tc <= cases; ++tc) {
        int n, k, p;
        std::cin >> n >> k >> p;
        std::vector<std::vector<int>> plates(n, std::vector<int>(k));
        for (auto& stack : plates) {
            for (int& beauty : stack) {
                std::cin >> beauty;
            }
        }
        // Print the answer for this case here.
    }
    return 0;
}
