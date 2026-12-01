package app.deadline.guide.widget

import android.content.Context
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Android 쪽은 AppWidgetProvider가 읽는 SharedPreferences(`jebal_widget`)에
 * 스냅샷 JSON을 쓴다. 위젯이 없으면 아무 일도 하지 않는다.
 */
class WidgetBridgeModule : Module() {
  private val prefs = "jebal_widget"

  override fun definition() = ModuleDefinition {
    Name("WidgetBridge")

    Function("save") { json: String ->
      val context = appContext.reactContext ?: return@Function
      context.getSharedPreferences(prefs, Context.MODE_PRIVATE)
        .edit()
        .putString("widget", json)
        .apply()
      JebalWidgetProvider.refresh(context)
    }

    Function("clear") {
      val context = appContext.reactContext ?: return@Function
      context.getSharedPreferences(prefs, Context.MODE_PRIVATE)
        .edit()
        .remove("widget")
        .apply()
      JebalWidgetProvider.refresh(context)
    }
  }
}
