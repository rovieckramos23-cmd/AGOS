# AGOS – Flutter Android passenger portal

Native Flutter/Dart recreation of the six supplied AGOS HTML pages. No WebView or HTML rendering is used. The Flutter source is included; Android Gradle files are generated locally using your installed Flutter SDK (the SDK was unavailable in the conversion environment). No APK or executed Flutter test result is included.

## Run on Windows (PowerShell)

1. Extract the ZIP. Open `agos_flutter` in VS Code and open its terminal.
2. Ensure Flutter and Android Studio are installed and configured (`flutter doctor`).
3. Generate the Android platform and install dependencies:

```powershell
powershell -ExecutionPolicy Bypass -File .\setup_android.ps1
```

4. Connect an Android phone with USB debugging enabled, or start an emulator.

```powershell
flutter devices
flutter analyze
flutter test
flutter run
```

To build an APK locally:

```powershell
flutter build apk --release
```

Expected output: `build/app/outputs/flutter-apk/app-release.apk`.
Linux/macOS: `bash setup_android.sh`, then the same Flutter commands.
The setup script generates a temporary Android scaffold and copies only the `android` directory so it does not overwrite your Dart files. It also adds internet permission for map tiles. If Android exists already, verify its manifest includes internet permission.

## Included screens

- `dashboard_screen.dart`: greeting, date, next reservation, quick actions, logout.
- `schedules_screen.dart`: same-day station selection, departure search, limited/available/full indicators, one passenger, booking confirmation, boarding reminder, help, timetable placeholder.
- `tracking_screen.dart`: pan/zoom OpenStreetMap basemap, ferry selector, sample markers, sample ETA/speed, origin/destination, GPS status and last-refresh time. Internet required for map tiles; no live GPS.
- `announcements_screen.dart`: categories, priority counts, development feed, official-feed empty state, load more and refresh.
- `bookings_screen.dart`: upcoming/history, demo QR ticket, PNG share/save via Android share sheet, cancellation with optional reason.
- `account_screen.dart`: local demo name, booking statistics, notification preference, help/about and logout.

Five bottom navigation destinations match the mobile HTML structure; Tracking is accessible through Home. The colors, typography and ship icon are provisional because the actual CSS and logo were not supplied. Extra pages (login, personal information, confirmation pages) were not supplied; the included demo access and name editor are approximations, not recovered original screens.

## Demo limitations and integration

`lib/services/demo_store.dart` is the local data layer using SharedPreferences. No real account authentication, backend data, official timetable, GPS signal, notification delivery, server validation or actual QR credential is included. Demo bookings are stored on the device; local sign-out only exits the demo. Demo timetable uses fictional departures and a fixed illustrative morning clock so the reservation flow works at any time of day; past dates are displayed in history. No real check-in, automatic cutoff release or trip completion is implemented. Demo markers are fictional static coordinates, not actual ferry positions. The real official announcement feed is intentionally empty.

The supplied HTML references files that were not included:
- `css/global.css`, `css/passenger.css`, `css/schedules.css`, `css/tracking.css`, `css/announcements.css`, `css/bookings.css`, `css/account.css`
- `js/supabase.js`, `js/auth-guard.js`, `js/logout.js`, `js/dashboard.js`, `js/schedules.js`, `js/tracking.js`, `js/announcements.js`, `js/bookings.js`, `js/account.js`
- `assets/logos/agos-logo.png`, `personal-info.html`, and any other linked login/booking pages.

To connect the existing Supabase backend, obtain these JS files and the database schema (including RLS policies, views, RPCs, and auth flow). Replace demo methods with authenticated `supabase_flutter` queries, reservations/cancellations through server-side atomic RPCs, server-generated ticket QR credentials, published timetable queries, realtime ferry positions, and official announcement queries. Enforce passenger ownership, capacity, check-in cutoff, and duplicate constraints on the backend; never ship service-role credentials in the app. Add an actual login screen using existing authentication. Reuse the same backend as the web app rather than creating unrelated tables. Use an appropriate production map tile provider for deployment.

## Tests

`test/demo_store_test.dart` contains tests for booking, duplicate prevention, cancellation, capacity release, local persistence and cutoff formatting. These were authored but not executed because Flutter/Dart are not installed in the conversion environment. Run `flutter analyze` and `flutter test` locally before deploying.
