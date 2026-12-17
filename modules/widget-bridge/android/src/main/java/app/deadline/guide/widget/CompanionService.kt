package app.deadline.guide.widget

import android.app.*
import android.media.AudioManager
import android.speech.tts.TextToSpeech
import android.animation.ValueAnimator
import android.content.*
import android.content.pm.ServiceInfo
import android.graphics.*
import android.graphics.drawable.GradientDrawable
import android.os.*
import android.provider.Settings
import android.view.*
import android.widget.*
import org.json.JSONObject
import java.util.Calendar
import kotlin.math.abs
import kotlin.math.roundToInt

/** One explicit, non-restarting session. No app usage, screen or accessibility access. */
class CompanionService : Service() {
  companion object {
    private const val channel = "floating-task"
    private const val stopAction = "stop"
    @Volatile var activeId: String? = null
      private set
    @Volatile var payload: String? = null
      private set

    fun allowed(context: Context) = Build.VERSION.SDK_INT >= 26 && Settings.canDrawOverlays(context)
    fun request(context: Context) {
      context.startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
        android.net.Uri.parse("package:" + context.packageName)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
    fun start(context: Context, json: String): Boolean {
      if (!allowed(context)) return false
      val id = JSONObject(json).getString("id")
      return try {
        activeId = id
        payload = json
        context.startForegroundService(Intent(context, CompanionService::class.java))
        true
      } catch (_: RuntimeException) {
        activeId = null
        payload = null
        false
      }
    }
    fun sync(context: Context, json: String) {
      val id = activeId ?: return
      if (json.isEmpty() || JSONObject(json).getString("id") != id) {
        activeId = null
        payload = null
        context.stopService(Intent(context, CompanionService::class.java))
      } else payload = json
    }
  }

  private val main = Handler(Looper.getMainLooper())
  private val wm by lazy { getSystemService(WindowManager::class.java)!! }
  private val params by lazy {
    WindowManager.LayoutParams(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
      PixelFormat.TRANSLUCENT).apply { gravity = Gravity.TOP or Gravity.LEFT; x = dp(12); y = dp(180) }
  }
  private lateinit var panel: LinearLayout
  private lateinit var figure: ImageView
  private lateinit var bubble: TextView
  private var lastArt = ""
  private var dragging = false
  private var nextSpeech = 0L
  private var hideAt = 0L
  private var index = 0
  private var lastPhase = ""
  private var lastCue = ""
  private var sulking = false
  private var restUntil = 0L
  private var speech: TextToSpeech? = null
  private var speechReady = false
  private var generation = 0
  private var nextStep = 0L

  private fun releaseVoice() {
    generation++
    speechReady = false
    runCatching { speech?.stop(); speech?.shutdown() }
    speech = null
  }

  private fun prepareVoice() {
    releaseVoice()
    if (JSONObject(payload ?: return).optBoolean("voice")) {
      val session = generation
      speech = runCatching {
        TextToSpeech(this) { status ->
          main.post {
            if (session == generation && status == TextToSpeech.SUCCESS) {
              val engine = speech ?: return@post
              speechReady = runCatching {
                val local = engine.voices.firstOrNull {
                  it.locale.language == "ko" && !it.isNetworkConnectionRequired &&
                    !it.features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)
                }
                local != null && engine.setVoice(local) == TextToSpeech.SUCCESS
              }.getOrDefault(false)
              if (speechReady && ::bubble.isInitialized && panel.parent != null &&
                bubble.visibility == View.VISIBLE && System.currentTimeMillis() < hideAt) {
                payload?.let { data ->
                  if (!getSystemService(KeyguardManager::class.java)!!.isKeyguardLocked &&
                      getSystemService(PowerManager::class.java)!!.isInteractive) announce(JSONObject(data))
                }
              }
            }
          }
        }
      }.getOrNull()
    }
  }

  // Speak only preset lines. No playback on silent, DND, calls or active media.
  private fun announce(data: JSONObject) {
    if (!speechReady || !data.optBoolean("voice")) return
    runCatching {
      val audio = getSystemService(AudioManager::class.java) ?: return
      if (audio.ringerMode != AudioManager.RINGER_MODE_NORMAL || audio.mode != AudioManager.MODE_NORMAL ||
          audio.isMusicActive || getSystemService(NotificationManager::class.java)?.currentInterruptionFilter !=
          NotificationManager.INTERRUPTION_FILTER_ALL) return
      val tone = data.getString("tone")
      speech?.setPitch(when (tone) {
        "mom" -> 1.12f; "boss" -> 0.88f; "professor" -> 0.94f; "roommate" -> 1.18f; else -> 1f
      })
      speech?.setSpeechRate(when (tone) {
        "coach" -> 1.17f; "professor" -> 0.92f; "ex" -> 1.06f; else -> 1f
      })
      speech?.speak(bubble.text, TextToSpeech.QUEUE_FLUSH, null, "companion")
    }
  }

  private fun step(urgent: Boolean) {
    if (!ValueAnimator.areAnimatorsEnabled()) return
    // Peek from the near edge, keeping the close target and window fixed.
    val tilt = if (params.x < resources.displayMetrics.widthPixels / 2) 1f else -1f
    val pace = if (sulking) 420L else if (urgent) 165L else 300L
    if (sulking) {
      figure.animate().rotation(-tilt * 10).translationY(dp(4).toFloat()).setDuration(pace)
        .withEndAction { figure.animate().rotation(0f).translationY(0f).setDuration(600L).start() }.start()
      return
    }
    // Take two small steps inside the avatar area without moving the close button.
    val rise = -dp(if (urgent) 9 else 5).toFloat()
    figure.animate().rotation(tilt * 6).translationX(tilt * dp(5))
      .translationY(rise).setDuration(pace).withEndAction {
        figure.animate().rotation(0f).translationX(tilt * dp(9)).translationY(0f)
          .setDuration(pace).withEndAction {
            figure.animate().rotation(-tilt * 6).translationX(tilt * dp(5)).translationY(rise)
              .setDuration(pace).withEndAction {
                figure.animate().rotation(0f).translationX(0f).translationY(0f).setDuration(pace).start()
              }.start()
          }.start()
      }.start()
  }
  private fun dp(v: Int) = (v * resources.displayMetrics.density).roundToInt()
  private fun close() {
    activeId = null
    payload = null
    main.removeCallbacksAndMessages(null)
    detach()
    stopSelf()
  }
  private fun detach() {
    if (::panel.isInitialized && panel.parent != null) {
      runCatching { speech?.stop() }
      figure.animate().cancel()
      figure.scaleX = 1f
      figure.scaleY = 1f
      figure.rotation = 0f
      figure.translationX = 0f
      figure.translationY = 0f
      dragging = false
      runCatching { wm.removeViewImmediate(panel) }
    }
  }
  override fun onBind(intent: Intent?) = null
  override fun onDestroy() {
    main.removeCallbacksAndMessages(null)
    detach()
    activeId = null
    payload = null
    releaseVoice()
    super.onDestroy()
  }
  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == stopAction || payload == null || !allowed(this)) {
      close()
      return START_NOT_STICKY
    }
    try {
      val manager = getSystemService(NotificationManager::class.java)!!
      manager.createNotificationChannel(NotificationChannel(channel, "화면 위 잔소리", NotificationManager.IMPORTANCE_LOW))
      val stop = PendingIntent.getService(this, 42, Intent(this, CompanionService::class.java).setAction(stopAction),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
      val note = Notification.Builder(this, channel)
        .setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("제발좀해 · 잔소리 중")
        .setContentText("캐릭터를 눌러 할 일로 돌아가세요.").setOngoing(true)
        .addAction(Notification.Action.Builder(null as android.graphics.drawable.Icon?, "종료", stop).build()).build()
      if (Build.VERSION.SDK_INT >= 34)
        startForeground(4201, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
      else startForeground(4201, note)
      if (!::panel.isInitialized) buildPanel()
      main.removeCallbacksAndMessages(null)
      prepareVoice()
      index = 0
      restUntil = 0L
      lastPhase = ""
      nextSpeech = 0L
      main.post(tick)
    } catch (_: Exception) { close() }
    return START_NOT_STICKY
  }

  private fun buildPanel() {
    panel = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
    bubble = TextView(this).apply {
      setTextColor(Color.rgb(32,29,56)); textSize = 14f
      maxWidth = dp(200); setPadding(dp(12), dp(8), dp(12), dp(8))
      background = GradientDrawable().apply { setColor(Color.WHITE); cornerRadius = dp(16).toFloat() }
      visibility = View.GONE
      setOnClickListener {
        runCatching { speech?.stop() }
        visibility = View.GONE
      }
      setOnLongClickListener {
        restUntil = SystemClock.elapsedRealtime() + 600000
        nextSpeech = 0
        detach()
        Toast.makeText(this@CompanionService,"10분 뒤에 다시 올게요.",Toast.LENGTH_SHORT).show()
        true
      }
    }
    panel.addView(bubble)
    val row = LinearLayout(this).apply { clipChildren = false }
    panel.addView(row)
    figure = ImageView(this).apply {
      contentDescription = "할 일 열기 · 끌어서 이동"
      setOnClickListener {
        packageManager.getLaunchIntentForPackage(packageName)?.let { launch ->
          launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
          runCatching { startActivity(launch) }
        }
      }
    }
    row.addView(figure, dp(76), dp(88))
    row.addView(TextView(this).apply {
      text = "×"; textSize = 24f; gravity = Gravity.CENTER
      contentDescription = "잔소리 종료"; setTextColor(Color.WHITE)
      background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(Color.rgb(50,42,92)) }
      setOnClickListener { close() }
    }, dp(44), dp(44))
    var downX = 0f; var downY = 0f; var x = 0; var y = 0
    val slop = ViewConfiguration.get(this).scaledTouchSlop
    figure.setOnTouchListener { view, event ->
      val dx = event.rawX - downX; val dy = event.rawY - downY
      when (event.actionMasked) {
        MotionEvent.ACTION_DOWN -> {
          figure.animate().cancel()
          figure.rotation = 0f
          figure.translationX = 0f
          figure.translationY = 0f
          if (ValueAnimator.areAnimatorsEnabled()) {
            figure.animate().scaleX(0.91f).scaleY(0.91f).setDuration(90L).start()
          }
          downX = event.rawX; downY = event.rawY; x = params.x; y = params.y; dragging = false
        }
        MotionEvent.ACTION_MOVE -> {
          if (abs(dx) > slop || abs(dy) > slop) dragging = true
          if (dragging) {
            params.x = x + dx.roundToInt(); params.y = y + dy.roundToInt()
            runCatching { place() }.onFailure { close() }
          }
        }
        MotionEvent.ACTION_UP -> {
          figure.animate().scaleX(1f).scaleY(1f).setDuration(140L).start()
          if (!dragging) view.performClick() else {
            val data = payload?.let { JSONObject(it) }
            bubble.text = if (data?.optString("level") == "다정하게") "여기서 기다릴게요."
              else when (data?.optString("tone")) {
                "mom" -> "엄마 옮겨도 할 일은 그대로야."
                "professor" -> "자리 이동은 진도에 안 들어갑니다."
                "boss" -> "제 자리만 바뀌고 담당자는 그대로예요."
                "coach" -> "회원님, 이번엔 제가 움직였네요!"
                "roommate" -> "이사 비용은 네가 내라."
                else -> "밀어내는 건 여전히 잘하네."
              }
            bubble.visibility = View.VISIBLE
            hideAt = System.currentTimeMillis() + 2400
            step(false)
          }
          dragging = false
        }
        MotionEvent.ACTION_CANCEL -> {
          dragging = false
          figure.animate().scaleX(1f).scaleY(1f).setDuration(140L).start()
        }
      }
      true
    }
  }

  private fun place() {
    val screen = resources.displayMetrics
    params.x = params.x.coerceIn(0, (screen.widthPixels - maxOf(panel.width, dp(120))).coerceAtLeast(0))
    params.y = params.y.coerceIn(0, (screen.heightPixels - maxOf(panel.height, dp(88)) - dp(64)).coerceAtLeast(0))
    if (panel.parent == null) wm.addView(panel, params) else wm.updateViewLayout(panel, params)
  }

  private val tick = object : Runnable {
    override fun run() {
      try {
        val data = JSONObject(payload ?: return close())
        val now = System.currentTimeMillis()
        if (!allowed(this@CompanionService) || now >= data.getLong("expires")) return close()
        val minute = Calendar.getInstance().run { get(Calendar.HOUR_OF_DAY)*60 + get(Calendar.MINUTE) }
        val start = data.getInt("quietStart"); val end = data.getInt("quietEnd")
        val quiet = if (start <= end) minute in start until end else minute >= start || minute < end
        if (quiet || SystemClock.elapsedRealtime() < restUntil || now < data.getLong("pause") || getSystemService(KeyguardManager::class.java)!!.isKeyguardLocked ||
            !getSystemService(PowerManager::class.java)!!.isInteractive) {
          detach()
        } else if (!dragging) {
          val left = data.getLong("due") - now
          val phase = when {
            left <= 0 -> "late"
            left <= 600000 -> "last"
            left <= 3600000 -> "frenzy"
            left <= 86400000 -> "urgent"
            else -> "calm"
          }
          val cue = data.getJSONObject("cue")
          val initial = cue.getString("initial")
          val gentle = data.getString("level") == "다정하게"
          val finalStretch = now >= cue.getLong("finalAt")
          sulking = !gentle && !finalStretch && initial == "sulking"
          val art = data.getString("tone") + "_" + when {
            gentle || sulking -> "calm"
            finalStretch || data.getString("level") == "매운맛" ||
              initial == "angry" || initial == "boiling" -> "frenzy"
            initial == "impatient" || now >= cue.getLong("hurryAt") -> "urgent"
            else -> "calm"
          }
          if (initial != lastCue) {
            lastCue = initial
            index = 0
            nextSpeech = 0L
          }
          if (art != lastArt) {
            figure.setImageBitmap(assets.open("$art.png").use { BitmapFactory.decodeStream(it) })
            lastArt = art
          }
          if (now >= nextSpeech || phase != lastPhase) {
            val lines = data.getJSONArray(phase)
            if (phase != lastPhase) index = 0
            bubble.text = lines.getString(index++ % lines.length())
            bubble.visibility = View.VISIBLE
            hideAt = now + 8000
            nextSpeech = now + when (phase) {
              "last" -> 45000L
              "frenzy" -> 90000L
              "urgent", "late" -> 180000L
              else -> 300000L
            }
            lastPhase = phase
            announce(data)
            nextStep = 0L
          } else if (now >= hideAt) bubble.visibility = View.GONE
          if (now >= nextStep) {
            val urgent = art.endsWith("_frenzy")
            step(urgent)
            nextStep = now + if (urgent) 8000 else 16000
          }
          place()
        }
        main.postDelayed(this, 2000)
      } catch (_: Exception) { close() }
    }
  }
}
