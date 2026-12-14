// ============================================================
// "Add your availability": name, PIN, icon and a grid to paint.
// Times are shown in the member's own time zone, but saved as
// slots (real moments), like the grid above.
// Uses helpers from script.js, which loads first.
// ============================================================

const ICONS = ["🦊", "🐼", "🐸", "🐵", "🦁", "🐯", "🐨", "🐰",
               "🐙", "🦉", "🐢", "🐝", "🦋", "🌵", "🍀", "⭐"];
const PAINT = { green: "#9FD39F", blue: "#8FB5F0", amber: "#F3C969", gray: "#A5A5A0" };

const byId = (id) => document.getElementById(id);

const answer = {
  eventId: "",
  cellSlots: [],        // the first slot of every half hour the event offers
  free: new Set(),      // the ones you painted as free
  maybe: new Set(),     // the ones you painted as "if needed"
  replace: false,       // true once it is safe to overwrite an earlier answer
  zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
};

// ---------- Which half hours does the event offer? ----------

// The moment when the clock in this zone shows this date and time
// (null if that time is skipped because the clocks jump forward)
function momentFor(dayMs, minutes, zone) {
  const guess = dayMs + minutes * 60000;
  let result = guess - offsetMinutes(guess, zone) * 60000;
  result = guess - offsetMinutes(result, zone) * 60000;
  const t = localTime(result, zone);
  return t.hour * 60 + t.minute === minutes ? result : null;
}

function offeredSlots(info) {
  const slots = [];
  for (let day = Date.parse(info.start_date); day <= Date.parse(info.end_date); day += 86400000) {
    for (let m = info.day_start * 60; m < info.day_end * 60; m += 30) {
      const ms = momentFor(day, m, info.time_zone);
      if (ms !== null) slots.push(ms / SLOT_MS);
    }
  }
  return slots;
}

// ---------- Drawing the grid: days across, times down ----------

let cells = []; // { element, row, column, slot }

// Lays out the event's half hours in your time zone. Used by this grid and by
// the group heatmap. makeCell(slot, row, column, label) returns the box to add.
function fillTable(table, makeCell) {
  const columns = []; // your local dates
  const rowKeys = []; // your local times of day
  const placed = [];
  const taken = new Set();

  for (const slot of answer.cellSlots) {
    const t = localTime(slot * SLOT_MS, answer.zone);
    const date = fullDate(t);
    // "second" is only 1 for the repeated hour when clocks go back
    let second = 0;
    const minutes = t.hour * 60 + t.minute;
    if (taken.has(date + " " + minutes)) second = 1;
    taken.add(date + " " + minutes);
    const row = minutes * 2 + second;

    if (!columns.includes(date)) columns.push(date);
    if (!rowKeys.includes(row)) rowKeys.push(row);
    placed.push({ slot, date, row });
  }
  rowKeys.sort((a, b) => a - b);

  table.innerHTML = "";
  table.style.gridTemplateColumns = "64px repeat(" + columns.length + ", minmax(44px, 1fr))";
  table.append(make("span", "time-label corner"));
  for (const date of columns) table.append(make("span", "day-label", date));

  rowKeys.forEach((key, r) => {
    const minutes = Math.floor(key / 2);
    const time = clockText({ hour: Math.floor(minutes / 60), minute: minutes % 60 });
    table.append(make("span", "time-label", time + (key % 2 ? " (2nd)" : "")));

    columns.forEach((date, c) => {
      const found = placed.find((p) => p.date === date && p.row === key);
      if (!found) {
        table.append(make("span")); // a time that is not part of the event
        return;
      }
      table.append(makeCell(found.slot, r, c, date + " " + time));
    });
  });
}

function drawGrid() {
  cells = [];
  fillTable(byId("paint-grid"), (slot, row, column, label) => {
    const element = make("button", "cell");
    element.type = "button";
    element.dataset.cell = cells.length;
    cells.push({ element, row, column, slot, label });
    return element;
  });

  byId("zone-note").textContent =
    "Drag across the grid to paint your times (shown in your time zone, " +
    offsetText(offsetMinutes(answer.cellSlots[0] * SLOT_MS, answer.zone)) + ").";
  paintCells();

  // Some screens hide scrollbars, so say when there is more to see
  const box = byId("paint-scroll");
  const more = box.scrollHeight > box.clientHeight || box.scrollWidth > box.clientWidth;
  byId("more-note").textContent = more ? "Scroll inside the grid to see more." : "";
}

// Each half hour is marked "free", "maybe" (if needed) or "" (not marked)
const markOf = (slot) => (answer.free.has(slot) ? "free" : answer.maybe.has(slot) ? "maybe" : "");

function setMark(slot, mark) {
  answer.free.delete(slot);
  answer.maybe.delete(slot);
  if (mark) answer[mark].add(slot);
}

// What a drag starting on this box does: paint the chosen mark,
// or clear it if the box already has that mark
function markFor(slot) {
  const chosen = document.querySelector("[name=mode]:checked").value;
  return markOf(slot) === chosen ? "" : chosen;
}

function paintCells() {
  const words = { free: ", free", maybe: ", if needed", "": "" };
  for (const cell of cells) {
    const mark = markOf(cell.slot);
    cell.element.classList.toggle("on", mark === "free");
    cell.element.classList.toggle("maybe", mark === "maybe");
    cell.element.setAttribute("aria-pressed", mark !== "");
    cell.element.setAttribute("aria-label", cell.label + words[mark]);
  }
}

// ---------- Dragging paints a rectangle ----------

let drag = null; // { start, mark, free, maybe }

function cellAt(event) {
  const el = document.elementFromPoint(event.clientX, event.clientY);
  const hit = el && el.closest("#paint-grid .cell");
  return hit ? cells[Number(hit.dataset.cell)] : null;
}

function spread(to) {
  const { start, mark } = drag;
  const inside = (value, a, b) => value >= Math.min(a, b) && value <= Math.max(a, b);
  // Start again from how it looked before this drag, so shrinking it works
  answer.free = new Set(drag.free);
  answer.maybe = new Set(drag.maybe);
  for (const cell of cells) {
    if (inside(cell.row, start.row, to.row) && inside(cell.column, start.column, to.column)) {
      setMark(cell.slot, mark);
    }
  }
  paintCells();
}

const paintGrid = byId("paint-grid");

paintGrid.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  const start = cellAt(event);
  if (!start) return;
  drag = { start, mark: markFor(start.slot), free: new Set(answer.free), maybe: new Set(answer.maybe) };
  paintGrid.setPointerCapture(event.pointerId);
  say(""); // an earlier "Saved" no longer matches what is on screen
  spread(start);
});
paintGrid.addEventListener("pointermove", (event) => {
  const cell = drag && cellAt(event);
  if (cell) spread(cell);
});
const stopDrag = () => { drag = null; };
paintGrid.addEventListener("pointerup", stopDrag);
paintGrid.addEventListener("pointercancel", stopDrag);

// Keyboard: Tab to a cell, then press Space or Enter
paintGrid.addEventListener("click", (event) => {
  const hit = event.target.closest(".cell");
  if (!hit || event.detail !== 0) return; // mouse and touch are handled above
  const { slot } = cells[Number(hit.dataset.cell)];
  setMark(slot, markFor(slot));
  say("");
  paintCells();
});

// ---------- Loading and saving ----------

// Each painted half hour is two quarter-hour slots
const toQuarters = (set) => [...set].flatMap((slot) => [slot, slot + 1]);

// One line per day, like "Tue, Dec 15: free 2:00p - 3:30p; if needed 4:00p - 5:00p"
function summary() {
  const days = new Map(); // your local date -> its unbroken runs of each mark
  for (const slot of [...answer.free, ...answer.maybe].sort((a, b) => a - b)) {
    const date = fullDate(localTime(slot * SLOT_MS, answer.zone));
    if (!days.has(date)) days.set(date, { free: [], maybe: [] });
    const runs = days.get(date)[markOf(slot)];
    const last = runs[runs.length - 1];
    if (last && last.to === slot) last.to = slot + 2; // carries on from the box before
    else runs.push({ from: slot, to: slot + 2 });
  }

  const time = (slot) => clockText(localTime(slot * SLOT_MS, answer.zone));
  const list = (runs) => runs.map((r) => time(r.from) + " - " + time(r.to)).join(", ");
  return [...days].map(([date, { free, maybe }]) => {
    const parts = [];
    if (free.length) parts.push("free " + list(free));
    if (maybe.length) parts.push("if needed " + list(maybe));
    return date + ": " + parts.join("; ");
  }).join("\n");
}

// The saved times that are still part of this event
function fromSaved(list) {
  const saved = new Set(list);
  return new Set(answer.cellSlots.filter((slot) => saved.has(slot)));
}

function say(text, isError) {
  const box = byId("answer-message");
  box.textContent = text;
  box.className = isError ? "error" : "organizer";
}

async function send(action) {
  const name = byId("member-name").value.trim();
  const pin = byId("member-pin").value;
  const icon = document.querySelector("[name=icon]:checked");
  if (!name) return say("Enter your name.", true);
  if (!/^\d{4}$/.test(pin)) return say("The PIN is 4 digits.", true);
  if (action === "save" && !icon) return say("Pick an icon.", true);

  const buttons = [byId("answer-submit"), byId("answer-load")];
  buttons.forEach((b) => (b.disabled = true)); // no double submits
  say(action === "save" ? "Saving..." : "Loading...");
  try {
    const response = await fetch(EVENTS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        eventId: answer.eventId,
        name,
        pin,
        icon: icon && icon.value,
        timeZone: answer.zone,
        freeSlots: toQuarters(answer.free),
        ifNeededSlots: toQuarters(answer.maybe),
        replace: answer.replace,
      }),
    });
    const result = await response.json();
    if (result.alreadyAnswered) answer.replace = true; // a second press replaces it
    if (!response.ok) return say(result.error || "Something went wrong.", true);

    if (action === "save") {
      answer.replace = true;
      const marked = summary();
      say(marked ? "Saved. You've marked:\n" + marked : "Saved. You haven't marked any times.");
      refreshResults(); // your answer shows in the heatmap straight away
    } else if (result.found) {
      answer.replace = true;
      answer.free = fromSaved(result.freeSlots);
      answer.maybe = fromSaved(result.ifNeededSlots);
      const radio = document.querySelector('[name=icon][value="' + result.icon + '"]');
      if (radio) radio.checked = true;
      paintCells();
      say("Your answer is loaded. Change it, then submit.");
    } else {
      say("No answer with that name yet. Paint your times and submit.");
    }
  } catch {
    say("Could not reach the server. Please try again.", true);
  } finally {
    buttons.forEach((b) => (b.disabled = false));
  }
}

byId("answer-form").addEventListener("submit", (event) => {
  event.preventDefault();
  send("save");
});
byId("answer-load").addEventListener("click", () => send("load"));
// A different name or PIN is a different person
["member-name", "member-pin"].forEach((id) => {
  byId(id).addEventListener("input", () => (answer.replace = false));
});

// ---------- Start (called by event.js once the event has loaded) ----------

function startAnswers(info, eventId) {
  answer.eventId = eventId;
  answer.cellSlots = offeredSlots(info);
  byId("answer-title").textContent = info.name + ": add your availability";
  byId("answer-card").style.setProperty("--paint", PAINT[info.theme] || PAINT.green);

  const boxes = info.meeting_minutes / 30; // how many boxes one meeting needs
  byId("box-note").textContent = boxes === 1
    ? "Each box is 30 minutes, and so is this meeting, so every box you mark counts."
    : "Each box is 30 minutes. This meeting is " + info.meeting_minutes +
      " minutes, so try to mark at least " + boxes + " boxes in a row.";

  const icons = byId("icons");
  icons.innerHTML = "";
  for (const icon of ICONS) {
    const label = make("label", "icon-choice");
    const radio = make("input");
    radio.type = "radio";
    radio.name = "icon";
    radio.value = icon;
    label.append(radio, make("span", "", icon));
    icons.append(label);
  }

  // Your time zone: this device's, unless you pick another
  const menu = byId("member-zone");
  menu.innerHTML = "";
  menu.append(new Option("This device (" + answer.zone.replace(/_/g, " ") + ")", answer.zone));
  for (const [city, zone] of [...CITIES].sort((a, b) => a[0].localeCompare(b[0]))) {
    menu.append(new Option(city, zone));
  }
  menu.onchange = () => {
    answer.zone = menu.value;
    say(""); // times in an old message would be in the previous zone
    drawGrid(); // what you painted stays on the same real moments
    drawResults();
  };

  byId("answer-card").hidden = false;
  drawGrid();
}
