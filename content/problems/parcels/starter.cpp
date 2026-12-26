#include <iostream>
#include <string>
#include <vector>

int main() {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);

    int cases;
    std::cin >> cases;
    for (int tc = 1; tc <= cases; ++tc) {
        int rows, columns;
        std::cin >> rows >> columns;
        std::vector<std::string> grid(rows);
        for (std::string& row : grid) {
            std::cin >> row;
        }
        // Print the answer for this case here.
    }
    return 0;
}
