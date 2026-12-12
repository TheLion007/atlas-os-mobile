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

    Function("canPin") { AppWidgetManager.getInstance(context).isRequestPinAppWidgetSupported }

    // Android's own dialog to put a widget on the home screen.
    AsyncFunction("pin") { wide: Boolean ->
      val widget = if (wide) TodayWidget::class.java else NextWidget::class.java
      AppWidgetManager.getInstance(context).requestPinAppWidget(ComponentName(context, widget), null, null)
    }
  }
}
