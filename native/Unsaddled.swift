import Cocoa

final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate {
    var window: NSWindow!
    var process: Process?
    var controlURL: URL?
    var output = ""
    let status = NSTextField(wrappingLabelWithString: "Starting your local workspace…")
    let openButton = NSButton(title: "Open control panel", target: nil, action: nil)
    let dataURL = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Application Support/Unsaddled DSH")

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.regular)
        let menu = NSMenu()
        let item = NSMenuItem()
        menu.addItem(item)
        let submenu = NSMenu()
        submenu.addItem(withTitle: "Quit Unsaddled DSH", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        item.submenu = submenu
        NSApp.mainMenu = menu
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 500, height: 370), styleMask: [.titled, .closable, .miniaturizable], backing: .buffered, defer: false)
        window.title = "Unsaddled DSH"
        window.isReleasedWhenClosed = false
        window.delegate = self
        window.center()
        let stack = NSStackView()
        stack.orientation = .vertical
        stack.spacing = 18
        stack.translatesAutoresizingMaskIntoConstraints = false
        let icon = NSImageView(image: NSApp.applicationIconImage)
        icon.setFrameSize(NSSize(width: 80, height: 80))
        icon.widthAnchor.constraint(equalToConstant: 80).isActive = true
        icon.heightAnchor.constraint(equalToConstant: 80).isActive = true
        let title = NSTextField(labelWithString: "Unsaddled DSH")
        title.font = .systemFont(ofSize: 28, weight: .semibold)
        status.alignment = .center
        status.textColor = .secondaryLabelColor
        status.preferredMaxLayoutWidth = 420
        openButton.target = self
        openButton.action = #selector(openPanel)
        openButton.bezelStyle = .rounded
        openButton.isEnabled = false
        let dataButton = NSButton(title: "Show data folder", target: self, action: #selector(showData))
        dataButton.bezelStyle = .rounded
        for view in [icon, title, status, openButton, dataButton] { stack.addArrangedSubview(view) }
        window.contentView!.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: window.contentView!.leadingAnchor, constant: 36),
            stack.trailingAnchor.constraint(equalTo: window.contentView!.trailingAnchor, constant: -36),
            stack.centerYAnchor.constraint(equalTo: window.contentView!.centerYAnchor)
        ])
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        startServer()
    }
    func startServer() {
        guard let resources = Bundle.main.resourceURL else { return }
        let launcher = resources.appendingPathComponent("unsaddled/bin/unsaddled")
        let child = Process()
        child.executableURL = launcher
        child.arguments = ["--no-open"]
        var env = ProcessInfo.processInfo.environment
        env["UNSADDLED_HOME"] = dataURL.path
        child.environment = env
        child.currentDirectoryURL = resources.appendingPathComponent("unsaddled")
        let pipe = Pipe()
        child.standardOutput = pipe
        child.standardError = pipe
        pipe.fileHandleForReading.readabilityHandler = { [weak self] handle in
            let data = handle.availableData
            guard !data.isEmpty, let text = String(data: data, encoding: .utf8) else { return }
            DispatchQueue.main.async { self?.receive(text) }
        }
        child.terminationHandler = { [weak self] child in
            DispatchQueue.main.async {
                guard let self = self else { return }
                if child.terminationStatus != 0 { self.status.stringValue = "Startup failed. Review engine.log in the data folder." } else if self.controlURL != nil { NSApp.terminate(nil) }
            }
        }
        process = child
        do { try child.run() }
        catch { status.stringValue = "Could not start Unsaddled DSH. \(error.localizedDescription)" }
    }
    func receive(_ text: String) {
        output += text
        if output.count > 16000 { output = String(output.suffix(16000)) }
        if controlURL == nil, let range = output.range(of: "Control panel: "), let line = output[range.upperBound...].split(separator: "\n").first, let url = URL(string: String(line)) {
            controlURL = url
            openButton.isEnabled = true
            status.stringValue = "Your control panel is ready. Keep Unsaddled DSH open while you work."
            NSWorkspace.shared.open(url)
        }
        if text.contains("DSH failed") || text.contains("requires DSH") { status.stringValue = "Open the control panel to review the startup error." }
    }
    @objc func openPanel() { if let url = controlURL { NSWorkspace.shared.open(url) } }
    @objc func showData() { NSWorkspace.shared.open(dataURL) }
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool { window.makeKeyAndOrderFront(nil); return true }
    func applicationWillTerminate(_ notification: Notification) {
        if let child = process, child.isRunning { child.terminate(); child.waitUntilExit() }
    }
}
let application = NSApplication.shared
let delegate = AppDelegate()
application.delegate = delegate
application.run()
