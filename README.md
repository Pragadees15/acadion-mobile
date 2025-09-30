<div align="center">

<img src="icon-square.png" alt="Acadion" width="120" />

# 🎓 Acadion — SRM Academia Companion (React Native)

Enhance your campus life with a fast, offline-first, and privacy-conscious mobile app for attendance, timetable, calendar, marks, and more.

<br/>

[![Made with React Native](https://img.shields.io/badge/Made%20with-React%20Native-61DAFB?logo=react&logoColor=000)](https://reactnative.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=fff)](https://www.typescriptlang.org/)
[![TanStack Query](https://img.shields.io/badge/TanStack%20Query-5.x-FF4154?logo=reactquery&logoColor=fff)](https://tanstack.com/query/latest)
[![Reanimated](https://img.shields.io/badge/Reanimated-3.x-161B22)](https://docs.swmansion.com/react-native-reanimated/)
[![Platform](https://img.shields.io/badge/Platform-Android-black)](#)
[![License: MIT](https://img.shields.io/badge/License-MIT-7F5AF0)](./LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](#-contributing)

</div>

<p align="center">
  <a href="#">
    <img src="https://readme-typing-svg.demolab.com?font=Inter&weight=600&size=18&pause=1200&color=36BCF7&center=true&vCenter=true&width=720&lines=Fast.+Offline-first.+Privacy-conscious.;Attendance+%7C+Timetable+%7C+Calendar+%7C+Marks" alt="Typing headline" />
  </a>
</p>
---

## 🧭 Table of Contents

- [Highlights](#-highlights)
- [Screens](#-screens-key-modules)
- [Features in Depth](#-features-in-depth)
- [Tech Stack](#-tech-stack)
- [Getting Started](#-getting-started)
- [Feature Grid](#-feature-grid)
- [Configuration](#-configuration)
- [Project Structure](#-project-structure)
- [Privacy & Security](#-privacy--security)
- [Contributing](#-contributing)
- [License](#-license)

---

## ✨ Highlights

- **Unified dashboard**: At-a-glance view of attendance, classes, and updates
- **Smart attendance**: Instant and consolidated attendance with helpful insights
- **Timetable & calendar**: Beautiful, optimized calendar with course scheduling
- **Marks & courses**: Quick access to courses, grades, and progress
- **Notifications**: Background sync and timely reminders for classes/attendance
- **Offline-first**: Works gracefully with flaky/limited internet
- **Snappy UI**: Native animations, skeleton loaders, and clean design system
- **Secure by design**: Minimal data at rest, error sanitization, and privacy info

> Built with React Native and a modern architecture focused on performance, UX, and reliability.

---


## 🖼️ Screens (Key Modules)

- `DashboardScreen` — Overview of your day and status
- `AttendanceScreen` — Detailed attendance with instant updates
- `TimetableScreen` — Class schedule for the week
- `CalendarScreen` / `OptimizedCalendarScreen` — Calendar with performance tweaks
- `CoursesScreen` — Course list and details
- `MarksScreen` — Marks and grading overview
- `LoginScreen` — Secure authentication
- `SettingsScreen` / `NotificationSettingsScreen` — Personalization and notifications

> You can find these under `src/screens/*`.

---

## 🧠 Features in Depth

- **Attendance intelligence**
  - Services: `InstantAttendanceService`, `ConsolidatedAttendanceService`
  - Hooks: `useInstantAttendance`, `useUnifiedAttendance`
  - Utils: `attendanceParsing`, `optionalHours`

- **Notifications**
  - Background workers: `src/bg/attendanceNotifications.ts`, `src/bg/notifications.ts`
  - Services: `NotificationManager`, `NotificationService`
  - Per-user control in `NotificationSettingsScreen`

- **Network & offline**
  - Hook: `useNetworkState`
  - Caching utils: `cache`, `cacheUtils`
  - Graceful refresh: `refreshUtils`

- **UX & performance**
  - Animated components: `AnimatedListItem`, `AnimatedSplash`, `SkeletonLoader`
  - Design system: `src/theme/designSystem.ts`
  - Error safety: `ErrorBoundary`, `errorHandling`

---

## 🧰 Tech Stack

- React Native, TypeScript
- React Navigation (custom drawer)
- React Native Paper (UI) + lucide icons
- Native animations via `react-native-reanimated`
- TanStack Query in `src/state/query`
- Metro bundler with custom config

<div align="center">

<img alt="Tech: React Native" src="https://img.shields.io/badge/React%20Native-0.74-61DAFB?logo=react&logoColor=000" />
<img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=fff" />
<img alt="TanStack Query" src="https://img.shields.io/badge/TanStack%20Query-5.x-FF4154?logo=reactquery&logoColor=fff" />
<img alt="Reanimated" src="https://img.shields.io/badge/Reanimated-3.x-161B22" />
<img alt="NativeWind" src="https://img.shields.io/badge/NativeWind-4.x-06B6D4" />

</div>

---

## 🚀 Getting Started (Android)

Repository: [`https://github.com/Pragadees15/acadion-mobile`](https://github.com/Pragadees15/acadion-mobile)

Prerequisites:
- Node.js 18+
- Yarn or npm
- Android Studio (SDK + emulator or device)

Clone and install:

```bash
git clone https://github.com/Pragadees15/acadion-mobile
cd acadion-mobile
npm install    # or: yarn
```

Start Metro and run on Android device/emulator:

```bash
# start the bundler
npm run start

# in another terminal
npm run android
```

<details>
<summary><b>Troubleshooting & Tips</b></summary>

- If Metro fails to start, clear cache: <code>npm start -- --reset-cache</code>
- Ensure an emulator/device is connected: <code>adb devices</code>

</details>

Common scripts (Android):

```bash
npm run start    # metro bundler
npm run android  # build & run Android app
```

---

## 🧩 Feature Grid

- ◻️ Attendance instant sync
- ◻️ Consolidated attendance view
- ◻️ Timetable & calendar integration
- ◻️ Push/Local notifications
- ◻️ Offline caching and retry
- ◻️ Clean, animated UI components
- ◻️ Error boundary + error reporting
- ◻️ Design tokens and theming

---

## 🧱 Components

Reusable components that power the UI:

| Component | Description | Path |
|---|---|---|
| `AnimatedListItem` | Smoothly animated list rows for dynamic content | `src/components/AnimatedListItem.tsx` |
| `AnimatedSplash` | Startup splash animation | `src/components/AnimatedSplash.tsx` |
| `AppHeader` | Consistent header with actions | `src/components/AppHeader.tsx` |
| `GlassCard` | Frosted glass-style card container | `src/components/GlassCard.tsx` |
| `OfflineIndicator` | Shows offline state unobtrusively | `src/components/OfflineIndicator.tsx` |
| `SectionHeader` | Section heading with visual hierarchy | `src/components/SectionHeader.tsx` |
| `SkeletonLoader` | Placeholder loaders for faster perceived performance | `src/components/SkeletonLoader.tsx` |

---

## 🏗️ Architecture

High-level flow of data and responsibilities:

```text
                         ┌───────────────────────────┐
                         │      UI Screens &         │
                         │        Components         │
                         │       (React Native)      │
                         └─────────────┬─────────────┘
                                       │
                                       v
                         ┌───────────────────────────┐
                         │       Custom Hooks        │
                         │ (useNetworkState,         │
                         │  useUnifiedAttendance)    │
                         └─────────────┬─────────────┘
                                       │
                     ┌─────────────────┴─────────────────┐
                     v                                   v
        ┌───────────────────────────┐        ┌───────────────────────────┐
        │       Query Provider      │<------>│      Domain Services       │
        │     (TanStack Query)      │        │ (Attendance, Notifications)│
        └───────────────────────────┘        └─────────────┬─────────────┘
                                                          │
                                                          v
                                         ┌────────────────────────────────┐
                                         │         API Clients            │
                                         │  (client.ts, optimizedClient) │
                                         └────────────────┬───────────────┘
                                                          │
                                                          v
                                         ┌────────────────────────────────┐
                                         │       Cache & Storage          │
                                         │      (cache, cacheUtils)       │
                                         └────────────────────────────────┘

Background Jobs (attendanceNotifications.ts) ─────────────▶ Domain Services
```

---

## ⚙️ Configuration (Android)

- Environment files: create `.env` as needed (kept out of git). Add any keys for APIs you introduce.
- Android signing keystores are intentionally ignored. Use your own signing for release builds.
- Assets: fonts live under `android/app/src/main/assets/fonts`.

---

## 📁 Project Structure

```
src/
  api/                    # API clients
  bg/                     # background jobs & notifications
  components/             # reusable UI components
  hooks/                  # custom hooks (network, attendance, etc.)
  navigation/             # drawer and navigation config
  screens/                # feature screens (attendance, courses, etc.)
  services/               # domain services (attendance, notifications)
  state/                  # query provider & hooks
  theme/                  # design system and tokens
  types/                  # type declarations
  utils/                  # utilities (cache, parsing, errors, etc.)
```

Native project lives in `android/`.

---

## 🔒 Privacy & Security

- No secrets committed. `.env`, keystores, and local IDE files are gitignored.
- Centralized error handling prevents leaking sensitive messages.

---

## 🤝 Contributing

1. Fork the repo and create a feature branch
2. Make changes with clear commit messages
3. Open a PR with a description and screenshots (if UI)

Coding style:
- Strongly typed, descriptive names, early returns, and minimal nesting
- Keep components small and focused; co-locate styles
- Prefer clear, intentional animation over excessive effects

---

## 📜 License

This project is licensed under the **MIT License** — see [`LICENSE`](./LICENSE) for details.

---

 

If this project helps you, consider giving it a ⭐ and sharing feedback!

## 🙏 Thanks

Special thanks to [`srm-academia-api`](https://github.com/jackwaghan/srm-academia-api) for powering parts of this app's data layer.


<p align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:36BCF7,100:7F5AF0&height=120&section=footer" alt="wave" />
</p>


