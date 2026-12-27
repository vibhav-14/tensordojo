#include <iostream>
#include <vector>

int main() {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);

    int cases;
    std::cin >> cases;
    for (int tc = 1; tc <= cases; ++tc) {
        long long d, x;
        int n;
        std::cin >> d >> n >> x;
        std::vector<long long> quantities(n), days(n), values(n);
        for (int i = 0; i < n; ++i) {
            std::cin >> quantities[i] >> days[i] >> values[i];
        }
        // Print the answer for this case here.
    }
    return 0;
}
