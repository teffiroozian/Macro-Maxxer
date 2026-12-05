import SwiftUI

/// The app's four tabs. The system TabView draws the iOS 26 Liquid Glass tab bar.
struct RootTabView: View {
    var body: some View {
        TabView {
            Tab("Home", systemImage: "house") {
                Placeholder(title: "Home")
            }
            Tab("Search", systemImage: "magnifyingglass", role: .search) {
                Placeholder(title: "Search")
            }
            Tab("Restaurants", systemImage: "storefront") {
                RestaurantsView()
            }
            Tab("Saved", systemImage: "bookmark") {
                Placeholder(title: "Saved")
            }
        }
        .tint(Color(red: 0.184, green: 0.478, blue: 0.353))
    }
}

private struct Placeholder: View {
    let title: String
    var body: some View {
        NavigationStack {
            ContentUnavailableView(title, systemImage: "hammer", description: Text("Coming in Phase 2."))
                .navigationTitle(title)
        }
    }
}
