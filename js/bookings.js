(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const client = () => typeof supabaseClient !== 'undefined' ? supabaseClient : window.supabaseClient;
  const rpc = async (name, args = {}) => {
    const { data, error } = await client().rpc(name, args);
    if (error) throw new Error(error.message);
    if (!data?.success) throw new Error(data?.message || 'Request failed.');
    return data;
  };
  const icons = () => window.lucide?.createIcons();
  const format = (value, options) => value ? new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', ...options }).format(new Date(value)) : '—';
  const time = v => format(v, { hour: '2-digit', minute: '2-digit', hour12: true });
  const date = v => format(v, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const statuses = {
    confirmed: ['Approved', 'Reservation Approved', 'Check in before your deadline.'],
    checked_in: ['Checked in', 'Check-in Successful', 'Present your QR code for boarding.'],
    onboard: ['Onboard', 'Boarding Successful', 'Enjoy your ferry journey.'],
    completed: ['Completed', 'Journey Completed', 'Thank you for riding with us.'],
    cancelled: ['Cancelled', 'Reservation Cancelled', 'This ticket is no longer valid.'],
    expired: ['Expired', 'Reservation Expired', 'The check-in deadline has passed.'],
    no_show: ['No show', 'Boarding Missed', 'This ticket is no longer valid.'],
    revoked: ['Revoked', 'Ticket Revoked', 'This ticket is no longer valid.'],
    unavailable: ['Unavailable', 'Ticket Unavailable', 'Please contact station staff if needed.']
  };
  let tab = 'active', bookings = { active_bookings: [], booking_history: [] }, generation = 0, selected = null, busy = false, ready = false;
  const state = name => ['Loading','Error','Empty','List'].forEach(s => $('booking'+s).hidden = s !== name);
  const message = text => { $('bookingMessage').textContent = text; $('bookingMessage').hidden = !text; };
  const classification = t => {
    if (t.is_demo === false && t.schedule_type === 'official' && t.ferry_type === 'official') return 'official';
    if (t.is_demo === true && typeof t.schedule_type === 'string' && typeof t.ferry_type === 'string' && (t.schedule_type !== 'official' || t.ferry_type !== 'official')) return 'demo';
    return 'unknown';
  };
  function saveImage(t, qr) {
    if (classification(t) === 'unknown') throw new Error('Ticket classification unavailable.');
    const canvas = document.createElement('canvas'); canvas.width = 760; canvas.height = 1000;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0,0,760,1000);
    ctx.fillStyle = '#103b63'; ctx.fillRect(0,0,760,120); ctx.fillStyle = '#fff'; ctx.font = 'bold 38px sans-serif'; ctx.fillText('AGOS | Boarding Ticket', 35,75);
    if(classification(t)==='demo'){ctx.fillStyle='#92400e';ctx.font='bold 22px sans-serif';ctx.fillText('DEMO TICKET - NOT VALID FOR ACTUAL TRAVEL',35,145,690);}
    ctx.fillStyle = '#103b63'; ctx.font = '26px sans-serif';
    const lines = [t.ferry_name, date(t.trip_date), `${t.origin_station} - ${time(t.scheduled_departure)}`, `${t.destination_station} - ${time(t.scheduled_arrival)}`, `Passenger: ${t.passenger_name}`, 'Passengers: 1', `Ticket: ${t.ticket_number}`, `Check-in deadline: ${time(t.check_in_deadline)}`];
    lines.forEach((line,i) => ctx.fillText(String(line || '—'),35,170+i*45,690));
    ctx.imageSmoothingEnabled = false; ctx.drawImage(qr,230,550,300,300); ctx.font = '20px sans-serif'; ctx.fillText('Validity is verified by station staff at scanning.',35,910,690); ctx.fillText('Keep this ticket private.',35,950);
    canvas.toBlob(blob => { if (!blob) return message('Unable to save ticket.'); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href=url; a.download=`AGOS-${t.ticket_number}.png`; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000); },'image/png');
  }
  function card(b, version) {
    const el = $('bookingCardTemplate').content.firstElementChild.cloneNode(true);
    const field = name => el.querySelector(`[data-field="${name}"]`);
    const action = name => el.querySelector(`[data-action="${name}"]`);
    const put = (name,v) => field(name).textContent = v ?? '—';
    const menu = el.querySelector('.booking-options');
    const closeMenu = () => { menu.hidden=true; action('menu').setAttribute('aria-expanded','false'); };
    action('menu').hidden=true;
    action('menu').onclick=()=>{ menu.hidden=!menu.hidden; action('menu').setAttribute('aria-expanded',String(!menu.hidden)); };
    const warning = document.createElement('p');
    warning.style.cssText='padding:12px;margin:12px;color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:8px;font-weight:600;font-size:13px';
    el.prepend(warning);
    function details(t) {
      const kind=classification(t);
      warning.hidden=kind==='official';
      warning.textContent=kind==='demo'?'DEMO TICKET - NOT VALID FOR ACTUAL TRAVEL':'Ticket classification could not be verified.';
      const s = statuses[t.effective_status] || statuses.unavailable;
      el.dataset.status = t.effective_status; put('statusLabel',s[0]); put('statusTitle',s[1]); put('statusDescription',s[2]);
      put('ferryName',t.ferry_name); put('ferryCode',t.ferry_code); put('tripDate',date(t.trip_date)); put('origin',t.origin_station); put('destination',t.destination_station); put('departure',time(t.scheduled_departure)); put('arrival',time(t.scheduled_arrival)); put('passengerCount',t.passenger_count); put('ticketNumber',t.ticket_number);
      el.querySelector('.booking-deadline').hidden=t.effective_status!=='confirmed'; put('deadline',`${date(t.check_in_deadline)} • ${time(t.check_in_deadline)}`);
    }
    details(b);
    if (!b.can_view_ticket) { put('qrUnavailable','No ticket available.'); return el; }
    (async()=>{
      try {
        const {ticket:t}=await rpc('get_passenger_ticket',{p_reservation_id:b.reservation_id});
        if(version!==generation || !el.isConnected) return;
        if(t.reservation_id!==b.reservation_id) throw new Error('Ticket mismatch.');
        if(t.booking_category!==tab) { put('qrUnavailable','Ticket status changed. Refresh your bookings.'); return; }
        details(t); put('passengerName',t.passenger_name);
        action('cancel').hidden=!t.cancellation_allowed; action('menu').hidden=!t.cancellation_allowed;
        action('cancel').onclick=()=>{closeMenu(); selected=t.reservation_id; $('cancellationReason').value=''; $('cancellationMessage').textContent=''; $('cancelBookingDialog').showModal();};
        put('qrUnavailable','QR code unavailable for this ticket status.');
        if(classification(t)!=='unknown' && t.can_display_qr===true && t.qr_token) {
          if(typeof QRCode==='undefined') throw new Error('QR library unavailable.');
          const qr=field('qrCode'); new QRCode(qr,{text:t.qr_token,width:220,height:220,correctLevel:QRCode.CorrectLevel.M}); qr.removeAttribute('title'); qr.hidden=false; field('qrUnavailable').hidden=true;
          put('qrInstruction',t.next_scan_action==='check_in'?'Show this QR code to station staff for check-in.':'Show this same QR code to station staff for boarding.');
          action('save').hidden=false; action('save').onclick=async()=>{
            action('save').disabled=true;
            try { const {ticket:fresh}=await rpc('get_passenger_ticket',{p_reservation_id:t.reservation_id}); if(version!==generation || !el.isConnected || fresh.reservation_id!==t.reservation_id || classification(fresh)!==classification(t) || classification(fresh)==='unknown' || fresh.can_display_qr!==true || fresh.qr_token!==t.qr_token){await load(); throw new Error('Ticket is no longer available for saving.');} const source=qr.querySelector('canvas'); if(!source) throw new Error('QR image unavailable.'); saveImage(fresh,source); } catch(e){message(e.message);} finally{action('save').disabled=false;}
          };
        }
      } catch(e) { if(version===generation){put('qrUnavailable','Unable to verify ticket. Refresh to try again.'); field('qrCode').replaceChildren(); field('qrCode').hidden=true; field('qrUnavailable').hidden=false; action('save').hidden=true; action('cancel').hidden=true; action('menu').hidden=true;} }
      icons();
    })();
    return el;
  }
  function render(){
    const version=++generation; const list=$('bookingList'); list.replaceChildren();
    const items=tab==='active'?bookings.active_bookings:bookings.booking_history;
    if(!items.length){ $('bookingEmptyTitle').textContent=tab==='active'?'No upcoming bookings':'No past trips'; $('bookingEmptyMessage').textContent=tab==='active'?'Book a ferry journey from Schedules.':'Your previous reservations will appear here.'; state('Empty'); }
    else { items.forEach(b=>list.append(card(b,version))); state('List'); } icons();
  }
  async function load(){
    const version=++generation; $('bookingList').replaceChildren(); state('Loading'); ready=false;
    try { const data=await rpc('get_passenger_bookings'); if(version!==generation)return; bookings=data; ready=true; $('bookingsLastUpdated').textContent=`Last updated: ${time(data.server_time)}`; render(); }
    catch(e){if(version===generation){$('bookingErrorMessage').textContent=e.message; state('Error');}} icons();
  }
  function switchTab(next){tab=next; for(const [id,value] of [['upcomingTab','active'],['historyTab','history']]){ $(id).setAttribute('aria-selected',String(tab===value)); $(id).tabIndex=tab===value?0:-1; } $('bookingPanel').setAttribute('aria-labelledby',tab==='active'?'upcomingTab':'historyTab'); if(ready)render();}
  async function init(){
    icons(); $('upcomingTab').onclick=()=>switchTab('active'); $('historyTab').onclick=()=>switchTab('history');
    document.querySelector('.booking-tabs').addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault(); switchTab(e.key==='Home'?'active':e.key==='End'?'history':tab==='active'?'history':'active'); $(tab==='active'?'upcomingTab':'historyTab').focus();}});
    $('refreshBookingsButton').onclick=()=>{message('');load();}; $('retryBookingsButton').onclick=load;
    $('keepBookingButton').onclick=()=>{if(!busy)$('cancelBookingDialog').close();};
    $('cancelBookingDialog').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
    $('cancelBookingForm').onsubmit=async e=>{e.preventDefault();if(busy||!selected)return;busy=true;$('confirmCancelButton').disabled=true;$('keepBookingButton').disabled=true;try{const data=await rpc('cancel_passenger_reservation',{p_reservation_id:selected,p_reason:$('cancellationReason').value.trim()||null});$('cancelBookingDialog').close();message(data.message);await load();}catch(err){$('cancellationMessage').textContent=err.message;await load();}finally{busy=false;$('confirmCancelButton').disabled=false;$('keepBookingButton').disabled=false;}};
    try { if(!client())throw new Error('Supabase client not found.'); const {data,error}=await client().auth.getSession(); if(error)throw error; if(!data.session)return; await load(); setInterval(()=>{if(!document.hidden&&!busy)load();},60000); document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy)load();}); } catch(e){$('bookingErrorMessage').textContent=e.message;state('Error');}
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
