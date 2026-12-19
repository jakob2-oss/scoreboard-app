import UIKit
import Capacitor

/// Capacitor-Ansicht mit den eigenen Plugins der App (hier: Apple-Anmeldung).
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(AppleSignInPlugin())
    }
}
