import ExpoModulesCore
import WidgetKit

/**
 * 앱과 위젯이 같은 App Group(`group.app.deadline.guide`)의 UserDefaults를 본다.
 * 스냅샷은 작은 JSON 한 덩어리 — 위젯은 이 값만 그리고, 앱 화면은 위젯에 그리지 않는다.
 */
public class WidgetBridgeModule: Module {
  private let suite = "group.app.deadline.guide"
  private let key = "widget"

  public func definition() -> ModuleDefinition {
    Name("WidgetBridge")

    Function("save") { (json: String) in
      UserDefaults(suiteName: self.suite)?.set(json, forKey: self.key)
      if #available(iOS 14.0, *) {
        WidgetCenter.shared.reloadAllTimelines()
      }
    }

    Function("clear") {
      UserDefaults(suiteName: self.suite)?.removeObject(forKey: self.key)
      if #available(iOS 14.0, *) {
        WidgetCenter.shared.reloadAllTimelines()
      }
    }
  }
}
