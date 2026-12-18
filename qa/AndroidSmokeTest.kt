package qa

import android.content.Intent
import android.os.SystemClock
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.UiObject2
import androidx.test.uiautomator.Until
import org.junit.Test
import java.io.File

class AndroidSmokeTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val context = instrumentation.targetContext
    private val device = UiDevice.getInstance(instrumentation)

    // React Native exposes button labels as content descriptions or child text.
    private fun find(label: String): UiObject2? =
        device.findObject(By.descContains(label)) ?: device.findObject(By.textContains(label))

    private fun see(label: String, scroll: Boolean = false): UiObject2 {
        val deadline = SystemClock.elapsedRealtime() + 25000
        var nextSwipe = SystemClock.elapsedRealtime() + 2200
        var swipes = 0
        while (SystemClock.elapsedRealtime() < deadline) {
            find(label)?.let { return it }
            if (scroll && swipes < 6 && SystemClock.elapsedRealtime() >= nextSwipe) {
                val x = device.displayWidth / 2
                device.swipe(x, device.displayHeight * 7 / 10, x, device.displayHeight / 3, 30)
                nextSwipe = SystemClock.elapsedRealtime() + 1400
                swipes++
            }
            SystemClock.sleep(250)
        }
        error("Missing UI: $label")
    }

    private fun tap(label: String, scroll: Boolean = false) {
        see(label, scroll).click()
        SystemClock.sleep(650)
    }

    private fun capture(name: String) {
        val dir = context.getExternalFilesDir(null) ?: return
        device.takeScreenshot(File(dir, "$name.png"))
        device.dumpWindowHierarchy(File(dir, "$name.xml"))
    }

    @Test fun firstSession() {
        val intent = checkNotNull(context.packageManager.getLaunchIntentForPackage(context.packageName))
        context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK))
        try {
            exerciseApp()
        } catch (failure: Throwable) {
            runCatching { capture("failure") }
            throw failure
        }
    }

    private fun exerciseApp() {
        tap("체험 건너뛰기")
        tap("할 일 등록", true)
        val input = checkNotNull(device.wait(Until.findObject(By.clazz("android.widget.EditText")), 10000))
        input.text = "Walk QA"
        tap("등록하기", true)
        tap("기기 알림 없이 저장")
        see("Walk QA")
        tap("다른 앱 위에 캐릭터 띄우기", true)
        tap("매운맛")
        see("이 일에 잔소리 켜기", true)
        capture("companion")
        if (InstrumentationRegistry.getArguments().getString("overlay") != "true") {
            android.util.Log.i("Smoke", "Overlay not requested. Only companion setup was tested.")
            return
        }
        check(android.provider.Settings.canDrawOverlays(context)) { "Overlay permission missing" }
        tap("이 일에 잔소리 켜기")
        val close = "잔소리 종료"
        see("끌어서 이동")
        device.pressHome()
        check(device.wait(Until.gone(By.textContains("Walk QA")), 5000)) { "Task still visible" }
        SystemClock.sleep(2000)
        see("끌어서 이동")
        capture("launcher-overlay")
        val center = see("끌어서 이동").visibleCenter
        check(device.swipe(center.x, center.y, device.displayWidth / 2, device.displayHeight / 2, 24))
        check(device.wait(Until.hasObject(By.textContains("엄마 옮겨도")), 2200)) { "No drag response" }
        capture("launcher-dragged")
        tap(close)
        check(device.wait(Until.gone(By.desc(close)), 5000)) { "Overlay failed to close" }
        check(!device.hasObject(By.descContains("끌어서 이동")))
        capture("launcher-closed")
    }
}
