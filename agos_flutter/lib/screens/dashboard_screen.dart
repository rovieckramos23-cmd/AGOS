import 'package:flutter/material.dart';
import '../models/models.dart';
import '../services/demo_store.dart';
import '../widgets/common.dart';
class DashboardScreen extends StatelessWidget {
  final DemoStore store;
  final ValueChanged<int> go;
  const DashboardScreen({super.key, required this.store, required this.go});
  @override Widget build(BuildContext context) {
    final next = [...store.upcoming]..sort((a,b) => departureMinutes(a.trip.departure).compareTo(departureMinutes(b.trip.departure)));
    final actions = [(Icons.navigation_outlined,'Track Ferry','See sample ferry location',5), (Icons.notifications_outlined,'Announcements','View ferry service updates',2), (Icons.calendar_month_outlined,'Schedules','Check seat availability',1), (Icons.confirmation_number_outlined,'My Booking','Your trips and tickets',3)];
    return PageBody(children: [
      Row(children: [Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(dateLabel(store.today), style: const TextStyle(color: muted)), const SizedBox(height: 5), Text('Welcome, ${store.name}', style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: navy))])), CircleAvatar(radius: 26, backgroundColor: const Color(0xFFD4EFEB), child: Text(store.name.characters.first.toUpperCase(), style: const TextStyle(fontSize: 22, color: teal, fontWeight: FontWeight.bold)))]),
      const SizedBox(height: 20), FilledButton(onPressed: () => go(1), child: const Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [Text('New Reservation'), Icon(Icons.add)])),
      const SizedBox(height: 18), Panel(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [const Text('YOUR NEXT TRIP', style: TextStyle(color: muted, letterSpacing: 1, fontWeight: FontWeight.bold)), const SizedBox(height: 18),
        if(next.isEmpty) const Center(child: Column(children: [Icon(Icons.confirmation_number_outlined, color: teal, size: 42), SizedBox(height: 12), Text('No upcoming reservation', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 17)), SizedBox(height: 6), Text('Your next ferry trip will appear here once you have a confirmed reservation.', textAlign: TextAlign.center, style: TextStyle(color: muted))]))
        else ...[const StatusPill('Confirmed · Demo',green), const SizedBox(height: 12), Text('${next.first.trip.origin} → ${next.first.trip.destination}', style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: navy)), Text('${dateLabel(next.first.trip.date)} · ${next.first.trip.departure}'), Align(alignment: Alignment.centerRight, child: TextButton.icon(onPressed: () => go(3), icon: const Icon(Icons.open_in_new), label: const Text('View ticket')))] ])),
      const SizedBox(height: 22), const SectionTitle('Passenger services'), const SizedBox(height: 12),
      LayoutBuilder(builder: (context, constraints) => GridView.count(shrinkWrap: true, physics: const NeverScrollableScrollPhysics(), crossAxisCount: constraints.maxWidth > 650 ? 4 : 2, crossAxisSpacing: 12, mainAxisSpacing: 12, childAspectRatio: constraints.maxWidth < 340 ? 0.9 : 1.1, children: actions.map((a) => Material(color: Colors.white, borderRadius: BorderRadius.circular(20), child: InkWell(borderRadius: BorderRadius.circular(20), onTap: () => go(a.$4), child: Padding(padding: const EdgeInsets.all(12), child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.center, children: [Icon(a.$1, color: teal, size: 26), const SizedBox(height: 8), Text(a.$2, style: const TextStyle(fontWeight: FontWeight.bold, color: navy)), Text(a.$3, style: const TextStyle(fontSize: 12, color: muted))]))))).toList())),
      const SizedBox(height: 18), OutlinedButton.icon(onPressed: () => store.logout(), icon: const Icon(Icons.logout), label: const Text('Log out'))]);
  }
}
