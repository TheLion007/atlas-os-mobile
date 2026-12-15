package expo.modules.atlaswidgets

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.os.Bundle
import android.os.SystemClock
import android.text.format.DateUtils
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

/**
 * The widgets of the design. The app writes a snapshot of the day (src/widget/snapshot.ts, already
 * worded, locked projects already left out); here only the clock and the size are applied to it.
 * A widget is a picture redrawn on each event and at least every 30 minutes: nothing animates but
 * the native Chronometer.
 */
object Widgets {
  const val TICK = "expo.modules.atlaswidgets.TICK"
  private const val PREFS = "atlas_widgets"
  private const val PLAN = "plan"
  private const val HALF_HOUR = 30 * 60 * 1000L

  val PROVIDERS: List<Class<out AtlasWidget>> = listOf(
    NextWidget::class.java, TodayWidget::class.java, DoneWidget::class.java, ChronoWidget::class.java, ProgressWidget::class.java,
    AssistantWidget::class.java, ResumeWidget::class.java, WeekWidget::class.java, WorkedWidget::class.java, SyncWidget::class.java,
    DueWidget::class.java, StreakWidget::class.java, MonthWidget::class.java, ShortcutsWidget::class.java,
  )

  fun save(context: Context, json: String?) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(PLAN, json).apply()
    History.record(context, json)
    render(context)
  }

  fun render(context: Context) {
    val manager = AppWidgetManager.getInstance(context)
    val plan = read(context)
    var any = false
    for (provider in PROVIDERS) {
      for (id in manager.getAppWidgetIds(ComponentName(context, provider))) {
        any = true
        val sized = size(manager.getAppWidgetOptions(id))
        // A snapshot the app wrote before an update lacks the new fields: say so rather than crash.
        val views = try {
          build(context, provider, plan, sized)
        } catch (e: Exception) {
          card(context, "Atlas OS").also { message(it, R.drawable.atlas_widget_nap, "Atlas OS", "") }
        }
        manager.updateAppWidget(id, views)
      }
    }
    if (any) schedule(context)
  }

  private fun read(context: Context): JSONObject? = try {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(PLAN, null)?.let { JSONObject(it) }
  } catch (e: Exception) {
    null
  }

  /** Width and height in dp of the widget as it is on the home screen. */
  class Size(val w: Int, val h: Int)

  private fun size(options: Bundle?): Size = Size(
    options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 168) ?: 168,
    options?.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 168) ?: 168,
  )

  private fun todayKey() = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

  private fun tone(context: Context, name: String) = context.getColor(
    when (name) {
      "salmon" -> R.color.atlas_salmon
      "amber" -> R.color.atlas_amber
      else -> R.color.atlas_steel
    },
  )

  private fun projectColor(context: Context, value: String): Int = try {
    Color.parseColor(value)
  } catch (e: IllegalArgumentException) {
    context.getColor(R.color.atlas_faint)
  }

  private fun open(context: Context): PendingIntent? {
    val intent = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
    return PendingIntent.getActivity(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun card(context: Context, description: String): RemoteViews {
    val views = RemoteViews(context.packageName, R.layout.atlas_widget_card)
    open(context)?.let { views.setOnClickPendingIntent(R.id.root, it) }
    views.setContentDescription(R.id.root, description)
    return views
  }

  private fun message(views: RemoteViews, pip: Int, title: String, body: String) {
    views.setViewVisibility(R.id.message, View.VISIBLE)
    views.setViewVisibility(R.id.content, View.GONE)
    views.setImageViewResource(R.id.message_pip, pip)
    views.setTextViewText(R.id.message_title, title)
    views.setTextViewText(R.id.message_body, body)
    views.setViewVisibility(R.id.message_body, if (body.isEmpty()) View.GONE else View.VISIBLE)
  }

  private fun content(views: RemoteViews) {
    views.setViewVisibility(R.id.message, View.GONE)
    views.setViewVisibility(R.id.content, View.VISIBLE)
    for (id in intArrayOf(R.id.art, R.id.big, R.id.chrono, R.id.side_buttons, R.id.bottom_buttons, R.id.footer, R.id.side, R.id.chart, R.id.side_c)) {
      views.setViewVisibility(id, View.GONE)
    }
    views.setViewVisibility(R.id.header, View.VISIBLE)
    views.setViewVisibility(R.id.middle, View.VISIBLE)
    views.setViewVisibility(R.id.sub, View.VISIBLE)
    views.removeAllViews(R.id.rows)
  }

  /** Pip's picture: nap when nothing is planned, joy from half the day done, else at rest. */
  private fun pip(today: JSONObject): Int = when {
    today.optInt("total") == 0 -> R.drawable.atlas_widget_nap
    today.optInt("percent") >= 50 -> R.drawable.atlas_widget_joy
    else -> R.drawable.atlas_widget_pip
  }

  private class Day(val plan: JSONObject, val texts: JSONObject, val today: JSONObject, val rows: List<JSONObject>)

  /** The snapshot's day, or null (and the message to show) when there is none for today. */
  private fun snapshotDay(plan: JSONObject?): Pair<Day?, Pair<String, String>?> {
    if (plan == null) return Pair(null, Pair("Atlas OS", ""))
    val texts = plan.getJSONObject("texts")
    val today = plan.optJSONObject("today")
    // A snapshot written by an older app has no "today": it is redrawn at the next sync.
    if (today == null || today.optString("day") != todayKey()) {
      return Pair(null, Pair("Atlas OS", texts.getString("outOfDate")))
    }
    val array = today.optJSONArray("rows") ?: JSONArray()
    return Pair(Day(plan, texts, today, (0 until array.length()).map { array.getJSONObject(it) }), null)
  }

  private fun build(context: Context, provider: Class<out AtlasWidget>, plan: JSONObject?, size: Size): RemoteViews {
    val (day, empty) = snapshotDay(plan)
    val views = card(context, "Atlas OS")
    if (day == null) {
      message(views, R.drawable.atlas_widget_nap, empty!!.first, empty.second)
      return views
    }
    content(views)
    views.setImageViewResource(R.id.pip, pip(day.today))
    return when (provider) {
      DoneWidget::class.java -> doneView(context, views, day, size)
      ChronoWidget::class.java -> chronoView(context, views, day, size)
      ProgressWidget::class.java -> progressView(context, views, day, size)
      TodayWidget::class.java -> listView(context, views, day, size)
      AssistantWidget::class.java -> assistantView(context, views, day, size)
      ResumeWidget::class.java -> resumeView(context, views, day, size)
      WeekWidget::class.java -> weekView(context, views, day, size)
      WorkedWidget::class.java -> workedView(context, views, day, size)
      SyncWidget::class.java -> syncView(context, views, day, size)
      DueWidget::class.java -> dueView(context, views, day, size)
      StreakWidget::class.java -> streakView(context, views, day, size)
      MonthWidget::class.java -> monthView(context, views, day, size)
      ShortcutsWidget::class.java -> shortcutsView(context, views, day, size)
      else -> nowView(context, views, day, size)
    }
  }

  // ----- Done today

  private fun doneView(context: Context, views: RemoteViews, day: Day, size: Size): RemoteViews {
    val done = day.rows.filter { it.optBoolean("done") }
    views.setTextViewText(R.id.heading, day.texts.getString("doneTitle"))
    views.setContentDescription(R.id.root, "${day.texts.getString("doneTitle")}, ${day.today.getString("count")}")
    if (done.isEmpty()) {
      message(views, pip(day.today), day.texts.getString("doneTitle"), day.texts.getString("nothingDone"))
      return views
    }
    views.setViewVisibility(R.id.side, View.VISIBLE)
    views.setTextViewText(R.id.side, day.today.getString("count"))
    views.setViewVisibility(R.id.big, View.VISIBLE)
    views.setTextViewText(R.id.big, day.today.getString("workedText"))
    views.setTextViewText(R.id.sub, day.texts.getString("worked").replace("{time}", "").trim())
    val max = if (size.h < 120) 0 else if (size.h < 200) 2 else 8
    done.take(max).forEach { addRow(context, views, it, true) }
    return views
  }

  // ----- Day progress

  private fun progressView(context: Context, views: RemoteViews, day: Day, size: Size): RemoteViews {
    val today = day.today
    val percent = today.optInt("percent")
    val count = today.getString("count")
    views.setTextViewText(R.id.heading, day.texts.getString("progressTitle"))
    views.setContentDescription(R.id.root, "${day.texts.getString("progressTitle")}, $count, $percent %")
    val compact = size.h < 100
    views.setViewVisibility(R.id.header, if (compact) View.GONE else View.VISIBLE)
    views.setViewVisibility(R.id.art, View.VISIBLE)
    views.setImageViewBitmap(R.id.art, ring(context, percent))
    views.setViewVisibility(R.id.big, View.VISIBLE)
    views.setTextViewText(R.id.big, "$percent %")
    views.setTextViewText(R.id.sub, count)
    when (today.optString("end")) {
      "finished" -> views.setTextViewText(R.id.sub, day.texts.getString("dayDone"))
      "closed" -> views.setTextViewText(R.id.sub, day.texts.getString("dayClosed"))
    }
    if (size.h >= 150 && size.w >= 250) day.rows.take(3).forEach { addRow(context, views, it, false) }
    return views
  }

  /** The ring, drawn as a picture at each refresh. */
  private fun ring(context: Context, percent: Int): Bitmap {
    val px = 168
    val bitmap = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    val stroke = 16f
    val box = RectF(stroke, stroke, px - stroke, px - stroke)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.STROKE
      strokeWidth = stroke
      strokeCap = Paint.Cap.ROUND
    }
    paint.color = context.getColor(R.color.atlas_border)
    canvas.drawArc(box, 0f, 360f, false, paint)
    if (percent > 0) {
      paint.color = context.getColor(if (percent >= 100) R.color.widget_green else R.color.widget_accent)
      canvas.drawArc(box, -90f, 360f * percent.coerceAtMost(100) / 100f, false, paint)
    }
    return bitmap
  }

  // ----- To do now

  private fun nowView(context: Context, views: RemoteViews, day: Day, size: Size): RemoteViews {
    val row = day.rows.firstOrNull { it.optString("state") == "todo" } ?: day.rows.firstOrNull { it.optString("state") == "resume" }
    views.setTextViewText(R.id.heading, day.texts.getString("nowTitle"))
    if (row == null) {
      val finished = day.today.optString("end")
      val title = when (finished) {
        "finished" -> day.texts.getString("dayDone")
        "closed" -> day.texts.getString("dayClosed")
        else -> day.texts.getString("nothingNow")
      }
      message(views, pip(day.today), title, "")
      return views
    }
    val title = row.getString("title")
    views.setContentDescription(R.id.root, "${day.texts.getString("nowTitle")}, $title")
    views.setViewVisibility(R.id.big, View.VISIBLE)
    views.setTextViewText(R.id.big, row.optString("start").ifEmpty { row.getString("duration") })
    views.setTextViewText(R.id.sub, title)
    views.setInt(R.id.sub, "setMaxLines", 2)
    val details = listOf(row.optString("intensity"), row.getString("duration"), row.optString("remainingText"))
      .filter { it.isNotEmpty() }.joinToString(" · ")
    views.setViewVisibility(R.id.side, View.VISIBLE)
    views.setTextViewText(R.id.side, details)
    // Start the chronometer on this task, or pause it if it is already the one timed.
    val timed = Chrono.current(context)
    val running = timed.state == "running" && timed.taskId == row.getString("id")
    views.setViewVisibility(R.id.bottom_buttons, View.VISIBLE)
    views.setTextViewText(R.id.bottom_a, day.texts.getString(if (running) "pause" else "startLabel"))
    views.setOnClickPendingIntent(
      R.id.bottom_a,
      if (running) Chrono.intent(context, Chrono.TOGGLE)
      else Chrono.intent(context, Chrono.START, row.getString("title"), row.getString("id"), row.optString("projectId")),
    )
    return views
  }

  // ----- Day list

  private fun listView(context: Context, views: RemoteViews, day: Day, size: Size): RemoteViews {
    val texts = day.texts
    val offline = day.plan.optString("offline")
    val syncedAt = day.plan.optLong("syncedAt")
    val sameDay = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date(syncedAt)) == todayKey()
    val time = SimpleDateFormat(if (sameDay) "HH:mm" else "d/M HH:mm", Locale.getDefault()).format(Date(syncedAt))
    views.setTextViewText(R.id.heading, if (offline.isEmpty()) texts.getString("today") else offline)
    views.setTextColor(R.id.heading, context.getColor(if (offline.isEmpty()) R.color.atlas_fg else R.color.atlas_amber))
    views.setViewVisibility(R.id.middle, View.GONE)
    views.setViewVisibility(R.id.side, View.VISIBLE)
    views.setTextViewText(R.id.side, day.today.getString("count"))
    views.setContentDescription(R.id.root, "${texts.getString("today")}, ${day.today.getString("count")}")
    if (offline.isNotEmpty()) {
      views.setViewVisibility(R.id.footer, View.VISIBLE)
      views.setTextViewText(R.id.footer, texts.getString("lastCopy").replace("{time}", time))
    }
    if (day.rows.isEmpty()) {
      message(views, R.drawable.atlas_widget_nap, texts.getString("free"), "")
      return views
    }
    val max = if (size.h < 120) 2 else if (size.h < 200) 4 else 9
    day.rows.take(max).forEach { addRow(context, views, it, false) }
    return views
  }

  private fun addRow(context: Context, views: RemoteViews, block: JSONObject, doneOnly: Boolean) {
    val row = RemoteViews(context.packageName, R.layout.atlas_widget_row)
    val done = block.optBoolean("done")
    val resume = block.optString("state") == "resume"
    val start = block.optString("start")
    row.setViewVisibility(R.id.row_time, if (start.isEmpty() || doneOnly) View.GONE else View.VISIBLE)
    row.setTextViewText(R.id.row_time, start)
    row.setTextViewText(R.id.row_title, block.getString("title"))
    val extra = when {
      done -> listOf(block.optString("workedText").ifEmpty { block.getString("duration") })
      resume -> listOf(block.optString("remainingText"))
      else -> listOf(block.optString("intensity"), block.getString("duration"))
    }
    row.setTextViewText(R.id.row_duration, extra.filter { it.isNotEmpty() }.joinToString(" · "))
    row.setInt(R.id.row_check, "setBackgroundResource", if (done) R.drawable.atlas_widget_check_on else R.drawable.atlas_widget_check_off)
    row.setTextViewText(R.id.row_check, if (done) "✓" else "")
    row.setInt(R.id.row_dot, "setColorFilter", projectColor(context, block.optString("color")))
    // Finished and to-resume tasks are quieter than what is still to do. Ticking is in the app.
    row.setTextColor(R.id.row_title, context.getColor(if (done || resume) R.color.atlas_muted else R.color.atlas_fg))
    open(context)?.let { row.setOnClickPendingIntent(R.id.row_root, it) }
    views.addView(R.id.rows, row)
  }


  // ----- My assistant (Pip)

  private fun assistantView(context: Context, views: RemoteViews, day: Day, size: Size): RemoteViews {
    val line = day.plan.optString("pipLine")
    views.setTextViewText(R.id.heading, day.texts.getString("assistantTitle"))
    views.setViewVisibility(R.id.header, if (size.h < 120) View.GONE else View.VISIBLE)
    views.setViewVisibility(R.id.art, View.VISIBLE)
    views.setImageViewResource(R.id.art, pip(day.today))
    views.setViewVisibility(R.id.big, View.VISIBLE)
    views.setTextViewText(R.id.big, day.today.getString("count"))
    views.setTextViewText(R.id.sub, line)
    views.setInt(R.id.sub, "setMaxLines", 2)
    views.setContentDescription(R.id.root, "${day.texts.getString("assistantTitle")}, $line, ${day.today.getString("count")}")
    return views
  }

  // ----- To resume

  private fun resumeView(context: Context, views: RemoteViews, day: Day, size: Size): RemoteViews {
    val rows = day.rows.filter { it.optString("state") == "resume" }
    views.setTextViewText(R.id.heading, day.texts.getString("resumeTitle"))
    views.setViewVisibility(R.id.middle, View.GONE)
    if (rows.isEmpty()) {
      message(views, pip(day.today), day.texts.getString("resumeTitle"), "–")
      return views
    }
    views.setViewVisibility(R.id.side, View.VISIBLE)
    views.setTextViewText(R.id.side, rows.size.toString())
    views.setContentDescription(R.id.root, "${day.texts.getString("resumeTitle")}, ${rows.size}")
    rows.take(if (size.h < 200) 2 else 5).forEach { r ->
      addRow(context, views, r, false)
      val note = r.optString("partialNote")
      if (note.isNotEmpty() && size.h >= 120) {
        val line = RemoteViews(context.packageName, R.layout.atlas_widget_row)
        line.setViewVisibility(R.id.row_check, View.INVISIBLE)
        line.setViewVisibility(R.id.row_time, View.GONE)
        line.setViewVisibility(R.id.row_dot, View.GONE)
        line.setViewVisibility(R.id.row_duration, View.GONE)
        line.setTextViewText(R.id.row_title, note)
        line.setTextColor(R.id.row_title, context.getColor(R.color.atlas_faint))
        views.addView(R.id.rows, line)
      }
    }
    return views
  }

  // ----- My week

  private fun weekView(context: Context, views: RemoteViews, day: Day, size: Size): RemoteViews {
    val week = day.plan.getJSONObject("week").getJSONArray("days")
    views.setTextViewText(R.id.heading, day.texts.getString("weekTitle"))
    views.setViewVisibility(R.id.middle, View.GONE)
    views.setViewVisibility(R.id.chart, View.VISIBLE)
    views.setImageViewBitmap(R.id.chart, weekChart(context, week, size))
    views.setContentDescription(R.id.root, day.texts.getString("weekTitle"))
    return views
  }

  private fun density(context: Context) = context.resources.displayMetrics.density

  private fun weekChart(context: Context, week: JSONArray, size: Size): Bitmap {
    val d = density(context)
    val w = (size.w * d).toInt().coerceIn(200, 900)
    val h = (size.h * 0.6f * d).toInt().coerceIn(120, 700)
    val bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    val days = (0 until week.length()).map { week.getJSONObject(it) }
    val top = days.maxOfOrNull { it.optInt("planned") }?.coerceAtLeast(60) ?: 60
    val slot = w / 7f
    val bar = slot * 0.5f
    val label = 11f * d
    val base = h - label * 1.8f
    paint.textAlign = Paint.Align.CENTER
    paint.textSize = label
    days.forEachIndexed { i, day ->
      val cx = slot * i + slot / 2
      val full = base * 0.9f * day.optInt("planned") / top
      paint.color = context.getColor(R.color.atlas_border)
      canvas.drawRoundRect(RectF(cx - bar / 2, base - full.coerceAtLeast(4f * d), cx + bar / 2, base), 4f * d, 4f * d, paint)
      val done = base * 0.9f * day.optInt("done") / top
      if (done > 0) {
        paint.color = context.getColor(R.color.widget_green)
        canvas.drawRoundRect(RectF(cx - bar / 2, base - done, cx + bar / 2, base), 4f * d, 4f * d, paint)
      }
      paint.color = context.getColor(if (day.optBoolean("today")) R.color.widget_accent_text else R.color.atlas_faint)
      paint.isFakeBoldText = day.optBoolean("today")
      canvas.drawText(day.optString("label"), cx, h - label * 0.4f, paint)
      paint.isFakeBoldText = false
    }
    return bitmap
  }

  // ----- Time worked

  private fun workedView(context: Context, views: RemoteViews, day: Day, size: Size): RemoteViews {
    val week = day.plan.getJSONObject("week")
    views.setTextViewText(R.id.heading, day.texts.getString("workedTitle"))
    views.setViewVisibility(R.id.big, View.VISIBLE)
    views.setTextViewText(R.id.big, week.getString("workedToday"))
    views.setTextViewText(R.id.sub, "${day.texts.getString("workedToday")} · ${day.texts.getString("workedWeek")} ${week.getString("workedText")}")
    views.setInt(R.id.sub, "setMaxLines", 2)
    views.setContentDescription(
      R.id.root,
      "${day.texts.getString("workedTitle")}, ${day.texts.getString("workedToday")} ${week.getString("workedToday")}, ${day.texts.getString("workedWeek")} ${week.getString("workedText")}",
    )
    return views
  }

  // ----- Last sync

  private fun ago(texts: JSONObject, ms: Long): String {
    val min = (ms / 60000).coerceAtLeast(0)
    return when {
      min < 1 -> texts.getString("agoNow")
      min < 60 -> texts.getString("agoMin").replace("{n}", min.toString())
      min < 1440 -> texts.getString("agoHour").replace("{n}", (min / 60).toString())
      else -> texts.getString("agoDay").replace("{n}", (min / 1440).toString())
    }
  }

  private fun syncView(context: Context, views: RemoteViews, day: Day, size: Size): RemoteViews {
    val age = System.currentTimeMillis() - day.plan.optLong("syncedAt")
    val old = age > 24 * 3600 * 1000L
    val offline = day.plan.optString("offline")
    val compact = size.h < 100
    views.setTextViewText(R.id.heading, day.texts.getString("syncTitle"))
    views.setViewVisibility(R.id.header, if (compact) View.GONE else View.VISIBLE)
    views.setViewVisibility(R.id.big, View.VISIBLE)
    views.setTextViewText(R.id.big, ago(day.texts, age))
    views.setTextViewTextSize(R.id.big, TypedValue.COMPLEX_UNIT_SP, if (compact) 16f else 22f)
    views.setTextColor(R.id.big, context.getColor(if (old) R.color.atlas_amber else R.color.atlas_fg))
    views.setTextViewText(R.id.sub, if (old) day.texts.getString("syncOld") else offline)
    views.setViewVisibility(R.id.sub, if (compact || (!old && offline.isEmpty())) View.GONE else View.VISIBLE)
    views.setInt(R.id.sub, "setMaxLines", 2)
    views.setContentDescription(R.id.root, "${day.texts.getString("syncTitle")}, ${ago(day.texts, age)}")
    return views
  }

  // ----- Next deadline

  private fun dueView(context: Context, views: RemoteViews, day: Day, size: Size): RemoteViews {
    val due = day.plan.optJSONObject("nextDue")
    views.setTextViewText(R.id.heading, day.texts.getString("dueTitle"))
    views.setViewVisibility(R.id.header, if (size.h < 100) View.GONE else View.VISIBLE)
    views.setViewVisibility(R.id.big, View.VISIBLE)
    if (due == null) {
      views.setTextViewText(R.id.big, "–")
      views.setTextViewText(R.id.sub, day.texts.getString("dueNone"))
      return views
    }
    views.setTextViewText(R.id.big, due.getString("when"))
    views.setTextViewTextSize(R.id.big, TypedValue.COMPLEX_UNIT_SP, 20f)
    views.setTextViewText(R.id.sub, due.getString("title"))
    views.setInt(R.id.sub, "setMaxLines", 2)
    if (size.h >= 150 && due.optString("project").isNotEmpty()) {
      views.setViewVisibility(R.id.side, View.VISIBLE)
      views.setTextViewText(R.id.side, due.getString("project"))
    }
    views.setContentDescription(R.id.root, "${day.texts.getString("dueTitle")}, ${due.getString("when")}, ${due.getString("title")}")
    return views
  }

  // ----- Streak

  private fun streakView(context: Context, views: RemoteViews, day: Day, size: Size): RemoteViews {
    val n = History.streak(context)
    views.setTextViewText(R.id.heading, day.texts.getString("streakTitle"))
    views.setViewVisibility(R.id.big, View.VISIBLE)
    views.setTextViewText(R.id.big, n.toString())
    views.setTextViewTextSize(R.id.big, TypedValue.COMPLEX_UNIT_SP, 36f)
    views.setTextViewText(R.id.sub, day.texts.getString("streakDays").replace("{n}", n.toString()))
    views.setContentDescription(R.id.root, "${day.texts.getString("streakTitle")}, ${day.texts.getString("streakDays").replace("{n}", n.toString())}")
    return views
  }

  // ----- 28 days

  private fun monthView(context: Context, views: RemoteViews, day: Day, size: Size): RemoteViews {
    views.setTextViewText(R.id.heading, day.texts.getString("monthTitle"))
    views.setViewVisibility(R.id.middle, View.GONE)
    views.setViewVisibility(R.id.chart, View.VISIBLE)
    views.setImageViewBitmap(R.id.chart, monthChart(context, size))
    views.setContentDescription(R.id.root, day.texts.getString("monthTitle"))
    return views
  }

  private fun monthChart(context: Context, size: Size): Bitmap {
    val d = density(context)
    val side = (minOf(size.w, size.h) * d).toInt().coerceIn(200, 800)
    val bitmap = Bitmap.createBitmap(side, side, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    val cell = side / 7f
    val gap = cell * 0.12f
    val cal = Calendar.getInstance()
    // The last 28 days, the week starting on Monday: four rows of seven, today in the last one.
    val offset = (cal.get(Calendar.DAY_OF_WEEK) + 5) % 7
    for (i in 0 until 28) {
      val back = 27 - i - (6 - offset)
      val c = Calendar.getInstance().apply { add(Calendar.DAY_OF_YEAR, -back) }
      val percent = if (back < 0) -2 else History.percent(context, SimpleDateFormat("yyyy-MM-dd", Locale.US).format(c.time))
      val x = (i % 7) * cell
      val y = (i / 7) * cell
      paint.color = when {
        percent == -2 -> Color.TRANSPARENT
        percent < 0 -> context.getColor(R.color.atlas_border)
        percent >= 100 -> context.getColor(R.color.widget_green)
        percent >= 50 -> context.getColor(R.color.widget_accent)
        else -> (context.getColor(R.color.widget_accent) and 0x00ffffff) or 0x66000000
      }
      canvas.drawRoundRect(RectF(x + gap, y + gap, x + cell - gap, y + cell - gap), cell * 0.2f, cell * 0.2f, paint)
    }
    return bitmap
  }

  // ----- Shortcuts

  private fun shortcutsView(context: Context, views: RemoteViews, day: Day, size: Size): RemoteViews {
    val state = Chrono.current(context)
    views.setTextViewText(R.id.heading, day.texts.getString("shortcutsTitle"))
    views.setViewVisibility(R.id.header, View.GONE)
    views.setViewVisibility(R.id.sub, View.GONE)
    views.setViewVisibility(R.id.side_buttons, View.VISIBLE)
    views.setViewVisibility(R.id.side_c, View.VISIBLE)
    val running = state.state == "running"
    views.setTextViewText(R.id.side_a, if (running) "❚❚" else "▶")
    views.setContentDescription(R.id.side_a, day.texts.getString(if (running) "pause" else "startLabel"))
    views.setOnClickPendingIntent(R.id.side_a, Chrono.intent(context, Chrono.TOGGLE))
    // The app syncs each time it opens: "Sync" opens it, "Open" too.
    views.setTextViewText(R.id.side_b, "↻")
    views.setContentDescription(R.id.side_b, day.texts.getString("sync"))
    views.setTextViewText(R.id.side_c, "≡")
    views.setContentDescription(R.id.side_c, day.texts.getString("openApp"))
    open(context)?.let {
      views.setOnClickPendingIntent(R.id.side_b, it)
      views.setOnClickPendingIntent(R.id.side_c, it)
    }
    return views
  }

  // ----- Stopwatch

  private fun chronoView(context: Context, card: RemoteViews, day: Day, size: Size): RemoteViews {
    val texts = day.texts
    val state = Chrono.current(context)
    val compact = size.h < 100
    // Under 4 cells wide, the time and both buttons do not fit side by side: it gets its own layout.
    val narrow = state.state != "idle" && size.w < 250
    val views = if (narrow) {
      RemoteViews(context.packageName, R.layout.atlas_widget_chrono_narrow).also { own ->
        open(context)?.let { own.setOnClickPendingIntent(R.id.root, it) }
        own.setContentDescription(R.id.root, listOf(texts.getString("chronoTitle"), state.task).filter { it.isNotEmpty() }.joinToString(", "))
      }
    } else {
      card.also {
        it.setTextViewText(R.id.heading, texts.getString("chronoTitle"))
        it.setViewVisibility(R.id.header, if (compact) View.GONE else View.VISIBLE)
        it.setTextViewText(R.id.sub, if (state.task.isNotEmpty()) state.task else if (state.state == "idle") texts.getString("chronoIdle") else "")
        it.setViewVisibility(R.id.side_buttons, View.VISIBLE)
      }
    }
    // The native Chronometer counts on its own: no refresh needed while it runs. Stopped or paused it
    // must not be used: each time the launcher redraws it, it would show the time since its base.
    // The launcher reuses the views it has: the one not wanted is hidden, not only left out.
    if (state.state == "running") {
      views.setViewVisibility(R.id.big, View.GONE)
      views.setViewVisibility(R.id.chrono, View.VISIBLE)
      views.setChronometer(R.id.chrono, SystemClock.elapsedRealtime() - state.elapsed(), null, true)
    } else {
      views.setViewVisibility(R.id.chrono, View.GONE)
      views.setViewVisibility(R.id.big, View.VISIBLE)
      views.setTextViewText(R.id.big, DateUtils.formatElapsedTime(state.elapsed() / 1000))
      views.setTextViewTextSize(R.id.big, TypedValue.COMPLEX_UNIT_SP, 28f)
    }
    val running = state.state == "running"
    views.setTextViewText(R.id.side_a, if (running) "❚❚" else "▶")
    views.setContentDescription(R.id.side_a, texts.getString(if (running) "pause" else "startLabel"))
    views.setOnClickPendingIntent(R.id.side_a, Chrono.intent(context, Chrono.TOGGLE))
    views.setViewVisibility(R.id.side_b, if (state.state == "idle") View.GONE else View.VISIBLE)
    views.setTextViewText(R.id.side_b, "■")
    views.setContentDescription(R.id.side_b, texts.getString("stop"))
    views.setOnClickPendingIntent(R.id.side_b, Chrono.intent(context, Chrono.STOP))
    return views
  }

  /** Redraws at least every 30 minutes (and after midnight): a widget is only a picture. */
  private fun schedule(context: Context) {
    val tick = Intent(context, NextWidget::class.java).setAction(TICK)
    val pending = PendingIntent.getBroadcast(context, 1, tick, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    val midnight = Calendar.getInstance().apply {
      add(Calendar.DAY_OF_YEAR, 1)
      set(Calendar.HOUR_OF_DAY, 0)
      set(Calendar.MINUTE, 0)
      set(Calendar.SECOND, 5)
    }.timeInMillis
    val at = minOf(System.currentTimeMillis() + HALF_HOUR, midnight)
    context.getSystemService(AlarmManager::class.java)?.set(AlarmManager.RTC, at, pending)
  }
}

/**
 * What each day came to, kept on the phone for the Streak and 28 days widgets: only days when the
 * app ran are known, and a day with nothing planned neither makes nor breaks a streak.
 */
object History {
  private const val PREFS = "atlas_history"
  private const val KEY = "days"

  private fun read(context: Context): JSONObject = try {
    JSONObject(context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, "{}") ?: "{}")
  } catch (e: Exception) {
    JSONObject()
  }

  fun record(context: Context, json: String?) {
    if (json == null) {
      context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove(KEY).apply()
      return
    }
    val today = try { JSONObject(json).optJSONObject("today") } catch (e: Exception) { null } ?: return
    val day = today.optString("day")
    if (day.isEmpty()) return
    val all = read(context)
    all.put(day, JSONObject().put("p", today.optInt("percent")).put("t", today.optInt("total")).put("e", today.optString("end")))
    // 60 days are plenty.
    val keys = all.keys().asSequence().sorted().toList()
    keys.dropLast(60).forEach { all.remove(it) }
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, all.toString()).apply()
  }

  /** The day's percentage, or -1 when the app did not see that day. */
  fun percent(context: Context, day: String): Int = read(context).optJSONObject(day)?.let { if (it.optInt("t") == 0) -1 else it.optInt("p") } ?: -1

  /** Days wrapped up in a row, up to today (today counts once it is wrapped up). */
  fun streak(context: Context): Int {
    val all = read(context)
    val fmt = SimpleDateFormat("yyyy-MM-dd", Locale.US)
    val cal = Calendar.getInstance()
    var n = 0
    for (i in 0 until 60) {
      val entry = all.optJSONObject(fmt.format(cal.time))
      val wrapped = entry != null && entry.optString("e").isNotEmpty()
      when {
        wrapped -> n++
        // Today may still be under way; a day with nothing planned is neutral.
        i == 0 -> {}
        entry != null && entry.optInt("t") == 0 -> {}
        else -> return n
      }
      cal.add(Calendar.DAY_OF_YEAR, -1)
    }
    return n
  }
}

/**
 * The stopwatch of the widget: its own small state, kept apart from the app's so that it works
 * with the app closed. What it times is handed to the app by `takeSessions` and joins the history.
 */
object Chrono {
  const val TOGGLE = "chrono.toggle"
  const val STOP = "chrono.stop"
  const val START = "chrono.start"
  private const val PREFS = "atlas_chrono"

  class State(val state: String, val startedAt: Long, val acc: Long, val runStart: Long, val task: String, val taskId: String, val projectId: String) {
    /** Milliseconds timed so far. */
    fun elapsed(now: Long = System.currentTimeMillis()): Long = acc + (if (state == "running") now - runStart else 0L)
  }

  fun current(context: Context): State {
    val p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    return State(
      p.getString("state", "idle") ?: "idle", p.getLong("startedAt", 0), p.getLong("acc", 0), p.getLong("runStart", 0),
      p.getString("task", "") ?: "", p.getString("taskId", "") ?: "", p.getString("projectId", "") ?: "",
    )
  }

  private fun write(context: Context, s: State) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
      .putString("state", s.state).putLong("startedAt", s.startedAt).putLong("acc", s.acc).putLong("runStart", s.runStart)
      .putString("task", s.task).putString("taskId", s.taskId).putString("projectId", s.projectId).apply()
  }

  /** An action of a widget button, run in the background: the app does not open. */
  fun intent(context: Context, action: String, task: String = "", taskId: String = "", projectId: String = ""): PendingIntent {
    val intent = Intent(context, ChronoReceiver::class.java).setAction(action)
      .putExtra("task", task).putExtra("taskId", taskId).putExtra("projectId", projectId)
    return PendingIntent.getBroadcast(context, action.hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  fun apply(context: Context, action: String, task: String, taskId: String, projectId: String, now: Long = System.currentTimeMillis()) {
    val s = current(context)
    when (action) {
      START -> {
        if (s.state != "idle") finish(context, s, now)
        write(context, State("running", now, 0, now, task, taskId, projectId))
      }
      TOGGLE -> when (s.state) {
        "idle" -> write(context, State("running", now, 0, now, "", "", ""))
        "running" -> write(context, State("paused", s.startedAt, s.elapsed(now), 0, s.task, s.taskId, s.projectId))
        else -> write(context, State("running", s.startedAt, s.acc, now, s.task, s.taskId, s.projectId))
      }
      STOP -> if (s.state != "idle") finish(context, s, now)
    }
  }

  /** Keeps what was timed (a minute at least) for the app and goes back to idle. */
  private fun finish(context: Context, s: State, now: Long) {
    val minutes = Math.round(s.elapsed(now) / 60000.0).toInt()
    if (minutes >= 1) {
      val p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      val list = try { JSONArray(p.getString("sessions", "[]")) } catch (e: Exception) { JSONArray() }
      list.put(
        JSONObject().put("startedAt", s.startedAt).put("endedAt", now).put("minutes", minutes)
          .put("task", if (s.task.isEmpty()) JSONObject.NULL else s.task)
          .put("projectId", if (s.projectId.isEmpty()) JSONObject.NULL else s.projectId),
      )
      p.edit().putString("sessions", list.toString()).apply()
    }
    write(context, State("idle", 0, 0, 0, "", "", ""))
  }

  /** What was timed since the last call, once. */
  fun take(context: Context): String {
    val p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val out = p.getString("sessions", "[]") ?: "[]"
    p.edit().remove("sessions").apply()
    return out
  }
}

class ChronoReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.action ?: return
    Chrono.apply(
      context, action, intent.getStringExtra("task") ?: "", intent.getStringExtra("taskId") ?: "", intent.getStringExtra("projectId") ?: "",
    )
    Widgets.render(context)
  }
}

open class AtlasWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    Widgets.render(context)
  }

  override fun onAppWidgetOptionsChanged(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int, newOptions: Bundle?) {
    Widgets.render(context)
  }

  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == Widgets.TICK) Widgets.render(context) else super.onReceive(context, intent)
  }
}

/** To do now. */
class NextWidget : AtlasWidget()

/** The day's list. */
class TodayWidget : AtlasWidget()

class DoneWidget : AtlasWidget()

class ChronoWidget : AtlasWidget()

class ProgressWidget : AtlasWidget()

class AssistantWidget : AtlasWidget()

class ResumeWidget : AtlasWidget()

class WeekWidget : AtlasWidget()

class WorkedWidget : AtlasWidget()

class SyncWidget : AtlasWidget()

class DueWidget : AtlasWidget()

class StreakWidget : AtlasWidget()

class MonthWidget : AtlasWidget()

class ShortcutsWidget : AtlasWidget()
