import Foundation
import Capacitor
import AuthenticationServices
import CryptoKit

/// „Mit Apple anmelden“ nativ (docs/KONTO.md). Liefert das ID-Token von Apple, die App meldet sich damit
/// bei Supabase an (signInWithIdToken). Die Nonce kommt roh aus der App, Apple bekommt ihren SHA-256-Wert.
@objc(AppleSignInPlugin)
public class AppleSignInPlugin: CAPPlugin, CAPBridgedPlugin, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    public let identifier = "AppleSignInPlugin"
    public let jsName = "AppleSignIn"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "signIn", returnType: CAPPluginReturnPromise)
    ]
    private var pending: CAPPluginCall?

    @objc func signIn(_ call: CAPPluginCall) {
        guard let nonce = call.getString("nonce"), !nonce.isEmpty else {
            call.reject("Nonce fehlt")
            return
        }
        pending?.reject("Abgelöst", "canceled")
        pending = call
        let hashed = SHA256.hash(data: Data(nonce.utf8)).map { String(format: "%02x", $0) }.joined()
        DispatchQueue.main.async {
            let request = ASAuthorizationAppleIDProvider().createRequest()
            request.requestedScopes = [.fullName]
            request.nonce = hashed
            let controller = ASAuthorizationController(authorizationRequests: [request])
            controller.delegate = self
            controller.presentationContextProvider = self
            controller.performRequests()
        }
    }

    public func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        if let window = bridge?.webView?.window { return window }
        let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
        return scene?.windows.first(where: { $0.isKeyWindow }) ?? UIWindow()
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        guard let credential = authorization.credential as? ASAuthorizationAppleIDCredential,
              let data = credential.identityToken,
              let token = String(data: data, encoding: .utf8) else {
            pending?.reject("Kein Token von Apple", "failed")
            pending = nil
            return
        }
        // Den Namen gibt Apple nur bei der allerersten Anmeldung heraus
        let name = [credential.fullName?.givenName, credential.fullName?.familyName]
            .compactMap { $0 }.joined(separator: " ")
        // Einmal-Code für den Server: damit widerruft er beim Löschen des Kontos die Anmeldung bei Apple
        let code = credential.authorizationCode.flatMap { String(data: $0, encoding: .utf8) } ?? ""
        pending?.resolve(["idToken": token, "name": name, "code": code])
        pending = nil
    }

    public func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        let canceled = (error as? ASAuthorizationError)?.code == .canceled
        pending?.reject(error.localizedDescription, canceled ? "canceled" : "failed")
        pending = nil
    }
}
