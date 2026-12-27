#include <iostream>
#include <vector>

int main() {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);

    int cases;
    std::cin >> cases;
    for (int tc = 1; tc <= cases; ++tc) {
        int n;
        long long d;
        std::cin >> n >> d;
        std::vector<long long> routes(n);
        for (long long& every : routes) {
            std::cin >> every;
        }
        // Print the answer for this case here.
    }
    return 0;
}
