# Meeting widget

A free page you can embed in Notion to find a meeting time that works across time zones.

- **Time zone grid** (top): compare cities side by side, drag to pick a time, see who is asleep or at work.
- **Availability poll** (below): the organizer creates an event, everyone marks the times they are free,
  and a heatmap shows when most people can make it.

Live page: https://mezzys-pixel.github.io/meeting-widget/

## What it does

- Time zone grid with daylight saving, 12h/24h, a "home" city and work-hours shading.
- Create an event with a name, optional description, dates (up to 14 days), hours, and meeting length.
- Everyone answers with a name and a 4-digit PIN. Times can be marked **Free** or **If needed**.
- Heatmap and a ranked list of best times, including a "fairest time" that avoids night hours.
- **Add to calendar (.ics)** for the chosen time. Works with Google, Apple and Outlook calendars.
- The organizer has a private admin link to change the colors or remove an answer.
- Colors: green, blue, amber or gray, chosen by the organizer.

## Use it in Notion

1. Open the live page, click **+ Create event**, and fill in the form.
2. Copy the **member link** shown after you create it.
3. In Notion type `/embed`, press Enter, paste the member link, and click **Embed link**.
4. Keep the **admin link** private. Never paste it into Notion. To organize later, open the member
   link, click **Organizer** and paste the admin link.

## How it is built

Plain HTML, CSS and JavaScript. No frameworks, no build step, no libraries.

- The website is static files, hosted free on GitHub Pages.
- Events and answers are stored in [Supabase](https://supabase.com) (Postgres plus one Edge Function).
- The browser never writes to the database directly. Every change goes through the function, which checks
  permission first.

## Privacy

- Anyone with an event link can see the names, free times and time zones people entered.
- Only a person with the right name and PIN can change their own answer. PINs are stored scrambled
  (hashed), and wrong guesses are limited (5 tries, then a 15-minute wait).
- Only the organizer can remove an answer. Nobody can edit someone else's.
- The admin key is stored only as a hash, so it cannot be recovered. If it is lost, the organizer
  controls for that event are lost.
- Events and their answers are deleted 30 days after the event's last date.
- A PIN is light protection. Don't reuse one that matters.

## Free limits

- 100 new events per day for everyone together, 50 people per event, up to 14 days per event.
- These fit Supabase's free plan. Free projects are paused after a week with no activity and can be
  resumed from the dashboard.

## Run your own copy

See [SUPABASE-SETUP.md](SUPABASE-SETUP.md) for step-by-step instructions. In short: make a Supabase
project, run the SQL files in [`supabase/`](supabase), deploy the function, put its address in
`config.js`, and publish the files with GitHub Pages. Never put a secret key in `config.js` or on GitHub.

## License

[MIT](LICENSE). Free to use, copy and change.
