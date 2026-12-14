package app.deadline.guide.widget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.content.Context
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Android 쪽은 AppWidgetProvider가 읽는 SharedPreferences(`jebal_widget`)에
 * 스냅샷 JSON을 쓴다. 위젯이 없으면 아무 일도 하지 않는다.
 */
class WidgetBridgeModule : Module() {
  private val prefs = "jebal_widget"

  private fun refresh(context: Context) {
    val provider = ComponentName(context.packageName, "app.deadline.guide.widget.JebalWidgetProvider")
    val ids = AppWidgetManager.getInstance(context).getAppWidgetIds(provider)
    if (ids.isNotEmpty()) {
      context.sendBroadcast(Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
        .setComponent(provider)
        .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids))
    }
  }

  override fun definition() = ModuleDefinition {
    Name("WidgetBridge")

    Function("canFloat") { appContext.reactContext?.let { CompanionService.allowed(it) } ?: false }
    Function("floatPermission") { appContext.currentActivity?.let { CompanionService.request(it) }; Unit }
    Function("floatTask") { json: String ->
      appContext.currentActivity?.let { CompanionService.start(it, json) } ?: false
    }
    Function("floatingId") { CompanionService.activeId }
    Function("syncFloat") { json: String ->
      appContext.reactContext?.let { CompanionService.sync(it, json) }
      Unit
    }

    Function("save") { json: String ->
      appContext.reactContext?.let { context ->
        context.getSharedPreferences(prefs, Context.MODE_PRIVATE)
          .edit()
          .putString("widget", json)
          .apply()
        refresh(context)
      }
      Unit
    }

    Function("clear") {
      appContext.reactContext?.let { context ->
        context.getSharedPreferences(prefs, Context.MODE_PRIVATE)
          .edit()
          .remove("widget")
          .apply()
        refresh(context)
      }
      Unit
    }
  }
}
