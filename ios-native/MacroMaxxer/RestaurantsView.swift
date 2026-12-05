import SwiftUI
import UIKit

struct RestaurantsView: View {
    private let restaurants = RestaurantStore.load().sorted { $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending }

    var body: some View {
        NavigationStack {
            Group {
                if restaurants.isEmpty {
                    ContentUnavailableView("No restaurant data", systemImage: "tray",
                                           description: Text("Run npm run native:sync-data, then build again."))
                } else {
                    List(restaurants) { restaurant in
                        RestaurantRow(restaurant: restaurant)
                    }
                    .listStyle(.insetGrouped)
                }
            }
            .navigationTitle("Restaurants")
        }
    }
}

struct RestaurantRow: View {
    let restaurant: Restaurant

    var body: some View {
        HStack(spacing: 14) {
            LogoView(file: restaurant.logoFile)
            Text(restaurant.name)
                .font(.body.weight(.semibold))
            Spacer()
        }
        .padding(.vertical, 4)
    }
}

struct LogoView: View {
    let file: String?

    var body: some View {
        Group {
            if let image = Self.image(named: file) {
                Image(uiImage: image).resizable().scaledToFit()
            } else {
                Image(systemName: "fork.knife").foregroundStyle(.secondary)
            }
        }
        .frame(width: 44, height: 44)
        .background(.white)
        .clipShape(RoundedRectangle(cornerRadius: 11, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 11, style: .continuous).stroke(.black.opacity(0.08)))
    }

    static func image(named file: String?) -> UIImage? {
        guard let file, let url = Bundle.main.url(forResource: file, withExtension: nil) else { return nil }
        return UIImage(contentsOfFile: url.path)
    }
}
