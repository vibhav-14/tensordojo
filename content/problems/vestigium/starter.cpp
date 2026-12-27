#include <iostream>
#include <vector>

int main() {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);

    int cases;
    std::cin >> cases;
    for (int tc = 1; tc <= cases; ++tc) {
        int n;
        std::cin >> n;
        std::vector<std::vector<int>> matrix(n, std::vector<int>(n));
        for (auto& row : matrix) {
            for (int& value : row) {
                std::cin >> value;
            }
        }
        // Print the answer for this case here.
    }
    return 0;
}
