#include <iostream>
#include <vector>

int main() {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);

    int cases;
    std::cin >> cases;
    for (int tc = 1; tc <= cases; ++tc) {
        int n, d;
        std::cin >> n >> d;
        std::vector<int> dials(n);
        for (int& value : dials) {
            std::cin >> value;
        }
        // Print the answer for this case here.
    }
    return 0;
}
