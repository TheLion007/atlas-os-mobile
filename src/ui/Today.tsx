import { useMemo } from "react";
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { blockOf, composeDay, doneSupported, nextTask, workedToday, type DayRow, type DayView } from "../day/core";
import { markDone, pullTask, useDayLog } from "../day/store";
import { phoneLanguage, t } from "../i18n";
import { Mascot } from "../mascot/Mascot";
import { dayKey, dayOfPlan, duration, longDate, reason, runningBlock, toMinutes } from "../plan/format";
import type { Block, Bundle, Intensity } from "../protocol/bundle";
import { colors, fonts, radius } from "../theme";
import { useWork } from "../timer/store";
import { Body, Button, Caption, Glow, Pill, stateWash, Title } from "./kit";
import { Check, HalfDisc, IntensityBars, Ring, useLift } from "./day";

/** Today's plan from the last copy (design 1a to 1h): tasks to do, done and to pick up again. */
export function Today({
  bundle,
  pcId,
  now,
  copyTime,
  onTime,
  onOpen,
  onDone,
  waiting,
}: {
  bundle: Bundle;
  pcId: string;
  now: number;
  copyTime: string | null;
  onTime: (target: { projectId: string | null; task: string }) => void;
  onOpen: (block: Block, day: string) => void;
  /** A task was just ticked: the entry's id (to undo it) and the title. */
  onDone: (id: string, title: string) => void;
  /** Tasks marked "Not finished" on this phone and not yet sent. */
  waiting: ReadonlySet<string>;
}) {
  const lang = phoneLanguage();
  const today = dayKey(new Date(now));
  const day = dayOfPlan(bundle, today);
  const caption = longDate(today, lang) + (copyTime ? ` · ${copyTime}` : "");
  const log = useDayLog();
  const { work } = useWork();
  const entries = useMemo(() => log.filter((e) => e.pcId === pcId), [log, pcId]);
  const view = useMemo(() => composeDay(bundle, today, entries), [bundle, today, entries]);
  const canDone = doneSupported(bundle);

  if (!day || view.rows.length === 0) {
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
          {next && <Pill dot={colors.accent}>{t("nextTask", { day: longDate(next.day, lang), time: next.blocks[0]!.start })}</Pill>}
        </View>
      </View>
    );
  }

  const minute = new Date(now).getHours() * 60 + new Date(now).getMinutes();
  const running = runningBlock(day.blocks, minute);
  // The actions sit on one card: the block going on now, else the first task still to do.
  const todo = view.rows.filter((r) => r.state === "todo");
  const focus = todo.find((r) => r.block === running && running !== null) ?? todo[0] ?? null;
  const worked = (row: DayRow) => Math.max(row.worked, workedToday(work.sessions, row, today));

  const validate = (row: DayRow) => {
    const minutes = worked(row);
    markDone(pcId, row, minutes, today).then(
      (id) => {
        onDone(id, row.title);
        AccessibilityInfo.announceForAccessibility(t("a11yDone", { done: String(view.done + 1), total: String(view.total) }));
      },
      () => {},
    );
  };
  const more = () => {
    const task = nextTask(bundle, today, view);
    if (task) void pullTask(pcId, task, today);
  };

  return (
    <View style={s.gap}>
      <Caption>{caption}</Caption>
      {view.end ? <End view={view} bundle={bundle} today={today} onMore={more} canMore={nextTask(bundle, today, view) !== null} /> : <Header view={view} worked={worked} />}
      {!canDone && (
        <View accessibilityRole="alert" style={s.old}>
          <Text style={s.oldTitle}>{t("doneOld")}</Text>
          <Text style={s.oldBody}>{t("doneOldBody")}</Text>
        </View>
      )}
      {view.end && <Caption style={s.then}>{t("todayTitle")}</Caption>}
      <View>
        {view.rows.map((row, i) => (
          <Row
            key={`${row.state}-${row.taskId}-${row.start ?? i}`}
            row={row}
            bundle={bundle}
            day={today}
            last={i === view.rows.length - 1}
            worked={worked(row)}
            focus={row === focus}
            canDone={canDone}
            waiting={waiting.has(row.taskId)}
            onValidate={() => validate(row)}
            onOpen={() => onOpen(blockOf(row), today)}
            onTime={() => onTime({ projectId: row.projectId, task: row.title })}
          />
        ))}
      </View>
    </View>
  );
}

const sumWorked = (view: DayView, worked: (r: DayRow) => number) => view.rows.filter((r) => r.state === "done").reduce((n, r) => n + worked(r), 0);

/** "Ça avance." and Pip, then the ring (design 1a). Pip rests under 50 %, rejoices from 50 %. */
function Header({ view, worked }: { view: DayView; worked: (r: DayRow) => number }) {
  const left = view.rows.filter((r) => r.state === "todo").reduce((n, r) => n + r.minutes, 0);
  const spent = sumWorked(view, worked);
  return (
    <>
      <View style={s.headRow}>
        <Title>{view.done === 0 ? t("dayStart") : t("dayProgress")}</Title>
        <Mascot state={view.percent >= 50 ? "cheer" : "idle"} size={56} once />
      </View>
      <View style={s.ringCard} accessible accessibilityLabel={t("a11yRing", { done: String(view.done), total: String(view.total), percent: String(view.percent) })}>
        <Ring percent={view.percent} />
        <View style={s.ringText}>
          <Text style={s.count}>{t("doneCount", { done: String(view.done), total: String(view.total) })}</Text>
          <Text style={s.sub}>
            {spent > 0 ? <Text style={s.mono}>{duration(spent)}</Text> : null}
            {spent > 0 ? ` ${t("statWorked")} · ` : ""}
            <Text style={s.mono}>{duration(left)}</Text>
            {` ${t("toGo")}`}
          </Text>
        </View>
      </View>
    </>
  );
}

/** The end of the day (designs 1g and 1h): Pip in joy when all is done, at rest when not. */
function End({ view, bundle, today, onMore, canMore }: { view: DayView; bundle: Bundle; today: string; onMore: () => void; canMore: boolean }) {
  const finished = view.end === "finished";
  const resume = view.rows.filter((r) => r.state === "resume");
  const workedMin = view.rows.filter((r) => r.state === "done").reduce((n, r) => n + r.worked, 0);
  const tomorrow = bundle.days.find((d) => d.day > today && d.blocks.length > 0);
  return (
    <View style={s.end}>
      <Glow size={118}>
        <Mascot state={finished ? "cheer" : "idle"} size={118} once />
      </Glow>
      <Text accessibilityRole="header" style={s.endTitle}>{finished ? t("dayDone") : t("dayClosed")}</Text>
      <Text style={s.endBody}>{finished ? t("dayDoneBody", { n: String(view.done) }) : t("dayClosedBody", { done: String(view.done), left: String(resume.length) })}</Text>
      <View style={s.stats}>
        <Stat value={`${view.done}/${view.total}`} label={t("statDone")} />
        <Stat value={duration(workedMin)} label={t("statWorked")} />
        {!finished && <Stat value={String(resume.length)} label={t("statResume")} />}
      </View>
      {!finished &&
        resume.map((r) => (
          <View key={r.taskId} style={s.recall}>
            <View style={s.inline}>
              <HalfDisc size={18} />
              <Text style={s.recallTitle}>{r.title}</Text>
            </View>
            {r.note !== "" && <Text style={s.recallNote}>{r.note}</Text>}
            {r.left !== null && <Text style={s.recallLeft}>{t("resumeLeft", { d: duration(r.left) })}</Text>}
          </View>
        ))}
      <View style={s.endActions}>
        {canMore ? <Button label={t("wantMore")} kind="secondary" onPress={onMore} /> : <Text style={s.small}>{t("nothingMore")}</Text>}
        {tomorrow && <Text style={s.small}>{t("nextTask", { day: longDate(tomorrow.day, phoneLanguage()), time: tomorrow.blocks[0]!.start })}</Text>}
      </View>
    </View>
  );
}

const Stat = ({ value, label }: { value: string; label: string }) => (
  <View style={s.stat}>
    <Text style={s.statValue}>{value}</Text>
    <Text style={s.statLabel}>{label}</Text>
  </View>
);

function Card({ lift, wash, border, children }: { lift: ReturnType<typeof useLift>; wash?: object; border: string; children: React.ReactNode }) {
  return <Animated.View style={[s.card, { borderColor: border }, wash, { transform: lift.transform }]}>{children}</Animated.View>;
}

function Rail({ dot, last }: { dot: string; last: boolean }) {
  return (
    <View style={s.rail}>
      {!last && <View style={[s.line, s.lineFromDot]} />}
      <View style={[s.mark, { backgroundColor: dot }]} />
    </View>
  );
}

function Row({
  row, bundle, day, last, worked, focus, canDone, waiting, onValidate, onOpen, onTime,
}: {
  row: DayRow; bundle: Bundle; day: string; last: boolean; worked: number; focus: boolean; canDone: boolean; waiting: boolean;
  onValidate: () => void; onOpen: () => void; onTime: () => void;
}) {
  const done = row.state === "done";
  const resume = row.state === "resume";
  const why = row.block ? reason(row.block, day, phoneLanguage()) : null;
  const tone = done ? colors.green : resume ? colors.accentText : colors[why?.tone ?? "steel"];
  const project = bundle.projects.find((p) => p.id === row.projectId);
  const lift = useLift(done);
  const level: Intensity | null = row.intensity ?? (row.block ? "medium" : null);
  const part = row.block && row.block.part > 1 ? t("part", { n: String(row.block.part) }) : null;
  const toOpen = !done;
  return (
    <View style={s.row}>
      <View style={s.when}>
        <Text style={s.time}>{row.start ?? ""}</Text>
      </View>
      <Rail dot={tone} last={last} />
      <Card lift={lift} wash={!done && !resume ? stateWash(tone) : undefined} border={done ? (lift.lifted ? colors.green + "47" : colors.border) : tone + "40"}>
        <View style={s.cardTop}>
          {resume ? (
            <View style={s.zone}>
              <HalfDisc />
            </View>
          ) : (
            <Check checked={done} name={done ? t("a11yCheckedRow", { title: row.title }) : t("a11yCheck", { title: row.title })} onPress={done || !canDone ? null : onValidate} />
          )}
          <Pressable accessibilityRole={toOpen ? "button" : undefined} disabled={!toOpen} onPress={onOpen} style={s.body}>
            <View style={s.head}>
              <View style={s.titleRow}>
                <Text style={[s.title, done && { color: colors.muted }]}>{row.title}</Text>
                {part && <Text style={s.part}>{part}</Text>}
              </View>
              <Text style={s.duration}>{duration(row.minutes)}</Text>
            </View>
            <View style={s.project}>
              {project && <View style={[s.square, { backgroundColor: project.color }]} />}
              <Text style={s.projectName}>{project?.title ?? ""}</Text>
              {level && <IntensityBars level={level} done={done} />}
            </View>
            {done && (
              <View style={s.doneLine}>
                <View style={s.doneBadge}>
                  <Text style={s.doneBadgeText}>{t("doneBadge")}</Text>
                </View>
                {worked > 0 && <Text style={s.workedText}>{t("workedOnly", { worked: duration(worked) })}</Text>}
              </View>
            )}
            {resume && (
              <View style={s.resume}>
                <View style={s.resumeBadge}>
                  <Text style={s.resumeBadgeText}>{t("resumeBadge")}</Text>
                </View>
                {row.note !== "" && <Text style={s.note}>{row.note}</Text>}
                {row.left !== null && <Text style={s.leftText}>{t("resumeLeft", { d: duration(row.left) })}</Text>}
              </View>
            )}
            {!done && !resume && why && (
              <View style={[s.tag, { backgroundColor: colors[why.tone] + "1a" }]}>
                <View style={[s.tagDot, { backgroundColor: colors[why.tone] }]} />
                <Text style={[s.tagText, { color: colors[why.tone] }]}>{why.text}</Text>
              </View>
            )}
            {!done && !resume && row.note !== "" && <Text style={s.note}>{row.note}</Text>}
            {waiting && <Text style={s.waiting}>{t("unfinishedWaiting")}</Text>}
          </Pressable>
        </View>
        {focus && (
          <View style={s.actions}>
            {canDone ? (
              <Pressable accessibilityRole="button" onPress={onValidate} style={({ pressed }) => [s.doneBtn, pressed && { opacity: 0.8 }]}>
                <Text style={s.doneBtnText}>✓  {t("doneButton")}</Text>
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" onPress={onOpen} style={({ pressed }) => [s.unfinishedBtn, canDone ? { flex: 1 } : { flex: 1 }, pressed && { opacity: 0.8 }]}>
              <Text style={s.unfinishedBtnText}>◐  {t("unfinishedButton")}</Text>
            </Pressable>
          </View>
        )}
        {focus && (
          <Pressable accessibilityRole="button" onPress={onTime} style={s.timerLink}>
            <Text style={s.timerLinkText}>{t("timerThis")}</Text>
          </Pressable>
        )}
      </Card>
    </View>
  );
}

const s = StyleSheet.create({
  gap: { gap: 12 },
  empty: { alignItems: "center", gap: 14, paddingTop: 36 },
  then: { marginTop: 6 },
  headRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  ringCard: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, paddingVertical: 14, paddingHorizontal: 16 },
  ringText: { flex: 1 },
  count: { fontFamily: fonts.title, fontSize: 21, lineHeight: 24, letterSpacing: -0.2, color: colors.fg },
  sub: { marginTop: 4, fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.muted },
  mono: { fontFamily: fonts.mono, color: colors.fg },
  old: { gap: 4, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.amber + "4d", borderRadius: radius.card, padding: 14 },
  oldTitle: { fontFamily: fonts.bodySemi, fontSize: 14, color: colors.amber },
  oldBody: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.muted },
  end: { alignItems: "center", gap: 8, paddingTop: 6 },
  endTitle: { fontFamily: fonts.title, fontSize: 30, lineHeight: 35, letterSpacing: -0.6, color: colors.fg, marginTop: 10 },
  endBody: { fontFamily: fonts.body, fontSize: 14.5, color: colors.muted, marginBottom: 10 },
  stats: { alignSelf: "stretch", flexDirection: "row", backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, paddingVertical: 16, paddingHorizontal: 10 },
  stat: { flex: 1, alignItems: "center" },
  statValue: { fontFamily: fonts.monoMedium, fontSize: 19, color: colors.fg },
  statLabel: { marginTop: 3, fontFamily: fonts.body, fontSize: 11.5, color: colors.muted },
  recall: { alignSelf: "stretch", gap: 5, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.card, paddingVertical: 12, paddingHorizontal: 16 },
  inline: { flexDirection: "row", alignItems: "center", gap: 8 },
  recallTitle: { flex: 1, fontFamily: fonts.bodySemi, fontSize: 14, color: colors.fg },
  recallNote: { marginLeft: 26, fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  recallLeft: { marginLeft: 26, fontFamily: fonts.mono, fontSize: 12, color: colors.small },
  endActions: { alignSelf: "stretch", gap: 10, marginTop: 6, alignItems: "stretch" },
  small: { fontFamily: fonts.body, fontSize: 12.5, color: colors.small, textAlign: "center", paddingVertical: 4 },
  row: { flexDirection: "row", gap: 10 },
  when: { width: 48, paddingTop: 16 },
  time: { fontFamily: fonts.mono, fontSize: 13, color: colors.small, textAlign: "right" },
  rail: { width: 9, alignItems: "center" },
  line: { position: "absolute", top: 0, bottom: 0, width: 1, backgroundColor: colors.border },
  lineFromDot: { top: 22 },
  mark: { width: 9, height: 9, borderRadius: 5, marginTop: 17, borderWidth: 3, borderColor: colors.bg },
  card: { flex: 1, backgroundColor: colors.card, borderWidth: 1, borderRadius: radius.card, paddingTop: 6, paddingRight: 14, paddingBottom: 14, paddingLeft: 6, marginBottom: 10 },
  cardTop: { flexDirection: "row", alignItems: "flex-start", gap: 4 },
  zone: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  body: { flex: 1, paddingTop: 12, gap: 6 },
  head: { flexDirection: "row", gap: 10, alignItems: "baseline" },
  titleRow: { flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 7 },
  title: { flexShrink: 1, fontFamily: fonts.bodySemi, fontSize: 15.5, lineHeight: 20, color: colors.fg },
  duration: { fontFamily: fonts.mono, fontSize: 12, color: colors.small },
  project: { flexDirection: "row", alignItems: "center", gap: 7 },
  square: { width: 6, height: 6, borderRadius: 2 },
  projectName: { flexShrink: 1, fontFamily: fonts.body, fontSize: 12.5, color: colors.muted },
  part: { fontFamily: fonts.monoMedium, fontSize: 11, color: colors.accentText, backgroundColor: colors.accent + "29", borderRadius: radius.pill, paddingHorizontal: 7, paddingVertical: 2, overflow: "hidden" },
  doneLine: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8, marginTop: 4 },
  doneBadge: { backgroundColor: colors.green + "1f", borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  doneBadgeText: { fontFamily: fonts.bodySemi, fontSize: 11.5, color: colors.green },
  workedText: { fontFamily: fonts.mono, fontSize: 12, color: colors.muted },
  resume: { gap: 6, marginTop: 4 },
  resumeBadge: { alignSelf: "flex-start", backgroundColor: colors.accent + "29", borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  resumeBadgeText: { fontFamily: fonts.bodySemi, fontSize: 11.5, color: colors.accentText },
  leftText: { fontFamily: fonts.mono, fontSize: 12, color: colors.muted },
  note: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.fg },
  waiting: { fontFamily: fonts.bodyMedium, fontSize: 11.5, color: colors.amber },
  tag: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, marginTop: 4 },
  tagDot: { width: 5, height: 5, borderRadius: 3 },
  tagText: { fontFamily: fonts.bodySemi, fontSize: 11.5 },
  actions: { flexDirection: "row", gap: 10, marginTop: 12, marginLeft: 6 },
  doneBtn: { flex: 1.35, minHeight: 48, borderRadius: radius.control, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  doneBtnText: { fontFamily: fonts.bodyBold, fontSize: 14.5, color: "#ffffff" },
  unfinishedBtn: { minHeight: 48, borderRadius: radius.control, borderWidth: 1, borderColor: colors.borderStrong, alignItems: "center", justifyContent: "center" },
  unfinishedBtnText: { fontFamily: fonts.bodySemi, fontSize: 14.5, color: colors.fg },
  timerLink: { minHeight: 48, alignItems: "center", justifyContent: "center", marginLeft: 6 },
  timerLinkText: { fontFamily: fonts.bodyMedium, fontSize: 13.5, color: colors.accentText },
});
