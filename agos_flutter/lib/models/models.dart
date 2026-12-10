class Station {
  final String name;
  const Station(this.name);
}

class Trip {
  final String id, origin, destination, ferry, code, departure, arrival;
  final int seats;
  final DateTime date;
  const Trip({required this.id, required this.origin, required this.destination,
    required this.ferry, required this.code, required this.departure,
    required this.arrival, required this.seats, required this.date});
  Map<String, dynamic> toJson() => {'id': id, 'origin': origin,
    'destination': destination, 'ferry': ferry, 'code': code,
    'departure': departure, 'arrival': arrival, 'seats': seats,
    'date': date.toIso8601String()};
  factory Trip.fromJson(Map<String, dynamic> j) => Trip(id: j['id'] as String,
    origin: j['origin'] as String, destination: j['destination'] as String,
    ferry: j['ferry'] as String, code: j['code'] as String,
    departure: j['departure'] as String, arrival: j['arrival'] as String,
    seats: j['seats'] as int, date: DateTime.parse(j['date'] as String));
}

class Booking {
  final String id, passenger, status, reason;
  final Trip trip;
  const Booking({required this.id, required this.passenger, required this.trip,
    this.status = 'Confirmed', this.reason = ''});
  bool get upcoming => status == 'Confirmed' &&
    !trip.date.isBefore(DateTime(DateTime.now().year, DateTime.now().month, DateTime.now().day));
  String get displayStatus => status == 'Confirmed' && !upcoming ? 'Expired' : status;
  Booking cancel(String why) => Booking(id: id, passenger: passenger, trip: trip,
    status: 'Cancelled', reason: why);
  Map<String, dynamic> toJson() => {'id': id, 'passenger': passenger,
    'trip': trip.toJson(), 'status': status, 'reason': reason};
  factory Booking.fromJson(Map<String, dynamic> j) => Booking(id: j['id'] as String,
    passenger: j['passenger'] as String,
    trip: Trip.fromJson(Map<String, dynamic>.from(j['trip'] as Map)),
    status: j['status'] as String, reason: j['reason'] as String? ?? '');
}

class Advisory {
  final String title, message, category, priority;
  const Advisory(this.title, this.message, this.category, this.priority);
}

class FerryPosition {
  final String name, origin, destination, eta, speed;
  final double latitude, longitude;
  const FerryPosition(this.name, this.origin, this.destination, this.eta,
    this.speed, this.latitude, this.longitude);
}

String dateKey(DateTime d) => '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
String dateLabel(DateTime d) {
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  return '${months[d.month - 1]} ${d.day}, ${d.year}';
}
int departureMinutes(String departure) {
  final parts = departure.split(RegExp(r'[: ]'));
  final h = int.parse(parts[0]) % 12 + (parts[2] == 'PM' ? 12 : 0);
  return h * 60 + int.parse(parts[1]);
}
String checkInDeadline(String departure) {
  final mins = (departureMinutes(departure) - 30 + 1440) % 1440;
  final h = mins ~/ 60;
  return '${h % 12 == 0 ? 12 : h % 12}:${(mins % 60).toString().padLeft(2,'0')} ${h < 12 ? 'AM' : 'PM'}';
}
