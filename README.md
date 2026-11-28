# EduFlow

Cross-platform school operations app built with Expo SDK 56 / React Native. The same source targets Android, iOS, and web.

> **Important deployment limitation:** this workspace currently uses device-local AsyncStorage for persistence. It is a functional offline/local application and a foundation for an API-backed product, but it is **not** a production multi-user SaaS backend. Data does not synchronize between devices or schools. Do not store real student records or sensitive school data in this build. A production deployment needs a separately hosted authenticated API and shared database with server-side tenant enforcement.

## Requirements

- Node.js 22 or compatible LTS
- npm
- Expo Go compatible with **Expo SDK 56** for native device testing

## Install and run

```sh
npm install --no-audit --no-fund
npx expo start --web --host lan
```

For the real native app, start Expo with `npx expo start --host lan` and open it from Expo Go on the same Wi-Fi. Use the Expo Go version compatible with SDK 56; newer/mismatched Expo Go releases can report an incompatible SDK. The in-app Preview only renders the web target.

The app seeds a demo school on first run. Demo accounts use password `admin123`:

- Admin: `admin@eduflow.test`
- Schedule manager: `schedule@eduflow.test`
- Teacher: `mona@eduflow.test`
- Student: `youssef@eduflow.test`
- Parent: `mahmoud@eduflow.test`
- School join code: `EDU123`

Seed data is fictional. Use the app's sign out button to switch role. Pending students/parents must be approved by an administrator before they can sign in.

## Tests

```sh
node --experimental-default-type=module --experimental-loader ./tests/extension-loader.mjs --test tests/core.test.mjs
```

The tests cover authentication, approval, parent linking, tenant-scoped repositories, CSV validation, timetable hard constraints, and substitute matching.

## Architecture

- `src/db/`: AsyncStorage persistence, schema, seed data, auth, hashing, repository.
- `src/core/`: design tokens, Arabic/English translations, locale helpers.
- `src/services/`: timetable generator, import validation, substitutes, notifications.
- `src/store/AppContext.js`: app state, sessions, persistence, and local operation queue.
- `src/screens/`: role dashboards and administration/attendance/academic flows.

Every school-owned data item has `schoolId`. The local repository fails closed without a school context and rejects cross-school mutations. This is useful defense-in-depth for this local app, **not a substitute for API/database authorization**. Client-side hashing (SHA-256) is not adequate production password storage; use a server-side password KDF (Argon2id/bcrypt) and secure session tokens before deployment.

## Role guides

- **School administrator:** use dashboard shortcuts to manage teachers, students, parents, classes, subjects, stages, classrooms, academic years, import data, assign teachers, manage join codes, and review activity. Approve parent-child link requests in the Parents section.
- **Schedule manager:** generate and publish a school timetable, inspect conflicts, and assign qualified substitutes for affected lessons. Configure weekly lesson counts and teacher availability before generation.
- **Teacher:** review assigned classes/timetable, record attendance only for assigned classes, add weekly 1–5 star evaluations for assigned class/subject pairs, enter permitted grades, and report absence.
- **Student:** view own class timetable, grades, attendance, and evaluations.
- **Parent/guardian:** request a child link using the child's student code. Reports appear only after school approval.

## Import workflow

On web, select an entity, download its CSV template, upload CSV/XLSX, review row validation and duplicates, then confirm import. CSV parsing is native. XLSX parsing uses the `xlsx` package. File selection is web-only in the current implementation; native document-picker integration is not included. Invalid rows are reported and are not silently imported.

## Local data and backups

Data is stored by AsyncStorage (web localStorage on web). Clearing site/app storage can erase it. No automated backup, cross-device sync, server API, or conflict resolution exists in this local build. Export/backup and shared server storage must be implemented before real-school use.

## Native build

- Android APK: use the project's **Build APK** action after connecting an Expo account/token in app Settings → Deploy integrations → Expo. It produces a sideloadable APK; Google Play publishing is not available through that action.
- iOS: build requires Xcode on macOS and Apple signing credentials, or an authorized EAS cloud build. This environment does not produce a signed iOS binary.

## Configuration

No secrets or production API URLs are currently required. When a backend is introduced, use environment variables (for example `EXPO_PUBLIC_API_URL`) only for public endpoint configuration; never put server secrets, signing keys, or private credentials in the client bundle.
