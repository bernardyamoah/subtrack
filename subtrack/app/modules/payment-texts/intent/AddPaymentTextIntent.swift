import AppIntents
import Foundation

// The Shortcuts action "Add payment text" (BRIEF.md › I). A personal automation ("When I get a message that
// contains GHS", Run Immediately) passes the message and its sender here. Nothing is parsed or sent anywhere:
// the text is kept on the phone and subtrack reads it next time it runs (modules/payment-texts).
// Copied into the app target by plugins/with-payment-text-intent.js, because Shortcuts only lists actions
// that live in the app itself.

@available(iOS 16.0, *)
struct AddPaymentTextIntent: AppIntent {
  static var title: LocalizedStringResource = "Add payment text"
  static var description = IntentDescription("Hands a payment text to subtrack. It stays on your phone.")
  static var openAppWhenRun: Bool = false

  @Parameter(title: "Message")
  var message: String

  @Parameter(title: "Sender")
  var sender: String?

  static var parameterSummary: some ParameterSummary {
    Summary("Add \(\.$message) from \(\.$sender)")
  }

  func perform() async throws -> some IntentResult {
    let key = "subtrack.paymentTexts"
    let body = message.trimmingCharacters(in: .whitespacesAndNewlines)
    if body.isEmpty { return .result() }
    var list = (UserDefaults.standard.array(forKey: key) as? [[String: Any]]) ?? []
    // The same text twice (a Shortcut run again by hand) is kept once.
    if let last = list.last, last["body"] as? String == body { return .result() }
    list.append(["sender": sender ?? "", "body": body, "receivedAtMs": Date().timeIntervalSince1970 * 1000])
    if list.count > 2000 { list.removeFirst(list.count - 2000) }
    UserDefaults.standard.set(list, forKey: key)
    return .result()
  }
}
