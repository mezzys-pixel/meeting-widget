// ============================================================
// Event page: ONE link for everyone.
//  - The page opens on the time zone grid.
//  - If the address has ?e=..., a slim event bar appears under the grid
//    with two buttons: "Add your availability" and "Group availability".
//    Only one panel is open at a time.
//  - The organizer clicks "Organizer", pastes the admin key, and gets
//    the remove buttons and color choices for that visit.
// Uses helpers from script.js, respond.js and heatmap.js, which load first.
// ============================================================

const eventId = new URLSearchParams(location.search).get("e");
const createLink = document.getElementById("create-link");
const eventCard = document.getElementById("event-card");
const answerCard = document.getElementById("answer-card");
const groupCard = document.getElementById("group-card");
const gridCard = document.getElementById("grid-card");

// Take the home city and any selected time along to the form
createLink.hidden = !EVENTS_URL || !!eventId;
createLink.addEventListener("click", (click) => {
  const url = new URL("create.html", location.href);
  url.searchParams.set("city", state.home);
  if (state.selection) {
    url.searchParams.set("from", state.selection.from);
    url.searchParams.set("to", state.selection.to);
  }
  createLink.href = url.href;
  // Try a new tab. Some embeds (Coda, for one) block new tabs, so then open the form in this same box.
  click.preventDefault();
  const tab = window.open(url.href, "_blank");
  if (tab) tab.opener = null;
  else location.href = url.href;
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

// ---------- Small line icons (fixed drawings of ours, never built from typed text) ----------

const ICONS_SVG = {
  calendar: '<rect x="3" y="4.5" width="18" height="16" rx="2.5"/><path d="M3 9.5h18M8 3v3.5M16 3v3.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  sparkle: '<path d="M11 3l2 5.5 5.5 2-5.5 2-2 5.5-2-5.5-5.5-2 5.5-2z"/><path d="M19 16v4M17 18h4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2 1.5M9.5 2.5h5M12 2.5v3"/>',
  external: '<path d="M7 17L17 7M8 7h9v9"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  calendarPlus: '<rect x="3" y="4.5" width="18" height="16" rx="2.5"/><path d="M3 9.5h18M8 3v3.5M16 3v3.5M12 12.5v5M9.5 15h5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/>',
  people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M17 14.2c2.4 0 4.2 1.9 4.2 4.3"/>',
};

function icon(name, size) {
  const span = make("span", "icon");
  span.setAttribute("aria-hidden", "true");
  span.innerHTML = '<svg viewBox="0 0 24 24" width="' + (size || 16) + '" height="' + (size || 16) +
    '" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICONS_SVG[name] + "</svg>";
  return span;
}

// A span holding plain text (make() would treat its third argument as HTML)
function textSpan(words, className) {
  const span = make("span", className || "");
  span.textContent = words;
  return span;
}

function addFact(parent, iconName, words, extraClass) {
  const chip = make("span", "fact" + extraClass);
  chip.append(icon(iconName), textSpan(words));
  parent.append(chip);
}

// ---------- The card's colors follow the theme the organizer chose ----------

// accent: buttons and top bar (dark enough for white text); soft: pale fill; text: on the pale fill
const CARD_COLORS = {
  green: { accent: "#2E7D4F", hover: "#256A41", soft: "#E3F1E8", text: "#1F6B3F", ring: "#2E7D4F40" },
  blue:  { accent: "#2F6FDE", hover: "#2559B8", soft: "#E4EDFC", text: "#1F55C0", ring: "#2F6FDE40" },
  amber: { accent: "#A66C0B", hover: "#8A5A08", soft: "#FBEBC8", text: "#7A4F08", ring: "#A66C0B40" },
  gray:  { accent: "#4A4A47", hover: "#33332F", soft: "#ECECEA", text: "#3A3A37", ring: "#4A4A4740" },
};

function setCardColors(theme) {
  const c = CARD_COLORS[theme] || CARD_COLORS.blue;
  const style = eventCard.style;
  style.setProperty("--accent", c.accent);
  style.setProperty("--accent-hover", c.hover);
  style.setProperty("--accent-soft", c.soft);
  style.setProperty("--accent-text", c.text);
  style.setProperty("--accent-ring", c.ring);
}

// When the organizer picks new colors (or Refresh finds a change), the card follows.
// heatmap.js calls applyTheme, so we hook in after it.
const applyThemeToHeatmap = applyTheme;
applyTheme = function (theme) {
  applyThemeToHeatmap(theme);
  setCardColors(theme);
};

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
let logoutButton = null;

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
  logoutButton.hidden = false;
  drawResults();
  return true;
}

// Leave the organizer view: forget the key and hide the organizer-only controls
function lock() {
  group.adminKey = null;
  group.removing = null;
  document.getElementById("theme-picker").hidden = true;
  badge.hidden = true;
  logoutButton.hidden = true;
  unlockButton.hidden = false;
  unlockForm.hidden = true;
  // An old admin link carries the key after #. Drop it, so reloading does not unlock again.
  if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  drawResults();
}

function unlockMessage(words) {
  unlockForm.querySelector(".unlock-message").textContent = words;
}

function buildUnlock(parent) {
  unlockButton = make("button", "secondary organizer-button");
  unlockButton.append(icon("shield", 15), textSpan("Organizer"));
  unlockButton.type = "button";
  parent.append(unlockButton);
  badge = addText(parent, "span", "badge", "You're the organizer");
  badge.hidden = true;
  logoutButton = addText(parent, "button", "secondary organizer-button", "Log out");
  logoutButton.type = "button";
  logoutButton.hidden = true;
  logoutButton.addEventListener("click", lock);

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
  setCardColors(info.theme);

  // The name and (if there is one) the description; on the right the Organizer button
  const head = make("div", "event-head");
  const title = make("div", "event-title");
  const words = make("div", "event-words");
  const nameRow = make("div", "event-name"); // the name, then the organizer badge once unlocked
  addText(nameRow, "h2", "", info.name);
  words.append(nameRow);
  if (info.description) addText(words, "p", "event-desc", info.description);
  title.append(words);
  head.append(title);
  const right = make("div", "head-right");
  head.append(right);

  // Inside an embed (like Notion) the box is small: offer the same page at full size.
  // The address is copied without anything after # so no key can travel with it.
  if (window.self !== window.top) {
    const full = make("a", "full-page");
    full.append(textSpan("Open full page"), icon("external", 15));
    right.append(full);
    full.href = location.origin + location.pathname + location.search;
    full.target = "_blank";
    full.rel = "noopener";
  }
  eventCard.append(head);
  buildUnlock(right);
  nameRow.append(badge); // "You're the organizer" sits beside the name
  head.after(unlockForm); // the key box opens right under the name

  // The facts, one small chip each
  const oneDay = info.start_date === info.end_date;
  const facts = [
    oneDay ? dayText(info.start_date) : dayText(info.start_date) + " to " + dayText(info.end_date),
    hourLabel(info.day_start) + " - " + hourLabel(info.day_end) + " " + info.city + " time",
    info.meeting_minutes + " min meeting",
  ];
  const chips = make("div", "facts");
  ["calendar", "clock", "timer"].forEach((name, i) => addFact(chips, name, facts[i], ""));
  if (info.suggested_from != null) {
    const start = localTime(info.suggested_from * SLOT_MS, info.time_zone);
    const end = localTime((info.suggested_to + 1) * SLOT_MS, info.time_zone);
    addFact(chips, "sparkle", "Suggested: " + clockText(start) + " - " + clockText(end), " suggested");
  }
  eventCard.append(chips);

  // The two buttons: a blue "Add your availability" and a white "Group availability" with a count
  const tabs = make("div", "tabs");
  tabButtons.answer = make("button", "tab add");
  tabButtons.answer.append(icon("plus"), textSpan("Add your availability"));
  tabButtons.group = make("button", "tab");
  tabButtons.group.append(icon("people"), textSpan("Group availability"));
  if (responses) tabButtons.group.append(textSpan(String(responses.length), "count"));
  tabs.append(tabButtons.answer, tabButtons.group);
  for (const [name, button] of Object.entries(tabButtons)) {
    button.type = "button";
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => showPanel(name));
  }

  // A third button shows or hides the time zone grid (shown unless the visitor hid it before)
  const gridButton = make("button", "tab grid-toggle");
  gridButton.type = "button";
  const gridWords = textSpan("");
  gridButton.append(icon("globe"), gridWords);
  tabs.append(gridButton);
  const showGrid = (show, remember) => {
    gridCard.hidden = !show;
    document.getElementById("selected-text").hidden = !show; // "Drag to select a time" needs the grid
    gridWords.textContent = show ? "Hide time zones" : "Show time zones";
    gridButton.setAttribute("aria-expanded", String(show));
    if (remember) {
      try { localStorage.setItem("gridHidden", show ? "" : "1"); } catch { /* some embeds block storage */ }
    }
  };
  let hiddenBefore = false;
  try { hiddenBefore = localStorage.getItem("gridHidden") === "1"; } catch { /* ignore */ }
  showGrid(!hiddenBefore, false);
  gridButton.addEventListener("click", () => showGrid(gridCard.hidden, true));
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
  const badge = tabButtons.group && tabButtons.group.querySelector(".count");
  if (badge && group.info) {
    badge.textContent = String(group.people.length);
    tabButtons.group.setAttribute("aria-label", "Group availability, " + group.people.length + " answered");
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
