const stationAdminLoginURL = new URL('../staff-login.html', document.currentScript.src).href;
let stationAdminAccessVersion = 0;
function setStationAdminAccess(allowed) {
 document.getElementById('adminApp').hidden = !allowed;
 document.getElementById('authLoading').hidden = allowed;
}
function redirectStationAdminToLogin(message) {
 ++stationAdminAccessVersion; setStationAdminAccess(false);
 if(message) alert(message);
 window.location.replace(stationAdminLoginURL);
}
async function requireStationAdmin() {
 const version = ++stationAdminAccessVersion; setStationAdminAccess(false);
 try {
  const {data,error} = await supabaseClient.auth.getUser();
  if(version !== stationAdminAccessVersion) return null;
  if(error || !data?.user) throw new Error('Please log in.');
  const {data:context,error:contextError} = await supabaseClient.rpc('get_station_admin_context');
  if(version !== stationAdminAccessVersion) return null;
  if(contextError || context?.success !== true || context.administrator?.role !== 'station_admin' || context.administrator?.user_id !== data.user.id || context.assignment?.is_active !== true || context.station?.is_active !== true) throw new Error('An active Station Administrator assignment is required.');
  return {user:data.user,context,version};
 } catch(error) {
  if(version === stationAdminAccessVersion) redirectStationAdminToLogin('Unable to verify active station access. Please log in again.');
  return null;
 }
}
if(typeof supabaseClient !== 'undefined') supabaseClient.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT') redirectStationAdminToLogin();});
window.addEventListener('pagehide',()=>{++stationAdminAccessVersion;setStationAdminAccess(false);});
const stationAdminAuthReady = requireStationAdmin();
