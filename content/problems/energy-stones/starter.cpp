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
        std::vector<int> seconds(n), energies(n), losses(n);
        for (int i = 0; i < n; ++i) {
            std::cin >> seconds[i] >> energies[i] >> losses[i];
        }
        // Print the answer for this case here.
    }
    return 0;
}
