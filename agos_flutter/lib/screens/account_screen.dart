import 'package:flutter/material.dart';
import '../services/demo_store.dart';
import '../widgets/common.dart';
class AccountScreen extends StatelessWidget{
  final DemoStore store;
  final ValueChanged<int> go;
  const AccountScreen({super.key,required this.store,required this.go});
  Future<void> edit(BuildContext context)async{
    var name=store.name;
    final result=await showDialog<bool>(context:context,builder:(c)=>AlertDialog(title:const Text('Personal Information'),content:TextFormField(initialValue:name,maxLength:60,decoration:const InputDecoration(labelText:'Demo display name'),onChanged:(v)=>name=v),actions:[TextButton(onPressed:()=>Navigator.pop(c,false),child:const Text('Cancel')),FilledButton(onPressed:()=>Navigator.pop(c,true),child:const Text('Save'))]));
    if(result==true){await store.rename(name);if(context.mounted)message(context,'Demo profile updated.');}
  }
  Future<void> logout(BuildContext context)async{
    final result=await showDialog<bool>(context:context,builder:(c)=>AlertDialog(title:const Text('Log out?'),content:const Text('Exit the local demo passenger portal. No actual account is connected.'),actions:[TextButton(onPressed:()=>Navigator.pop(c,false),child:const Text('Cancel')),FilledButton(onPressed:()=>Navigator.pop(c,true),child:const Text('Log out'))]));
    if(result==true)await store.logout();
  }
  @override Widget build(BuildContext context)=>PageBody(children:[
    Panel(child:Row(children:[CircleAvatar(radius:33,backgroundColor:const Color(0xFFD4EFEB),child:Text(store.name.characters.first.toUpperCase(),style:const TextStyle(fontSize:27,fontWeight:FontWeight.bold,color:teal))),const SizedBox(width:15),Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text(store.name,style:const TextStyle(fontSize:22,fontWeight:FontWeight.bold,color:navy)),const Text('Demo passenger · no email connected',style:TextStyle(color:muted))]))])),const SizedBox(height:14),
    Panel(child:Row(children:[stat(Icons.confirmation_number_outlined,'${store.bookings.length}','Total Bookings'),stat(Icons.calendar_month_outlined,'${store.bookings.where((b)=>b.status=='Completed').length}','Trips Taken'),stat(Icons.star_outline,'—','Rating')])),const SizedBox(height:18),
    Panel(padding:const EdgeInsets.symmetric(vertical:4),child:Column(children:[
      menu(Icons.person_outline,'Personal Information',()=>edit(context)),menu(Icons.confirmation_number_outlined,'My Bookings',()=>go(3)),menu(Icons.notifications_outlined,'Notification',()=>go(2)),menu(Icons.settings_outlined,'Settings',()=>showDialog<void>(context:context,builder:(c)=>StatefulBuilder(builder:(c,update)=>AlertDialog(title:const Text('Settings'),content:SwitchListTile(contentPadding:EdgeInsets.zero,title:const Text('Notification preference'),subtitle:const Text('Local setting only; push notifications are not connected.'),value:store.notifications,onChanged:(v)async{await store.setNotifications(v);if(c.mounted)update((){});}),actions:[TextButton(onPressed:()=>Navigator.pop(c),child:const Text('Done'))])))),menu(Icons.help_outline,'Help & Support',()=>infoDialog(context,'Help & Support','Select your stations on Schedules, choose a sample departure, then confirm a reservation. Your ticket appears in My Bookings. The demo is not linked to official support channels.')),menu(Icons.info_outline,'About AGOS',()=>infoDialog(context,'About AGOS','AGOS — Pasig River Ferry Service passenger portal. Native Flutter conversion of the six uploaded web pages. This build uses local demonstration data only.'))])),const SizedBox(height:16),OutlinedButton.icon(onPressed:()=>logout(context),icon:const Icon(Icons.logout,color:red),label:const Text('Log out',style:TextStyle(color:red)))]);
  Widget stat(IconData icon,String value,String name)=>Expanded(child:Column(children:[Icon(icon,color:teal),const SizedBox(height:7),Text(value,style:const TextStyle(fontSize:22,fontWeight:FontWeight.bold,color:navy)),Text(name,textAlign:TextAlign.center,style:const TextStyle(fontSize:11,color:muted))]));
  Widget menu(IconData icon,String label,VoidCallback action)=>ListTile(leading:Icon(icon,color:teal),title:Text(label),trailing:const Icon(Icons.chevron_right),onTap:action);
}
