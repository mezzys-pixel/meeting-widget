# Set up saving events (Supabase)

Do these once, in order. Button names can change a little over time.

## 1. Make the project

1. Go to https://supabase.com and sign up (the free plan is enough).
2. Click **New project**. Name it `meeting-widget`.
3. For the database password, use the generate button and save it in a password manager.
4. Pick the region closest to you (for the Philippines, Singapore).
5. Click **Create new project** and wait until it is ready.

## 2. Make the table

1. In the left sidebar, click **SQL Editor**.
2. Open `supabase/schema.sql` in VS Code, select all, copy.
3. Paste it into the editor and click **Run**. You should see "Success".

## 3. Add the server function

1. In the left sidebar, click **Edge Functions**.
2. Click **Deploy a new function**, then **Via Editor**.
3. Set the function name to `events`.
4. Delete the example code. Paste everything from `supabase/functions/events/index.ts`.
5. Click **Deploy function**.
6. Open the function's **Settings** tab, turn **Verify JWT with legacy secret** off, and click
   **Save changes**. (The function is meant to be public. It does its own checking.)
7. Copy the function's address. It looks like
   `https://abcdefgh.supabase.co/functions/v1/events`.

## 4. Connect your page

1. Open `config.js` in VS Code and paste the address between the quotes.
2. Save.
3. On GitHub, use **Add file > Upload files** and upload:
   `index.html`, `style.css`, `config.js`, `event.js`, `create.html`, `create.js`
4. Click **Commit changes** and wait a minute or two.

## 5. Try it

1. Open your page and press **Ctrl+F5**. A **Create event** link should appear.
2. Create a test event. Save both links.
3. Open the member link: you should see the event under the grid.
4. Open the admin link: it should also say you are the organizer.

## 6. Members' answers (milestone 3)

1. **SQL Editor:** clear it, paste all of `supabase/responses.sql`, click **Run**.
   Then do the same with `supabase/if-needed.sql` (the "If needed" times).
   If you ran `responses.sql` before, run only `if-needed.sql`.
2. **Edge Functions > events > Code:** replace everything with the new
   `supabase/functions/events/index.ts`, then click **Deploy updates**.
3. Check that **Verify JWT with legacy secret** is still off.
4. On GitHub, upload `index.html`, `style.css`, `event.js`, `respond.js`, `create.html`.
5. Wait a minute or two, open your member link, and save an answer.

Saved answers are in **Table Editor > responses**. A PIN is scrambled there, so you cannot read it.
If someone forgets their PIN, remove their answer (the × in the organizer view, or delete the row here)
and they can answer again.

## 7. Heatmap and best times (milestone 4)

No SQL this time.

1. **Edge Functions > events > Code:** replace everything with the new
   `supabase/functions/events/index.ts`, then click **Deploy updates**.
2. Check that **Verify JWT with legacy secret** is still off.
3. On GitHub, upload `index.html`, `style.css`, `respond.js`, `heatmap.js`, `event.js`.
4. Wait a minute or two, then press **Ctrl+F5** on your event page.

The **Group availability** card appears once both the function and the files are updated.
Only the organizer sees the color buttons: open the event, click **Organizer** and paste the admin link (or the key at the end of it).

The organizer view also shows an **×** next to each name under **Answered**, to remove that answer
(for test entries, duplicates or a forgotten PIN). This needs the newest function,
`index.html`, `style.css` and `heatmap.js`.

## 8. Event description (optional text under the name)

Do these in this order:

1. **SQL Editor:** clear it, paste all of `supabase/description.sql`, click **Run**. You should see "Success".
2. **Edge Functions > events > Code:** replace everything with the new
   `supabase/functions/events/index.ts`, then click **Deploy updates**. Check **Verify JWT with legacy secret** is still off.
3. On GitHub, upload `index.html`, `event.js`, `style.css`, `create.html`, `create.js`.
4. Wait a minute or two, then press **Ctrl+F5**. Create a test event with a description.

Events made before this have no description, and that is fine. An event with no description still saves
even if you skip step 1, but one with a description needs it.

## 9. Calendar download, clean-up and limits (milestone 5)

Do these in this order:

1. **Edge Functions > events > Code:** replace everything with the new
   `supabase/functions/events/index.ts`, then click **Deploy updates**. Check **Verify JWT with legacy secret** is still off.
2. On GitHub, upload `index.html`, `style.css` and `heatmap.js`.
3. Wait a minute or two, then press **Ctrl+F5**.

What it adds:

- **Add to calendar (.ics):** pick a best time (or tap a box) in the group view and a button appears under
  "Free / If needed / Not free". It downloads a small calendar file that Google Calendar, Apple Calendar and
  Outlook can open. The file is made in the browser; nothing is sent anywhere. A picked single box
  gets the full meeting length. (Some embeds block downloads. If nothing happens inside Notion, use
  **Open full page**.)
- **Clean-up:** an event and its answers are deleted 30 days after its last date. The function does this
  each time someone creates a new event, so you do not need any scheduled job. Change
  `KEEP_DAYS_AFTER_END` in the function to keep them longer or shorter.
- **Privacy note:** the answer form says that answers are visible to anyone with the link and are deleted
  after 30 days.

## Limits in one place

| Limit | Value | Where to change it |
|---|---|---|
| New events per day, everyone together | 100 | `MAX_EVENTS_PER_DAY` in the function |
| People per event | 50 | `MAX_PEOPLE_PER_EVENT` in the function |
| Days per event | 14 | `MAX_DAYS` in the function |
| Event kept after its last date | 30 days | `KEEP_DAYS_AFTER_END` in the function |
| Wrong PIN tries | 5, then a 15-minute wait | `claim_pin_attempt` in `supabase/responses.sql` |

## If something goes wrong

| What you see | What to check |
|---|---|
| "Could not reach the server" | The address in `config.js`, and that the function is deployed |
| An error mentioning JWT or authorization | **Verify JWT** is still on (step 3.6) |
| "Something went wrong" | Open the function's **Logs** and copy the error |
| No "Create event" link | `config.js` was not uploaded, or the address is still empty |

## Good to know

- **Never put a secret key in `config.js` or on GitHub.** You do not need to copy any key at all:
  Supabase gives it to the function automatically.
- **Free projects are paused after 1 week without activity.** Press the restore button in the
  dashboard to wake it up.
- **Limit:** 100 new events per day for everyone together. Change `MAX_EVENTS_PER_DAY` in the
  function if you need to.
- **Free plan (checked December 2026):** 500 MB database, 500,000 function calls and 5 GB of
  traffic a month. See https://supabase.com/pricing.
