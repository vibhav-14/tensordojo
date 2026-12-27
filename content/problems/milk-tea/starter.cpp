#include <iostream>
#include <string>
#include <vector>

int main() {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);

    int cases;
    std::cin >> cases;
    for (int tc = 1; tc <= cases; ++tc) {
        int n, m, p;
        std::cin >> n >> m >> p;
        std::vector<std::string> preferences(n), forbidden(m);
        for (std::string& type : preferences) {
            std::cin >> type;
        }
        for (std::string& type : forbidden) {
            std::cin >> type;
        }
        // Print the answer for this case here.
    }
    return 0;
}
