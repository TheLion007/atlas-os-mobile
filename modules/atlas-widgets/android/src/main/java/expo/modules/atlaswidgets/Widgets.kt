package expo.modules.atlaswidgets

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

/**
 * The two widgets of the design. The app writes a snapshot of the plan (src/widget/snapshot.ts,
 * already worded); here only the clock is applied to it. Locked projects are never in the plan.
 */
object Widgets {
  const val TICK = "expo.modules.atlaswidgets.TICK"
  private const val PREFS = "atlas_widgets"
  private const val PLAN = "plan"

  fun save(context: Context, json: String?) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(PLAN, json).apply()
    render(context)
  }

  fun render(context: Context) {
    val manager = AppWidgetManager.getInstance(context)
    val next = manager.getAppWidgetIds(ComponentName(context, NextWidget::class.java))
    val today = manager.getAppWidgetIds(ComponentName(context, TodayWidget::class.java))
    if (next.isEmpty() && today.isEmpty()) return
    val plan = read(context)
    if (next.isNotEmpty()) manager.updateAppWidget(next, nextViews(context, plan))
    if (today.isNotEmpty()) manager.updateAppWidget(today, todayViews(context, plan))
    schedule(context, plan)
  }

  private fun read(context: Context): JSONObject? = try {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(PLAN, null)?.let { JSONObject(it) }
  } catch (e: Exception) {
    null
  }

  private fun todayKey() = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
  private fun minutesNow() = Calendar.getInstance().let { it.get(Calendar.HOUR_OF_DAY) * 60 + it.get(Calendar.MINUTE) }

  private fun day(plan: JSONObject): JSONObject? {
    val days = plan.getJSONArray("days")
    val key = todayKey()
    return (0 until days.length()).map { days.getJSONObject(it) }.firstOrNull { it.getString("day") == key }
  }

  /** The blocks of the day that have not ended yet. */
  private fun remaining(day: JSONObject): List<JSONObject> {
    val blocks = day.getJSONArray("blocks")
    val now = minutesNow()
    return (0 until blocks.length()).map { blocks.getJSONObject(it) }.filter { it.getInt("to") > now }
  }

  /**
   * What a widget lists: the blocks still to come, else all of the day's. A block whose hour has
   * passed is not done: the PC takes a finished task out of the plan.
   */
  private fun shown(day: JSONObject): List<JSONObject> = remaining(day).ifEmpty {
    val blocks = day.getJSONArray("blocks")
    (0 until blocks.length()).map { blocks.getJSONObject(it) }
  }

  private fun tone(context: Context, name: String) = context.getColor(
    when (name) {
      "salmon" -> R.color.atlas_salmon
      "amber" -> R.color.atlas_amber
      else -> R.color.atlas_steel
    },
  )

  private fun views(context: Context, layout: Int): RemoteViews {
    val views = RemoteViews(context.packageName, layout)
    val intent = context.packageManager.getLaunchIntentForPackage(context.packageName)
    if (intent != null) {
      val open = PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
      views.setOnClickPendingIntent(R.id.root, open)
    }
    return views
  }

  private fun message(views: RemoteViews, title: String, body: String?, pip: Boolean) {
    views.setViewVisibility(R.id.message, View.VISIBLE)
    views.setViewVisibility(R.id.content, View.GONE)
    views.setViewVisibility(R.id.message_pip, if (pip) View.VISIBLE else View.GONE)
    views.setTextViewText(R.id.message_title, title)
    if (body != null) views.setTextViewText(R.id.message_body, body)
  }

  private fun content(views: RemoteViews) {
    views.setViewVisibility(R.id.message, View.GONE)
    views.setViewVisibility(R.id.content, View.VISIBLE)
  }

  /** Nothing to show today: says why and returns true; false when there are blocks. */
  private fun nothingLeft(views: RemoteViews, plan: JSONObject?, pip: Boolean): Boolean {
    if (plan == null) {
      message(views, "Atlas OS", null, pip)
      return true
    }
    val texts = plan.getJSONObject("texts")
    val day = day(plan)
    if (day == null) {
      message(views, "Atlas OS", texts.getString("outOfDate"), pip)
      return true
    }
    if (day.getJSONArray("blocks").length() > 0) return false
    message(views, texts.getString("free"), day.getString("next"), pip)
    return true
  }

  private fun nextViews(context: Context, plan: JSONObject?): RemoteViews {
    val views = views(context, R.layout.atlas_widget_next)
    if (nothingLeft(views, plan, true)) return views
    val block = shown(day(plan!!)!!).first()
    val color = tone(context, block.getString("tone"))
    content(views)
    views.setInt(R.id.dot, "setColorFilter", color)
    views.setTextColor(R.id.reason, color)
    views.setTextViewText(R.id.reason, block.getString("reason"))
    views.setTextViewText(R.id.time, block.getString("start"))
    views.setTextViewText(R.id.title, block.getString("title"))
    val project = block.getString("project")
    val detail = listOf(project, block.optString("intensity")).filter { it.isNotEmpty() }.joinToString(" · ")
    views.setViewVisibility(R.id.project_row, if (detail.isEmpty()) View.GONE else View.VISIBLE)
    views.setTextViewText(R.id.project, detail)
    views.setViewVisibility(R.id.square, if (project.isEmpty()) View.GONE else View.VISIBLE)
    if (project.isNotEmpty()) {
      views.setInt(R.id.square, "setColorFilter", projectColor(context, block.getString("color")))
    }
    return views
  }

  private fun projectColor(context: Context, value: String): Int = try {
    Color.parseColor(value)
  } catch (e: IllegalArgumentException) {
    context.getColor(R.color.atlas_faint)
  }

  private fun todayViews(context: Context, plan: JSONObject?): RemoteViews {
    val views = views(context, R.layout.atlas_widget_today)
    if (nothingLeft(views, plan, false)) return views
    val day = day(plan!!)!!
    val texts = plan.getJSONObject("texts")
    val offline = plan.getString("offline")
    val syncedAt = plan.getLong("syncedAt")
    val sameDay = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date(syncedAt)) == todayKey()
    val time = SimpleDateFormat(if (sameDay) "HH:mm" else "d/M HH:mm", Locale.getDefault()).format(Date(syncedAt))
    content(views)
    views.setTextViewText(R.id.heading, if (offline.isEmpty()) texts.getString("today") else offline)
    views.setTextColor(R.id.heading, context.getColor(if (offline.isEmpty()) R.color.atlas_fg else R.color.atlas_amber))
    views.setTextViewText(R.id.total, if (offline.isEmpty()) day.getString("total") else "")
    views.setTextViewText(R.id.sync, texts.getString("synced").replace("{time}", time))
    views.setViewVisibility(R.id.footer, if (offline.isEmpty()) View.GONE else View.VISIBLE)
    views.setTextViewText(R.id.footer, texts.getString("lastCopy").replace("{time}", time))
    views.removeAllViews(R.id.rows)
    shown(day).take(3).forEachIndexed { index, block ->
      val row = RemoteViews(context.packageName, R.layout.atlas_widget_row)
      row.setTextViewText(R.id.row_time, block.getString("start"))
      row.setTextViewText(R.id.row_title, block.getString("title"))
      row.setTextViewText(
        R.id.row_duration,
        listOf(block.optString("intensity"), block.getString("duration")).filter { it.isNotEmpty() }.joinToString(" · "),
      )
      row.setInt(R.id.row_dot, "setColorFilter", tone(context, block.getString("tone")))
      // An old copy, or not the next one: quieter.
      if (offline.isNotEmpty() || index > 0) row.setTextColor(R.id.row_title, context.getColor(R.color.atlas_muted))
      views.addView(R.id.rows, row)
    }
    return views
  }

  /** Redraws when the next block ends, or just after midnight. Inexact: no permission needed. */
  private fun schedule(context: Context, plan: JSONObject?) {
    if (plan == null) return
    val end = day(plan)?.let { d -> remaining(d).map { it.getInt("to") }.minOrNull() } ?: (24 * 60)
    val at = Calendar.getInstance()
    at.set(Calendar.HOUR_OF_DAY, 0)
    at.set(Calendar.MINUTE, 0)
    at.set(Calendar.SECOND, 5)
    at.add(Calendar.MINUTE, end)
    val tick = Intent(context, NextWidget::class.java).setAction(TICK)
    val pending = PendingIntent.getBroadcast(context, 1, tick, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    context.getSystemService(AlarmManager::class.java)?.set(AlarmManager.RTC, at.timeInMillis, pending)
  }
}

open class AtlasWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    Widgets.render(context)
  }

  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == Widgets.TICK) Widgets.render(context) else super.onReceive(context, intent)
  }
}

class NextWidget : AtlasWidget()

class TodayWidget : AtlasWidget()
