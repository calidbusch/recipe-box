// Run with: node tests/cook.test.mjs
import assert from "node:assert/strict";
import { findTimes, formatClock } from "../cook.js";

const pick = (t) => findTimes(t).map((x) => [x.text, x.seconds, x.label]);

assert.deepEqual(pick("Cook the onion about 6 minutes, until soft."), [["6 minutes", 360, "6 min"]]);
assert.deepEqual(pick("Bake 25 to 35 minutes, until set."), [["25 to 35 minutes", 1500, "25 min"]]);
assert.deepEqual(pick("flip and bake 3 to 5 more minutes"), [["3 to 5 more minutes", 180, "3 min"]]);
assert.deepEqual(pick("Let it rise 1 hour, then bake 10 mins."), [["1 hour", 3600, "1 hr"], ["10 mins", 600, "10 min"]]);
assert.deepEqual(pick("Cook 1 minute more."), [["1 minute", 60, "1 min"]]);
assert.deepEqual(pick("Heat the oven to 425°F."), []);
assert.deepEqual(pick("Cut into 1/2 inch cubes."), []);
assert.deepEqual(pick("Keeps 2 days in the fridge."), []);
assert.deepEqual(pick("5-8 minutes"), [["5-8 minutes", 300, "5 min"]]);

assert.equal(formatClock(75), "1:15");
assert.equal(formatClock(600), "10:00");
assert.equal(formatClock(3725), "1:02:05");
assert.equal(formatClock(-3), "0:00");
console.log("cook tests passed");
