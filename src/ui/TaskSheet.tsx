import { useState } from "react";
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { phoneLanguage, t } from "../i18n";
import { dayHeader, duration, intensityWord, reason, resumeNote } from "../plan/format";
import type { Block, Bundle, BundleTask } from "../protocol/bundle";
import { NOTE_LIMIT } from "../protocol/unfinished";
import { sync } from "../sync/store";
import { colors, fonts, radius } from "../theme";
import { useWork } from "../timer/store";
import { measuredMinutes, proposedMinutes, stepMinutes } from "../unfinished/core";
import { markUnfinished, useUnfinished, waitingOn } from "../unfinished/store";
import { Button, Caption } from "./kit";

/** A task's sheet: what the plan says about it, and "Not finished". */
export function TaskSheet({
  bundle,
  pcId,
  block,
  day,
  onClose,
}: {
  bundle: Bundle;
  pcId: string;
  block: Block;
  day: string;
  onClose: () => void;
}) {
  const lang = phoneLanguage();
  const insets = useSafeAreaInsets();
  const project = bundle.projects.find((p) => p.id === block.projectId);
  const task = bundle.tasks?.[block.taskId];
  const entry = waitingOn(useUnfinished(), pcId, block.taskId);
  const [editing, setEditing] = useState(false);
  const why = reason(block, day, lang);
  const note = resumeNote(block, lang);

  return (
    <Modal transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={s.fill}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("close")} style={s.shade} onPress={onClose} />
        <View style={[s.sheet, { paddingBottom: 18 + insets.bottom }]}>
          <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
            <Caption>{`${dayHeader(day, lang)} · ${block.start}`}</Caption>
            <Text style={s.title}>{block.title}</Text>
            <View style={s.inline}>
              {project && <View style={[s.square, { backgroundColor: project.color }]} />}
              <Text style={s.meta}>
                {[project?.title, duration(block.minutes), intensityWord(block, lang, bundle)].filter(Boolean).join(" · ")}
              </Text>
            </View>
            <View style={s.inline}>
              <View style={[s.dot, { backgroundColor: colors[why.tone] }]} />
              <Text style={[s.meta, { color: colors[why.tone] }]}>{why.text}</Text>
            </View>
            {!entry && note !== "" && <Text style={s.note}>{note}</Text>}

            {entry && !editing && (
              <View style={s.waiting}>
                <Text style={s.waitingTitle}>{t("unfinishedWaiting")}</Text>
                {entry.note !== "" && <Text style={s.note}>{entry.note}</Text>}
                <Text style={s.meta}>{t("unfinishedLeftValue", { d: duration(entry.minutes) })}</Text>
                <Text style={s.hint}>{t("unfinishedWaitingBody")}</Text>
              </View>
            )}

            {!task ? (
              <Text style={s.hint}>{t("unfinishedOld")}</Text>
            ) : editing ? (
              <Form
                pcId={pcId}
                block={block}
                task={task}
                note={entry?.note ?? task.note}
                minutes={entry?.minutes ?? null}
                onDone={() => setEditing(false)}
              />
            ) : (
              <Button label={t(entry ? "unfinishedEdit" : "unfinishedButton")} onPress={() => setEditing(true)} />
            )}
            {!editing && <Button label={t("close")} kind="secondary" onPress={onClose} />}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Form({
  pcId,
  block,
  task,
  note: initialNote,
  minutes: initialMinutes,
  onDone,
}: {
  pcId: string;
  block: Block;
  task: BundleTask;
  note: string;
  minutes: number | null;
  onDone: () => void;
}) {
  const { work } = useWork();
  const measured = measuredMinutes(task, block, work.sessions);
  const [note, setNote] = useState(initialNote);
  const [minutes, setMinutes] = useState(() => initialMinutes ?? proposedMinutes(task, measured));
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = () => {
    setSaving(true);
    markUnfinished({ pcId, taskId: block.taskId, title: block.title, note, minutes, task, lang: phoneLanguage() }).then(
      () => {
        onDone();
        void sync();
      },
      () => {
        setSaving(false);
        setFailed(true);
      },
    );
  };

  return (
    <View style={s.form}>
      <Text style={s.label}>{t("unfinishedNote")}</Text>
      <TextInput
        accessibilityLabel={t("unfinishedNote")}
        style={s.input}
        value={note}
        onChangeText={setNote}
        placeholder={t("unfinishedNotePlaceholder")}
        placeholderTextColor={colors.faint}
        multiline
        maxLength={NOTE_LIMIT}
      />
      <Text style={s.label}>{t("unfinishedLeft")}</Text>
      <View style={s.stepper}>
        <Step label="−" name={t("lessTime")} onPress={() => setMinutes((m) => stepMinutes(m, -1))} />
        <Text style={s.time}>{duration(minutes)}</Text>
        <Step label="+" name={t("moreTime")} onPress={() => setMinutes((m) => stepMinutes(m, 1))} />
      </View>
      <Text style={s.hint}>{t("unfinishedHint", { effort: duration(task.effort), measured: duration(measured) })}</Text>
      {failed && <Text style={[s.hint, { color: colors.salmon }]}>{t("unfinishedFailed")}</Text>}
      <Button label={t("unfinishedSave")} onPress={save} disabled={saving} />
      <Button label={t("cancel")} kind="secondary" onPress={onDone} />
    </View>
  );
}

/** One tap moves a quarter of an hour; holding goes on. */
function Step({ label, name, onPress }: { label: string; name: string; onPress: () => void }) {
  const [timer] = useState<{ id: ReturnType<typeof setInterval> | null }>({ id: null });
  const stop = () => {
    if (timer.id) clearInterval(timer.id);
    timer.id = null;
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={onPress}
      onLongPress={() => {
        timer.id = setInterval(onPress, 120);
      }}
      onPressOut={stop}
      style={({ pressed }) => [s.step, pressed && { opacity: 0.6 }]}
    >
      <Text style={s.stepText}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, justifyContent: "flex-end" },
  shade: { flex: 1, backgroundColor: colors.bgDeep + "cc" },
  sheet: { maxHeight: "88%", backgroundColor: colors.surface, borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card, borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: 20, paddingTop: 18 },
  content: { gap: 10 },
  title: { fontFamily: fonts.titleMedium, fontSize: 22, lineHeight: 27, letterSpacing: -0.3, color: colors.fg },
  inline: { flexDirection: "row", alignItems: "center", gap: 7 },
  square: { width: 8, height: 8, borderRadius: 2 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  meta: { flexShrink: 1, fontFamily: fonts.body, fontSize: 12.5, color: colors.muted },
  note: { fontFamily: fonts.body, fontSize: 13.5, lineHeight: 20, color: colors.fg },
  hint: { fontFamily: fonts.body, fontSize: 12, lineHeight: 18, color: colors.faint },
  waiting: { gap: 6, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.amber + "4d", borderRadius: radius.control, padding: 12 },
  waitingTitle: { fontFamily: fonts.bodySemi, fontSize: 13, color: colors.amber },
  form: { gap: 10 },
  label: { fontFamily: fonts.monoMedium, fontSize: 11, letterSpacing: 0.9, textTransform: "uppercase", color: colors.faint },
  input: { minHeight: 96, maxHeight: 180, textAlignVertical: "top", backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.control, padding: 12, fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.fg },
  stepper: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  time: { fontFamily: fonts.monoMedium, fontSize: 26, color: colors.fg },
  step: { width: 48, height: 48, borderRadius: radius.control, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.raised, alignItems: "center", justifyContent: "center" },
  stepText: { fontFamily: fonts.mono, fontSize: 18, color: colors.fg },
});
