import 'package:flutter/material.dart';
import '../models/models.dart';
import '../services/demo_store.dart';
import '../widgets/common.dart';
class SchedulesScreen extends StatefulWidget {
  final DemoStore store;
  final ValueChanged<int> go;
  const SchedulesScreen({super.key, required this.store, required this.go});
  @override State<SchedulesScreen> createState() => _SchedulesScreenState();
}
class _SchedulesScreenState extends State<SchedulesScreen> {
  String? origin, destination, selected;
  bool editing = true, searched = false, busy = false;
  List<Trip> get trips => searched && origin != null && destination != null ? widget.store.trips(origin!, destination!) : [];
  Trip? get chosen { for(final t in trips) {if(t.id == selected && t.seats > 0 && !widget.store.hasBooking(t)) return t;} return null; }
  void resetSearch() {searched = false; selected = null;}
  Future<void> reserve() async {
    final t = chosen;
    if(t == null || busy) return;
    final yes = await showDialog<bool>(context: context, builder: (c) => AlertDialog(title: const Text('Confirm demo reservation'), content: Text('${t.origin} → ${t.destination}\n${dateLabel(t.date)} · ${t.departure}\n1 passenger\n\nThis is not a real ferry reservation.'), actions: [TextButton(onPressed: () => Navigator.pop(c,false), child: const Text('Back')), FilledButton(onPressed: () => Navigator.pop(c,true), child: const Text('Reserve'))]));
    if(yes != true || !mounted) return;
    setState(() => busy = true);
    try {await widget.store.reserve(t); if(!mounted) return; setState(() => selected = null); message(context, 'Demo reservation confirmed.'); widget.go(3);}
    catch(e) {if(mounted) message(context, 'Unable to reserve: $e');}
    finally {if(mounted) setState(() => busy = false);}
  }
  @override Widget build(BuildContext context) {
    final items = trips;
    return PageBody(onRefresh: () async {setState(() {});}, children: [
      Panel(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [SectionTitle(searched ? '$origin → $destination' : 'Select your stations', trailing: TextButton(onPressed: () => setState(() => editing = true), child: const Text('Edit'))), Text('${dateLabel(widget.store.today)} · 1 passenger', style: const TextStyle(color: muted)), const SizedBox(height: 8), TextButton.icon(onPressed: () => infoDialog(context, 'Schedule Information', 'Select boarding and destination stations to view today’s sample trips.\n\nAvailable: more than 5 slots. Limited: 1–5 slots. Full: 0 slots.\n\nCurrent day only; one reservation per account per trip. Check in 30 minutes before departure. Unscanned reservations are released at cutoff. Authorized personnel may delay or cancel trips.\n\nDemo departures use an illustrative 7:00 AM clock so the flow can be tested any time.'), icon: const Icon(Icons.help_outline), label: const Text('Schedule information'))])),
      if(editing) ...[const SizedBox(height: 14), Panel(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [const SectionTitle('Plan Your Trip'), const SizedBox(height: 16), DropdownButtonFormField<String>(value: origin, isExpanded: true, decoration: const InputDecoration(labelText: 'Boarding Station', prefixIcon: Icon(Icons.location_on_outlined)), items: DemoStore.stations.map((s) => DropdownMenuItem(value:s, child:Text(s))).toList(), onChanged: (v) => setState(() {origin = v; if(destination == v) destination = null; resetSearch();})), const SizedBox(height: 12), DropdownButtonFormField<String>(key: ValueKey(origin), value: destination, isExpanded: true, decoration: const InputDecoration(labelText: 'Destination Station', prefixIcon: Icon(Icons.flag_outlined)), items: DemoStore.stations.where((s) => s != origin).map((s) => DropdownMenuItem(value:s, child:Text(s))).toList(), onChanged: (v) => setState(() {destination=v; resetSearch();})), const SizedBox(height: 12), Text(origin != null && destination != null ? 'Route: $origin → $destination' : 'Select your stations.', style: const TextStyle(color: muted)), const SizedBox(height: 12), SizedBox(width: double.infinity, child: FilledButton.icon(onPressed: origin == null || destination == null ? null : () => setState(() {searched = true; editing = false; selected = null;}), icon: const Icon(Icons.search), label: const Text('Find Schedules')))]))],
      const SizedBox(height: 18), const Wrap(spacing: 8, runSpacing: 6, children: [StatusPill('Limited',amber), StatusPill('Available',green), StatusPill('Full',red)]), const SizedBox(height: 12), SectionTitle('Available Trips', subtitle: searched ? '${items.length} sample departures' : 'Choose stations to search', trailing: IconButton(tooltip: 'Refresh schedules', onPressed: () => setState(() {}), icon: const Icon(Icons.refresh))), const SizedBox(height: 10),
      if(items.isEmpty) const EmptyPanel(icon: Icons.calendar_today_outlined, title: 'No available trips', description: 'Select your boarding and destination stations to find sample trips.'),
      for(final t in items) Padding(padding: const EdgeInsets.only(bottom: 10), child: Panel(child: InkWell(onTap: t.seats <= 0 || widget.store.hasBooking(t) ? null : () => setState(() => selected = t.id), child: Row(children: [Radio<String>(value:t.id, groupValue:selected, onChanged: t.seats <= 0 || widget.store.hasBooking(t) ? null : (v) => setState(() => selected = v)), Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(t.departure, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: navy)), Text('Arrival ${t.arrival}'), Text('${t.ferry} · ${t.code}', style: const TextStyle(color: muted,fontSize: 12))])), Column(crossAxisAlignment: CrossAxisAlignment.end, children: [StatusPill(widget.store.hasBooking(t) ? 'Reserved' : t.seats == 0 ? 'Full' : t.seats <= 5 ? 'Limited' : 'Available', t.seats == 0 ? red : t.seats <= 5 ? amber : green), const SizedBox(height: 6), Text('${t.seats} slots')])])))),
      const SizedBox(height: 12), Panel(child: ExpansionTile(tilePadding: EdgeInsets.zero, title: const Text('Official Ferry Timetable'), leading: const Icon(Icons.calendar_month), children: const [Text('Official timetables are not connected. Demo times are not published ferry schedules. Official schedules depend on deployment and service availability.')])), const SizedBox(height: 12),
      const Panel(color: Color(0xFFE8F6F4), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [SectionTitle('Boarding Reminder'), SizedBox(height: 6), Text('Please check in at least 30 minutes before departure. Unscanned reservations will be released at the check-in cutoff.')])), const SizedBox(height: 16), FilledButton(onPressed: chosen == null || busy ? null : reserve, child: Text(busy ? 'Reserving...' : 'Continue'))]);
  }
}
