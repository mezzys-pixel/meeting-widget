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

// textContent is used on purpose: what people type can never run as code
function addTile(parent, label, value, detail, extraClass) {
  const tile = make("div", "tile" + (extraClass ? " " + extraClass : ""));
  for (const [className, text] of [["tile-label", label], ["tile-value", value], ["tile-detail", detail]]) {
    const line = make("div", className);
    line.textContent = text;
    tile.append(line);
  }
  parent.append(tile);
}

function showMessage(text) {
  eventCard.innerHTML = "";
  const line = make("p", "muted");
  line.textContent = text;
  eventCard.append(line);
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

function showEvent(info, isAdmin, responses, adminKey) {
  // Make the event's city the home row
  if (!CITIES.some((c) => c[0] === info.city)) CITIES.push([info.city, info.time_zone, ""]);
  if (!state.cities.includes(info.city)) state.cities.unshift(info.city);
  setHome(info.city);

  eventCard.innerHTML = "";

  // Title, with a badge for the organizer
  const head = make("div", "event-head");
  const title = make("h2");
  title.textContent = info.name;
  head.append(title);
  if (isAdmin) head.append(make("span", "badge", "You're the organizer"));
  eventCard.append(head);

  // One tile per fact
  const tiles = make("div", "tiles");
  eventCard.append(tiles);

  const oneDay = info.start_date === info.end_date;
  const days = (Date.parse(info.end_date) - Date.parse(info.start_date)) / 86400000 + 1;
  addTile(tiles, oneDay ? "Date" : "Dates",
    oneDay ? dayText(info.start_date)
           : dayText(info.start_date) + " to " + dayText(info.end_date),
    oneDay ? "1 day" : days + " days");
  addTile(tiles, "Hours",
    hourLabel(info.day_start) + " - " + hourLabel(info.day_end), info.city + " time");
  addTile(tiles, "Meeting length", info.meeting_minutes + " min", "");

  if (info.suggested_from != null) {
    const start = localTime(info.suggested_from * SLOT_MS, info.time_zone);
    const end = localTime((info.suggested_to + 1) * SLOT_MS, info.time_zone);
    addTile(tiles, "Suggested time", clockText(start) + " - " + clockText(end),
      fullDate(start) + ", " + info.city + " time", "suggested");
  }
  eventCard.hidden = false;
  startAnswers(info, eventId);
  startResults(info, responses, isAdmin ? adminKey : null);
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
    showEvent(result.event, result.isAdmin, result.responses, adminKey);
  } catch {
    showMessage("Could not reach the server. Please reload the page.");
  }
}

loadEvent();
