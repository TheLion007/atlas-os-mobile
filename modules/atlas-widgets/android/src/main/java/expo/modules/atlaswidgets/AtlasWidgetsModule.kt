package expo.modules.atlaswidgets

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AtlasWidgetsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("AtlasWidgets")

    AsyncFunction("update") { json: String? -> Widgets.save(context, json) }

    // What the Stopwatch widget timed, handed over once.
    AsyncFunction("takeSessions") { Chrono.take(context) }

    Function("canPin") { AppWidgetManager.getInstance(context).isRequestPinAppWidgetSupported }

    // Android's own dialog to put a widget on the home screen.
    AsyncFunction("pin") { kind: String ->
      val widget = when (kind) {
        "today" -> TodayWidget::class.java
        "done" -> DoneWidget::class.java
        "chrono" -> ChronoWidget::class.java
        "progress" -> ProgressWidget::class.java
        "assistant" -> AssistantWidget::class.java
        "resume" -> ResumeWidget::class.java
        "week" -> WeekWidget::class.java
        "worked" -> WorkedWidget::class.java
        "sync" -> SyncWidget::class.java
        "due" -> DueWidget::class.java
        "streak" -> StreakWidget::class.java
        "month" -> MonthWidget::class.java
        "shortcuts" -> ShortcutsWidget::class.java
        else -> NextWidget::class.java
      }
      AppWidgetManager.getInstance(context).requestPinAppWidget(ComponentName(context, widget), null, null)
    }
  }
}
