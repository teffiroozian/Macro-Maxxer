import Foundation

/// One restaurant in the directory. Mirrors the entries of
/// data/restaurants/index.json (see RestaurantIndexEntry in types/menu.ts),
/// plus the bundled file names written by scripts/native-sync-data.mjs.
struct Restaurant: Codable, Identifiable, Hashable {
    let id: String
    let name: String
    let description: String?
    let isMacroFriendly: Bool?
    let nutritionSourceUrl: String?
    let nutritionSourceAttribution: String?
    let lastUpdated: String?
    /// Bundled menu JSON, e.g. "menu-chickfila.json".
    let menuFile: String?
    /// Bundled logo image, e.g. "logo-chickfila.png".
    let logoFile: String?
}

enum RestaurantStore {
    /// Reads the bundled restaurants.json. Empty if the data wasn't synced.
    static func load(bundle: Bundle = .main) -> [Restaurant] {
        guard let url = bundle.url(forResource: "restaurants", withExtension: "json"),
              let data = try? Data(contentsOf: url) else { return [] }
        return decode(data)
    }

    static func decode(_ data: Data) -> [Restaurant] {
        (try? JSONDecoder().decode([Restaurant].self, from: data)) ?? []
    }
}
