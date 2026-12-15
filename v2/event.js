// ============================================================
// Version 2 of event.js: ONE link for everyone.
//  - The page opens on the time zone grid.
//  - If the address has ?e=..., a slim event bar appears under the grid
//    with two buttons: "Add your availability" and "Group availability".
//    Only one panel is open at a time.
//  - The organizer clicks "Organizer", pastes the admin key, and gets
//    the remove buttons and color choices for that visit.
// It reuses script.js, respond.js and heatmap.js from the folder above.
// ============================================================

const eventId = new URLSearchParams(location.search).get("e");
const createLink = document.getElementById("create-link");
const eventCard = document.getElementById("event-card");
const answerCard = document.getElementById("answer-card");
const groupCard = document.getElementById("group-card");

// "+ Create event" lives one folder up (create.html is not copied into v2)
createLink.hidden = !EVENTS_URL || !!eventId;
createLink.addEventListener("click", () => {
  const url = new URL("../create.html", location.href);
  url.searchParams.set("city", state.home);
  if (state.selection) {
    url.searchParams.set("from", state.selection.from);
    url.searchParams.set("to", state.selection.to);
  }
  createLink.href = url.href;
});

// textContent is used on purpose: what people type can never run as code
function addText(parent, tag, className, words) {
  const element = make(tag, className);
  element.textContent = words;
  parent.append(element);
  return element;
}

function showMessage(words) {
  eventCard.replaceChildren();
  addText(eventCard, "p", "muted", words);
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

// ---------- The two panels ----------

let openPanel = null; // "answer", "group" or null (just the grid)
let tabButtons = {};

function showPanel(name) {
  openPanel = openPanel === name ? null : name; // clicking the open one closes it
  answerCard.hidden = openPanel !== "answer";
  groupCard.hidden = openPanel !== "group";
  for (const [key, button] of Object.entries(tabButtons)) {
    button.setAttribute("aria-pressed", String(openPanel === key));
  }
  if (openPanel === "group") refreshResults(); // always show the latest answers
  if (openPanel) (openPanel === "group" ? groupCard : answerCard).scrollIntoView({ behavior: "smooth", block: "nearest" });
}

// The "Mark your times" button inside the group panel
document.getElementById("to-answer").addEventListener("click", () => {
  if (openPanel !== "answer") showPanel("answer");
});

// ---------- The organizer unlock ----------

let unlockForm = null;
let unlockButton = null;
let badge = null;

// Accepts the whole admin link or just the key
function keyFrom(pasted) {
  const text = pasted.trim();
  const found = text.match(/[#&?]key=([^&\s]+)/);
  return found ? decodeURIComponent(found[1]) : text;
}

async function unlock(pasted, quiet) {
  const key = keyFrom(pasted);
  if (!key) {
    if (!quiet) unlockMessage("Paste your admin key first.");
    return false;
  }
  let ok = false;
  try {
    const response = await fetch(EVENTS_URL + "?id=" + encodeURIComponent(eventId), {
      headers: { "x-admin-key": key },
    });
    const result = await response.json();
    ok = response.ok && result.isAdmin === true;
  } catch {
    if (!quiet) unlockMessage("Could not reach the server.");
    return false;
  }
  if (!ok) {
    if (!quiet) unlockMessage("That key doesn't match this event.");
    return false;
  }
  group.adminKey = key; // kept in memory only, gone when the page closes
  document.getElementById("theme-picker").hidden = false;
  unlockMessage("");
  unlockForm.hidden = true;
  unlockButton.hidden = true;
  badge.hidden = false;
  drawResults();
  return true;
}

function unlockMessage(words) {
  unlockForm.querySelector(".unlock-message").textContent = words;
}

function buildUnlock(parent) {
  unlockButton = addText(parent, "button", "secondary organizer-button", "Organizer");
  unlockButton.type = "button";
  badge = addText(parent, "span", "badge", "You're the organizer");
  badge.hidden = true;

  unlockForm = make("form", "unlock");
  unlockForm.hidden = true;
  unlockForm.noValidate = true;
  const label = addText(unlockForm, "label", "field", "Paste your admin key (or your whole admin link)");
  const input = make("input");
  input.type = "password";
  input.autocomplete = "off";
  input.spellcheck = false;
  label.append(input);
  const row = make("div", "unlock-row");
  const go = addText(row, "button", "primary", "Unlock");
  go.type = "submit";
  addText(row, "span", "unlock-message error small", "");
  unlockForm.append(row);

  unlockButton.addEventListener("click", () => {
    unlockForm.hidden = !unlockForm.hidden;
    if (!unlockForm.hidden) input.focus();
  });
  unlockForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    unlockMessage("Checking...");
    go.disabled = true;
    if (await unlock(input.value, false)) input.value = "";
    go.disabled = false;
  });
  parent.after(unlockForm);
}

// ---------- The event bar ----------

function showEvent(info, responses) {
  // Make the event's city the home row
  if (!CITIES.some((c) => c[0] === info.city)) CITIES.push([info.city, info.time_zone, ""]);
  if (!state.cities.includes(info.city)) state.cities.unshift(info.city);
  setHome(info.city);

  eventCard.replaceChildren();

  // Name, and on the right the Organizer button
  const head = make("div", "event-head");
  addText(head, "h2", "", info.name);
  const right = make("div", "head-right");
  head.append(right);

  // Inside an embed (like Notion) the box is small: offer the same page at full size.
  // The address is copied without anything after # so no key can travel with it.
  if (window.self !== window.top) {
    const full = addText(right, "a", "full-page", "Open full page");
    full.href = location.origin + location.pathname + location.search;
    full.target = "_blank";
    full.rel = "noopener";
  }
  eventCard.append(head);
  buildUnlock(right);
  head.after(unlockForm); // the key box opens right under the name

  // One short line of facts
  const oneDay = info.start_date === info.end_date;
  const facts = [
    oneDay ? dayText(info.start_date) : dayText(info.start_date) + " to " + dayText(info.end_date),
    hourLabel(info.day_start) + " - " + hourLabel(info.day_end) + " " + info.city + " time",
    info.meeting_minutes + " min meeting",
  ];
  if (info.suggested_from != null) {
    const start = localTime(info.suggested_from * SLOT_MS, info.time_zone);
    const end = localTime((info.suggested_to + 1) * SLOT_MS, info.time_zone);
    facts.push("Suggested: " + clockText(start) + " - " + clockText(end));
  }
  addText(eventCard, "p", "bar-facts muted small", facts.join("  \u00b7  "));

  // The two buttons
  const count = responses ? responses.length : 0;
  const tabs = make("div", "tabs");
  tabButtons.answer = addText(tabs, "button", "tab", "Add your availability");
  tabButtons.group = addText(tabs, "button", "tab",
    responses ? "Group availability (" + count + " answered)" : "Group availability");
  for (const [name, button] of Object.entries(tabButtons)) {
    button.type = "button";
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => showPanel(name));
  }
  if (!responses) tabButtons.group.hidden = true; // an old server without the heatmap
  eventCard.append(tabs);
  eventCard.hidden = false;

  // Let the existing code fill both panels, then close them: the grid comes first
  startAnswers(info, eventId);
  startResults(info, responses, null);
  answerCard.hidden = true;
  groupCard.hidden = true;
}

// The count in the button stays right even while the group panel is closed
// (heatmap.js skips drawing when its panel is hidden, so we hook in before it)
const drawResultsInPanel = drawResults;
drawResults = function () {
  if (tabButtons.group && group.info) {
    tabButtons.group.textContent = "Group availability (" + group.people.length + " answered)";
  }
  drawResultsInPanel();
};

async function loadEvent() {
  if (!eventId) return;
  if (!EVENTS_URL) return showMessage("Events are not set up on this page yet.");
  showMessage("Loading event...");
  try {
    const response = await fetch(EVENTS_URL + "?id=" + encodeURIComponent(eventId));
    const result = await response.json();
    if (!response.ok) return showMessage(result.error || "Could not load this event.");
    showEvent(result.event, result.responses);
  } catch {
    return showMessage("Could not reach the server. Please reload the page.");
  }
  // An old-style admin link still works: unlock quietly with its key
  const oldKey = new URLSearchParams(location.hash.slice(1)).get("key");
  if (oldKey) unlock(oldKey, true);
}

loadEvent();
