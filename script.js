// ============================================================
// Time zone grid (milestone 1)
//
// The one idea to understand: time is counted in "slots".
// A slot is one quarter hour since 1 January 1970, in UTC.
// (Quarter hours, so that Nepal, at UTC+5:45, fits too.)
// A slot means the same real moment everywhere in the world,
// so each city just displays it in its own local time.
// ============================================================

// ---------- 1. Settings and data ----------

const SLOT_MS = 15 * 60 * 1000; // a quarter hour in milliseconds
const QUARTERS = 96;            // quarter hours on the grid: 24 hours x 4
const PER_CELL = 2;             // you drag in half hours, which is 2 slots

// The city list (CITIES) is in cities.js

const HOME_ICON =
  '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" ' +
  'stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M2 7.5 8 2.5l6 5M3.5 6.5V13.5h9V6.5M6.5 13.5v-4h3v4"/></svg>';

// Everything that can change while you use the page lives here.
const state = {
  cities: ["Manila", "New York", "London", "Sydney"],
  home: "Manila",
  use24h: false,
  selection: null,   // { from: slot, to: slot } once you drag
  showWork: false,
  workStart: 9,
  workEnd: 17,
  gridStart: 0,      // the slot shown in the first cell
};

// ---------- 2. Time zone helpers ----------

const formatters = {};

// What does the clock in this zone say at this moment?
function localTime(ms, zone) {
  if (!formatters[zone]) {
    formatters[zone] = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
    });
  }
  const t = {};
  for (const part of formatters[zone].formatToParts(ms)) {
    if (part.type !== "literal") t[part.type] = Number(part.value);
  }
  return t; // { year, month, day, hour, minute }
}

// How many minutes ahead of UTC is this zone at this moment?
function offsetMinutes(ms, zone) {
  const t = localTime(ms, zone);
  const asIfUtc = Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute);
  // asIfUtc has no seconds, so drop the seconds from ms too before comparing
  const wholeMinute = ms - (ms % 60000);
  return (asIfUtc - wholeMinute) / 60000;
}

// The moment when "today" started (00:00) in this zone.
function midnightToday(zone) {
  const t = localTime(Date.now(), zone);
  const guess = Date.UTC(t.year, t.month - 1, t.day);
  let result = guess - offsetMinutes(guess, zone) * 60000;
  // Check again in case the clocks changed (daylight saving) in between.
  result = guess - offsetMinutes(result, zone) * 60000;
  return result;
}

function zoneOf(cityName) {
  return CITIES.find((city) => city[0] === cityName)[1];
}

// ---------- 3. Turning times into text ----------

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
                "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const pad = (n) => String(n).padStart(2, "0");
const hour12 = (h) => h % 12 || 12;

function clockText(t) {
  if (state.use24h) return pad(t.hour) + ":" + pad(t.minute);
  return hour12(t.hour) + ":" + pad(t.minute) + (t.hour < 12 ? "a" : "p");
}

function shortDate(t) {
  return MONTHS[t.month - 1] + " " + t.day;
}

function fullDate(t) {
  const weekday = new Date(Date.UTC(t.year, t.month - 1, t.day)).getUTCDay();
  return WEEKDAYS[weekday] + ", " + shortDate(t);
}

function offsetText(minutes) {
  const sign = minutes < 0 ? "-" : "+";
  const abs = Math.abs(minutes);
  const extra = abs % 60 ? ":" + pad(abs % 60) : "";
  return "UTC" + sign + Math.floor(abs / 60) + extra;
}

function band(hour) {
  if (hour >= 22 || hour < 6) return "night";
  if (hour >= 9 && hour < 17) return "work";
  return "edge";
}

function inMyWorkHours(hour) {
  const { workStart: a, workEnd: b } = state;
  return a <= b ? hour >= a && hour < b : hour >= a || hour < b; // second case: overnight
}

// ---------- 4. Building the grid (only when the list of cities changes) ----------

const grid = document.getElementById("grid");
let rows = []; // remembers the elements of each row so we can repaint them

function make(tag, className, html) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (html !== undefined) el.innerHTML = html;
  return el;
}

function build() {
  grid.innerHTML = "";
  rows = [];

  // Row of hour labels
  const hoursRow = make("div", "row hours");
  hoursRow.append(make("div", "city-info"));
  const hoursStrip = make("div", "strip");
  for (let i = 0; i < 24; i++) hoursStrip.append(make("span", "hour-label"));
  hoursRow.append(hoursStrip);
  grid.append(hoursRow);

  // Home always goes first
  const ordered = [state.home, ...state.cities.filter((c) => c !== state.home)];

  for (const name of ordered) {
    const isHome = name === state.home;
    const row = make("div", "row");

    const info = make("div", "city-info");
    const nameBox = make("div", "city-name");
    const sub = make("div", "sub");
    const title = make("div", "name", name);
    title.title = name; // hover to read a long name that got cut off
    nameBox.append(title, sub);

    const actions = make("div", "actions");
    if (!isHome) {
      const homeButton = make("button", "icon-btn", HOME_ICON);
      homeButton.title = "Set " + name + " as home";
      homeButton.setAttribute("aria-label", homeButton.title);
      homeButton.onclick = () => setHome(name);

      const removeButton = make("button", "icon-btn", "x");
      removeButton.title = "Remove " + name;
      removeButton.setAttribute("aria-label", removeButton.title);
      removeButton.onclick = () => removeCity(name);

      // Arrows: home is pinned on top, so only the other cities change places
      const position = ordered.indexOf(name); // 0 is home
      const upButton = make("button", "icon-btn", "↑");
      upButton.title = "Move " + name + " up";
      upButton.setAttribute("aria-label", upButton.title);
      upButton.disabled = position === 1;
      upButton.onclick = () => moveCity(name, -1);

      const downButton = make("button", "icon-btn", "↓");
      downButton.title = "Move " + name + " down";
      downButton.setAttribute("aria-label", downButton.title);
      downButton.disabled = position === ordered.length - 1;
      downButton.onclick = () => moveCity(name, 1);

      actions.append(upButton, homeButton, downButton, removeButton);
    }

    const range = make("div", "range");
    const rangeTime = make("div", "range-time");
    const rangeDate = make("div", "range-date");
    range.append(rangeTime, rangeDate);

    info.append(nameBox, actions, range);

    const strip = make("div", "strip");
    const quarters = [];
    const blocks = [];
    for (let i = 0; i < 24; i++) {
      const block = make("div", "block");
      for (let q = 0; q < 4; q++) {
        const quarter = make("div", "quarter");
        quarter.dataset.index = i * 4 + q; // position 0 to 95
        block.append(quarter);
        quarters.push(quarter);
      }
      const label = make("span", "label");
      block.append(label);
      strip.append(block);
      blocks.push({ block, label });
    }
    const outline = make("div", "outline");
    const now = make("div", "now");
    strip.append(outline, now);
    addDragging(strip);

    row.append(info, strip);
    grid.append(row);
    rows.push({ name, zone: zoneOf(name), isHome, sub, rangeTime, rangeDate,
                quarters, blocks, outline, now });
  }

  fill();
  paint();
}

// ---------- 5. Filling in numbers and colors ----------

function fill() {
  state.gridStart = midnightToday(zoneOf(state.home)) / SLOT_MS;

  // Hour labels: every 3 hours, in home time
  const homeZone = zoneOf(state.home);
  grid.querySelectorAll(".hour-label").forEach((el, i) => {
    const t = localTime((state.gridStart + i * 2 * PER_CELL) * SLOT_MS, homeZone);
    el.textContent = i % 3 === 0 ? (state.use24h ? t.hour : hour12(t.hour)) : "";
  });

  for (const row of rows) {
    // Background color of every quarter hour, by this city's own clock
    row.quarters.forEach((quarter, i) => {
      const t = localTime((state.gridStart + i) * SLOT_MS, row.zone);
      quarter.classList.remove("night", "edge", "work");
      quarter.classList.add(band(t.hour));
      quarter.classList.toggle("my-work", state.showWork && inMyWorkHours(t.hour));
    });

    // The text in every hour block
    row.blocks.forEach(({ block, label }, i) => {
      const t = localTime((state.gridStart + i * 2 * PER_CELL) * SLOT_MS, row.zone);
      const isMidnight = t.hour === 0;
      block.classList.toggle("midnight", isMidnight);

      if (isMidnight) {
        label.innerHTML =
          '<span class="mon">' + MONTHS[t.month - 1].toUpperCase() + "</span>" +
          '<span class="day">' + t.day + "</span>";
        return;
      }
      const number = state.use24h ? t.hour : hour12(t.hour);
      // Cities like Mumbai are half an hour off, so show ":30"
      const minutes = t.minute ? '<span class="min">:' + pad(t.minute) + "</span>" : "";
      const ampm = state.use24h ? ""
        : '<span class="ampm">' + (t.hour < 12 ? "am" : "pm") + "</span>";
      label.innerHTML = "<span>" + number + minutes + "</span>" + ampm;
    });
  }

  document.querySelectorAll(".toggle button").forEach((button) => {
    button.setAttribute("aria-pressed", (button.dataset.format === "24") === state.use24h);
  });
}

// ---------- 6. Painting the selection (runs constantly while dragging) ----------

// Note: this only changes classes, styles and text. It never rebuilds cells.
function paint() {
  const sel = state.selection;
  const nowMs = Date.now();

  // Where the selection starts and ends, in quarter hours from the left edge
  // (it can fall outside 0..96)
  const first = sel ? sel.from - state.gridStart : 0;
  const end = sel ? sel.to + 1 - state.gridStart : 0;
  const isChosen = (i) => i >= first && i < end;
  const visibleFirst = Math.max(first, 0);
  const visibleEnd = Math.min(end, QUARTERS);

  // The quarter hour where the current half-hour cell starts
  let nowIndex = Math.floor(nowMs / SLOT_MS) - state.gridStart;
  nowIndex -= nowIndex % PER_CELL;

  for (const row of rows) {
    row.quarters.forEach((quarter, i) => quarter.classList.toggle("dim", !!sel && !isChosen(i)));

    row.blocks.forEach(({ label }, i) => {
      // How many of this hour's four quarters are chosen?
      const chosen = sel ? [0, 1, 2, 3].filter((q) => isChosen(i * 4 + q)).length : 0;
      // The number moves aside only when exactly one half of the hour is chosen
      const halfOnly = chosen === 2;
      label.classList.toggle("on", chosen >= 2);
      label.classList.toggle("dim", !!sel && chosen < 2);
      label.classList.toggle("part-left", halfOnly && isChosen(i * 4) && isChosen(i * 4 + 1));
      label.classList.toggle("part-right", halfOnly && isChosen(i * 4 + 2) && isChosen(i * 4 + 3));
    });

    // Blue outline
    row.outline.hidden = !sel || visibleFirst >= visibleEnd;
    row.outline.style.left = (visibleFirst / QUARTERS) * 100 + "%";
    row.outline.style.width = ((visibleEnd - visibleFirst) / QUARTERS) * 100 + "%";

    // Red "now" marker
    row.now.hidden = nowIndex < 0 || nowIndex >= QUARTERS;
    row.now.style.left = (nowIndex / QUARTERS) * 100 + "%";

    // Time range text (or the current time if nothing is chosen)
    const startMs = sel ? sel.from * SLOT_MS : nowMs;
    const endMs = sel ? (sel.to + 1) * SLOT_MS : nowMs;
    const start = localTime(startMs, row.zone);

    if (sel) {
      const end = localTime(endMs, row.zone);
      const lastDay = localTime(endMs - 1, row.zone); // ending at midnight is still "today"
      row.rangeTime.textContent = clockText(start) + " - " + clockText(end);
      row.rangeDate.textContent = start.day === lastDay.day
        ? fullDate(start)
        : shortDate(start) + " - " + shortDate(lastDay);
    } else {
      row.rangeTime.textContent = clockText(start);
      row.rangeDate.textContent = fullDate(start);
    }

    const offset = offsetText(offsetMinutes(startMs, row.zone));
    row.sub.innerHTML = (row.isHome ? '<span class="home-tag">Home</span> ' : "") + offset;
  }

  // "4h 30m selected"
  const text = document.getElementById("selected-text");
  if (!sel) {
    text.textContent = "Drag to select a time";
  } else {
    const minutes = (sel.to - sel.from + 1) * 15;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    text.textContent = [h ? h + "h" : "", m ? m + "m" : ""].join(" ").trim() + " selected";
  }
}

// ---------- 7. Dragging (works for mouse, finger and pen) ----------

function addDragging(strip) {
  let anchor = null; // the slot where the drag started

  // Which slot is under the pointer?
  function slotAt(event) {
    const el = document.elementFromPoint(event.clientX, event.clientY);
    const quarter = el && el.closest(".quarter");
    if (!quarter) return null;
    // Returns the first slot of the half-hour cell
    const index = Number(quarter.dataset.index);
    return state.gridStart + index - (index % PER_CELL);
  }

  function select(slot) {
    // min/max lets you drag to the left as well as to the right
    // "to" is the last slot inside the last chosen cell
    state.selection = {
      from: Math.min(anchor, slot),
      to: Math.max(anchor, slot) + PER_CELL - 1,
    };
    paint();
  }

  strip.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return; // left click or touch only
    const slot = slotAt(event);
    if (slot === null) return;
    anchor = slot;
    // Keep receiving movement even if the pointer leaves the strip
    strip.setPointerCapture(event.pointerId);
    select(slot);
  });

  strip.addEventListener("pointermove", (event) => {
    if (anchor === null) return;
    const slot = slotAt(event);
    if (slot !== null) select(slot);
  });

  const stop = () => { anchor = null; };
  strip.addEventListener("pointerup", stop);
  strip.addEventListener("pointercancel", stop);
}

// ---------- 8. Buttons and menus ----------

function setHome(name) {
  state.home = name; // the selection is not touched: same real moment
  build();
}

// step is -1 to move up, 1 to move down
function moveCity(name, step) {
  const others = state.cities.filter((c) => c !== state.home);
  const from = others.indexOf(name);
  const to = from + step;
  if (to < 0 || to >= others.length) return;
  [others[from], others[to]] = [others[to], others[from]]; // swap the two
  state.cities = [state.home, ...others];
  build();
}

function removeCity(name) {
  state.cities = state.cities.filter((c) => c !== name);
  build();
}

// ----- The city search box -----

const search = document.getElementById("city-search");
const results = document.getElementById("city-results");
let matches = [];    // cities that fit what you typed
let highlighted = 0; // which one Enter would add

// Names that start with your text come first, then names or countries containing it
function findCities(text) {
  const wanted = plain(text.trim());
  if (!wanted) return [];
  const notAdded = CITIES.filter(([name]) => !state.cities.includes(name));
  const starts = notAdded.filter(([name]) => plain(name).startsWith(wanted));
  const others = notAdded.filter((city) =>
    !starts.includes(city) && plain(city[0] + " " + city[2]).includes(wanted));
  return [...starts, ...others].slice(0, 8);
}

function showResults() {
  results.innerHTML = "";
  // Offsets for the selected time (or now), so daylight saving matches the rows
  const when = state.selection ? state.selection.from * SLOT_MS : Date.now();
  matches.forEach(([name, zone, country], i) => {
    const item = make("li", i === highlighted ? "active" : "");
    item.setAttribute("role", "option");
    item.setAttribute("aria-selected", i === highlighted);
    const offset = offsetText(offsetMinutes(when, zone));
    item.append(make("span", "", name), make("span", "muted", country + " · " + offset));
    // Stops the search box losing focus before the click arrives
    item.addEventListener("pointerdown", (event) => event.preventDefault());
    item.addEventListener("click", () => addCity(name));
    results.append(item);
  });
  if (!matches.length) results.append(make("li", "muted", "No city found"));
  results.hidden = !search.value.trim();
  search.setAttribute("aria-expanded", !results.hidden);
}

function closeSearch() {
  search.value = "";
  matches = [];
  results.hidden = true;
  search.setAttribute("aria-expanded", false);
}

function addCity(name) {
  state.cities.push(name);
  closeSearch();
  build();
}

search.addEventListener("input", () => {
  matches = findCities(search.value);
  highlighted = 0;
  showResults();
});

search.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeSearch();
  } else if (matches.length && event.key === "Enter") {
    addCity(matches[highlighted][0]);
  } else if (matches.length && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
    event.preventDefault(); // keep the text cursor still
    const step = event.key === "ArrowDown" ? 1 : -1;
    highlighted = (highlighted + step + matches.length) % matches.length;
    showResults();
  }
});

search.addEventListener("blur", closeSearch);

document.querySelectorAll(".toggle button").forEach((button) => {
  button.addEventListener("click", () => {
    state.use24h = button.dataset.format === "24";
    fill();
    paint();
  });
});

const showWork = document.getElementById("show-work");
const workStart = document.getElementById("work-start");
const workEnd = document.getElementById("work-end");

for (let h = 0; h <= 24; h++) {
  if (h < 24) workStart.append(new Option(pad(h) + ":00", h));
  if (h > 0) workEnd.append(new Option(pad(h) + ":00", h));
}
workStart.value = state.workStart;
workEnd.value = state.workEnd;
showWork.checked = state.showWork;

function workChanged() {
  state.showWork = showWork.checked;
  state.workStart = Number(workStart.value);
  state.workEnd = Number(workEnd.value);
  document.getElementById("work-hours").hidden = !state.showWork;
  fill();
  paint();
}
[showWork, workStart, workEnd].forEach((el) => el.addEventListener("change", workChanged));

// ---------- 9. Start ----------

build();

// Every 30 seconds, move the "now" marker (and roll over to a new day if needed)
setInterval(() => {
  const today = midnightToday(zoneOf(state.home)) / SLOT_MS;
  if (today !== state.gridStart) fill();
  paint();
}, 30000);
