import 'package:flutter/material.dart';

const teal = Color(0xFF087E80);
const navy = Color(0xFF153C4C);
const muted = Color(0xFF546A75);
const bg = Color(0xFFF3F7F8);
const green = Color(0xFF217849);
const amber = Color(0xFF976008);
const red = Color(0xFFB43A3A);

class Panel extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry padding;
  final Color color;
  const Panel({super.key, required this.child, this.padding = const EdgeInsets.all(16), this.color = Colors.white});
  @override Widget build(BuildContext context) => Container(
    padding: padding, decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(20),
      border: Border.all(color: const Color(0xFFE0E9EA))), child: child);
}
class PageBody extends StatelessWidget {
  final List<Widget> children;
  final Future<void> Function()? onRefresh;
  const PageBody({super.key, required this.children, this.onRefresh});
  @override Widget build(BuildContext context) {
    final list = ListView(physics: const AlwaysScrollableScrollPhysics(), padding: const EdgeInsets.fromLTRB(18, 14, 18, 28),
      children: [const DemoBanner(), const SizedBox(height: 16), ...children]);
    return onRefresh == null ? list : RefreshIndicator(onRefresh: onRefresh!, child: list);
  }
}
class DemoBanner extends StatelessWidget {
  const DemoBanner({super.key});
  @override Widget build(BuildContext context) => const Panel(color: Color(0xFFFFF5DB), padding: EdgeInsets.all(12), child: Row(children: [
    Icon(Icons.science_outlined, color: amber, size: 20), SizedBox(width: 9),
    Expanded(child: Text('DEMO MODE · Test data only. Not an official ferry service.', style: TextStyle(color: amber, fontSize: 12, fontWeight: FontWeight.w600))) ]));
}
class SectionTitle extends StatelessWidget {
  final String title, subtitle;
  final Widget? trailing;
  const SectionTitle(this.title, {super.key, this.subtitle = '', this.trailing});
  @override Widget build(BuildContext context) => Row(children: [Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
    Text(title, style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w800, color: navy)),
    if (subtitle.isNotEmpty) Text(subtitle, style: const TextStyle(color: muted))])), if (trailing != null) trailing!]);
}
class StatusPill extends StatelessWidget {
  final String text;
  final Color color;
  const StatusPill(this.text, this.color, {super.key});
  @override Widget build(BuildContext context) => Container(padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5), decoration: BoxDecoration(color: color.withAlpha(23), borderRadius: BorderRadius.circular(20)), child: Text(text, style: TextStyle(color: color, fontSize: 12, fontWeight: FontWeight.w700)));
}
class EmptyPanel extends StatelessWidget {
  final IconData icon;
  final String title, description;
  final Widget? action;
  const EmptyPanel({super.key, required this.icon, required this.title, required this.description, this.action});
  @override Widget build(BuildContext context) => Panel(child: Padding(padding: const EdgeInsets.symmetric(vertical: 18), child: Column(children: [
    Icon(icon, size: 42, color: teal), const SizedBox(height: 10), Text(title, textAlign: TextAlign.center, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.bold, color: navy)), const SizedBox(height: 6), Text(description, textAlign: TextAlign.center, style: const TextStyle(color: muted)), if(action != null) ...[const SizedBox(height: 14), action!] ])));
}
void message(BuildContext context, String text) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
Future<void> infoDialog(BuildContext context, String title, String text) => showDialog<void>(context: context, builder: (c) => AlertDialog(title: Text(title), content: SingleChildScrollView(child: Text(text)), actions: [TextButton(onPressed: () => Navigator.pop(c), child: const Text('Understood'))]));
