import assert from "node:assert/strict";
import test from "node:test";
import { composeDay } from "../src/day/core.ts";

const TODAY = "2026-12-15";
const block = (id, start, more = {}) => ({ taskId: id, title: `Tâche ${id}`, projectId: null, start, minutes: 60, part: 1, due: null, reason: "priority", late: false, ...more });
const bundle = (blocks, done = []) => ({
  format: "atlas-phone-bundle/1",
  generatedAt: "2026-12-15T08:00:00.000Z",
  today: TODAY,
  from: TODAY,
  to: TODAY,
  settings: { dailyMinutes: 240, dayStart: "09:00", workDays: [0, 1, 2, 3, 4] },
  projects: [],
  days: [{ day: TODAY, capacity: 240, minutes: blocks.reduce((n, b) => n + b.minutes, 0), blocks }],
  done,
  items: [],
});
const entry = (taskId, more = {}) => ({
  id: `1.${taskId}`, pcId: "pc", day: TODAY, kind: "done", taskId, title: `Tâche ${taskId}`, projectId: null, start: "09:00",
  minutes: 60, worked: 0, intensity: null, note: "", left: null, madeAt: 1, sent: false, ...more,
});

const morning = bundle([block("a", "09:00"), block("b", "10:00"), block("c", "11:00"), block("d", "12:00")]);

test("the morning plan has four tasks, none done", () => {
  const v = composeDay(morning, TODAY, []);
  assert.deepEqual([v.done, v.total, v.percent], [0, 4, 0]);
  assert.equal(v.end, null);
});

// The bug of 1.0.0: finish a task and the PC, planning again, puts a new one in its place.
test("a finished task stays in the day, ticked, and nothing replaces it", () => {
  // After the sync, the PC no longer plans "a" and has planned "e" to fill the hour.
  const after = bundle([block("b", "10:00"), block("c", "11:00"), block("d", "12:00"), block("e", "13:00")], [
    { taskId: "a", title: "Tâche a", projectId: null, intensity: "medium", minutes: 60, worked: 55, at: "2026-12-15T09:50:00.000Z" },
  ]);
  const v = composeDay(after, TODAY, []);
  assert.equal(v.rows.length, 4);
  assert.deepEqual(v.rows.map((r) => [r.taskId, r.state]), [["a", "done"], ["b", "todo"], ["c", "todo"], ["d", "todo"]]);
  assert.deepEqual([v.done, v.total, v.percent], [1, 4, 25]);
  assert.equal(v.rows[0].worked, 55);
});

test("the same holds the moment it is ticked on the phone, before any sync", () => {
  const v = composeDay(morning, TODAY, [entry("a", { worked: 40 })]);
  assert.deepEqual(v.rows.map((r) => [r.taskId, r.state]), [["a", "done"], ["b", "todo"], ["c", "todo"], ["d", "todo"]]);
  assert.deepEqual([v.done, v.total], [1, 4]);
});

test("what the phone and the PC both know of a done task is counted once", () => {
  const pc = bundle([block("b", "10:00"), block("c", "11:00"), block("d", "12:00")], [
    { taskId: "a", title: "Tâche a", projectId: null, intensity: "medium", minutes: 60, worked: 30, at: "2026-12-15T09:50:00.000Z" },
  ]);
  const v = composeDay(pc, TODAY, [entry("a", { worked: 45, sent: true })]);
  assert.equal(v.rows.filter((r) => r.taskId === "a").length, 1);
  assert.equal(v.rows[0].worked, 45);
  assert.equal(v.total, 4);
});
