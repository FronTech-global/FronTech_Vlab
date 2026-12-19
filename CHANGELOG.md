# Changelog

Versions follow MAJOR.MINOR.PATCH. The live version is shown at /version.json.

## 1.0.0 — 2026-12-19
First public release as **LabGhor / ল্যাবঘর**.

**Simulator**
- Circuit solver: modified nodal analysis, Newton–Raphson with junction limiting, Gear-2 (BDF2) integration.
- Bench supply with constant-voltage / current-limit (CC) mode; function generator with output resistance.
- LEDs in 7 colours with their real forward voltages; reverse breakdown.
- Fault detection: short circuit, burnt LED, reversed LED, reversed or over-voltage electrolytic, overheated resistor.
- Two-channel digital oscilloscope panel: knobs, trigger slope, AC/DC coupling, auto-scale, single shot, measurements.
- Robotics lab with an Arduino-style code runner.

**Classroom**
- Teacher and student accounts, Google sign-in, password reset by email.
- Classrooms with join links; assignments open until a date (with auto-close) or live and timed.
- Exam mode: no hints or answer checks, server-side timer, screen-leave tracking or ending, optional camera proctoring,
  teacher live monitor.
- Feedback button with screenshot on every page; admin inbox.
- Activity log for later analysis and model training.

**Operations**
- Database migrations (`api/migrate.php`), CI tests and automatic deploy to cPanel (GitHub Actions).
- Load tested with 1,000 students in one live exam (docs/LOAD_TEST.md).
