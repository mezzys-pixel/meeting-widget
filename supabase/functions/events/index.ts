// ============================================================
// Server function "events" (runs on Supabase, not in the browser)
//
//   POST                    creates an event
//   POST {action: "load"}   gets your own answer back (name + PIN)
//   POST {action: "save"}   saves your answer (name + PIN)
//   POST {action: "theme"}  changes the colors (organizer's admin key)
//   POST {action: "remove"} removes someone's answer (organizer's admin key)
//   GET ?id=abc123          reads one event and everyone's answers
//
// The browser is never allowed to touch the database itself.
// Everything goes through here, where it is checked first.
// ============================================================

const MAX_EVENTS_PER_DAY = 100; // for everyone together, to protect the free plan
const MAX_DAYS = 14;            // longest date range for one event
const MAX_DESCRIPTION = 140;    // longest optional description, in letters
const THEMES = ["green", "blue", "amber", "gray"];
const MAX_PEOPLE_PER_EVENT = 50;
const KEEP_DAYS_AFTER_END = 30;
const ICONS = ["🦊", "🐼", "🐸", "🐵", "🦁", "🐯", "🐨", "🐰",
               "🐙", "🦉", "🐢", "🐝", "🦋", "🌵", "🍀", "⭐"];

// Lets your web page (on another address) call this function
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-admin-key",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

function reply(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

// Talk to the database. Supabase provides these two settings automatically.
async function database(path, options = {}) {
  const secretKey = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")).default;
  const response = await fetch(Deno.env.get("SUPABASE_URL") + "/rest/v1/" + path, {
    ...options,
    headers: { apikey: secretKey, "Content-Type": "application/json", ...options.headers },
  });
  if (!response.ok) throw new Error("Database: " + response.status + " " + await response.text());
  return response;
}

// Random letters and numbers that nobody can guess
function randomCode(length) {
  const letters = "abcdefghijkmnpqrstuvwxyz23456789"; // 32, without look-alikes
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (byte) => letters[byte % 32]).join("");
}

// A one-way scramble, so the real admin key is never stored
async function hash(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

// ---------- Checking what the browser sent ----------

const isDate = (text) =>
  /^\d{4}-\d{2}-\d{2}$/.test(text) &&
  !Number.isNaN(Date.parse(text)) &&
  new Date(text).toISOString().slice(0, 10) === text; // rejects 2027-02-30

const isWhole = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;

function isZone(zone) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return typeof zone === "string" && zone.length <= 60;
  } catch {
    return false;
  }
}

// Returns { error } or { row } (a clean row, ready to save)
function check(input) {
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (!name || name.length > 80) return { error: "Give the event a name (up to 80 letters)." };

  // An optional one-line description
  const description = typeof input.description === "string"
    ? input.description.normalize("NFC").trim().replace(/\s+/g, " ") : "";
  if (description.length > MAX_DESCRIPTION) {
    return { error: "Keep the description to " + MAX_DESCRIPTION + " letters or fewer." };
  }

  const { startDate, endDate, dayStart, dayEnd, city, timeZone } = input;
  if (!isDate(startDate) || !isDate(endDate)) return { error: "Choose both dates." };
  const days = (Date.parse(endDate) - Date.parse(startDate)) / 86400000 + 1;
  if (days < 1) return { error: "The last date is before the first date." };
  if (days > MAX_DAYS) return { error: "Choose " + MAX_DAYS + " days or fewer." };
  // Two days of slack, because "today" differs around the world
  const fromNow = (Date.parse(startDate) - Date.now()) / 86400000;
  if (fromNow < -2 || fromNow > 366) return { error: "Choose dates within the coming year." };

  if (!isWhole(dayStart, 0, 23) || !isWhole(dayEnd, 1, 24) || dayEnd <= dayStart) {
    return { error: "The end hour must be later than the start hour." };
  }
  if (typeof city !== "string" || !city || city.length > 60 || !isZone(timeZone)) {
    return { error: "Choose a time zone." };
  }
  if (![30, 60, 90].includes(input.meetingMinutes)) return { error: "Choose a meeting length." };
  if (!THEMES.includes(input.theme)) return { error: "Choose a theme." };

  const useWork = input.workStart != null || input.workEnd != null;
  if (useWork && (!isWhole(input.workStart, 0, 23) || !isWhole(input.workEnd, 1, 24) ||
                  input.workStart === input.workEnd)) {
    return { error: "Check your work hours." };
  }

  const { suggestedFrom: from, suggestedTo: to } = input;
  const useSuggested = isWhole(from, 0, 2000000000) && isWhole(to, from, from + 96);

  return {
    row: {
      name,
      theme: input.theme,
      start_date: startDate,
      end_date: endDate,
      day_start: dayStart,
      day_end: dayEnd,
      city,
      time_zone: timeZone,
      meeting_minutes: input.meetingMinutes,
      work_start: useWork ? input.workStart : null,
      work_end: useWork ? input.workEnd : null,
      suggested_from: useSuggested ? from : null,
      suggested_to: useSuggested ? to : null,
      // Left out when empty, so events still save if description.sql has not been run yet
      ...(description ? { description } : {}),
    },
  };
}

// ---------- Members' answers ----------

// A 4-digit PIN is easy to guess, so it is scrambled slowly, with its own random salt
async function hashPin(pin, salt) {
  const bytes = (text) => new TextEncoder().encode(text);
  const key = await crypto.subtle.importKey("raw", bytes(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: bytes(salt), iterations: 100000 }, key, 256);
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, "0")).join("");
}

// The same name typed two ways ("  Ana " and "Ana") must count as one person
const cleanName = (name) =>
  typeof name === "string" ? name.normalize("NFC").trim().replace(/\s+/g, " ") : "";

// Where one person's answer for one event lives in the database
const answerPath = (eventId, name) =>
  "responses?event_id=eq." + eventId + "&name_key=eq." + encodeURIComponent(name.toLowerCase());

async function answerEvent(input) {
  const { action, eventId, pin } = input;
  const name = cleanName(input.name);
  if (!name || name.length > 30) return reply({ error: "Enter your name (up to 30 letters)." }, 400);
  if (typeof pin !== "string" || !/^\d{4}$/.test(pin)) {
    return reply({ error: "The PIN is 4 digits." }, 400);
  }
  if (typeof eventId !== "string" || !/^[a-z0-9]{12}$/.test(eventId)) {
    return reply({ error: "Event not found." }, 404);
  }
  const events = await (await database("events?select=start_date,end_date&id=eq." + eventId)).json();
  if (!events.length) return reply({ error: "Event not found." }, 404);

  const nameKey = name.toLowerCase();
  const mine = answerPath(eventId, name);
  const [existing] = await (await database(mine + "&select=*")).json();

  // Someone already answered with this name: the PIN must match
  if (existing) {
    const allowed = await (await database("rpc/claim_pin_attempt", {
      method: "POST",
      body: JSON.stringify({ p_event: eventId, p_name: nameKey }),
    })).json();
    if (!allowed) return reply({ error: "Too many tries. Wait 15 minutes." }, 429);
    if (await hashPin(pin, existing.pin_salt) !== existing.pin_hash) {
      return reply({ error: "That name is already used with a different PIN." }, 403);
    }
    await database(mine, { method: "PATCH", body: JSON.stringify({ attempts: 0, locked_until: null }) });
  }

  if (action === "load") {
    return reply(existing
      ? {
          found: true, icon: existing.icon, timeZone: existing.time_zone,
          freeSlots: existing.free_slots, ifNeededSlots: existing.if_needed_slots || [],
        }
      : { found: false });
  }

  // Saving: check the rest
  if (!ICONS.includes(input.icon)) return reply({ error: "Pick an icon." }, 400);
  if (!isZone(input.timeZone)) return reply({ error: "Choose your time zone." }, 400);
  // Slots must be near the event's dates (with room for time zone differences)
  const SLOTS_PER_DAY = 96;
  const first = Date.parse(events[0].start_date) / 900000 - SLOTS_PER_DAY;
  const last = Date.parse(events[0].end_date) / 900000 + 2 * SLOTS_PER_DAY;
  const isSlotList = (list) =>
    Array.isArray(list) && list.length <= 1400 && list.every((s) => isWhole(s, first, last));
  const slots = input.freeSlots;
  const maybe = input.ifNeededSlots || [];
  if (!isSlotList(slots) || !isSlotList(maybe)) {
    return reply({ error: "Those times do not belong to this event." }, 400);
  }
  const free = new Set(slots); // a time marked both ways counts as free
  // Don't silently overwrite an earlier answer the person has not seen
  if (existing && input.replace !== true) {
    return reply({
      error: "You already answered. Press \"Load my answer\" to edit it, or submit again to replace it.",
      alreadyAnswered: true,
    }, 409);
  }

  const answer = {
    name,
    icon: input.icon,
    time_zone: input.timeZone,
    free_slots: [...free],
    if_needed_slots: [...new Set(maybe)].filter((s) => !free.has(s)),
    updated_at: new Date().toISOString(),
  };
  if (existing) {
    await database(mine, { method: "PATCH", body: JSON.stringify(answer) });
    return reply({ saved: true });
  }

  const counted = await database("responses?select=name_key&limit=1&event_id=eq." + eventId, {
    headers: { Prefer: "count=exact" },
  });
  if (Number((counted.headers.get("content-range") || "").split("/")[1]) >= MAX_PEOPLE_PER_EVENT) {
    return reply({ error: "This event is full (" + MAX_PEOPLE_PER_EVENT + " people)." }, 429);
  }
  const salt = randomCode(16);
  await database("responses", {
    method: "POST",
    body: JSON.stringify({
      ...answer, event_id: eventId, name_key: nameKey,
      pin_salt: salt, pin_hash: await hashPin(pin, salt),
    }),
  });
  return reply({ saved: true }, 201);
}

// ---------- Events ----------

async function handlePost(request) {
  const text = await request.text();
  if (text.length > 20000) return reply({ error: "That is too much data." }, 413);

  let input;
  try {
    input = JSON.parse(text) || {};
  } catch {
    return reply({ error: "Could not read the form." }, 400);
  }
  if (input.action === "load" || input.action === "save") return answerEvent(input);
  const adminKey = request.headers.get("x-admin-key");
  if (input.action === "theme") return changeTheme(input, adminKey);
  if (input.action === "remove") return removeAnswer(input, adminKey);
  return createEvent(input);
}

// Returns a "no" reply unless the admin key belongs to this event
async function refuseUnlessAdmin(eventId, adminKey) {
  if (typeof eventId !== "string" || !/^[a-z0-9]{12}$/.test(eventId)) {
    return reply({ error: "Event not found." }, 404);
  }
  const [event] = await (await database("events?select=admin_key_hash&id=eq." + eventId)).json();
  if (!event) return reply({ error: "Event not found." }, 404);
  if (!adminKey || (await hash(adminKey)) !== event.admin_key_hash) {
    return reply({ error: "Only the organizer can change this." }, 403);
  }
  return null;
}

async function changeTheme({ eventId, theme }, adminKey) {
  const refused = await refuseUnlessAdmin(eventId, adminKey);
  if (refused) return refused;
  if (!THEMES.includes(theme)) return reply({ error: "Choose a theme." }, 400);
  await database("events?id=eq." + eventId, { method: "PATCH", body: JSON.stringify({ theme }) });
  return reply({ saved: true });
}

async function removeAnswer(input, adminKey) {
  const refused = await refuseUnlessAdmin(input.eventId, adminKey);
  if (refused) return refused;
  const name = cleanName(input.name);
  if (!name || name.length > 30) return reply({ error: "Whose answer?" }, 400);
  await database(answerPath(input.eventId, name), { method: "DELETE" });
  return reply({ removed: true });
}

async function createEvent(input) {
  const { row, error } = check(input);
  if (error) return reply({ error }, 400);

  // How many events were created today?
  const today = new Date().toISOString().slice(0, 10);
  const counted = await database("events?select=id&limit=1&created_at=gte." + today, {
    headers: { Prefer: "count=exact" },
  });
  const total = Number((counted.headers.get("content-range") || "").split("/")[1]);
  if (total >= MAX_EVENTS_PER_DAY) {
    return reply({ error: "Today's free limit is used up. Please try again tomorrow." }, 429);
  }

  const id = randomCode(12);
  const adminKey = randomCode(32);
  await database("events", {
    method: "POST",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ ...row, id, admin_key_hash: await hash(adminKey) }),
  });
  await deleteOldEvents();
  return reply({ id, adminKey }, 201);
}

// Events are kept for 30 days after their last date, then deleted together with their
// answers. This runs whenever someone creates an event, so no scheduled job is needed.
async function deleteOldEvents() {
  try {
    const cutoff = new Date(Date.now() - KEEP_DAYS_AFTER_END * 86400000).toISOString().slice(0, 10);
    await database("events?end_date=lt." + cutoff, { method: "DELETE" });
  } catch (problem) {
    console.error(problem); // cleaning up must never stop a new event from being created
  }
}

async function readEvent(request) {
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[a-z0-9]{12}$/.test(id)) return reply({ error: "Event not found." }, 404);

  const rows = await (await database("events?select=*&id=eq." + id)).json();
  if (!rows.length) return reply({ error: "Event not found." }, 404);

  // Never send the scrambled admin key to the browser
  const { admin_key_hash, ...event } = rows[0];
  const adminKey = request.headers.get("x-admin-key");
  const isAdmin = !!adminKey && (await hash(adminKey)) === admin_key_hash;

  // Everyone's answers, listing each column by name so PIN data can never slip out
  const responses = await (await database(
    "responses?select=name,icon,time_zone,free_slots,if_needed_slots&order=name_key&event_id=eq." + id,
  )).json();
  return reply({ event, isAdmin, responses });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (request.method === "POST") return await handlePost(request);
    if (request.method === "GET") return await readEvent(request);
    return reply({ error: "Not allowed." }, 405);
  } catch (problem) {
    console.error(problem); // shows in the function's logs
    return reply({ error: "Something went wrong. Please try again." }, 500);
  }
});
