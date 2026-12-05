import Foundation
import Testing
@testable import MacroMaxxer

struct RestaurantTests {
    @Test func decodesIndexEntries() {
        let json = #"[{"id":"chickfila","name":"Chick-fil-A","menuFile":"menu-chickfila.json","logoFile":"logo-chickfila.png","isMacroFriendly":true}]"#
        let restaurants = RestaurantStore.decode(Data(json.utf8))
        #expect(restaurants.count == 1)
        #expect(restaurants.first?.name == "Chick-fil-A")
        #expect(restaurants.first?.logoFile == "logo-chickfila.png")
    }

    @Test func badDataIsEmptyNotACrash() {
        #expect(RestaurantStore.decode(Data("nope".utf8)).isEmpty)
    }
}
