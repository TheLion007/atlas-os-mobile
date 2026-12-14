import { Pressable, StyleSheet, Text, View } from "react-native";
import { phoneLanguage, t } from "../i18n";
import { dayHeader, dayKey, dayNumber, dueCount, duration, intensityWord, load, monthName, reason, shortDate } from "../plan/format";
import type { Block, Bundle, Day } from "../protocol/bundle";
import { colors, fonts, radius } from "../theme";
import { Caption, stateWash, Title } from "./kit";

const LISTED = 3;

/** The days ahead, from the last copy (design 1a, tab "28 jours"). */
export function Upcoming({
  bundle,
  now,
  onOpen,
  waiting: marked,
}: {
  bundle: Bundle;
  now: number;
  onOpen: (block: Block, day: string) => void;
  /** Tasks marked "Not finished" on this phone and not yet sent. */
  waiting: ReadonlySet<string>;
}) {
  const lang = phoneLanguage();
  const today = dayKey(new Date(now));
  const ahead = bundle.days.filter((d) => d.day >= today);
  const waiting = bundle.unscheduled ?? [];

  if (ahead.length === 0) return <Text style={s.muted}>{t("outOfDate")}</Text>;

  return (
    <View style={s.gap}>
      <Caption>{`${shortDate(today, lang)} → ${shortDate(bundle.to, lang)}`}</Caption>
      <Title>{t("nextTitle", { n: String(bundle.days.length) })}</Title>

      <View style={[s.card, s.strip]}>
        <View style={s.between}>
          <Text style={s.month}>{monthName(today, lang)}</Text>
          <Text style={s.hint}>{t("loadPerDay")}</Text>
        </View>
        <View style={s.chips}>
          {ahead.slice(0, 7).map((d) => (
            <Chip key={d.day} day={d} today={d.day === today} />
          ))}
        </View>
      </View>

      {ahead
        .filter((d) => d.day > today)
        .map((d) => (
          <DaySection key={d.day} bundle={bundle} day={d} onOpen={onOpen} marked={marked} />
        ))}

      {waiting.length > 0 && (
        <View style={[s.card, s.waiting]}>
          <View style={s.between}>
            <View style={s.inline}>
              <View style={[s.dot, { backgroundColor: colors.faint }]} />
              <Text style={s.waitingTitle}>{t("notFitting")}</Text>
            </View>
            <Text style={s.hint}>{waiting.length}</Text>
          </View>
          <Text style={s.muted}>{t("notFittingBody", { n: String(bundle.days.length) })}</Text>
          {waiting.slice(0, LISTED).map((u) => (
            <View key={u.taskId} style={s.inline}>
              <Square bundle={bundle} project={u.projectId} />
              <Text style={s.name} numberOfLines={1}>
                {u.title}
              </Text>
              <Text style={s.hint}>{duration(u.minutesLeft)}</Text>
            </View>
          ))}
          {waiting.length > LISTED && <Text style={s.hint}>{t("others", { n: String(waiting.length - LISTED) })}</Text>}
        </View>
      )}
    </View>
  );
}

/** A day of the strip: the fuller the day, the stronger the colour. */
function Chip({ day, today }: { day: Day; today: boolean }) {
  const full = load(day);
  const alpha = full === 0 ? "" : Math.round(40 + full * 215).toString(16).padStart(2, "0");
  return (
    <View
      accessibilityLabel={`${dayHeader(day.day, phoneLanguage())} ${duration(day.minutes)}`}
      style={[s.chip, { backgroundColor: alpha ? colors.accent + alpha : colors.card }, today && s.chipToday]}
    >
      <Text style={[s.chipText, day.capacity === 0 && day.minutes === 0 && { color: colors.faint }]}>
        {dayNumber(day.day)}
      </Text>
    </View>
  );
}

function DaySection({ bundle, day, onOpen, marked }: { bundle: Bundle; day: Day; onOpen: (block: Block, day: string) => void; marked: ReadonlySet<string> }) {
  const lang = phoneLanguage();
  const due = dueCount(bundle, day.day);
  const off = day.capacity === 0 && day.blocks.length === 0;
  const empty = day.blocks.length === 0;
  return (
    <View style={s.section}>
      <View style={s.inline}>
        <Text style={[s.day, off && { color: colors.faint }]}>{dayHeader(day.day, lang)}</Text>
        {!empty && <Text style={s.hint}>{`${duration(day.minutes)} / ${duration(day.capacity)}`}</Text>}
      </View>
      {empty ? (
        <View style={[s.card, s.off]}>
          <Text style={s.muted}>{day.capacity === 0 ? t("dayOff") : t("nothingThatDay")}</Text>
          {due > 0 && <Text style={s.pill}>{t(due > 1 ? "dueMany" : "dueOne", { n: String(due) })}</Text>}
        </View>
      ) : (
        <View style={[s.card, s.rows]}>
          {day.blocks.map((b, i) => (
            <Pressable
              key={`${b.taskId}-${b.start}`}
              accessibilityRole="button"
              onPress={() => onOpen(b, day.day)}
              android_ripple={{ color: colors.raised }}
              style={[s.row, i > 0 && s.line, stateWash(colors[reason(b, day.day, lang).tone], "90deg")]}
            >
              <Text style={s.time}>{b.start}</Text>
              <Square bundle={bundle} project={b.projectId} />
              <Text style={s.name} numberOfLines={1}>
                {b.title}
              </Text>
              {intensityWord(b, lang, bundle) !== "" && <Text style={s.intensity}>{intensityWord(b, lang, bundle)}</Text>}
              {b.part > 1 && <Text style={s.part}>{t("part", { n: String(b.part) })}</Text>}
              <View style={[s.dot, { backgroundColor: marked.has(b.taskId) ? colors.amber : colors[reason(b, day.day, lang).tone] }]} />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

function Square({ bundle, project }: { bundle: Bundle; project: string | null }) {
  // The project's own colour, chosen on the PC.
  const color = bundle.projects.find((p) => p.id === project)?.color ?? colors.faint;
  return <View style={[s.square, { backgroundColor: color }]} />;
}

const s = StyleSheet.create({
  gap: { gap: 12 },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, paddingHorizontal: 14 },
  strip: { paddingVertical: 14, gap: 10 },
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  inline: { flexDirection: "row", alignItems: "center", gap: 9 },
  month: { fontFamily: fonts.bodySemi, fontSize: 13.5, color: colors.fg },
  hint: { fontFamily: fonts.mono, fontSize: 11.5, color: colors.faint },
  chips: { flexDirection: "row", gap: 6 },
  chip: { flex: 1, minHeight: 34, borderRadius: 9, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "transparent" },
  chipToday: { borderColor: colors.accentText },
  chipText: { fontFamily: fonts.monoMedium, fontSize: 12, color: colors.fg },
  section: { gap: 8, marginTop: 4 },
  day: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.fg },
  off: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 14, borderStyle: "dashed" },
  pill: { fontFamily: fonts.bodyMedium, fontSize: 11.5, color: colors.muted, backgroundColor: colors.raised, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 4, overflow: "hidden" },
  // The wash of a row goes from one edge of the card to the other.
  rows: { paddingHorizontal: 0, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 11, paddingHorizontal: 14 },
  line: { borderTopWidth: 1, borderTopColor: colors.border },
  time: { fontFamily: fonts.mono, fontSize: 12, color: colors.muted, width: 40 },
  square: { width: 7, height: 7, borderRadius: 2 },
  name: { flex: 1, fontFamily: fonts.body, fontSize: 13.5, color: colors.fg },
  part: { fontFamily: fonts.bodyMedium, fontSize: 10.5, color: colors.accentText, backgroundColor: colors.accent + "33", borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 2, overflow: "hidden" },
  dot: { width: 6, height: 6, borderRadius: 3 },
  intensity: { fontFamily: fonts.mono, fontSize: 11, color: colors.faint },
  waiting: { paddingVertical: 14, gap: 10, marginTop: 6 },
  waitingTitle: { fontFamily: fonts.bodyBold, fontSize: 14, color: colors.fg },
  muted: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 19, color: colors.muted },
});
