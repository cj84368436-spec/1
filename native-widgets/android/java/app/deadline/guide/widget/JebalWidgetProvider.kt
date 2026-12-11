package app.deadline.guide.widget

import app.deadline.guide.MainActivity
import app.deadline.guide.R
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews
import org.json.JSONObject
import kotlin.math.ceil

/**
 * 위젯 스냅샷은 WidgetBridgeModule이 SharedPreferences(`jebal_widget`)에 쓴 JSON을 그대로 읽는다.
 * 값이 없거나 깨졌으면 조용히 기본 문구를 보여 준다(위젯 때문에 앱이 죽지 않게).
 */
class JebalWidgetProvider : AppWidgetProvider() {
  companion object {
    private fun read(context: Context): JSONObject? = try {
      val raw = context.getSharedPreferences("jebal_widget", Context.MODE_PRIVATE)
        .getString("widget", null)
      if (raw == null) null else JSONObject(raw)
    } catch (e: Exception) {
      null
    }

    private fun update(context: Context, manager: AppWidgetManager, id: Int) {
      val snap = read(context)
      val views = RemoteViews(context.packageName, R.layout.jebal_widget)
      val debt = snap?.optInt("debtMinutes", 0) ?: 0
      val runaway = snap?.optJSONObject("runaway")
      if (runaway != null) {
        views.setTextViewText(R.id.jebal_title, runaway.optString("name") + " 가출 중")
        views.setTextViewText(R.id.jebal_body, "복귀 미션: " + runaway.optString("mission"))
      } else {
        val due = snap?.optInt("dueToday", 0) ?: 0
        views.setTextViewText(
          R.id.jebal_title,
          "오늘 마감 " + due + "건" + if (debt > 0) " · 딴짓 빚 " + debt + "분" else ""
        )
        val nearest = snap?.optJSONObject("nearest")
        val body = if (nearest != null) {
          // 위젯은 앱이 꺼져 있어도 떠 있으므로, 남은 시간은 저장된 마감 시각으로 지금 다시 센다.
          val minutes = if (nearest.has("due"))
            ceil((nearest.optLong("due", 0) - System.currentTimeMillis()) / 60000.0).toLong()
          else nearest.optLong("minutesLeft", 0)
          val remaining = if (minutes < 0) "${-minutes}분 초과" else "${minutes}분 남음"
          "${nearest.optString("title")} · $remaining"
        } else {
          snap?.optString("line", "오늘은 아직 조용해요.") ?: "오늘은 아직 조용해요."
        }
        views.setTextViewText(R.id.jebal_body, body)
      }
      val link = snap?.optString("link", "jebaljomhae://home") ?: "jebaljomhae://home"
      val intent = Intent(Intent.ACTION_VIEW, Uri.parse(link), context, MainActivity::class.java)
      val pending = PendingIntent.getActivity(
        context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      )
      views.setOnClickPendingIntent(R.id.jebal_root, pending)
      manager.updateAppWidget(id, views)
    }
  }

  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    for (id in ids) update(context, manager, id)
  }
}
