// ============================================================
// Connects the time zone grid to events:
//  - the "Create event" button
//  - showing an event when the address has ?e=...
// Uses helpers from script.js, which loads first.
// ============================================================

const eventId = new URLSearchParams(location.search).get("e");
const createLink = document.getElementById("create-link");
const eventCard = document.getElementById("event-card");

// Take the home city and any selected time along to the form
createLink.hidden = !EVENTS_URL || !!eventId;
createLink.addEventListener("click", () => {
  const url = new URL("create.html", location.href);
  url.searchParams.set("city", state.home);
  if (state.selection) {
    url.searchParams.set("from", state.selection.from);
    url.searchParams.set("to", state.selection.to);
  }
  createLink.href = url.href;
});

function addLine(tag, text, className) {
  const el = make(tag, className);
  el.textContent = text; // textContent: what people type can never run as code
  eventCard.append(el);
}

function showMessage(text) {
  eventCard.innerHTML = "";
  addLine("p", text, "muted");
  eventCard.hidden = false;
}

// "2027-01-05" -> "Tue, Jan 5"
function dayText(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return fullDate({ year, month, day });
}

function hourLabel(h) {
  return clockText({ hour: h % 24, minute: 0 });
}

function showEvent(info, isAdmin) {
  // Make the event's city the home row
  if (!CITIES.some((c) => c[0] === info.city)) CITIES.push([info.city, info.time_zone, ""]);
  if (!state.cities.includes(info.city)) state.cities.unshift(info.city);
  setHome(info.city);

  eventCard.innerHTML = "";
  addLine("h2", info.name);
  if (isAdmin) addLine("p", "You opened the admin link: you are the organizer.", "organizer");

  const dates = info.start_date === info.end_date
    ? dayText(info.start_date)
    : dayText(info.start_date) + " to " + dayText(info.end_date);
  addLine("p", dates);
  addLine("p", hourLabel(info.day_start) + " to " + hourLabel(info.day_end) + ", " + info.city + " time");
  addLine("p", info.meeting_minutes + " minute meeting");

  if (info.suggested_from != null) {
    const start = localTime(info.suggested_from * SLOT_MS, info.time_zone);
    const end = localTime((info.suggested_to + 1) * SLOT_MS, info.time_zone);
    addLine("p", "Suggested time: " + fullDate(start) + ", " + clockText(start) + " - " +
                 clockText(end) + " (" + info.city + ")");
  }
  addLine("p", "Marking your availability is coming soon.", "muted");
  eventCard.hidden = false;
}

async function loadEvent() {
  if (!eventId) return;
  if (!EVENTS_URL) return showMessage("Events are not set up on this page yet.");
  showMessage("Loading event...");

  const adminKey = new URLSearchParams(location.hash.slice(1)).get("key");
  try {
    const response = await fetch(EVENTS_URL + "?id=" + encodeURIComponent(eventId), {
      headers: adminKey ? { "x-admin-key": adminKey } : {},
    });
    const result = await response.json();
    if (!response.ok) return showMessage(result.error || "Could not load this event.");
    showEvent(result.event, result.isAdmin);
  } catch {
    showMessage("Could not reach the server. Please reload the page.");
  }
}

loadEvent();
