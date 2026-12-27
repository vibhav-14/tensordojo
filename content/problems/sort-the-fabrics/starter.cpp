#include <iostream>
#include <string>
#include <vector>

int main() {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);

    int cases;
    std::cin >> cases;
    for (int tc = 1; tc <= cases; ++tc) {
        int n;
        std::cin >> n;
        std::vector<std::string> colors(n);
        std::vector<int> durabilities(n), identifiers(n);
        for (int i = 0; i < n; ++i) {
            std::cin >> colors[i] >> durabilities[i] >> identifiers[i];
        }
        // Print the answer for this case here.
    }
    return 0;
}
