// ============================================================
// "Group availability": the heatmap, the best times, who answered,
// and the organizer's color choice.
// Uses helpers from script.js and respond.js, which load first.
// ============================================================

const HEAT = { // four shades each: few people -> everyone
  green: ["#DDEEDD", "#9FD39F", "#4FA24F", "#2E6B2E"],
  blue: ["#DBE8FC", "#8FB5F0", "#4F8AE8", "#2F6FDE"],
  amber: ["#FCEBC8", "#F3C969", "#DF9F28", "#A66C0B"],
  gray: ["#E8E8E6", "#C5C5C0", "#90908B", "#4A4A47"],
};

const group = {
  info: null,
  people: [],        // { name, icon, zone, free: Set, maybe: Set }
  adminKey: null,    // only the organizer has one
  picked: null,      // the box or best time you are looking at
  removing: null,    // the name the organizer is being asked to confirm
};

// ---------- Counting ----------

// A half hour is two quarter-hour slots; both must be marked
const hasBox = (set, slot) => set.has(slot) && set.has(slot + 1);

// Can this person make all of these boxes? "free", "maybe" (if needed) or "no"
function canMake(person, boxes) {
  if (boxes.every((slot) => hasBox(person.free, slot))) return "free";
  const either = (slot) => hasBox(person.free, slot) || hasBox(person.maybe, slot);
  return boxes.every(either) ? "maybe" : "no";
}

function sortPeople(boxes) {
  const groups = { free: [], maybe: [], no: [] };
  for (const person of group.people) groups[canMake(person, boxes)].push(person);
  return groups;
}

// ---------- Fairness ----------

// How awkward is this half hour on this person's own clock? 0 is good.
function awkwardness(person, slot) {
  const { hour } = localTime(slot * SLOT_MS, person.zone);
  const { work_start: from, work_end: to } = group.info;
  if (from != null) { // the organizer's work hours count as good hours
    const inside = from <= to ? hour >= from && hour < to : hour >= from || hour < to;
    if (inside) return 0;
    return band(hour) === "night" ? 2 : 1;
  }
  return { work: 0, edge: 1, night: 2 }[band(hour)];
}

// ---------- Best times for the meeting length ----------

function bestTimes() {
  const length = group.info.meeting_minutes / 30;
  const offered = new Set(answer.cellSlots);
  const found = [];

  for (const start of answer.cellSlots) {
    const boxes = Array.from({ length }, (_, i) => start + i * 2);
    if (start * SLOT_MS < Date.now() || !boxes.every((slot) => offered.has(slot))) continue;

    const groups = sortPeople(boxes);
    const coming = [...groups.free, ...groups.maybe];
    if (!coming.length) continue;

    const costs = coming.map((person) => ({
      person, cost: boxes.reduce((sum, slot) => sum + awkwardness(person, slot), 0),
    }));
    found.push({
      boxes, groups, costs,
      worst: Math.max(...costs.map((c) => c.cost)),
      total: costs.reduce((sum, c) => sum + c.cost, 0),
    });
  }

  // Most fully free first, then most "if needed", then kindest to the
  // worst-off person, then kindest overall, then earliest
  found.sort((a, b) =>
    b.groups.free.length - a.groups.free.length ||
    b.groups.maybe.length - a.groups.maybe.length ||
    a.worst - b.worst || a.total - b.total || a.boxes[0] - b.boxes[0]);

  // Show three times that do not overlap each other
  const top = [];
  for (const option of found) {
    if (top.length === 3) break;
    if (!top.some((t) => t.boxes.some((slot) => option.boxes.includes(slot)))) top.push(option);
  }
  return top;
}

// ---------- Words ----------

const timeAt = (slot) => clockText(localTime(slot * SLOT_MS, answer.zone));

// "Thu, Dec 17, 9:30a - 10:30a" in your time zone
function rangeText(boxes) {
  const day = fullDate(localTime(boxes[0] * SLOT_MS, answer.zone));
  return day + ", " + timeAt(boxes[0]) + " - " + timeAt(boxes[boxes.length - 1] + 2);
}

function hoursNote(option) {
  const hard = option.costs.filter((c) => c.cost > 0).sort((a, b) => b.cost - a.cost);
  if (!hard.length) return "Good hours for everyone";
  const worst = hard[0].person;
  const { hour } = localTime(option.boxes[0] * SLOT_MS, worst.zone);
  const kind = band(hour) === "night" ? "Night" : "Outside usual hours";
  return kind + " for " + worst.name + (hard.length > 1 ? " and " + (hard.length - 1) + " more" : "");
}

// Everything typed by people goes through textContent, never innerHTML
function text(tag, className, words) {
  const element = make(tag, className);
  element.textContent = words;
  return element;
}

// ---------- Drawing ----------

function drawResults() {
  if (!group.info || byId("group-card").hidden) return;
  const count = group.people.length;
  byId("answered-title").textContent = "Answered (" + count + ")";
  drawPeople();
  byId("heat-note").textContent = count
    ? "Darker means more people free. +1 means one more if needed. Tap a box to see who."
    : "No answers yet. Be the first below.";

  drawHeatmap();
  drawBestTimes();
  showDetail(group.picked);
}

// Who answered. The organizer also gets an × on each name, then a question.
function drawPeople() {
  const list = byId("answered");
  list.replaceChildren(...group.people.map((person) => {
    if (person.name === group.removing) return confirmBox(person);
    const chip = text("span", "chip", person.icon + " " + person.name);
    if (group.adminKey) {
      const x = text("button", "chip-x", "×");
      x.type = "button";
      x.setAttribute("aria-label", "Remove " + person.name);
      x.addEventListener("click", () => {
        group.removing = person.name;
        drawPeople();
        list.querySelector(".confirm .secondary").focus(); // Enter cancels, not removes
      });
      chip.append(x);
    }
    return chip;
  }));
}

function confirmBox(person) {
  const box = make("div", "confirm");
  const yes = text("button", "danger", "Remove");
  const no = text("button", "secondary", "Cancel");
  yes.type = no.type = "button";
  yes.addEventListener("click", () => removePerson(person.name));
  no.addEventListener("click", () => {
    group.removing = null;
    drawPeople();
  });
  const buttons = make("div", "confirm-buttons");
  buttons.append(yes, no);
  box.append(text("div", "", "Remove " + person.name + "'s answer? This can't be undone."), buttons);
  return box;
}

async function removePerson(name) {
  group.removing = null;
  drawPeople();
  groupMessage("Removing...");
  let problem = "";
  try {
    const response = await fetch(EVENTS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-key": group.adminKey },
      body: JSON.stringify({ action: "remove", eventId: group.info.id, name }),
    });
    const result = await response.json();
    if (!result.removed) problem = result.error || "Could not remove that answer.";
  } catch {
    problem = "Could not reach the server.";
  }
  if (!problem) {
    group.people = group.people.filter((p) => p.name !== name);
    drawResults();
  }
  groupMessage(problem);
}

function drawHeatmap() {
  const shades = HEAT[group.info.theme] || HEAT.green;
  fillTable(byId("heat-grid"), (slot, row, column, label) => {
    const { free, maybe } = sortPeople([slot]);
    // Shade 1 to 4 by the share of people who are free
    const level = free.length ? Math.ceil((free.length / group.people.length) * 4) : 0;
    const element = make("button", "heat" + (level === 4 ? " full" : "") +
                                   (!level && maybe.length ? " only-maybe" : ""));
    element.type = "button";
    element.dataset.slot = slot;
    if (level) element.style.background = shades[level - 1];
    element.style.setProperty("--paint", shades[0]);
    element.style.setProperty("--ring", shades[1]);
    element.textContent = group.people.length
      ? free.length + (maybe.length ? "+" + maybe.length : "") : "";
    element.setAttribute("aria-label",
      label + ": " + free.length + " free, " + maybe.length + " if needed");
    return element;
  });
}

function drawBestTimes() {
  const list = byId("best-list");
  const top = group.people.length ? bestTimes() : [];
  const past = answer.cellSlots.every((slot) => slot * SLOT_MS < Date.now());

  list.replaceChildren(...top.map((option, i) => {
    const button = make("button", "best" + (i === 0 ? " first" : ""));
    button.type = "button";
    const { free, maybe } = option.groups;
    if (i === 0) button.append(text("span", "best-tag", "Fairest time"));
    button.append(
      text("strong", "", rangeText(option.boxes)),
      text("span", "", free.length + " of " + group.people.length + " free" +
                       (maybe.length ? ", " + maybe.length + " if needed" : "")),
      text("span", "muted", hoursNote(option)));
    button.addEventListener("click", () => {
      showDetail(option.boxes);
      const cell = document.querySelector('#heat-grid [data-slot="' + option.boxes[0] + '"]');
      const scroller = byId("heat-scroll");
      // Bring it into view inside the grid without moving the whole page
      scroller.scrollTop += cell.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 40;
      scroller.scrollLeft += cell.getBoundingClientRect().left - scroller.getBoundingClientRect().left - 80;
    });
    return button;
  }));

  if (!top.length) {
    const why = !group.people.length ? "Best times appear once people answer."
      : past ? "These dates have passed."
      : "No time is marked long enough for this meeting yet.";
    list.append(text("p", "muted small", why));
  }
}

// Who can make the picked box, or all boxes of a best time
function showDetail(boxes) {
  group.picked = boxes;
  for (const cell of document.querySelectorAll("#heat-grid .heat")) {
    cell.classList.toggle("picked", !!boxes && boxes.includes(Number(cell.dataset.slot)));
  }
  const panel = byId("detail");
  panel.replaceChildren();
  if (!boxes || !group.people.length) return;

  const { free, maybe, no } = sortPeople(boxes);
  panel.append(text("strong", "", rangeText(boxes)));
  for (const [label, group] of [["Free", free], ["If needed", maybe], ["Not free", no]]) {
    if (group.length) {
      panel.append(text("div", "", label + ": " + group.map((p) => p.icon + " " + p.name).join(", ")));
    }
  }
  const save = make("button", "secondary calendar-button");
  save.append(icon("calendarPlus", 16), text("span", "", "Add to calendar (.ics)")); // icon() lives in event.js
  save.type = "button";
  save.addEventListener("click", () => downloadCalendar(boxes));
  panel.append(save);
}

// ---------- Calendar file (.ics) ----------
// A calendar file is plain text. Every calendar app (Google, Apple, Outlook) can open one.

// Special characters in text values get a backslash, and line breaks become \n
function icsEscape(words) {
  return String(words).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

// Lines may be at most 75 bytes; longer ones continue on the next line after a space
function icsFold(line) {
  const encoder = new TextEncoder();
  const lines = [];
  let current = "";
  for (const letter of line) {
    const limit = lines.length ? 74 : 75; // continuation lines start with a space
    if (encoder.encode(current + letter).length > limit) {
      lines.push(current);
      current = "";
    }
    current += letter;
  }
  lines.push(current);
  return lines.join("\r\n ");
}

function icsTime(ms) {
  return new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, ""); // 20261216T060000Z
}

function calendarFile(boxes) {
  const start = boxes[0] * SLOT_MS;
  // A picked single box still gets the full meeting length
  const minutes = Math.max(boxes.length * 30, group.info.meeting_minutes);
  const end = start + minutes * 60000;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Meeting widget//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    "UID:" + group.info.id + "-" + boxes[0] + "@meeting-widget",
    "DTSTAMP:" + icsTime(Date.now()),
    "DTSTART:" + icsTime(start),
    "DTEND:" + icsTime(end),
    "SUMMARY:" + icsEscape(group.info.name),
  ];
  if (group.info.description) lines.push("DESCRIPTION:" + icsEscape(group.info.description));
  lines.push("END:VEVENT", "END:VCALENDAR");
  return lines.map(icsFold).join("\r\n") + "\r\n";
}

function downloadCalendar(boxes) {
  const blob = new Blob([calendarFile(boxes)], { type: "text/calendar;charset=utf-8" });
  const link = document.createElement("a");
  const name = group.info.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  link.href = URL.createObjectURL(blob);
  link.download = (name || "meeting") + ".ics";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

byId("heat-grid").addEventListener("click", (event) => {
  const cell = event.target.closest(".heat");
  if (cell) showDetail([Number(cell.dataset.slot)]);
});

// ---------- Colors, refreshing, 12h/24h ----------

function applyTheme(theme) {
  group.info.theme = theme;
  byId("answer-card").style.setProperty("--paint", PAINT[theme] || PAINT.green);
  const shades = HEAT[theme] || HEAT.green;
  shades.forEach((color, i) => byId("group-card").style.setProperty("--heat" + (i + 1), color));
  const radio = document.querySelector('[name=group-theme][value="' + theme + '"]');
  if (radio) radio.checked = true;
}

function usePeople(rows) {
  group.people = rows.map((r) => ({
    name: r.name, icon: r.icon, zone: r.time_zone,
    free: new Set(r.free_slots), maybe: new Set(r.if_needed_slots || []),
  }));
}

function groupMessage(words) {
  byId("group-message").textContent = words;
}

async function refreshResults() {
  if (!group.info) return;
  try {
    const response = await fetch(EVENTS_URL + "?id=" + encodeURIComponent(group.info.id));
    const result = await response.json();
    if (!response.ok || !result.responses) return groupMessage("Could not refresh.");
    usePeople(result.responses);
    applyTheme(result.event.theme);
    groupMessage("");
    drawResults();
  } catch {
    groupMessage("Could not reach the server.");
  }
}

async function changeTheme(theme) {
  const before = group.info.theme;
  applyTheme(theme); // show it at once, undo if the server says no
  drawResults();
  let problem = "";
  try {
    const response = await fetch(EVENTS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-key": group.adminKey },
      body: JSON.stringify({ action: "theme", eventId: group.info.id, theme }),
    });
    if (!response.ok) problem = (await response.json()).error || "Could not save the color.";
  } catch {
    problem = "Could not reach the server.";
  }
  if (problem) {
    applyTheme(before);
    drawResults();
  }
  groupMessage(problem);
}

byId("refresh").addEventListener("click", refreshResults);
byId("to-answer").addEventListener("click", () => byId("answer-card").scrollIntoView({ behavior: "smooth" }));
for (const radio of document.querySelectorAll("[name=group-theme]")) {
  radio.addEventListener("change", () => changeTheme(radio.value));
}
// The times here follow the 12h / 24h switch at the top
for (const button of document.querySelectorAll(".toggle button")) {
  button.addEventListener("click", () => {
    if (!group.info) return;
    drawGrid();
    drawResults();
  });
}

// ---------- Start (called by event.js after startAnswers) ----------

function startResults(info, rows, adminKey) {
  if (!rows) return; // the server function has not been updated yet
  group.info = info;
  group.adminKey = adminKey;
  group.picked = null;
  group.removing = null;
  usePeople(rows);
  byId("theme-picker").hidden = !adminKey;
  byId("group-card").hidden = false;
  applyTheme(info.theme);
  drawResults();
}
