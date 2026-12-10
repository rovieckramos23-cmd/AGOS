import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import '../models/models.dart';
import '../services/demo_store.dart';
import '../widgets/common.dart';
class TrackingScreen extends StatefulWidget {
  final DemoStore store;
  final ValueChanged<int> go;
  const TrackingScreen({super.key,required this.store,required this.go});
  @override State<TrackingScreen> createState()=>_TrackingScreenState();
}
class _TrackingScreenState extends State<TrackingScreen>{
  final controller=MapController();
  static const initial=LatLng(14.582,121.011);
  FerryPosition? selected;
  DateTime? updated;
  bool mapReady=false;
  @override void dispose(){controller.dispose();super.dispose();}
  void locate(){if(selected!=null && mapReady)controller.move(LatLng(selected!.latitude,selected!.longitude),14);}
  void refresh(){setState(()=>updated=selected==null?null:DateTime.now());message(context,'Sample data refreshed. No live GPS source connected.');}
  @override Widget build(BuildContext context){
    final f=selected;
    return PageBody(onRefresh:()async=>refresh(),children:[Panel(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[const SectionTitle('Select Ferry',trailing:null),const SizedBox(height:10),DropdownButtonFormField<FerryPosition>(value:f,isExpanded:true,decoration:const InputDecoration(prefixIcon:Icon(Icons.directions_boat_outlined),hintText:'No active ferry selected'),items:DemoStore.ferries.map((p)=>DropdownMenuItem(value:p,child:Text(p.name))).toList(),onChanged:(v){setState((){selected=v;updated=DateTime.now();});locate();})])),const SizedBox(height:14),
      ClipRRect(borderRadius:BorderRadius.circular(20),child:SizedBox(height:290,child:Stack(children:[FlutterMap(mapController:controller,options:MapOptions(initialCenter:initial,initialZoom:12,onMapReady:(){mapReady=true;}),children:[TileLayer(urlTemplate:'https://tile.openstreetmap.org/{z}/{x}/{y}.png',userAgentPackageName:'com.agos.agos'),MarkerLayer(markers:[if(f!=null)Marker(point:LatLng(f.latitude,f.longitude),width:46,height:46,child:const CircleAvatar(backgroundColor:teal,child:Icon(Icons.directions_boat,color:Colors.white)))])]),Positioned(left:10,top:10,child:Container(padding:const EdgeInsets.all(8),decoration:BoxDecoration(color:Colors.white,borderRadius:BorderRadius.circular(10)),child:const Text('PASIG RIVER · DEMO POSITION',style:TextStyle(fontSize:10,fontWeight:FontWeight.bold,color:navy)))),Positioned(right:10,bottom:26,child:Column(children:[FloatingActionButton.small(heroTag:'locate',tooltip:'Locate ferry',onPressed:f==null?null:locate,child:const Icon(Icons.my_location)),const SizedBox(height:6),FloatingActionButton.small(heroTag:'reset',tooltip:'Reset map',onPressed:(){if(mapReady)controller.move(initial,12);},child:const Icon(Icons.refresh))])),Positioned(left:4,bottom:3,child:Container(color:Colors.white70,padding:const EdgeInsets.all(3),child:const Text('© OpenStreetMap contributors',style:TextStyle(fontSize:10))))]))),const SizedBox(height:8),const Text('Map tiles require internet. Markers are fictional test positions.',style:TextStyle(fontSize:12,color:muted)),const SizedBox(height:14),
      Panel(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Row(children:[Expanded(child:SectionTitle(f?.name??'No Ferry Selected',subtitle:f==null?'Select a sample ferry to begin tracking.':'Illustrative vessel information')),StatusPill(f==null?'Unavailable':'Demo',f==null?muted:amber)]),const Divider(height:24),Row(children:[Expanded(child:metric('ETA',f?.eta??'Unavailable',Icons.schedule)),Expanded(child:metric('SPEED',f?.speed??'—',Icons.speed))]),const Divider(height:24),Row(children:[Expanded(child:metric('ORIGIN',f?.origin??'—',Icons.location_on_outlined)),Expanded(child:metric('DESTINATION',f?.destination??'—',Icons.flag_outlined))])])),const SizedBox(height:14),Panel(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Row(children:[const Icon(Icons.satellite_alt_outlined,color:teal),const SizedBox(width:8),const Expanded(child:Text('GPS Signal',style:TextStyle(fontWeight:FontWeight.bold))),StatusPill(f==null?'Standby':'Simulated',amber),IconButton(tooltip:'Refresh sample location',onPressed:refresh,icon:const Icon(Icons.refresh))]),Text('Last refreshed: ${updated==null?'—':TimeOfDay.fromDateTime(updated!).format(context)}',style:const TextStyle(color:muted)),const Text('No actual GPS fix received.',style:TextStyle(color:muted,fontSize:12))])),const SizedBox(height:14),const Panel(color:Color(0xFFE8F6F4),child:Text('Ferry locations and arrival times may change depending on river conditions and GPS availability.')),const SizedBox(height:14),FilledButton.icon(onPressed:()=>widget.go(3),icon:const Icon(Icons.confirmation_number_outlined),label:const Text('View My Boarding Ticket'))]);
  }
  Widget metric(String label,String value,IconData icon)=>Row(crossAxisAlignment:CrossAxisAlignment.start,children:[Icon(icon,size:19,color:teal),const SizedBox(width:7),Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text(label,style:const TextStyle(fontSize:11,color:muted)),Text(value,style:const TextStyle(fontWeight:FontWeight.bold,color:navy))]))]);
}
