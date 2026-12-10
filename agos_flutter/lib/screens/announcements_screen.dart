import 'package:flutter/material.dart';
import '../models/models.dart';
import '../services/demo_store.dart';
import '../widgets/common.dart';
class AnnouncementsScreen extends StatefulWidget {
  final DemoStore store;
  const AnnouncementsScreen({super.key, required this.store});
  @override State<AnnouncementsScreen> createState() => _AnnouncementsScreenState();
}
class _AnnouncementsScreenState extends State<AnnouncementsScreen> {
  bool development = true;
  String category = 'All';
  int limit = 3;
  @override Widget build(BuildContext context) {
    final List<Advisory> feed = development ? DemoStore.advisories : const [];
    final filtered = feed.where((a) => category == 'All' || a.category == category).toList();
    final stats = [('All Updates',feed.length,teal),('Urgent',feed.where((a) => a.priority == 'Urgent').length,red),('Important',feed.where((a) => a.priority == 'Important').length,amber)];
    return PageBody(onRefresh: () async => setState(() {}), children: [const SectionTitle('Service Updates', subtitle: 'Stay informed about schedule changes, delays and important advisories.'), const SizedBox(height: 16), Panel(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [const Text('Demo Access Enabled', style: TextStyle(fontWeight: FontWeight.bold)), const SizedBox(height: 10), SegmentedButton<bool>(segments: const [ButtonSegment(value:false,label:Text('Official')),ButtonSegment(value:true,label:Text('Development'))], selected:{development}, onSelectionChanged: (v) => setState(() {development=v.first;limit=3;})), const SizedBox(height: 8), Text(development ? 'Development feed: test data only, not official ferry advisories.' : 'Official feed is not connected.', style: const TextStyle(color: muted))])), const SizedBox(height: 14), Row(children: stats.map((s) => Expanded(child: Padding(padding: const EdgeInsets.symmetric(horizontal: 3), child: Panel(padding: const EdgeInsets.all(10), child: Column(children: [Text('${s.$2}', style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold,color:s.$3)), Text(s.$1,textAlign:TextAlign.center,style:const TextStyle(fontSize:11))]))))).toList()), const SizedBox(height: 20), const SectionTitle('Categories'), const SizedBox(height: 8), Wrap(spacing: 7, children: ['All','General','Delay','Cancellation','Schedule Update','Service Advisory'].map((c) => ChoiceChip(label: Text(c), selected: category==c, onSelected: (_) => setState(() {category=c;limit=3;}))).toList()), const SizedBox(height: 16), SectionTitle('Latest Announcements', subtitle: '${filtered.length} updates', trailing: IconButton(tooltip:'Refresh announcements', onPressed: () => setState(() {}),icon:const Icon(Icons.refresh))), const SizedBox(height: 10), if(filtered.isEmpty) EmptyPanel(icon:Icons.notifications_off_outlined,title:'No announcements available', description: development ? 'No matching sample announcements.' : 'Official data has not been connected.'), for(final a in filtered.take(limit)) Padding(padding:const EdgeInsets.only(bottom:10),child:Panel(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Wrap(spacing:8,runSpacing:6,children:[StatusPill(a.priority,a.priority=='Urgent'?red:a.priority=='Important'?amber:teal),StatusPill(a.category,muted)]),const SizedBox(height:10),Text(a.title,style:const TextStyle(fontSize:17,fontWeight:FontWeight.bold,color:navy)),const SizedBox(height:6),Text(a.message)]))), if(filtered.length>limit) OutlinedButton(onPressed:()=>setState(()=>limit+=3),child:const Text('Load More Announcements'))]);
  }
}
