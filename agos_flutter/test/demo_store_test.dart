import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:agos/services/demo_store.dart';
import 'package:agos/models/models.dart';
void main(){
  TestWidgetsFlutterBinding.ensureInitialized();
  test('reserve, prevent duplicate, persist, cancel and release capacity',()async{
    SharedPreferences.setMockInitialValues({});
    final prefs=await SharedPreferences.getInstance();
    final store=DemoStore(prefs);
    final trip=store.trips('Escolta','PUP').first;
    final booking=await store.reserve(trip);
    expect(store.upcoming.length,1);
    expect(store.trips('Escolta','Guadalupe').first.seats,trip.seats-1);
    await expectLater(store.reserve(trip),throwsStateError);
    expect(DemoStore(prefs).upcoming.single.id,booking.id);
    await store.cancel(booking,'Test');
    expect(store.upcoming,isEmpty);
    expect(store.trips('Escolta','PUP').first.seats,trip.seats);
    expect(DemoStore(prefs).bookings.single.status,'Cancelled');
  });
  test('full trip and same-station search',()async{
    SharedPreferences.setMockInitialValues({});
    final store=DemoStore(await SharedPreferences.getInstance());
    expect(store.trips('PUP','PUP'),isEmpty);
    await expectLater(store.reserve(store.trips('PUP','Guadalupe')[2]),throwsStateError);
  });
  test('check-in cutoff formatting',(){expect(checkInDeadline('8:00 AM'),'7:30 AM');expect(checkInDeadline('12:00 PM'),'11:30 AM');});
}
