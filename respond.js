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
  free: new Set(),      // the ones you painted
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

function drawGrid() {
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

  const table = byId("paint-grid");
  table.innerHTML = "";
  table.style.gridTemplateColumns = "64px repeat(" + columns.length + ", minmax(44px, 1fr))";
  table.append(make("span", "time-label"));
  for (const date of columns) table.append(make("span", "day-label", date));

  cells = [];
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
      const element = make("button", "cell");
      element.type = "button";
      element.setAttribute("aria-label", date + " " + time);
      element.dataset.cell = cells.length;
      cells.push({ element, row: r, column: c, slot: found.slot });
      table.append(element);
    });
  });

  byId("zone-note").textContent =
    "Drag across the grid to paint the times you are free (shown in your time zone, " +
    offsetText(offsetMinutes(answer.cellSlots[0] * SLOT_MS, answer.zone)) + ").";
  paintCells();
}

function paintCells() {
  for (const cell of cells) {
    const on = answer.free.has(cell.slot);
    cell.element.classList.toggle("on", on);
    cell.element.setAttribute("aria-pressed", on);
  }
}

// ---------- Dragging paints a rectangle ----------

let drag = null; // { start, adding, before }

function cellAt(event) {
  const el = document.elementFromPoint(event.clientX, event.clientY);
  const hit = el && el.closest("#paint-grid .cell");
  return hit ? cells[Number(hit.dataset.cell)] : null;
}

function spread(to) {
  const { start, adding, before } = drag;
  const inside = (value, a, b) => value >= Math.min(a, b) && value <= Math.max(a, b);
  answer.free = new Set(before);
  for (const cell of cells) {
    if (inside(cell.row, start.row, to.row) && inside(cell.column, start.column, to.column)) {
      if (adding) answer.free.add(cell.slot);
      else answer.free.delete(cell.slot);
    }
  }
  paintCells();
}

const paintGrid = byId("paint-grid");

paintGrid.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  const start = cellAt(event);
  if (!start) return;
  // Starting on a painted cell erases; starting on an empty one paints
  drag = { start, adding: !answer.free.has(start.slot), before: new Set(answer.free) };
  paintGrid.setPointerCapture(event.pointerId);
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
  if (answer.free.has(slot)) answer.free.delete(slot);
  else answer.free.add(slot);
  paintCells();
});

// ---------- Loading and saving ----------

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
        // each painted half hour is two quarter-hour slots
        freeSlots: [...answer.free].flatMap((slot) => [slot, slot + 1]),
        replace: answer.replace,
      }),
    });
    const result = await response.json();
    if (result.alreadyAnswered) answer.replace = true; // a second press replaces it
    if (!response.ok) return say(result.error || "Something went wrong.", true);

    if (action === "save") {
      answer.replace = true;
      const hours = answer.free.size / 2;
      say("Saved. You marked " + hours + (hours === 1 ? " hour" : " hours") + " as free.");
    } else if (result.found) {
      answer.replace = true;
      const saved = new Set(result.freeSlots);
      answer.free = new Set(answer.cellSlots.filter((slot) => saved.has(slot)));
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
  byId("paint-grid").style.setProperty("--paint", PAINT[info.theme] || PAINT.green);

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
    drawGrid(); // what you painted stays on the same real moments
  };

  byId("answer-card").hidden = false;
  drawGrid();
}
