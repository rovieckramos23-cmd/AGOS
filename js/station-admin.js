(() => {
 const $ = id => document.getElementById(id);
 let context = null;
 function openSection(name) {
  if(!context || $('adminApp').hidden || !$('sa-'+name)) return;
  document.querySelectorAll('main > section').forEach(s=>s.hidden=s.id!=='sa-'+name);
  document.querySelectorAll('#saNav button').forEach(b=>b.classList.toggle('active',b.dataset.section===name));
 }
 function showAccess(result) {
  if(!result || result.version!==stationAdminAccessVersion) return;
  context=result.context;
  $('saStation').textContent=context.station.station_name;
  $('saAssignment').textContent='Active station assignment: '+context.station.station_name+' ('+context.station.station_code+')';
  $('saDate').textContent=new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',dateStyle:'full'}).format(new Date(context.server_time || Date.now()));
  setStationAdminAccess(true);openSection('overview');
 }
 async function refresh(){context=null;showAccess(await requireStationAdmin());}
 document.addEventListener('click',event=>{
  const button=event.target.closest('button');if(!button || !context || $('adminApp').hidden)return;
  if(button.dataset.section) openSection(button.dataset.section);
  if(button.dataset.mode){openSection('scanner');$('saMode').textContent=({checkin:'Check-in',boarding:'Boarding',exit:'Disembarkation'})[button.dataset.mode];document.querySelectorAll('#sa-scanner [data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===button.dataset.mode));}
 });
 $('saRefresh').addEventListener('click',refresh);
 $('saLogout').addEventListener('click',async()=>{context=null;++stationAdminAccessVersion;setStationAdminAccess(false);try{const {error}=await supabaseClient.auth.signOut();if(error)throw error;redirectStationAdminToLogin();}catch{redirectStationAdminToLogin('Logout could not be confirmed. Please sign out again.');}});
 window.addEventListener('pageshow',event=>{if(event.persisted)refresh();});
 stationAdminAuthReady.then(showAccess);
})();
