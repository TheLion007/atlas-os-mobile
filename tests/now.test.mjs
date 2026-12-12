import assert from "node:assert/strict";
import test from "node:test";
import { dayElapsed, endTime, runningBlock } from "../src/plan/format.ts";

const block = (start, minutes) => ({ taskId: start, title: "t", projectId: null, start, minutes, part: 1, due: null, reason: "priority", late: false });
const day = [block("09:00", 90), block("10:30", 45), block("14:00", 120)];

test("the running block, its end and the share of the day done", () => {
  assert.equal(runningBlock(day, 9 * 60 + 45), day[0]);
  assert.equal(runningBlock(day, 10 * 60 + 30), day[1]);
  assert.equal(runningBlock(day, 12 * 60), null);
  assert.equal(endTime(day[0]), "10:30");
  assert.equal(dayElapsed(day, 9 * 60 + 45), 18);
  assert.equal(dayElapsed(day, 0), 0);
  assert.equal(dayElapsed(day, 23 * 60), 100);
  assert.equal(dayElapsed([], 600), 0);
});
