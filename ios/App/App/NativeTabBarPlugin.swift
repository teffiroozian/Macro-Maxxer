import UIKit
import Capacitor
import WebKit
#if DEBUG
import ReplayKit
import AVFoundation
#endif

// Liquid Glass tab bar drawn by UIKit on top of the web view (iOS 26 and
// later). The web app keeps its own bar in the DOM, invisible, and tells this
// plugin where it sits, which tab is active and when something covers it.
// Older iOS versions report unsupported and keep showing the web bar.
@objc(NativeTabBarPlugin)
public class NativeTabBarPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NativeTabBarPlugin"
    public let jsName = "NativeTabBar"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isSupported", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setRefresh", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setAppearance", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "beginSlide", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finishSlide", returnType: CAPPluginReturnPromise),
    ]

    private var bar: UIView?
    private var refresher: MacroRefreshControl?
    private var dark = false

    // MARK: Page slides
    //
    // A push or pop between screens, like UINavigationController. beginSlide
    // puts a live stand-in of the current screen (snapshotView, a copy of
    // what is on the glass, not a drawn picture) over the web view, so the
    // person keeps seeing it while the next page renders underneath. Then
    // finishSlide slides the whole web view in from the right over the
    // stand-in (or, going back, the stand-in off to the right over the web
    // view). The page itself never moves or changes; the tab bar stays on top.
    private var standIn: UIView?
    private var slideDim: UIView?
    private var slideAnimator: UIViewPropertyAnimator?
    private var slideToken = 0
    private var slideDirection = "forward"
    private let slideDuration = 0.38
    #if DEBUG
    var slideMarks: [String] = []
    func mark(_ what: String) { slideMarks.append(String(format: "%.4f %@", CACurrentMediaTime(), what)) }
    #else
    func mark(_ what: String) {}
    #endif

    // MARK: Edge swipe back
    //
    // WebKit's own back swipe shows a blank page for single-page-app steps (it has no
    // picture of them), then the page loads (Tef, 2026-12-16). Each forward slide keeps
    // its stand-in, the real old screen, so a left-edge swipe can slide the page off
    // over that picture like UINavigationController. On release the page goes back
    // under the picture, which fades once the page has drawn. Screens without a kept
    // picture (tab roots) have no swipe; WebKit's own gesture is never used.
    private struct Kept { let view: UIView; let parent: URL?; let child: URL }
    private var backStack: [Kept] = []
    private var slideFromURL: URL?
    private var edgePan: UIScreenEdgePanGestureRecognizer?
    private var urlWatch: NSKeyValueObservation?
    private var swipeDim: UIView?
    private var swiping: Kept?
    private let keepMax = 6

    private func keep(_ view: UIView, parent: URL?, child: URL) {
        backStack.append(Kept(view: view, parent: parent, child: child))
        if backStack.count > keepMax { backStack.removeFirst(backStack.count - keepMax) }
        syncGestures()
    }

    // The kept picture belongs to this page only when it was taken on the way here.
    private func usableKept() -> Kept? {
        guard let url = bridge?.webView?.url else { return nil }
        // Gone back some other way (no slide): drop the pictures of the pages we left.
        if backStack.contains(where: { $0.child == url }) {
            while let top = backStack.last, top.child != url { backStack.removeLast() }
        }
        guard let top = backStack.last, top.child == url else { return nil }
        return top
    }

    private func syncGestures() {
        guard let webView = bridge?.webView else { return }
        edgePan?.isEnabled = swiping != nil || usableKept() != nil
        // WebKit's own swipe stays off: it also swipes FORWARD from the right edge (a carousel
        // swiped too far went to the next page, Tef 2026-12-17) and shows a blank page going back.
        webView.allowsBackForwardNavigationGestures = false
    }

    func installEdgeSwipe() {
        guard edgePan == nil, let webView = bridge?.webView, let host = bridge?.viewController?.view else { return }
        let pan = UIScreenEdgePanGestureRecognizer(target: self, action: #selector(edgePanned(_:)))
        pan.edges = .left
        host.addGestureRecognizer(pan)
        webView.scrollView.panGestureRecognizer.require(toFail: pan)
        edgePan = pan
        urlWatch = webView.observe(\.url, options: [.new]) { [weak self] _, _ in
            DispatchQueue.main.async { self?.syncGestures() }
        }
        syncGestures()
    }

    @objc private func edgePanned(_ pan: UIScreenEdgePanGestureRecognizer) {
        guard let webView = bridge?.webView, let host = bridge?.viewController?.view else { return }
        let width = max(1, host.bounds.width)
        switch pan.state {
        case .began:
            guard slideAnimator == nil, standIn == nil, swiping == nil, let kept = usableKept() else {
                // Cancels this touch's gesture.
                pan.isEnabled = false
                pan.isEnabled = true
                return
            }
            swiping = kept
            // The gesture starts a little after the touch does: count from here, so the page
            // begins under the finger instead of jumping to catch up with it.
            pan.setTranslation(.zero, in: host)
            let picture = kept.view
            picture.frame = webView.frame
            picture.transform = CGAffineTransform(translationX: -width * 0.3, y: 0)
            picture.isUserInteractionEnabled = true
            host.insertSubview(picture, belowSubview: webView)
            let dim = UIView(frame: host.bounds)
            dim.backgroundColor = .black
            dim.alpha = 0.12
            dim.isUserInteractionEnabled = false
            host.insertSubview(dim, aboveSubview: picture)
            swipeDim = dim
            webView.layer.shadowColor = UIColor.black.cgColor
            webView.layer.shadowOpacity = 0.14
            webView.layer.shadowRadius = 12
            webView.layer.shadowOffset = CGSize(width: -4, height: 0)
            webView.layer.shadowPath = UIBezierPath(rect: webView.bounds).cgPath
            if let bar = self.bar { host.bringSubviewToFront(bar) }
        case .changed:
            guard let kept = swiping else { return }
            let x = max(0, pan.translation(in: host).x)
            let p = min(1, x / width)
            webView.transform = CGAffineTransform(translationX: x, y: 0)
            kept.view.transform = CGAffineTransform(translationX: -width * 0.3 * (1 - p), y: 0)
            swipeDim?.alpha = 0.12 * (1 - p)
        case .ended, .cancelled, .failed:
            guard let kept = swiping else { return }
            let x = max(0, pan.translation(in: host).x)
            let v = pan.velocity(in: host).x
            let go = pan.state == .ended && (v > 500 || (x > width * 0.4 && v > -200))
            if go {
                finishSwipeBack(kept, from: x, velocity: v)
                return
            }
            let animator = swipeAnimator(from: x, to: 0, velocity: v)
            animator.addAnimations { [weak self] in
                webView.transform = .identity
                kept.view.transform = CGAffineTransform(translationX: -width * 0.3, y: 0)
                self?.swipeDim?.alpha = 0.12
            }
            animator.addCompletion { [weak self] _ in
                guard let self else { return }
                self.swipeDim?.removeFromSuperview()
                self.swipeDim = nil
                webView.layer.shadowOpacity = 0
                kept.view.removeFromSuperview()
                kept.view.transform = .identity
                webView.transform = .identity
                self.swiping = nil
                self.syncGestures()
            }
            animator.startAnimation()
        default:
            break
        }
    }

    // Carries on at the finger's own speed after the release, without a bounce.
    private func swipeAnimator(from x: CGFloat, to target: CGFloat, velocity: CGFloat) -> UIViewPropertyAnimator {
        let distance = target - x
        let relative = abs(distance) > 1 ? min(12, max(0, velocity / distance)) : 0
        let stiffness: CGFloat = 420
        let spring = UISpringTimingParameters(mass: 1, stiffness: stiffness, damping: 2 * sqrt(stiffness),
                                              initialVelocity: CGVector(dx: relative, dy: 0))
        return UIViewPropertyAnimator(duration: 0, timingParameters: spring)
    }

    // Let go far enough: a copy of this page carries on off the screen while the web view goes
    // back at once, hidden under the picture of the previous screen. The picture lifts when the
    // copy is gone and the page is drawn, so there is no wait after the slide.
    private func finishSwipeBack(_ kept: Kept, from x: CGFloat, velocity: CGFloat) {
        guard let webView = bridge?.webView, let host = bridge?.viewController?.view else { return }
        let width = max(1, host.bounds.width)
        let dim = swipeDim
        swipeDim = nil
        let page = webView.snapshotView(afterScreenUpdates: false)
        host.insertSubview(kept.view, aboveSubview: webView)
        if let dim { host.insertSubview(dim, aboveSubview: kept.view) }
        if let page {
            page.frame = host.convert(webView.bounds, from: webView)
            page.isUserInteractionEnabled = false
            page.layer.shadowColor = UIColor.black.cgColor
            page.layer.shadowOpacity = 0.14
            page.layer.shadowRadius = 12
            page.layer.shadowOffset = CGSize(width: -4, height: 0)
            page.layer.shadowPath = UIBezierPath(rect: page.bounds).cgPath
            host.insertSubview(page, aboveSubview: dim ?? kept.view)
        }
        if let bar = self.bar { host.bringSubviewToFront(bar) }
        webView.layer.shadowOpacity = 0
        webView.transform = .identity
        if let index = backStack.lastIndex(where: { $0.view === kept.view }) { backStack.remove(at: index) }

        var slid = false
        var drawn = false
        var lifted = false
        let lift = { [weak self] in
            guard slid, drawn, !lifted else { return }
            lifted = true
            // The page is back: it takes touches again while the picture fades.
            kept.view.isUserInteractionEnabled = false
            UIView.animate(withDuration: 0.12, delay: 0, options: .allowUserInteraction, animations: { kept.view.alpha = 0 }) { _ in
                kept.view.removeFromSuperview()
                kept.view.alpha = 1
                self?.swiping = nil
                self?.syncGestures()
            }
        }
        let animator = swipeAnimator(from: x, to: width, velocity: velocity)
        animator.addAnimations {
            page?.transform = CGAffineTransform(translationX: width - x, y: 0)
            kept.view.transform = .identity
            dim?.alpha = 0
        }
        animator.addCompletion { _ in
            page?.removeFromSuperview()
            dim?.removeFromSuperview()
            slid = true
            lift()
        }
        animator.startAnimation()
        let script = "if (window.__mmSwipeBack) { return await window.__mmSwipeBack(); } history.back(); await new Promise(r => setTimeout(r, 350)); return false;"
        webView.callAsyncJavaScript(script, arguments: [:], in: nil, in: .page) { _ in
            DispatchQueue.main.async {
                drawn = true
                lift()
            }
        }
        // Never leave the app on the picture.
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) {
            slid = true
            drawn = true
            lift()
        }
    }

    private func endSlide() {
        slideAnimator?.stopAnimation(true)
        slideAnimator = nil
        standIn?.removeFromSuperview()
        slideDim?.removeFromSuperview()
        standIn = nil
        slideDim = nil
        if let webView = bridge?.webView {
            webView.transform = .identity
            webView.layer.shadowOpacity = 0
        }
        mark("end")
    }

    @objc func beginSlide(_ call: CAPPluginCall) {
        let direction = call.getString("direction") == "back" ? "back" : "forward"
        DispatchQueue.main.async { [weak self] in
            guard let self, let webView = self.bridge?.webView, let host = self.bridge?.viewController?.view,
                  webView.superview === host else {
                self?.mark("no host view")
                call.resolve(["ok": false])
                return
            }
            self.endSlide()
            guard let standIn = webView.snapshotView(afterScreenUpdates: false) else {
                self.mark("no stand-in")
                call.resolve(["ok": false])
                return
            }
            standIn.frame = webView.frame
            standIn.isUserInteractionEnabled = true // swallow taps while the next page renders
            host.insertSubview(standIn, aboveSubview: webView)
            if let bar = self.bar { host.bringSubviewToFront(bar) }
            self.standIn = standIn
            self.slideDirection = direction
            self.slideFromURL = webView.url
            // Going back with the button: that page's kept picture is no longer needed.
            if direction == "back", self.backStack.last?.child == webView.url { self.backStack.removeLast() }
            self.slideToken += 1
            let token = self.slideToken
            self.mark("begin \(direction)")
            // Never leave the app on a stand-in if the page doesn't report back.
            DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { [weak self] in
                guard let self, self.slideToken == token, self.standIn != nil else { return }
                self.mark("failsafe")
                self.endSlide()
            }
            call.resolve(["ok": true])
        }
    }

    @objc func finishSlide(_ call: CAPPluginCall) {
        let moved = call.getBool("moved") ?? true
        DispatchQueue.main.async { [weak self] in
            guard let self, let webView = self.bridge?.webView, let host = self.bridge?.viewController?.view,
                  let standIn = self.standIn, self.slideAnimator == nil else {
                call.resolve()
                return
            }
            call.resolve()
            // The page didn't change: just lift the stand-in.
            guard moved else {
                self.endSlide()
                return
            }
            let width = host.bounds.width
            let forward = self.slideDirection == "forward"
            let dim = UIView(frame: host.bounds)
            dim.backgroundColor = .black
            dim.isUserInteractionEnabled = false
            self.slideDim = dim
            let shadowed: UIView = forward ? webView : standIn
            shadowed.layer.shadowColor = UIColor.black.cgColor
            shadowed.layer.shadowOpacity = 0.14
            shadowed.layer.shadowRadius = 12
            shadowed.layer.shadowOffset = CGSize(width: -4, height: 0)
            shadowed.layer.shadowPath = UIBezierPath(rect: shadowed.bounds).cgPath
            if forward {
                // Stand-in under, drifting left and dimming; page in from the right.
                host.insertSubview(standIn, belowSubview: webView)
                host.insertSubview(dim, aboveSubview: standIn)
                dim.alpha = 0
                webView.transform = CGAffineTransform(translationX: width, y: 0)
            } else {
                // Page under, coming back from the left; stand-in off to the right.
                host.insertSubview(dim, aboveSubview: webView)
                dim.alpha = 0.12
                webView.transform = CGAffineTransform(translationX: -width * 0.3, y: 0)
            }
            if let bar = self.bar { host.bringSubviewToFront(bar) }
            let animator = UIViewPropertyAnimator(duration: self.slideDuration,
                                                  controlPoint1: CGPoint(x: 0.32, y: 0.72),
                                                  controlPoint2: CGPoint(x: 0, y: 1))
            animator.addAnimations {
                webView.transform = .identity
                if forward {
                    standIn.transform = CGAffineTransform(translationX: -width * 0.3, y: 0)
                    dim.alpha = 0.12
                } else {
                    standIn.transform = CGAffineTransform(translationX: width, y: 0)
                    dim.alpha = 0
                }
            }
            animator.addCompletion { [weak self] _ in
                guard let self, self.slideAnimator === animator else { return }
                self.slideAnimator = nil
                // Keep the old screen's picture: the edge swipe shows it under the page.
                if forward, let child = webView.url {
                    standIn.removeFromSuperview()
                    standIn.transform = .identity
                    self.keep(standIn, parent: self.slideFromURL, child: child)
                    self.standIn = nil
                }
                self.endSlide()
            }
            self.slideAnimator = animator
            self.mark("animate \(self.slideDirection)")
            animator.startAnimation()
        }
    }

    @objc func setRefresh(_ call: CAPPluginCall) {
        let enabled = call.getBool("enabled") ?? false
        DispatchQueue.main.async { [weak self] in
            guard let self, let webView = self.bridge?.webView, let host = self.bridge?.viewController?.view else {
                call.resolve()
                return
            }
            if self.refresher == nil {
                let refresher = MacroRefreshControl(webView: webView, host: host)
                refresher.onRefresh = { [weak self] in self?.notifyListeners("refresh", data: [:]) }
                refresher.setDark(self.dark)
                self.refresher = refresher
            }
            self.refresher?.enabled = enabled
            self.refresher?.bringToFront()
            if let bar = self.bar { host.bringSubviewToFront(bar) }
            call.resolve()
        }
    }

    // Paints everything behind the page in the page color, so a pull or a
    // bounce past either end shows the page color, never black.
    @objc func setAppearance(_ call: CAPPluginCall) {
        let dark = call.getBool("dark") ?? false
        DispatchQueue.main.async { [weak self] in
            guard let self, let webView = self.bridge?.webView else {
                call.resolve()
                return
            }
            let page = dark
                ? UIColor(red: 2 / 255, green: 6 / 255, blue: 23 / 255, alpha: 1)
                : UIColor(red: 248 / 255, green: 250 / 255, blue: 252 / 255, alpha: 1)
            webView.isOpaque = false
            webView.backgroundColor = page
            webView.scrollView.backgroundColor = page
            self.bridge?.viewController?.view.backgroundColor = page
            self.dark = dark
            self.refresher?.setDark(dark)
            call.resolve()
        }
    }

    #if DEBUG
    // Test mode for checking page slides on a real phone: launched with
    // MM_DEBUG_SHOTS=1, the app records its own screen (ReplayKit; the phone
    // asks once to allow it) while it opens Chipotle, a builder item, and
    // goes back twice, and saves the movie and slide timings to
    // Documents/debug, where they can be copied off the phone.
    private var recorder: AVAssetWriter?
    private var recorderInput: AVAssetWriterInput?
    private var recorderStarted = false
    private let recorderQueue = DispatchQueue(label: "mm.debug.recorder")

    public override func load() {
        DispatchQueue.main.async { [weak self] in self?.installEdgeSwipe() }
        guard ProcessInfo.processInfo.environment["MM_DEBUG_SHOTS"] == "1" else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 6) { [weak self] in self?.runDebugShots() }
    }

    private func runDebugShots() {
        guard let webView = bridge?.webView else { return }
        let folder = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("debug")
        try? FileManager.default.removeItem(at: folder)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let movie = folder.appendingPathComponent("slides.mp4")
        let screen = UIScreen.main.bounds.size
        let scale: CGFloat = 1.5 // 645 x 1398 on a 430 x 932 point screen
        let writer = try? AVAssetWriter(outputURL: movie, fileType: .mp4)
        let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
            AVVideoCodecKey: AVVideoCodecType.h264,
            AVVideoWidthKey: Int(screen.width * scale),
            AVVideoHeightKey: Int(screen.height * scale),
            AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 16_000_000, AVVideoMaxKeyFrameIntervalKey: 30],
        ])
        input.expectsMediaDataInRealTime = true
        if let writer, writer.canAdd(input) { writer.add(input) }
        recorder = writer
        recorderInput = input
        slideMarks = []
        try? "waiting for screen recording permission".write(to: folder.appendingPathComponent("status.txt"), atomically: true, encoding: .utf8)
        let rec = RPScreenRecorder.shared()
        rec.isMicrophoneEnabled = false
        rec.startCapture(handler: { [weak self] buffer, type, error in
            guard let self, error == nil, type == .video, CMSampleBufferDataIsReady(buffer) else { return }
            self.recorderQueue.sync {
                guard let writer = self.recorder, let input = self.recorderInput else { return }
                if !self.recorderStarted {
                    guard writer.startWriting() else { return }
                    writer.startSession(atSourceTime: CMSampleBufferGetPresentationTimeStamp(buffer))
                    self.recorderStarted = true
                    let start = CMSampleBufferGetPresentationTimeStamp(buffer).seconds
                    DispatchQueue.main.async { self.mark("movie start pts \(start)") }
                }
                if input.isReadyForMoreMediaData { input.append(buffer) }
            }
        }, completionHandler: { [weak self] error in
            DispatchQueue.main.async {
                let status = error.map { "capture failed: \($0)" } ?? "recording"
                try? status.write(to: folder.appendingPathComponent("status.txt"), atomically: true, encoding: .utf8)
                guard error == nil else { return }
                self?.mark("capture started")
                // Let the first frames land, then open screens the way taps would.
                DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { self?.runSlideSteps(webView, folder) }
            }
        })
    }

    private func runSlideSteps(_ webView: WKWebView, _ folder: URL) {
        // Taps go through touch events first, so the press look (data-pressed,
        // lib/native/pressState.ts) runs as it does under a finger, then click.
        func tap(_ find: String) -> String {
            return """
            (async () => { try {
              const el = (\(find));
              if (!el) { window.__mmTapError = 'not found'; return; }
              const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
              const t = new Touch({ identifier: 9, target: el, clientX: x, clientY: y, pageX: x, pageY: y + scrollY, screenX: x, screenY: y });
              el.dispatchEvent(new TouchEvent('touchstart', { touches: [t], targetTouches: [t], changedTouches: [t], bubbles: true, cancelable: true }));
              await new Promise(r => setTimeout(r, 60));
              el.dispatchEvent(new TouchEvent('touchend', { touches: [], targetTouches: [], changedTouches: [t], bubbles: true, cancelable: true }));
              el.click();
            } catch (e) { window.__mmTapError = String(e); } })(); 1
            """
        }
        let visible = "r => r.width > 0 && r.top >= 0 && r.bottom <= innerHeight"
        let favorite = "[...document.querySelectorAll('a[href=\"/restaurant/chipotle\"]')].find(a => a.querySelector('img') && (\(visible))(a.getBoundingClientRect()) && a.getBoundingClientRect().width < 100)"
        let back = "[...document.querySelectorAll('button[aria-label^=Back]')].find(b => (\(visible))(b.getBoundingClientRect()))"
        let item = "[...document.querySelectorAll('button,a')].find(b => /Double High Protein Bowl/.test(b.getAttribute('aria-label') || b.textContent || '') && (\(visible))(b.getBoundingClientRect()))"
        let steps: [(String, String, Double)] = [
            ("favorite-logo", tap(favorite), 2.0),
            ("back-to-home", tap(back), 2.0),
            ("favorite-logo-again", tap(favorite), 2.0),
            ("item", tap(item), 2.5),
            ("back-to-restaurant", tap(back), 2.0),
            ("back-to-home-2", tap(back), 2.0),
        ]
        var notes = ""
        func run(_ index: Int) {
            guard index < steps.count else {
                RPScreenRecorder.shared().stopCapture { [weak self] _ in
                    guard let self else { return }
                    self.recorderQueue.sync {
                        self.recorderInput?.markAsFinished()
                        self.recorder?.finishWriting {
                            DispatchQueue.main.async {
                                let text = notes + "\nmarks (host seconds):\n" + self.slideMarks.joined(separator: "\n")
                                try? text.write(to: folder.appendingPathComponent("slides.txt"), atomically: true, encoding: .utf8)
                                try? "done".write(to: folder.appendingPathComponent("done.txt"), atomically: true, encoding: .utf8)
                            }
                        }
                    }
                }
                return
            }
            let (name, script, wait) = steps[index]
            mark("tap \(name)")
            webView.evaluateJavaScript(script, completionHandler: nil)
            DispatchQueue.main.asyncAfter(deadline: .now() + wait) { [weak self] in
                webView.evaluateJavaScript("location.pathname + location.search + (window.__mmTapError ? ' TAP ERROR ' + window.__mmTapError : '')") { url, _ in
                    notes += "\(name) \((url as? String) ?? "?") " + (self?.bar.map { "bar hidden=\($0.isHidden) alpha=\($0.alpha)" } ?? "no bar") + " webView transform=\(webView.transform)\n"
                    run(index + 1)
                }
            }
        }
        run(0)
    }
    #endif

    @objc func isSupported(_ call: CAPPluginCall) {
        if #available(iOS 26.0, *) {
            call.resolve(["supported": true])
        } else {
            call.resolve(["supported": false])
        }
    }

    @objc func update(_ call: CAPPluginCall) {
        guard #available(iOS 26.0, *) else {
            call.resolve()
            return
        }
        let state = GlassTabBarState(
            visible: call.getBool("visible") ?? false,
            active: call.getString("active") ?? "",
            badge: call.getInt("badge") ?? 0,
            canClear: call.getBool("canClear") ?? false,
            dark: call.getBool("dark") ?? false,
            frame: CGRect(
                x: call.getDouble("x") ?? 0,
                y: call.getDouble("y") ?? 0,
                width: call.getDouble("width") ?? 0,
                height: call.getDouble("height") ?? 62
            )
        )
        DispatchQueue.main.async { [weak self] in
            guard let self, let host = self.bridge?.viewController?.view else { return }
            let glassBar: GlassTabBar
            if let existing = self.bar as? GlassTabBar {
                glassBar = existing
            } else {
                glassBar = GlassTabBar(frame: host.bounds)
                glassBar.autoresizingMask = [.flexibleWidth, .flexibleHeight]
                glassBar.onTap = { [weak self] id in
                    self?.notifyListeners("tap", data: ["id": id])
                }
                glassBar.onClear = { [weak self] in
                    self?.notifyListeners("clear", data: [:])
                }
                host.addSubview(glassBar)
                self.bar = glassBar
            }
            host.bringSubviewToFront(glassBar)
            glassBar.apply(state)
            call.resolve()
        }
    }
}

struct GlassTabBarState {
    var visible: Bool
    var active: String
    var badge: Int
    var canClear: Bool
    var dark: Bool
    var frame: CGRect
}

// The four tabs are a real UITabBar, so they get everything iOS tab bars do:
// Liquid Glass, the lens that follows your finger when you hold and slide
// across the tabs, and instant selection. Small labels under the icons. The Order
// bag is its own glass circle beside it.
@available(iOS 26.0, *)
final class GlassTabBar: UIView, UITabBarDelegate {
    var onTap: ((String) -> Void)?
    var onClear: (() -> Void)?

    private struct Tab {
        let id: String
        let label: String
        // Tabler icons, kept as vector template images in the asset catalog.
        var image: String { "tab-\(id)" }
        var selectedImage: String { "tab-\(id)-fill" }
    }

    private let tabs = [
        Tab(id: "home", label: "Home"),
        Tab(id: "search", label: "Menus"),
        Tab(id: "saved", label: "Saved"),
        Tab(id: "profile", label: "Profile"),
    ]
    // The app's green: emerald 700 in light, emerald 500 in dark.
    private let green = UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor(red: 0.063, green: 0.725, blue: 0.506, alpha: 1)
            : UIColor(red: 0.016, green: 0.47, blue: 0.34, alpha: 1)
    }

    private let tabBar = UITabBar()
    private var items: [UITabBarItem] = []
    private let orderGlass = UIVisualEffectView()
    private let orderButton = UIButton(type: .custom)
    private let badgeLabel = UILabel()
    private var state = GlassTabBarState(visible: false, active: "", badge: 0, canClear: false, dark: false, frame: .zero)
    // What the bar shows right now. A tap sets it at once, so the icon turns
    // green on touch instead of after the page has changed.
    private var shownActive = ""
    private var tappedAt: Date?
    private var hasLaidOut = false

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = .clear
        isHidden = true
        alpha = 0

        items = tabs.enumerated().map { index, tab in
            let item = UITabBarItem(
                title: tab.label,
                image: UIImage(named: tab.image),
                selectedImage: UIImage(named: tab.selectedImage)
            )
            // Small labels under the icons.
            let font = UIFont.systemFont(ofSize: 10, weight: .semibold)
            item.setTitleTextAttributes([.font: font], for: .normal)
            item.setTitleTextAttributes([.font: font], for: .selected)
            item.tag = index
            item.accessibilityLabel = tab.label
            item.accessibilityIdentifier = "tab-\(tab.id)"
            return item
        }
        tabBar.items = items
        tabBar.delegate = self
        tabBar.tintColor = green
        tabBar.unselectedItemTintColor = .label
        addSubview(tabBar)

        let orderEffect = UIGlassEffect()
        orderEffect.isInteractive = true
        orderGlass.effect = orderEffect
        orderGlass.clipsToBounds = true
        orderGlass.cornerConfiguration = .capsule()
        orderButton.accessibilityIdentifier = "tab-order"
        orderButton.addAction(UIAction { [weak self] _ in self?.select("order") }, for: .touchUpInside)
        orderGlass.contentView.addSubview(orderButton)
        addSubview(orderGlass)

        badgeLabel.font = .systemFont(ofSize: 11, weight: .bold)
        badgeLabel.textColor = .white
        badgeLabel.textAlignment = .center
        badgeLabel.layer.cornerRadius = 9
        badgeLabel.layer.masksToBounds = true
        badgeLabel.isUserInteractionEnabled = false
        addSubview(badgeLabel)
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

    // Only the bar and the bag take touches; everything else falls to the web view.
    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        guard !isHidden, alpha > 0.01 else { return nil }
        let hit = super.hitTest(point, with: event)
        return hit === self ? nil : hit
    }

    func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
        select(tabs[item.tag].id)
    }

    private let tapHaptic = UISelectionFeedbackGenerator()

    private func select(_ id: String) {
        // A light tick on every tab tap, as system tab bars give.
        tapHaptic.selectionChanged()
        tappedAt = Date()
        if shownActive != id {
            shownActive = id
            configure(animated: true)
        }
        onTap?(id)
    }

    func apply(_ next: GlassTabBarState) {
        let previous = state
        state = next
        overrideUserInterfaceStyle = next.dark ? .dark : .light

        // Right after a tap the page may still report the old tab for a
        // moment. Keep the tapped one until the page catches up.
        let recentlyTapped = tappedAt.map { Date().timeIntervalSince($0) < 0.8 } ?? false
        if !recentlyTapped || next.active == shownActive {
            tappedAt = next.active == shownActive ? nil : tappedAt
            if shownActive != next.active {
                shownActive = next.active
            }
        }
        configure(animated: hasLaidOut)
        setNeedsLayout()
        layoutIfNeeded()

        if next.visible != previous.visible || !hasLaidOut {
            if next.visible { isHidden = false }
            UIView.animate(withDuration: 0.18, delay: 0, options: [.beginFromCurrentState, .allowUserInteraction]) {
                self.alpha = next.visible ? 1 : 0
            } completion: { _ in
                if !self.state.visible { self.isHidden = true }
            }
        }

        if next.badge > previous.badge && hasLaidOut && !UIAccessibility.isReduceMotionEnabled {
            badgeLabel.transform = CGAffineTransform(scaleX: 1.3, y: 1.3)
            UIView.animate(withDuration: 0.3, delay: 0, usingSpringWithDamping: 0.5, initialSpringVelocity: 0.8) {
                self.badgeLabel.transform = .identity
            }
        }
        hasLaidOut = true
    }

    // Hold the bag, slide up to Clear order and let go (Tef, 2026-12-23): the system's own
    // hold menu. A plain tap still opens the order. No menu while there is nothing to clear.
    private lazy var orderMenu = UIMenu(children: [
        UIAction(title: "Clear order", image: UIImage(systemName: "trash"), attributes: .destructive) { [weak self] _ in
            self?.onClear?()
        },
    ])

    private func configure(animated: Bool) {
        let menu = state.canClear ? orderMenu : nil
        if orderButton.menu !== menu { orderButton.menu = menu }

        let index = tabs.firstIndex { $0.id == shownActive }
        let item = index.map { items[$0] }
        if tabBar.selectedItem !== item {
            tabBar.selectedItem = item
        }

        let orderActive = shownActive == "order"
        let update = {
            var config = UIButton.Configuration.plain()
            config.image = UIImage(systemName: orderActive ? "bag.fill" : "bag")
            config.preferredSymbolConfigurationForImage = UIImage.SymbolConfiguration(pointSize: 21, weight: .medium)
            config.baseForegroundColor = orderActive ? self.green : .label
            self.orderButton.configuration = config
        }
        if animated {
            UIView.transition(with: orderButton, duration: 0.15, options: [.transitionCrossDissolve, .allowUserInteraction], animations: update)
        } else {
            update()
        }
        orderButton.accessibilityLabel = state.badge > 0
            ? "Order, \(state.badge) item\(state.badge == 1 ? "" : "s")"
            : "Order"
        orderButton.accessibilityTraits = orderActive ? [.button, .selected] : .button

        badgeLabel.text = state.badge > 99 ? "99+" : "\(state.badge)"
        badgeLabel.isHidden = state.badge <= 0 || orderActive
        badgeLabel.backgroundColor = green
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        let frame = state.frame
        guard frame.width > 0 else { return }

        let height = frame.height
        let gap: CGFloat = 10
        let tabsWidth = max(0, frame.width - height - gap)
        // iOS 26 draws the tab capsule inside the bar's frame with insets of
        // its own (on a 62pt bar it came out 41pt tall). Grow the bar's frame
        // until the capsule itself fills the target rect, then put an Order
        // circle of the same height beside it.
        let target = CGRect(x: frame.minX, y: frame.minY, width: tabsWidth, height: height)
        // Start from the last fitted frame for this target, so a settled bar
        // is never knocked back to the small size and re-laid out.
        var barFrame = fitted?.target == target ? fitted!.bar : target
        fitLog = ""
        for _ in 0..<4 {
            if tabBar.frame != barFrame { tabBar.frame = barFrame }
            tabBar.setNeedsLayout()
            tabBar.layoutIfNeeded()
            let found = tabCapsuleFrame()
            fitLog += "fit bar \(tabBar.frame) capsule \(found.map { "\($0)" } ?? "none")\n"
            guard let capsule = found else { break }
            let dl = capsule.minX - target.minX, dt = capsule.minY - target.minY
            let dr = target.maxX - capsule.maxX, db = target.maxY - capsule.maxY
            if abs(dl) + abs(dt) + abs(dr) + abs(db) < 1 { break }
            barFrame = CGRect(
                x: barFrame.minX - dl,
                y: barFrame.minY - dt,
                width: barFrame.width + dl + dr,
                height: barFrame.height + dt + db
            )
        }
        fitted = (target, tabBar.frame)
        let capsule = tabCapsuleFrame() ?? target
        let size = capsule.height
        let circle = CGRect(x: capsule.maxX + gap, y: capsule.midY - size / 2, width: size, height: size)
        orderGlass.frame = circle
        orderButton.frame = orderGlass.bounds

        let badgeWidth = max(18, badgeLabel.intrinsicContentSize.width + 10)
        badgeLabel.frame = CGRect(x: orderGlass.frame.maxX - badgeWidth - 6, y: orderGlass.frame.minY + 6, width: badgeWidth, height: 18)
    }

    // The glass capsule UITabBar draws for its tabs, in this view's
    // coordinates: the widest descendant that is shorter than the bar.
    func tabCapsuleFrame() -> CGRect? {
        let bar = tabBar.bounds
        var best: CGRect?
        func visit(_ view: UIView, _ depth: Int) {
            for child in view.subviews where !child.isHidden && child.alpha > 0.01 {
                let rect = child.convert(child.bounds, to: self)
                if rect.height >= 36, rect.height < bar.height - 0.5, rect.width >= bar.width * 0.7,
                   rect.width > (best?.width ?? 0) - 0.5, rect.height > (best?.height ?? 0) {
                    best = rect
                }
                if depth < 5 { visit(child, depth + 1) }
            }
        }
        visit(tabBar, 0)
        return best
    }

    private var fitLog = ""
    private var fitted: (target: CGRect, bar: CGRect)?

    var debugDescriptionForShots: String {
        fitLog + "tabBar \(tabBar.frame) capsule \(tabCapsuleFrame().map { "\($0)" } ?? "none") order \(orderGlass.frame)\n"
    }
}
