import { StyleSheet, Text, View } from "react-native";
import { phoneLanguage, t } from "../i18n";
import { Mascot } from "../mascot/Mascot";
import { dayKey, dayOfPlan, duration, longDate, reason, summary, timeline } from "../plan/format";
import type { Block, Bundle } from "../protocol/bundle";
import { colors, fonts, radius } from "../theme";
import { Body, Caption, Pill, Title } from "./kit";

/** Today's plan from the last copy (design 1a; empty day: 1c). */
export function Today({ bundle, now, copyTime }: { bundle: Bundle; now: number; copyTime: string | null }) {
  const lang = phoneLanguage();
  const today = dayKey(new Date(now));
  const day = dayOfPlan(bundle, today);
  const caption = longDate(today, lang) + (copyTime ? ` · ${t("copyFrom", { time: copyTime })}` : "");

  if (!day || day.blocks.length === 0) {
    const next = bundle.days.find((d) => d.day > today && d.blocks.length > 0);
    return (
      <View style={s.gap}>
        <Caption>{caption}</Caption>
        <View style={s.empty}>
          <Mascot state="nap" size={120} />
          {day ? (
            <>
              <Title size={22}>{t("emptyTitle")}</Title>
              <Body center>{t("emptyBody", { day: longDate(today, lang).split(" ")[0]! })}</Body>
            </>
          ) : (
            <Body center>{t("outOfDate")}</Body>
          )}
          {next && (
            <Pill dot={colors.accent}>
              {t("nextTask", { day: longDate(next.day, lang), time: next.blocks[0]!.start })}
            </Pill>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={s.gap}>
      <Caption>{caption}</Caption>
      <Title>{t("todayTitle")}</Title>
      <Body>{summary(day.blocks, lang)}</Body>
      {timeline(day.blocks).map((row) =>
        row.kind === "gap" ? (
          <Text key={`gap-${row.start}`} style={s.free}>
            {t("freeTime", { d: duration(row.minutes) })}
          </Text>
        ) : (
          <Row key={`${row.block.taskId}-${row.block.start}`} block={row.block} bundle={bundle} day={today} />
        ),
      )}
    </View>
  );
}

function Row({ block, bundle, day }: { block: Block; bundle: Bundle; day: string }) {
  const project = bundle.projects.find((p) => p.id === block.projectId);
  const why = reason(block, day, phoneLanguage());
  const tone = colors[why.tone];
  return (
    <View style={s.row}>
      <View style={s.when}>
        <Text style={s.time}>{block.start}</Text>
        <View style={[s.mark, { backgroundColor: tone }]} />
      </View>
      <View style={s.card}>
        <View style={s.head}>
          <Text style={s.title}>{block.title}</Text>
          <Text style={s.duration}>{duration(block.minutes)}</Text>
        </View>
        {project && (
          <View style={s.project}>
            {/* The project's own colour, chosen on the PC. */}
            <View style={[s.square, { backgroundColor: project.color }]} />
            <Text style={s.projectName}>{project.title}</Text>
          </View>
        )}
        <View style={s.tags}>
          <Text style={[s.tag, { color: tone, backgroundColor: tone + "1a" }]}>{why.text}</Text>
          {block.part > 1 && <Text style={[s.tag, s.part]}>{t("part", { n: String(block.part) })}</Text>}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  gap: { gap: 12 },
  empty: { alignItems: "center", gap: 14, paddingTop: 36 },
  row: { flexDirection: "row", gap: 12 },
  when: { width: 44, alignItems: "center", gap: 8, paddingTop: 14 },
  time: { fontFamily: fonts.mono, fontSize: 12, color: colors.muted },
  mark: { width: 8, height: 8, borderRadius: 4 },
  card: { flex: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, padding: 14, gap: 8 },
  head: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  title: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 20, color: colors.fg },
  duration: { fontFamily: fonts.mono, fontSize: 12, color: colors.faint },
  project: { flexDirection: "row", alignItems: "center", gap: 7 },
  square: { width: 8, height: 8, borderRadius: 2 },
  projectName: { fontFamily: fonts.body, fontSize: 12.5, color: colors.muted },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tag: { fontFamily: fonts.bodyMedium, fontSize: 11.5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill, overflow: "hidden" },
  part: { color: colors.muted, backgroundColor: colors.raised },
  free: { fontFamily: fonts.mono, fontSize: 11.5, color: colors.faint, paddingLeft: 56 },
});
