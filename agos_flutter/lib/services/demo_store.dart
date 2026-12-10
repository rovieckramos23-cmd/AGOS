import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/models.dart';

/// Local-only implementation. No official ferry data or authentication.
/// Replace with authenticated Supabase queries/RPCs after obtaining the web JS/schema.
class DemoStore extends ChangeNotifier {
  final SharedPreferences prefs;
  DemoStore(this.prefs) {
    name = prefs.getString('demo_name') ?? 'Passenger';
    signedIn = prefs.getBool('demo_signed_in') ?? true;
    try {
      final raw = jsonDecode(prefs.getString('demo_bookings') ?? '[]') as List;
      bookings.addAll(raw.map((e) => Booking.fromJson(Map<String, dynamic>.from(e as Map))));
    } catch (_) { /* Ignore unreadable legacy demo records. */ }
  }
  late String name;
  late bool signedIn;
  bool get notifications => prefs.getBool('demo_notifications') ?? true;
  final List<Booking> bookings = [];
  static const stations = ['Escolta', 'PUP', 'Guadalupe', 'Pinagbuhatan'];
  static const advisories = [
    Advisory('Sample boarding reminder', 'For this demonstration, arrive 30 minutes before departure.', 'General', 'Important'),
    Advisory('Sample service delay', 'This is a fictional delay used to test the announcement interface.', 'Delay', 'Urgent'),
    Advisory('Sample timetable update', 'Example only: select stations to explore the reservation flow.', 'Schedule Update', 'Important'),
    Advisory('Sample safety advisory', 'Follow crew instructions during boarding. This is test content.', 'Service Advisory', 'General'),
    Advisory('Sample cancellation', 'A fictional cancellation for testing category filters.', 'Cancellation', 'Urgent'),
  ];
  static const ferries = [
    FerryPosition('Demo Ferry A', 'Escolta', 'Guadalupe', '15 min (sample)', '8 km/h (sample)', 14.5911, 120.9850),
    FerryPosition('Demo Ferry B', 'Guadalupe', 'PUP', '25 min (sample)', '10 km/h (sample)', 14.5695, 121.0410),
  ];
  DateTime get today { final d = DateTime.now(); return DateTime(d.year,d.month,d.day); }
  List<Booking> get upcoming => bookings.where((b) => b.upcoming).toList();
  List<Trip> trips(String origin, String destination) {
    if (origin == destination || !stations.contains(origin) || !stations.contains(destination)) return [];
    final date = today;
    const departures = ['8:00 AM','10:00 AM','2:00 PM','4:00 PM'];
    const arrivals = ['9:00 AM','11:00 AM','3:00 PM','5:00 PM'];
    const counts = [12, 4, 0, 8];
    // One fictional departure can serve multiple station pairs. Capacity is
    // shared by all demo reservations for that direction/departure.
    final direction = stations.indexOf(origin) < stations.indexOf(destination) ? 'east' : 'west';
    return List.generate(departures.length, (i) {
      final id = '${dateKey(date)}-$direction-$i';
      final used = upcoming.where((b) => b.trip.id == id).length;
      return Trip(id: id, origin: origin, destination: destination,
        ferry: 'Demo Ferry ${i.isEven ? 'A' : 'B'}', code: 'DEMO-${i+1}',
        departure: departures[i], arrival: arrivals[i], seats: counts[i] - used, date: date);
    });
  }
  bool hasBooking(Trip t) => upcoming.any((b) => b.trip.id == t.id);
  Future<void> _persist() async {
    await prefs.setString('demo_bookings', jsonEncode(bookings.map((b) => b.toJson()).toList()));
    notifyListeners();
  }
  Future<Booking> reserve(Trip trip) async {
    if (!signedIn) throw StateError('Enter demo mode first.');
    final matches = trips(trip.origin, trip.destination).where((t) => t.id == trip.id);
    final current = matches.isEmpty ? null : matches.first;
    if (current == null || current.seats <= 0 || hasBooking(trip)) {
      throw StateError('This departure is unavailable or already reserved.');
    }
    final booking = Booking(id: 'DEMO-${DateTime.now().microsecondsSinceEpoch}', passenger: name, trip: current);
    bookings.insert(0, booking);
    await _persist();
    return booking;
  }
  Future<void> cancel(Booking booking, String reason) async {
    final i = bookings.indexWhere((b) => b.id == booking.id && b.upcoming);
    if (i < 0) throw StateError('Reservation is no longer active.');
    bookings[i] = bookings[i].cancel(reason);
    await _persist();
  }
  Future<void> enter() async { signedIn = true; await prefs.setBool('demo_signed_in', true); notifyListeners(); }
  Future<void> logout() async { signedIn = false; await prefs.setBool('demo_signed_in', false); notifyListeners(); }
  Future<void> rename(String value) async { name = value.trim().isEmpty ? 'Passenger' : value.trim(); await prefs.setString('demo_name', name); notifyListeners(); }
  Future<void> setNotifications(bool value) async { await prefs.setBool('demo_notifications', value); notifyListeners(); }
}
