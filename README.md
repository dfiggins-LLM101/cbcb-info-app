# CBCB Info App

A mobile-first, installable school companion for Colegio Bilingüe Ciudad Blanca cohort timetables, notices, exams, and events. It has no accounts and does not collect student names or other student-specific information. If the Google Sheet URLs are not configured, built-in sample data is used.

## Run locally

```sh
npm install
npm run dev
```

## Connect Google Sheets

Publish each sheet as CSV (`File → Share → Publish to web → CSV`) and paste its public CSV URL into the matching constant in [`src/config/dataSources.js`](./src/config/dataSources.js):

- `BELL_SCHEDULE_CSV`: `slot_id`, `label`, `type`, `start_time`, `end_time`
- `TIMETABLES_CSV`: `class_id`, `grade`, `day`, `lesson_num`, `subject`, `teacher`, `room`
- `EVENTS_CSV`: `date`, `start_time`, `end_time`, `title`, `audience`, `location`, `details`
- `BULLETINS_CSV`: `active`, `category`, `audience`, `date`, `title`, `room`, `notes`
- `ENGLISH_GROUPS_CSV`: `grade`, `group_code`, `teacher`, `room`

Keep the header names as shown. Bell times use local `HH:MM` (24-hour) time; timetable days are `Mon` through `Fri`; dates use `YYYY-MM-DD`; bulletin `active` values should be `TRUE` or `FALSE`. Audience values can be `ALL`, a grade such as `G9`, or a class such as `9A`. English groups define the proficiency group, teacher, and room for each grade. The app refreshes the sheets when opened or when the refresh button is selected, and keeps a local copy for offline use. The service worker also applies network-first caching to published Google Sheets CSV URLs.

## Deploy

Build the static site with `npm run build`; the deployable files are in `dist/`.

- **Cloudflare Pages:** Create a Pages project from the repository. Set the build command to `npm run build` and the output directory to `dist`.
- **GitHub Pages:** Set the build command to `npm run build` and publish `dist` with GitHub Actions. If deploying below the domain root, set Vite's `base` option in `vite.config.js` to the repository path (for example, `/school-day/`) before building.

Use HTTPS in production for service workers, offline caching, and Add to Home Screen support. On mobile Safari or Chrome, open the deployed URL and use the browser's Add to Home Screen / Install action.
