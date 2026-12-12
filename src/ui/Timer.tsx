import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { phoneLanguage, t } from "../i18n";
import { dayHeader, dayKey, duration } from "../plan/format";
import type { Bundle } from "../protocol/bundle";
import { sync } from "../sync/store";
import { colors, fonts, radius } from "../theme";
import { remainingMs, totalMs } from "../timer/timer";
import { workedMs } from "../timer/stopwatch";
import { busy, clockText, finish, history, postpone, reset, setAutoBreaks, setMinutes, setMode, setTarget, toggle, type Work } from "../timer/state";
import { act, tick, useWork } from "../timer/store";
import { Button, Caption, Card, stateWash, Title } from "./kit";

const PRESETS = [25, 50, 90];
const LISTED = 8;
const HISTORY_DAYS = 14;

/** The time, every second while something counts. */
function useSecond(counting: boolean): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    setNow(Date.now());
    if (!counting) return;
    const id = setInterval(() => {
      setNow(Date.now());
      void tick();
    }, 1000);
    return () => clearInterval(id);
  }, [counting]);
  return now;
}

/** The tasks of the plan, today's first: what can be timed. */
function tasksOf(bundle: Bundle | null, today: string): { projectId: string | null; task: string }[] {
  // A session keeps the project and the title: two tasks alike there are one choice here.
  const seen = new Map<string, { projectId: string | null; task: string }>();
  for (const day of bundle?.days.filter((d) => d.day >= today) ?? [])
    for (const b of day.blocks) seen.set(`${b.projectId}|${b.title}`, { projectId: b.projectId, task: b.title });
  return [...seen.values()].slice(0, LISTED);
}

/** The PC's focus timer and stopwatch on the phone, and what was worked. */
export function Timer({ bundle }: { bundle: Bundle | null }) {
  const lang = phoneLanguage();
  const { work, loaded } = useWork();
  const counting = work.timer.running || work.stopwatch.phase === "working" || work.stopwatch.phase === "resting";
  const now = useSecond(counting);
  // A session just ended: give it to the PC right away if it is there.
  const waiting = work.sessions.filter((s) => !s.sent).length;
  useEffect(() => {
    void tick();
  }, []);
  useEffect(() => {
    if (waiting > 0) void sync();
  }, [waiting]);
  if (!loaded) return null;

  const today = dayKey(new Date(now));
  const color = (id: string | null) => bundle?.projects.find((p) => p.id === id)?.color ?? colors.faint;
  const sum = (from: string) => work.sessions.filter((s) => s.day >= from).reduce((n, s) => n + s.minutes, 0);
  const weekAgo = dayKey(new Date(now - 6 * 86_400_000));
  const locked = busy(work);
  const days = history(work.sessions).slice(0, HISTORY_DAYS);

  return (
    <View style={s.gap}>
      <Title>{t("tabTimer")}</Title>
      <View style={s.modes}>
        {(["timer", "stopwatch"] as const).map((m) => (
          <Chip key={m} label={t(m === "timer" ? "modeTimer" : "modeStopwatch")} on={work.mode === m} disabled={locked && work.mode !== m} grow onPress={() => void act((w) => setMode(w, m))} />
        ))}
      </View>

      <Clock work={work} now={now} />

      <Card style={s.card}>
        <Caption>{t("timerTask")}</Caption>
        <View style={s.chips}>
          <Chip label={t("freeWork")} on={work.task === null} disabled={locked} onPress={() => void act((w) => setTarget(w, { projectId: null, task: null }))} />
          {tasksOf(bundle, today).map((x) => (
            <Chip key={`${x.projectId}|${x.task}`} label={x.task} dot={color(x.projectId)} on={work.task === x.task && work.projectId === x.projectId} disabled={locked} onPress={() => void act((w) => setTarget(w, x))} />
          ))}
        </View>
      </Card>

      <Card style={s.card}>
        <Caption>{t("timerHistory")}</Caption>
        <View style={s.totals}>
          {([["timerToday", sum(today)], ["timerWeek", sum(weekAgo)]] as const).map(([label, minutes]) => (
            <View key={label} style={s.total}>
              <Text style={s.totalValue}>{duration(minutes)}</Text>
              <Text style={s.small}>{t(label)}</Text>
            </View>
          ))}
        </View>
        {days.length === 0 && <Text style={s.small}>{t("timerEmpty")}</Text>}
        {days.map((d) => (
          <View key={d.day} style={s.day}>
            <View style={s.between}>
              <Text style={s.dayName}>{dayHeader(d.day, lang)}</Text>
              <Text style={s.mono}>{duration(d.minutes)}</Text>
            </View>
            {d.sessions.map((x) => (
              <View key={x.id} style={s.row}>
                <Text style={s.mono}>{`${x.from}–${x.to}`}</Text>
                <View style={[s.square, { backgroundColor: color(x.projectId) }]} />
                <View style={{ flex: 1 }}>
                  <Text style={s.name} numberOfLines={1}>
                    {x.task ?? t("freeWork")}
                  </Text>
                  {!x.sent && <Text style={s.waiting}>{t("timerWaiting")}</Text>}
                </View>
                <Text style={s.mono}>{duration(x.minutes)}</Text>
              </View>
            ))}
          </View>
        ))}
        {waiting > 0 && <Text style={s.small}>{t("timerSyncNote")}</Text>}
      </Card>
    </View>
  );
}

/** The big figure and its buttons, washed with the colour of what is going on. */
function Clock({ work, now }: { work: Work; now: number }) {
  const isTimer = work.mode === "timer";
  const tm = work.timer;
  const sw = work.stopwatch;
  const onBreak = isTimer ? tm.mode === "break" : sw.phase === "resting";
  const counting = isTimer ? tm.running : sw.phase === "working";
  const left = remainingMs(tm, now);
  const started = isTimer ? tm.running || left < tm.minutes * 60_000 : sw.phase !== "idle";
  const tone = onBreak ? colors.green : counting ? colors.accentText : colors.steel;
  const label = onBreak ? "timerBreak" : counting ? (isTimer ? "timerFocus" : "timerWorking") : started ? "timerPaused" : "timerReady";
  const value = isTimer ? left : onBreak ? Math.max(0, (sw.restEndsAt ?? now) - now) : workedMs(sw, now);
  const share = isTimer ? 1 - left / totalMs(tm) : null;
  const main = isTimer
    ? tm.running
      ? "timerPause"
      : started
        ? "timerResume"
        : "timerStart"
    : onBreak
      ? "timerSkip"
      : counting
        ? "timerPause"
        : started
          ? "timerResume"
          : "timerStart";

  return (
    <View style={[s.clock, { borderColor: tone + "40" }, stateWash(tone)]}>
      <Text style={[s.state, { color: tone }]}>{work.task ? `${t(label)} · ${work.task}` : t(label)}</Text>
      <Text style={s.figure} adjustsFontSizeToFit numberOfLines={1}>
        {clockText(value)}
      </Text>
      {share !== null && (
        <View style={s.track}>
          <View style={[s.fill, { width: `${Math.round(share * 100)}%`, backgroundColor: onBreak ? colors.green : colors.accent }]} />
        </View>
      )}

      {isTimer && !started && !onBreak && (
        <View style={s.chips}>
          {PRESETS.map((m) => (
            <Chip key={m} label={`${m} min`} on={tm.minutes === m} grow onPress={() => void act((w) => setMinutes(w, m))} />
          ))}
          <Chip label="−5" onPress={() => void act((w) => setMinutes(w, w.timer.minutes - 5))} />
          <Chip label="+5" onPress={() => void act((w) => setMinutes(w, w.timer.minutes + 5))} />
        </View>
      )}
      {!isTimer && (
        <View style={s.between}>
          <Text style={s.small}>{t("autoBreaks")}</Text>
          <Switch
            value={work.settings.auto}
            onValueChange={(v) => void act((w, n) => setAutoBreaks(w, v, n))}
            trackColor={{ true: colors.accent, false: colors.raised }}
            thumbColor={colors.fg}
          />
        </View>
      )}

      {!(isTimer && onBreak) && <Button label={t(main)} onPress={() => void act(toggle)} />}
      {!isTimer && onBreak && <Button label={t("timerPostpone")} kind="secondary" onPress={() => void act(postpone)} />}
      {started && !(isTimer && onBreak) && <Button label={t("timerFinish")} kind="secondary" onPress={() => void act(finish)} />}
      {isTimer && started && !tm.running && !onBreak && <Button label={t("timerReset")} kind="secondary" onPress={() => void act(reset)} />}
    </View>
  );
}

function Chip({ label, on = false, disabled = false, grow = false, dot, onPress }: { label: string; on?: boolean; disabled?: boolean; grow?: boolean; dot?: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.chip, grow && s.grow, on && s.chipOn, (pressed || disabled) && { opacity: 0.5 }]}
    >
      {dot !== undefined && <View style={[s.square, { backgroundColor: dot }]} />}
      <Text style={[s.chipText, on && { color: colors.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  gap: { gap: 14 },
  card: { gap: 10 },
  modes: { flexDirection: "row", gap: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, maxWidth: "100%", minHeight: 38, paddingHorizontal: 13, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  grow: { flexGrow: 1 },
  chipOn: { backgroundColor: colors.accent + "33", borderColor: colors.accent },
  chipText: { flexShrink: 1, fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.muted },
  clock: { gap: 12, padding: 18, borderRadius: radius.card, borderWidth: 1, backgroundColor: colors.card },
  state: { fontFamily: fonts.bodySemi, fontSize: 13, textAlign: "center" },
  figure: { fontFamily: fonts.monoMedium, fontSize: 64, color: colors.fg, textAlign: "center" },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.raised, overflow: "hidden" },
  fill: { height: 4 },
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  totals: { flexDirection: "row", gap: 8 },
  total: { flex: 1, backgroundColor: colors.bgDeep, borderRadius: radius.control, padding: 12, gap: 2 },
  totalValue: { fontFamily: fonts.monoMedium, fontSize: 18, color: colors.fg },
  small: { flexShrink: 1, fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: colors.faint },
  day: { gap: 8, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 },
  dayName: { fontFamily: fonts.bodyBold, fontSize: 13.5, color: colors.fg },
  row: { flexDirection: "row", alignItems: "center", gap: 9 },
  mono: { fontFamily: fonts.mono, fontSize: 11.5, color: colors.muted },
  square: { width: 7, height: 7, borderRadius: 2 },
  name: { fontFamily: fonts.body, fontSize: 13.5, color: colors.fg },
  waiting: { fontFamily: fonts.body, fontSize: 11, color: colors.amber },
});
