// ============================================================
// The "Create event" page.
// It collects the form and sends it to the server function.
// ============================================================

const $ = (id) => document.getElementById(id);

// Values the time zone grid passed along in the address, if any
const passed = new URLSearchParams(location.search);

// ---------- Fill in the choices ----------

function hourText(h) {
  if (h === 0 || h === 24) return "12:00 midnight";
  if (h === 12) return "12:00 noon";
  return (h % 12) + ":00 " + (h < 12 ? "am" : "pm");
}

function fillHours(startMenu, endMenu, start, end) {
  for (let h = 0; h <= 24; h++) {
    if (h < 24) startMenu.append(new Option(hourText(h), h));
    if (h > 0) endMenu.append(new Option(hourText(h), h));
  }
  startMenu.value = start;
  endMenu.value = end;
}
fillHours($("day-start"), $("day-end"), 8, 22);
fillHours($("work-start"), $("work-end"), 9, 17);

// "UTC+8" for a zone, as of today
function offsetOf(zone) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "shortOffset" })
    .formatToParts(Date.now());
  const name = parts.find((p) => p.type === "timeZoneName").value;
  return name === "GMT" ? "UTC+0" : name.replace("GMT", "UTC");
}

const sorted = [...CITIES].sort((a, b) => a[0].localeCompare(b[0]));
for (const [name, zone] of sorted) {
  $("city").append(new Option(name + " (" + offsetOf(zone) + ")", name));
}
// The home city from the grid, or else this computer's own time zone
const myZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const home = CITIES.find((c) => c[0] === passed.get("city")) ||
             CITIES.find((c) => c[1] === myZone) ||
             CITIES.find((c) => c[0] === "Manila");
$("city").value = home[0];

// Dates: today by default, in your own calendar
function dateText(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
}
$("start-date").value = $("end-date").value = dateText(new Date());
$("start-date").min = $("end-date").min = dateText(new Date());
$("start-date").addEventListener("change", () => {
  if ($("end-date").value < $("start-date").value) $("end-date").value = $("start-date").value;
});

// A time that was selected on the grid travels along as the suggested time
const suggestedFrom = Number(passed.get("from"));
const suggestedTo = Number(passed.get("to"));
if (suggestedFrom && suggestedTo) {
  $("suggested-note").textContent = "The time you selected on the grid will be saved as your suggested time.";
  $("suggested-note").hidden = false;
}

$("use-work").addEventListener("change", () => {
  $("work-pair").hidden = !$("use-work").checked;
});

// ---------- Send it ----------

function showError(message) {
  $("error").textContent = message;
  $("error").hidden = !message;
}

if (!EVENTS_URL) {
  showError("Saving events is not set up yet (see config.js).");
  $("submit").disabled = true;
}

$("form").addEventListener("submit", async (event) => {
  event.preventDefault(); // stop the browser reloading the page
  showError("");
  if (!$("name").value.trim()) return showError("Give the event a name.");

  const city = CITIES.find((c) => c[0] === $("city").value);
  const useWork = $("use-work").checked;
  const body = {
    name: $("name").value,
    description: $("description").value,
    startDate: $("start-date").value,
    endDate: $("end-date").value,
    dayStart: Number($("day-start").value),
    dayEnd: Number($("day-end").value),
    city: city[0],
    timeZone: city[1],
    meetingMinutes: Number(document.querySelector("[name=length]:checked").value),
    theme: document.querySelector("[name=theme]:checked").value,
    workStart: useWork ? Number($("work-start").value) : null,
    workEnd: useWork ? Number($("work-end").value) : null,
    suggestedFrom: suggestedFrom || null,
    suggestedTo: suggestedTo || null,
  };

  $("submit").disabled = true; // prevents creating it twice
  $("submit").textContent = "Creating...";
  try {
    const response = await fetch(EVENTS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || result.message);
    showLinks(result);
  } catch (problem) {
    // TypeError means the server could not be reached at all
    showError(problem instanceof TypeError || !problem.message
      ? "Could not reach the server. Check your connection and try again."
      : problem.message);
    $("submit").disabled = false;
    $("submit").textContent = "Create event";
  }
});

function showLinks({ id, adminKey }) {
  const link = new URL("index.html", location.href);
  link.search = "?e=" + id;
  $("member-link").value = link.href;
  $("open-event").href = link.href;
  // The part after # stays in the browser, so web servers never see the key
  link.hash = "key=" + adminKey;
  $("admin-link").value = link.href;

  $("form").hidden = true;
  $("done").hidden = false;
}

document.querySelectorAll("[data-copy]").forEach((button) => {
  button.addEventListener("click", async () => {
    const box = $(button.dataset.copy);
    box.select();
    try {
      await navigator.clipboard.writeText(box.value);
      button.textContent = "Copied";
    } catch {
      button.textContent = "Press Ctrl+C"; // some embeds block automatic copying
    }
  });
});
