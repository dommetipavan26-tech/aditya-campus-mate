# Aditya Mate — Campus Connect Testing App

Live preview: **https://dommetipavan26-tech.github.io/aditya-campus-mate/**

Material 3 Expressive student companion for **Aditya University (`info.aec.edu.in/aus`)**, inspired by [`itsAster0/vitap-mate`](https://github.com/itsAster0/vitap-mate).

## Student-Focused Features
- **Timetable & Next-Class Tracking:** Mon–Sat day agenda, multi-hour lab blocks, weekly matrix grid, venue & faculty tags.
- **Attendance & 75% Calculator:** What-if skip/recovery advice, split mode, custom target threshold, per-subject logs.
- **Marks, Grade Cards & CGPA Planner:** Internal assessment tables (`IE-I`, `IE-2`, `L.A`, `D.D`, `L.T`, `CIE`), semester SGPA/CGPA breakdown, cumulative target planner.
- **Exams, Hall Tickets & Academic Calendar:** Clean fallback when `ShowStudentData` returns `401`, digital hall ticket preview, academic schedule.
- **Syllabus, Lesson Plan, Profile, Theme Studio & Custom Tabs:** 7 design presets (Expressive, Liquid Glass, Retro Pixel, Holiday, Notebook, Nothing, Cyberpunk), custom seeds, and persistent offline cache.
- *Excludes fee details, receipts, payment portals, and administrative clutter.*

## Live Data Sync (Path-2 Companion Extension)
See [`extension/README.md`](./extension/README.md) to load the Chrome/Edge MV3 companion extension (`extension/`), sync from your active Campus Connect session without sharing passwords, or export `.adityamate.json` to import into mobile browsers via **More → Live Sync & Parser Sandbox → Import `.json` File**.

## Local Development
```bash
npm install
npm run dev
npm run build
node --test extension/parser.test.mjs
```
