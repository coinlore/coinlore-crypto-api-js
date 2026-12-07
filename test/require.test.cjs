// CommonJS consumers: require() of the ESM build (Node.js 20.19+ and 22.12+).
const assert = require("node:assert/strict");
const { it } = require("node:test");

it("can be loaded with require()", () => {
  const sdk = require("../dist/index.js");
  assert.equal(typeof sdk.Coinlore, "function");
  assert.equal(typeof new sdk.Coinlore().ticker, "function");
  assert.ok(new sdk.NotFoundError(404, "coin_not_found", "x") instanceof sdk.CoinloreError);
});
