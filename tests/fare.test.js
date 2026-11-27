const { test } = require("node:test");
const assert = require("node:assert/strict");
const { totalFare } = require("../fare");
test("F01 integer cents and invalid fare inputs", () => {
  assert.equal(totalFare(7950, 2), 15900);
  for (const args of [
    [-1, 2],
    [2, 0],
    [3.5, 1],
    [Number.MAX_SAFE_INTEGER, 2],
  ])
    assert.throws(() => totalFare(...args));
});
