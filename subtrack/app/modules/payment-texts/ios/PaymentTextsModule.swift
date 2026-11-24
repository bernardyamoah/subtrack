import ExpoModulesCore

// Reads what AddPaymentTextIntent (copied into the app target by plugins/with-payment-text-intent.js) stored.
// Both sides use the same UserDefaults key; the intent runs in the app's own process, so no app group is needed.
public class PaymentTextsModule: Module {
  static let key = "subtrack.paymentTexts"

  public func definition() -> ModuleDefinition {
    Name("PaymentTexts")

    Function("readAll") { () -> [[String: Any]] in
      return (UserDefaults.standard.array(forKey: PaymentTextsModule.key) as? [[String: Any]]) ?? []
    }
  }
}
