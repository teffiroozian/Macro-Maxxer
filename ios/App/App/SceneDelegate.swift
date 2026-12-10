import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = AppBridgeViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

// Edge swipe goes back, like a native app. The web app pushes a history entry
// for each page (restaurant, builder, Explore), so the swipe walks those back.
class AppBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        webView?.allowsBackForwardNavigationGestures = true
        // A long press on a link would open Safari's page preview; native apps don't do that.
        webView?.allowsLinkPreview = false
        // Capacitor turns the rubber band off. iOS apps have it, and the
        // pull-to-refresh ring reads the overscroll to know how far you pulled.
        webView?.scrollView.bounces = true
        webView?.scrollView.alwaysBounceVertical = true
        if #available(iOS 26.0, *) {
            // iOS 26 dims the content under the status bar. The tab pages draw
            // their own strip there in the page color, so turn the dim off.
            webView?.scrollView.topEdgeEffect.isHidden = true
        }
        bridge?.registerPluginInstance(NativeTabBarPlugin())
    }
}
