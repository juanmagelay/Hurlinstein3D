const test = require("node:test");
const assert = require("node:assert/strict");
const { loadScripts } = require("./load-scripts.js");

const getGlobal = loadScripts();
const isAnalyticsEnabled = getGlobal("isAnalyticsEnabled");
const trackEvent = getGlobal("trackEvent");
const describeError = getGlobal("describeError");
const shouldReportError = getGlobal("shouldReportError");
const getRunEndData = getGlobal("getRunEndData");
const analytics = getGlobal("analytics");

const websiteId = "test-website-id";

test("only the published game turns the metrics on (D-68b)", () => {
  assert.equal(isAnalyticsEnabled(new URL("https://juanmagelay.github.io/Hurlinstein3D/"), websiteId), true);
  assert.equal(
    isAnalyticsEnabled(new URL("https://juanmagelay.github.io/Hurlinstein3D/index.html?utm_source=portfolio"), websiteId),
    true,
  );
  assert.equal(isAnalyticsEnabled(new URL("https://juanmagelay.github.io/hurlinstein3d/"), websiteId), true);
});

test("a double click, a local server or another page sends nothing (D-68b, TDD 6.2)", () => {
  assert.equal(isAnalyticsEnabled(new URL("file:///Users/team/Hurlinstein3D/index.html"), websiteId), false);
  assert.equal(isAnalyticsEnabled(new URL("http://localhost:8000/Hurlinstein3D/"), websiteId), false);
  assert.equal(isAnalyticsEnabled(new URL("https://juanmagelay.github.io/games/Hurlinstein3D/"), websiteId), false);
  assert.equal(isAnalyticsEnabled(new URL("https://juanmagelay.github.io/Hurlinstein3D/"), ""), false);
});

test("an event off the published game is dropped, not queued (D-68b)", () => {
  trackEvent("menu_viewed");
  assert.equal(analytics.active, false);
  assert.equal(analytics.queue.length, 0);
});

test("an error reads as its message, file and line, without address or version (D-68b)", () => {
  assert.equal(
    describeError("x is not defined", "https://juanmagelay.github.io/Hurlinstein3D/js/main.js?v=abc1234", 42),
    "x is not defined (main.js:42)",
  );
  assert.equal(describeError("Failed to init", "", 0), "Failed to init");
  assert.equal(describeError("", "", 0), "Unknown error");
  assert.equal(describeError("a".repeat(400), "", 0).length, 200);
});

test("each error is reported once, and only the first few (D-68b)", () => {
  const reported = new Set(["first", "second"]);
  assert.equal(shouldReportError(reported, "first", 5), false);
  assert.equal(shouldReportError(reported, "third", 5), true);
  assert.equal(shouldReportError(reported, "third", 2), false);
});

test("a finished run reports rounded seconds and the average FPS (D-68b)", () => {
  const runEnd = getRunEndData({ result: "defeat", input: "touch", kills: 3, score: 300, seconds: 90.4, frames: 5400 });
  assert.deepEqual({ ...runEnd }, {
    result: "defeat",
    input: "touch",
    kills: 3,
    score: 300,
    seconds: 90,
    average_fps: 60,
  });
  const instantRun = getRunEndData({ result: "defeat", input: "desktop", kills: 0, score: 0, seconds: 0, frames: 0 });
  assert.equal(instantRun.average_fps, 0);
});
