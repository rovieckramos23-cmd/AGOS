import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'services/demo_store.dart';
import 'widgets/common.dart';
import 'screens/dashboard_screen.dart';
import 'screens/schedules_screen.dart';
import 'screens/tracking_screen.dart';
import 'screens/announcements_screen.dart';
import 'screens/bookings_screen.dart';
import 'screens/account_screen.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final store = DemoStore(await SharedPreferences.getInstance());
  runApp(AgosApp(store: store));
}
class AgosApp extends StatelessWidget {
  final DemoStore store;
  const AgosApp({super.key, required this.store});
  @override Widget build(BuildContext context) => MaterialApp(
    title: 'AGOS', debugShowCheckedModeBanner: false,
    theme: ThemeData(useMaterial3: true, colorScheme: ColorScheme.fromSeed(seedColor: teal),
      scaffoldBackgroundColor: bg, appBarTheme: const AppBarTheme(backgroundColor: Colors.white, foregroundColor: navy, elevation: 0),
      inputDecorationTheme: InputDecorationTheme(filled: true, fillColor: bg, border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none)),
      filledButtonTheme: FilledButtonThemeData(style: FilledButton.styleFrom(backgroundColor: teal, foregroundColor: Colors.white, minimumSize: const Size(0, 50), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)))),
      navigationBarTheme: const NavigationBarThemeData(backgroundColor: Colors.white, indicatorColor: Color(0xFFD4EFEB))),
    home: PassengerShell(store: store));
}
class PassengerShell extends StatefulWidget {
  final DemoStore store;
  const PassengerShell({super.key, required this.store});
  @override State<PassengerShell> createState() => _PassengerShellState();
}
class _PassengerShellState extends State<PassengerShell> {
  int index = 0;
  void go(int i) => setState(() => index = i);
  @override Widget build(BuildContext context) => ListenableBuilder(listenable: widget.store, builder: (context, _) {
    final s = widget.store;
    if (!s.signedIn) return Scaffold(body: SafeArea(child: Center(child: SingleChildScrollView(padding: const EdgeInsets.all(26), child: Column(mainAxisSize: MainAxisSize.min, children: [
      const Icon(Icons.directions_boat_rounded, size: 80, color: teal), const Text('AGOS', style: TextStyle(fontSize: 42, fontWeight: FontWeight.w900, color: navy)), const Text('Pasig River Ferry Service'), const SizedBox(height: 24), const DemoBanner(), const SizedBox(height: 24), FilledButton(onPressed: () async {await s.enter(); if(mounted) go(0);}, child: const Text('Enter demo passenger portal'))])))));
    final titles = ['Dashboard','Schedules & Availability','Announcements','My Bookings','Account','Live Tracking'];
    final subtitles = ['Pasig River Ferry Service','Choose your departure','Pasig River Ferry Service','Your ticket to the river','Passenger portal','Pasig River Ferry Service'];
    final screens = <Widget>[
      DashboardScreen(store: s, go: go), SchedulesScreen(store: s, go: go),
      AnnouncementsScreen(store: s), BookingsScreen(store: s, go: go), AccountScreen(store: s, go: go), index == 5 ? TrackingScreen(store: s, go: go) : const SizedBox.shrink(),
    ];
    return Scaffold(appBar: AppBar(leading: index == 0 ? const Padding(padding: EdgeInsets.all(8), child: CircleAvatar(backgroundColor: teal, child: Icon(Icons.directions_boat, color: Colors.white))) : IconButton(tooltip: 'Back to home', onPressed: () => go(0), icon: const Icon(Icons.arrow_back)),
      title: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(titles[index], style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800)), Text(subtitles[index], style: const TextStyle(fontSize: 11, color: muted))]),
      actions: [if(index == 0 || index == 4) IconButton(tooltip: 'Announcements', onPressed: () => go(2), icon: const Icon(Icons.notifications_none))]),
      body: SafeArea(top: false, bottom: false, child: IndexedStack(index: index, children: screens)),
      bottomNavigationBar: NavigationBar(height: 69, selectedIndex: index == 5 ? 0 : index, onDestinationSelected: go,
        labelBehavior: NavigationDestinationLabelBehavior.alwaysShow, destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: 'Home'),
          NavigationDestination(icon: Icon(Icons.calendar_month_outlined), label: 'Schedules'),
          NavigationDestination(icon: Icon(Icons.notifications_outlined), label: 'Updates'),
          NavigationDestination(icon: Icon(Icons.confirmation_number_outlined), label: 'Bookings'),
          NavigationDestination(icon: Icon(Icons.person_outline), label: 'Account'),
        ]));
  });
}
