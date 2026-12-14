import { Pressable, StyleSheet, Text, View } from "react-native";
import { phoneLanguage, t } from "../i18n";
import { Mascot } from "../mascot/Mascot";
import { dayElapsed, dayKey, dayOfPlan, duration, endTime, intensityWord, longDate, reason, resumeNote, runningBlock, summary, timeline } from "../plan/format";
import type { Block, Bundle } from "../protocol/bundle";
import { colors, fonts, radius } from "../theme";
import { Body, Button, Caption, Glow, Pill, stateWash, Title } from "./kit";

/** Today's plan from the last copy (design 1a, with the card of 1b on top; empty day: 1c). */
export function Today({
  bundle,
  now,
  copyTime,
  onTime,
  onOpen,
  waiting,
}: {
  bundle: Bundle;
  now: number;
  copyTime: string | null;
  onTime: (target: { projectId: string | null; task: string }) => void;
  onOpen: (block: Block, day: string) => void;
  /** Tasks marked "Not finished" on this phone and not yet sent. */
  waiting: ReadonlySet<string>;
}) {
  const lang = phoneLanguage();
  const today = dayKey(new Date(now));
  const day = dayOfPlan(bundle, today);
  const caption = longDate(today, lang) + (copyTime ? ` · ${copyTime}` : "");

  if (!day || day.blocks.length === 0) {
    const next = bundle.days.find((d) => d.day > today && d.blocks.length > 0);
    return (
      <View style={s.gap}>
        <Caption>{caption}</Caption>
        <View style={s.empty}>
          <Glow size={120}>
            <Mascot state="nap" size={120} />
          </Glow>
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

  const clock = new Date(now);
  const minute = clock.getHours() * 60 + clock.getMinutes();
  const current = runningBlock(day.blocks, minute);
  // The running block is the card on top: the list holds the others.
  const rows = timeline(day.blocks).filter((row) => row.kind === "gap" || row.block !== current);
  return (
    <View style={s.gap}>
      <Caption>{caption}</Caption>
      <Title>{t("todayTitle")}</Title>
      <Body>{summary(day.blocks, lang)}</Body>
      {current && (
        <>
          <Pressable accessibilityRole="button" onPress={() => onOpen(current, today)} style={({ pressed }) => pressed && { opacity: 0.7 }}>
            <Now block={current} bundle={bundle} day={today} share={dayElapsed(day.blocks, minute)} waiting={waiting.has(current.taskId)} />
          </Pressable>
          <Button label={t("timerThis")} kind="secondary" onPress={() => onTime({ projectId: current.projectId, task: current.title })} />
        </>
      )}
      {current && rows.length > 0 && <Caption style={s.then}>{t("thenCaption")}</Caption>}
      <View>
        {rows.map((row, i) =>
          row.kind === "gap" ? (
            <View key={`gap-${row.start}`} style={s.row}>
              <View style={s.when} />
              <Rail last={i === rows.length - 1} />
              <Text style={s.free}>{t("freeTime", { d: duration(row.minutes) })}</Text>
            </View>
          ) : (
            <Pressable
              key={`${row.block.taskId}-${row.block.start}`}
              accessibilityRole="button"
              onPress={() => onOpen(row.block, today)}
              style={({ pressed }) => pressed && { opacity: 0.7 }}
            >
              <Row block={row.block} bundle={bundle} day={today} last={i === rows.length - 1} waiting={waiting.has(row.block.taskId)} />
            </Pressable>
          ),
        )}
      </View>
    </View>
  );
}

/** The thin line of the day, with the block's dot on it. */
function Rail({ dot, last }: { dot?: string; last: boolean }) {
  return (
    <View style={s.rail}>
      {!last && <View style={[s.line, dot !== undefined && s.lineFromDot]} />}
      {dot !== undefined && <View style={[s.mark, { backgroundColor: dot }]} />}
    </View>
  );
}

function Project({ block, bundle, after }: { block: Block; bundle: Bundle; after?: string }) {
  const project = bundle.projects.find((p) => p.id === block.projectId);
  if (!project && !after) return null;
  return (
    <View style={s.project}>
      {/* The project's own colour, chosen on the PC. */}
      {project && <View style={[s.square, { backgroundColor: project.color }]} />}
      <Text style={s.projectName}>{[project?.title, after].filter(Boolean).join(" · ")}</Text>
    </View>
  );
}

function Reason({ block, day }: { block: Block; day: string }) {
  const why = reason(block, day, phoneLanguage());
  const tone = colors[why.tone];
  return (
    <View style={[s.tag, { backgroundColor: tone + "1a" }]}>
      <View style={[s.tagDot, { backgroundColor: tone }]} />
      <Text style={[s.tagText, { color: tone }]}>{why.text}</Text>
    </View>
  );
}

const Part = ({ block }: { block: Block }) =>
  block.part > 1 ? <Text style={s.part}>{t("part", { n: String(block.part) })}</Text> : null;

/** The note left for next time, under an unfinished task picked up again. */
function Note({ block }: { block: Block }) {
  const text = resumeNote(block, phoneLanguage());
  return text ? (
    <Text style={s.note} numberOfLines={4}>
      {text}
    </Text>
  ) : null;
}

/** What is being done right now (design 1b). */
const Waiting = () => <Text style={s.waiting}>{t("unfinishedWaiting")}</Text>;

function Now({ block, bundle, day, share, waiting }: { block: Block; bundle: Bundle; day: string; share: number; waiting: boolean }) {
  const tone = colors[reason(block, day, phoneLanguage()).tone];
  return (
    <View style={s.nowGroup}>
      <Caption>{`${t("nowCaption")} · ${block.start} → ${endTime(block)}`}</Caption>
      <View style={[s.now, { experimental_backgroundImage: `radial-gradient(circle farthest-corner at top left, ${tone}24 0%, ${tone}00 75%)` }]}>
        <View style={s.nowTags}>
          <Reason block={block} day={day} />
          <Part block={block} />
        </View>
        <Text style={s.nowTitle}>{block.title}</Text>
        <Project block={block} bundle={bundle} after={[duration(block.minutes), intensityWord(block, phoneLanguage(), bundle)].filter(Boolean).join(" · ")} />
        <Note block={block} />
        {waiting && <Waiting />}
        <View style={s.track}>
          <View style={[s.fillBar, { width: `${share}%` }]} />
        </View>
        <Text style={s.elapsed}>{t("dayElapsed", { n: String(share) })}</Text>
      </View>
    </View>
  );
}

function Row({ block, bundle, day, last, waiting }: { block: Block; bundle: Bundle; day: string; last: boolean; waiting: boolean }) {
  const tone = colors[reason(block, day, phoneLanguage()).tone];
  return (
    <View style={s.row}>
      <View style={s.when}>
        <Text style={s.time}>{block.start}</Text>
      </View>
      <Rail dot={tone} last={last} />
      <View style={[s.card, { borderColor: tone + "40" }, stateWash(tone)]}>
        <View style={s.head}>
          <View style={s.titleRow}>
            <Text style={s.title}>{block.title}</Text>
            <Part block={block} />
          </View>
          <Text style={s.duration}>{duration(block.minutes)}</Text>
        </View>
        <Project block={block} bundle={bundle} after={intensityWord(block, phoneLanguage(), bundle)} />
        <Note block={block} />
        {waiting && <Waiting />}
        <Reason block={block} day={day} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  gap: { gap: 12 },
  empty: { alignItems: "center", gap: 14, paddingTop: 36 },
  then: { marginTop: 6 },
  row: { flexDirection: "row", gap: 10 },
  when: { width: 40, paddingTop: 15 },
  time: { fontFamily: fonts.mono, fontSize: 12, color: colors.muted },
  rail: { width: 9, alignItems: "center" },
  line: { position: "absolute", top: 0, bottom: 0, width: 1, backgroundColor: colors.border },
  lineFromDot: { top: 22 },
  mark: { width: 9, height: 9, borderRadius: 5, marginTop: 18, borderWidth: 1, borderColor: colors.bg },
  card: { flex: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, padding: 14, gap: 8, marginBottom: 10 },
  head: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  titleRow: { flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 7 },
  title: { flexShrink: 1, fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 20, color: colors.fg },
  duration: { fontFamily: fonts.mono, fontSize: 12, lineHeight: 20, color: colors.faint },
  project: { flexDirection: "row", alignItems: "center", gap: 7 },
  square: { width: 8, height: 8, borderRadius: 2 },
  projectName: { flexShrink: 1, fontFamily: fonts.body, fontSize: 12.5, color: colors.muted },
  note: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.fg },
  waiting: { fontFamily: fonts.bodyMedium, fontSize: 11.5, color: colors.amber },
  tag: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 6, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill },
  tagDot: { width: 5, height: 5, borderRadius: 3 },
  tagText: { fontFamily: fonts.bodyMedium, fontSize: 11.5 },
  part: { fontFamily: fonts.bodyMedium, fontSize: 10.5, color: colors.accentText, backgroundColor: colors.accent + "33", borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 2, overflow: "hidden" },
  free: { flex: 1, fontFamily: fonts.mono, fontSize: 11.5, color: colors.faint, paddingBottom: 14, paddingTop: 4 },
  nowGroup: { gap: 8, marginTop: 4 },
  now: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radius.card, padding: 18, gap: 10 },
  nowTags: { flexDirection: "row", alignItems: "center", gap: 8 },
  nowTitle: { fontFamily: fonts.titleMedium, fontSize: 22, lineHeight: 27, letterSpacing: -0.3, color: colors.fg },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.raised, overflow: "hidden", marginTop: 6 },
  fillBar: { height: 4, backgroundColor: colors.accent },
  elapsed: { fontFamily: fonts.mono, fontSize: 11, color: colors.faint },
});
