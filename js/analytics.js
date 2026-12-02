// D-68b / TDD 6.9: game metrics with Umami, in the same website as the team's
// portfolio (D-68d). Only the published game sends anything: a double
// click (file://), a local server or any other address keeps the game offline
// (TDD 6.2). A blocker that stops the Umami script only loses the metrics;
// every call here is safe without it and the game never waits for it.

const analyticsHost = "juanmagelay.github.io";
const analyticsPathPrefix = "/hurlinstein3d/";
const analyticsScriptUrl = "https://cloud.umami.is/script.js";
// D-68d: the Umami website of the portfolio, which the game shares; its pages
// are told apart by the /Hurlinstein3D/ path. Empty keeps the metrics off.
const analyticsWebsiteId = "f32a0c5f-6eb5-47bd-b237-bba30a666281";
// An error inside the ticker repeats every frame, so a page load reports at
// most this many different errors
const analyticsMaxErrors = 5;
// Umami keeps event texts up to 500 characters
const analyticsMaxTextLength = 200;

// The script arrives after the game starts, so the first events wait here
const analytics = {
  active: false,
  queue: [],
  reportedErrors: new Set(),
};

// Only https on the published path. The path is compared in lowercase, so a
// link typed with another case still counts.
function isAnalyticsEnabled(location, websiteId) {
  return (
    websiteId !== "" &&
    location.protocol === "https:" &&
    location.hostname === analyticsHost &&
    location.pathname.toLowerCase().startsWith(analyticsPathPrefix)
  );
}

function hasUmami() {
  return typeof globalThis.umami === "object" && typeof globalThis.umami.track === "function";
}

function sendToUmami(name, data) {
  try {
    globalThis.umami.track(name, data);
  } catch (error) {
    // The metrics never stop the game
  }
}

// Sends an event, or queues it while the script loads. Off the published
// game, or after the script failed, it does nothing.
function trackEvent(name, data) {
  if (!analytics.active) {
    return;
  }
  if (hasUmami()) {
    sendToUmami(name, data);
  } else {
    analytics.queue.push({ name, data });
  }
}

function onAnalyticsScriptLoad() {
  const pending = analytics.queue.splice(0);
  if (!hasUmami()) {
    stopAnalytics();
    return;
  }
  for (const event of pending) {
    sendToUmami(event.name, event.data);
  }
}

// A blocked or failed script turns the metrics off for this page load
function stopAnalytics() {
  analytics.active = false;
  analytics.queue.length = 0;
}

// One short line per error: the message and, when known, the file and line
// without the address or the ?v= version tag of the deploy (D-68a)
function describeError(message, fileName, lineNumber) {
  const file = String(fileName || "").split("?")[0].split("/").pop();
  const place = file === "" ? "" : ` (${file}:${lineNumber || 0})`;
  return `${message || "Unknown error"}${place}`.slice(0, analyticsMaxTextLength);
}

// Each different error once, and only the first few of a page load
function shouldReportError(reportedErrors, text, maxErrors) {
  return !reportedErrors.has(text) && reportedErrors.size < maxErrors;
}

function reportError(text) {
  if (!analytics.active || !shouldReportError(analytics.reportedErrors, text, analyticsMaxErrors)) {
    return;
  }
  analytics.reportedErrors.add(text);
  trackEvent("js_error", { message: text });
}

// What a finished run reports. The average FPS is the frames drawn while
// playing over the seconds played.
function getRunEndData(run) {
  return {
    result: run.result,
    input: run.input,
    kills: run.kills,
    score: run.score,
    seconds: Math.round(run.seconds),
    average_fps: run.seconds > 0 ? Math.round(run.frames / run.seconds) : 0,
  };
}

// Called once by main.js, before the game builds its scene, so the errors of
// the startup are caught too
function startAnalytics(page) {
  if (!isAnalyticsEnabled(page.location, analyticsWebsiteId)) {
    return;
  }
  analytics.active = true;
  page.addEventListener("error", (event) => {
    reportError(describeError(event.message, event.filename, event.lineno));
  });
  page.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason;
    const message = reason && reason.message ? reason.message : String(reason);
    reportError(describeError(message, "", 0));
  });
  const script = page.document.createElement("script");
  script.src = analyticsScriptUrl;
  script.dataset.websiteId = analyticsWebsiteId;
  script.addEventListener("load", onAnalyticsScriptLoad);
  script.addEventListener("error", stopAnalytics);
  page.document.head.appendChild(script);
}
