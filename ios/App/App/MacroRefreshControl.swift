import UIKit
import WebKit

// Pull-to-refresh for the tab pages with the system spinner, done in UIKit
// so it moves with the scroll view frame for frame. Pull past the top and the
// spinner fades in under the status bar; let go past the line and the page is
// held open while it spins, then settles back. JS turns it on per page and
// gets a "refresh" event to reload what it shows.
final class MacroRefreshControl: NSObject {
    var onRefresh: (() -> Void)?

    var enabled = false {
        didSet {
            if !enabled { finish(animated: false) }
            ring.isHidden = !enabled
        }
    }

    // Distance past the top that arms a refresh, and the gap held open while it spins.
    private let threshold: CGFloat = 90
    private let hold: CGFloat = 56
    private let spinTime: TimeInterval = 0.7

    private weak var scrollView: UIScrollView?
    private weak var host: UIView?
    private let ring = UIActivityIndicatorView(style: .medium)
    private var offsetObservation: NSKeyValueObservation?
    private var armed = false
    private var refreshing = false
    private let haptic = UISelectionFeedbackGenerator()

    init(webView: WKWebView, host: UIView) {
        self.scrollView = webView.scrollView
        self.host = host
        super.init()
        ring.hidesWhenStopped = false
        ring.isHidden = true
        ring.alpha = 0
        ring.isUserInteractionEnabled = false
        host.addSubview(ring)
        webView.scrollView.panGestureRecognizer.addTarget(self, action: #selector(panned(_:)))
        offsetObservation = webView.scrollView.observe(\.contentOffset, options: [.new]) { [weak self] _, _ in
            self?.update()
        }
    }

    func setDark(_ dark: Bool) {
        ring.overrideUserInterfaceStyle = dark ? .dark : .light
    }

    func bringToFront() {
        host?.bringSubviewToFront(ring)
    }

    // How far the content is pulled down past its resting top.
    private var pull: CGFloat {
        guard let scrollView else { return 0 }
        let restingTop = scrollView.adjustedContentInset.top - (refreshing ? hold : 0)
        return max(0, -(scrollView.contentOffset.y + restingTop))
    }

    private func update() {
        guard enabled, let scrollView, let host else { return }
        let distance = pull
        let progress = refreshing ? 1 : min(1, distance / threshold)
        let top = host.safeAreaInsets.top
        // The ring rides in the middle of the gap the pull opens, and never
        // climbs under the status bar.
        let centerY = top + max(16, min(distance, hold + 24) / 2)
        ring.center = CGPoint(x: host.bounds.midX, y: centerY)
        if !refreshing {
            ring.alpha = min(1, max(0, (distance - 12) / 40))
            // Spins once the pull is far enough to refresh, like UIRefreshControl.
            if progress >= 1 { if !ring.isAnimating { ring.startAnimating() } }
            else if ring.isAnimating { ring.stopAnimating() }
        }
        if scrollView.isDragging && !refreshing {
            let ready = distance >= threshold
            if ready != armed {
                armed = ready
                if ready { haptic.selectionChanged() }
            }
        }
    }

    @objc private func panned(_ pan: UIPanGestureRecognizer) {
        guard enabled else { return }
        switch pan.state {
        case .began:
            haptic.prepare()
        case .ended, .cancelled, .failed:
            if armed && !refreshing { begin() }
            armed = false
        default:
            break
        }
    }

    private func begin() {
        guard let scrollView else { return }
        refreshing = true
        ring.alpha = 1
        ring.startAnimating()
        // Hold the page open under the ring; the scroll view settles onto the
        // new inset by itself as the finger lets go.
        var inset = scrollView.contentInset
        inset.top += hold
        scrollView.contentInset = inset
        onRefresh?()
        DispatchQueue.main.asyncAfter(deadline: .now() + spinTime) { [weak self] in
            self?.finish(animated: true)
        }
    }

    private func finish(animated: Bool) {
        guard refreshing, let scrollView else { return }
        refreshing = false
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
        var inset = scrollView.contentInset
        inset.top -= hold
        let settle = {
            scrollView.contentInset = inset
            if scrollView.contentOffset.y < -scrollView.adjustedContentInset.top {
                scrollView.contentOffset.y = -scrollView.adjustedContentInset.top
            }
            self.ring.alpha = 0
        }
        if animated && !UIAccessibility.isReduceMotionEnabled {
            UIView.animate(withDuration: 0.35, delay: 0, usingSpringWithDamping: 1, initialSpringVelocity: 0, options: [.allowUserInteraction, .beginFromCurrentState], animations: settle) { _ in
                self.ring.stopAnimating()
            }
        } else {
            settle()
            ring.stopAnimating()
        }
    }
}


// What shows when the page is pushed up past its end: black, like the space
// under a lifted sheet in iOS. The top stays the page color (the scroll
// view's own background), where the refresh spinner sits.
final class BottomOverscrollBackdrop: NSObject {
    private let backdrop = UIView()
    private var sizeObservation: NSKeyValueObservation?

    init(scrollView: UIScrollView) {
        super.init()
        backdrop.backgroundColor = .black
        backdrop.isUserInteractionEnabled = false
        scrollView.insertSubview(backdrop, at: 0)
        sizeObservation = scrollView.observe(\.contentSize, options: [.initial, .new]) { [weak self] scrollView, _ in
            self?.place(in: scrollView)
        }
    }

    private func place(in scrollView: UIScrollView) {
        let height = max(scrollView.contentSize.height, scrollView.bounds.height)
        backdrop.frame = CGRect(x: -500, y: height, width: scrollView.bounds.width + 1000, height: 2000)
        scrollView.sendSubviewToBack(backdrop)
    }
}
