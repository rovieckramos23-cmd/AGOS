import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:share_plus/share_plus.dart';
import '../models/models.dart';
import '../services/demo_store.dart';
import '../widgets/common.dart';
class BookingsScreen extends StatefulWidget {
  final DemoStore store;
  final ValueChanged<int> go;
  const BookingsScreen({super.key, required this.store, required this.go});
  @override State<BookingsScreen> createState() => _BookingsScreenState();
}
class _BookingsScreenState extends State<BookingsScreen> {
  bool history = false;
  DateTime updated = DateTime.now();
  Future<void> cancel(Booking b) async {
    var reason = '';
    final yes = await showDialog<bool>(context:context,builder:(c)=>AlertDialog(title:const Text('Cancel reservation?'), content:SingleChildScrollView(child:Column(mainAxisSize:MainAxisSize.min,children:[const Text('Your demo QR ticket will be revoked and your reserved capacity released. This action cannot be undone.'),const SizedBox(height:12),TextField(maxLength:200,onChanged:(v)=>reason=v,decoration:const InputDecoration(labelText:'Reason (optional)'))])),actions:[TextButton(onPressed:()=>Navigator.pop(c,false),child:const Text('Keep Reservation')),FilledButton(onPressed:()=>Navigator.pop(c,true),child:const Text('Cancel Reservation'))]));
    if(yes!=true || !mounted)return;
    try {await widget.store.cancel(b,reason);if(mounted)message(context,'Demo reservation cancelled.');}catch(e){if(mounted)message(context,'Unable to cancel: $e');}
  }
  Future<void> openTicket(Booking b) async { await Navigator.of(context).push<void>(MaterialPageRoute(builder:(_)=>TicketScreen(booking:b))); }
  @override Widget build(BuildContext context) {
    final bookings = widget.store.bookings.where((b)=>history ? !b.upcoming : b.upcoming).toList();
    return PageBody(onRefresh:()async=>setState(()=>updated=DateTime.now()),children:[
      SegmentedButton<bool>(segments:const [ButtonSegment(value:false,label:Text('Upcoming')),ButtonSegment(value:true,label:Text('Past trips'))],selected:{history},onSelectionChanged:(s)=>setState(()=>history=s.first)),const SizedBox(height:14),
      SectionTitle(history?'Past trips':'Upcoming reservations',subtitle:'${bookings.length} bookings',trailing:IconButton(tooltip:'Refresh bookings',onPressed:()=>setState(()=>updated=DateTime.now()),icon:const Icon(Icons.refresh))),const SizedBox(height:10),
      if(bookings.isEmpty) EmptyPanel(icon:Icons.confirmation_number_outlined,title:history?'No past trips':'No upcoming bookings',description:'Your reservations will appear here.',action:FilledButton(onPressed:()=>widget.go(1),child:const Text('View Schedules'))),
      for(final b in bookings) Padding(padding:const EdgeInsets.only(bottom:16),child:Panel(child:Column(crossAxisAlignment:CrossAxisAlignment.stretch,children:[
        Row(children:[Expanded(child:Text(b.upcoming?'Reservation confirmed':b.displayStatus,style:TextStyle(fontWeight:FontWeight.bold,color:b.upcoming?green:muted))),if(b.upcoming)PopupMenuButton<String>(onSelected:(v){if(v=='view')openTicket(b);if(v=='cancel')cancel(b);},itemBuilder:(_)=>const [PopupMenuItem(value:'view',child:Text('View E-Ticket')),PopupMenuItem(value:'cancel',child:Text('Cancel Reservation'))])]),
        const Divider(),TicketContent(booking:b),if(b.upcoming)...[const SizedBox(height:10),FilledButton.icon(onPressed:()=>openTicket(b),icon:const Icon(Icons.qr_code),label:const Text('View / Save Ticket')),TextButton(onPressed:()=>cancel(b),child:const Text('Cancel Reservation'))] else if(b.reason.isNotEmpty) Text('Cancellation reason: ${b.reason}')]))),
      Text('Last refreshed: ${TimeOfDay.fromDateTime(updated).format(context)}',textAlign:TextAlign.center,style:const TextStyle(fontSize:12,color:muted))]);
  }
}
class TicketContent extends StatelessWidget {
  final Booking booking;
  const TicketContent({super.key,required this.booking});
  @override Widget build(BuildContext context) {
    final b=booking,t=b.trip;
    return Column(crossAxisAlignment:CrossAxisAlignment.stretch,children:[
      Row(children:[const Icon(Icons.directions_boat,color:teal,size:30),const SizedBox(width:10),Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text(t.ferry,style:const TextStyle(fontSize:20,fontWeight:FontWeight.bold,color:navy)),const Text('BOARDING TICKET · DEMO',style:TextStyle(fontSize:11,color:muted))])),StatusPill(b.displayStatus,b.upcoming?green:muted)]),const SizedBox(height:16),Text('${dateLabel(t.date)} · ${t.code}',style:const TextStyle(fontWeight:FontWeight.w600)),const Divider(height:24),
      _stop(Icons.location_on_outlined,t.origin,'Boarding terminal',t.departure),const SizedBox(height:13),_stop(Icons.flag_outlined,t.destination,'Arrival terminal',t.arrival),const Divider(height:24),
      Row(children:[Expanded(child:_field('PASSENGER',b.passenger)),Expanded(child:_field('Number of Seat/s','1'))]),const SizedBox(height:16),
      if(b.upcoming)...[Center(child:QrImageView(data:'AGOS-DEMO-NOT-VALID:${b.id}',size:150,backgroundColor:Colors.white)),const SizedBox(height:8),const Text('DEMO QR · NOT VALID FOR BOARDING',textAlign:TextAlign.center,style:TextStyle(color:red,fontSize:11,fontWeight:FontWeight.bold))]else const Text('QR ticket unavailable',textAlign:TextAlign.center,style:TextStyle(color:muted)),
      const SizedBox(height:8),Text(b.id,textAlign:TextAlign.center,style:const TextStyle(fontSize:11,color:muted)),const Divider(height:24),_field('Check-in deadline',checkInDeadline(t.departure)),const SizedBox(height:6),const Text('Illustrative ticket only. Not accepted by ferry personnel.',style:TextStyle(fontSize:11,color:muted))]);
  }
  Widget _field(String label,String value)=>Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text(label,style:const TextStyle(color:muted,fontSize:11)),Text(value,style:const TextStyle(fontWeight:FontWeight.w600))]);
  Widget _stop(IconData icon,String name,String subtitle,String time)=>Row(children:[Icon(icon,color:teal),const SizedBox(width:10),Expanded(child:_field(subtitle,name)),Text(time,style:const TextStyle(fontWeight:FontWeight.bold))]);
}
class TicketScreen extends StatefulWidget {
  final Booking booking;
  const TicketScreen({super.key,required this.booking});
  @override State<TicketScreen> createState()=>_TicketScreenState();
}
class _TicketScreenState extends State<TicketScreen>{
  final captureKey=GlobalKey();
  bool busy=false;
  Future<void> share()async{
    if(busy)return;
    setState(()=>busy=true);
    try{
      final boundary=captureKey.currentContext!.findRenderObject() as RenderRepaintBoundary;
      final image=await boundary.toImage(pixelRatio:2);
      final data=await image.toByteData(format:ui.ImageByteFormat.png);
      image.dispose();
      if(data==null)throw StateError('Could not create ticket image.');
      await Share.shareXFiles([XFile.fromData(data.buffer.asUint8List(data.offsetInBytes,data.lengthInBytes),mimeType:'image/png')],fileNameOverrides:['${widget.booking.id}.png'],text:'AGOS sample ticket — not valid for boarding.');
    }catch(e){if(mounted)message(context,'Unable to share ticket: $e');}finally{if(mounted)setState(()=>busy=false);}
  }
  @override Widget build(BuildContext context)=>Scaffold(appBar:AppBar(title:const Text('E-Ticket')),body:PageBody(children:[RepaintBoundary(key:captureKey,child:Panel(child:TicketContent(booking:widget.booking))),const SizedBox(height:16),FilledButton.icon(onPressed:busy?null:share,icon:const Icon(Icons.share),label:Text(busy?'Preparing ticket…':'Save / Share Ticket'))]));
}
