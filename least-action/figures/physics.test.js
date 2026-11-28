// Run from the repository folder:
//     node --test least-action/figures/physics.test.js

import { test } from "node:test";
import assert from "node:assert/strict";
import { GRAVITY, sliceScores, totalScores } from "./physics.js";

const TIMES = [0, 0.5, 1, 1.5, 2];

// The true path at each time: the ball leaves the ground at 0 s and returns at 2 s.
const BEST = TIMES.map((time) => (GRAVITY * time * (2 - time)) / 2);

function action(heights) {
    return totalScores(sliceScores(heights, TIMES)).action;
}

// Compares numbers while allowing for floating-point rounding.
function assertClose(actual, expected, tolerance = 1e-9) {
    assert.ok(
        Math.abs(actual - expected) <= tolerance,
        `expected ${expected}, got ${actual}`);
}

test("one segment has the expected contributions", () => {
    // Rising 2 m in 1 s: speed 2 m/s, average height 1 m.
    const [slice, ...others] = sliceScores([0, 2], [0, 1]);
    assert.equal(others.length, 0);
    assertClose(slice.kinetic, 2);
    assertClose(slice.potential, GRAVITY);
});

test("each segment uses its own duration", () => {
    // Rising 2 m in 0.5 s, then staying there for 2 s.
    const [rise, hold] = sliceScores([0, 2, 2], [0, 0.5, 2.5]);
    assertClose(rise.kinetic, 4);
    assertClose(rise.potential, GRAVITY * 0.5);
    assertClose(hold.kinetic, 0);
    assertClose(hold.potential, GRAVITY * 4);
});

test("totals add the slices and subtract potential from kinetic", () => {
    const totals = totalScores([
        { kinetic: 3, potential: 1 },
        { kinetic: 2, potential: 7 },
    ]);
    assert.deepEqual(totals, { kinetic: 5, potential: 8, action: -3 });
});

test("a flat path on the ground scores zero", () => {
    const totals = totalScores(sliceScores([0, 0, 0, 0, 0], TIMES));
    assert.deepEqual(totals, { kinetic: 0, potential: 0, action: 0 });
});

test("the best three-point path scores about -30.01", () => {
    assertClose(action(BEST), -30.01, 0.005);
});

test("moving any one point away from its best height raises the action", () => {
    for (const index of [1, 2, 3]) {
        for (const nudge of [-0.1, 0.1]) {
            const heights = [...BEST];
            heights[index] += nudge;
            assert.ok(
                action(heights) > action(BEST),
                `point ${index} moved by ${nudge} m`);
        }
    }
});
