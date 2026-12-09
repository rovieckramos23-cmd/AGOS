// AGOS Passenger Dashboard
const DASHBOARD_TIMEZONE = 'Asia/Manila';
const dashboardDate = document.getElementById('currentDate');
const dashboardGreeting = document.getElementById('passengerGreeting');
const dashboardAvatar = document.getElementById('passengerAvatar');
const dashboardElement = id => document.getElementById(id);
let dashboardLoadVersion = 0;
function displayDashboardDate() {
    dashboardDate.textContent = new Intl.DateTimeFormat('en-PH', { weekday: 'long', day: 'numeric', month: 'long', timeZone: DASHBOARD_TIMEZONE }).format(new Date());
}
function getDashboardGreeting() {
    const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: DASHBOARD_TIMEZONE }).format(new Date()));
    return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}
function getPassengerFirstName(fullName) { return fullName?.trim().split(/\s+/)[0] || 'Passenger'; }
function getPassengerInitials(fullName) {
    const names = (fullName || '').trim().split(/\s+/).filter(Boolean);
    return (names.length > 1 ? names[0][0] + names[names.length - 1][0] : names[0]?.[0] || 'P').toUpperCase();
}
function dashboardEmpty(title, message) {
    dashboardElement('activeTrip').hidden = true;
    dashboardElement('viewTicketButton').disabled = true;
    dashboardElement('viewTicketButton').onclick = null;
    const empty = dashboardElement('emptyTrip');
    empty.querySelector('h4').textContent = title;
    empty.querySelector('p').textContent = message;
    empty.hidden = false;
}
function dashboardRenderTrip(booking) {
    const demo = booking.is_demo === true || booking.schedule_type !== 'official' || booking.ferry_type !== 'official';
    const status = { confirmed: 'Confirmed', checked_in: 'Checked in', onboard: 'Onboard' }[booking.effective_status];
    dashboardElement('tripStatus').textContent = (demo ? 'DEMO TICKET - NOT VALID FOR ACTUAL TRAVEL | ' : '') + status;
    dashboardElement('tripTerminal').textContent = booking.origin_station;
    dashboardElement('tripTime').textContent = new Intl.DateTimeFormat('en-PH', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: DASHBOARD_TIMEZONE }).format(new Date(booking.scheduled_departure));
    dashboardElement('tripSummary').textContent = `${booking.origin_station} to ${booking.destination_station} | ${booking.ferry_name}`;
    const button = dashboardElement('viewTicketButton');
    button.disabled = booking.can_view_ticket !== true;
    button.onclick = () => { if (!button.disabled) location.href = 'e-ticket.html?reservation_id=' + encodeURIComponent(booking.reservation_id); };
    dashboardElement('emptyTrip').hidden = true;
    dashboardElement('activeTrip').hidden = false;
}
async function initializeDashboard() {
    const version = ++dashboardLoadVersion;
    displayDashboardDate();
    dashboardEmpty('Loading your next trip...', 'Retrieving your reservations.');
    try {
        const { data: userData, error: userError } = await supabaseClient.auth.getUser();
        if (version !== dashboardLoadVersion) return;
        if (userError || !userData?.user) throw new Error('Authentication required');
        const { data: profile, error: profileError } = await supabaseClient.from('profiles').select('full_name, profile_completed').eq('id', userData.user.id).single();
        if (version !== dashboardLoadVersion) return;
        if (profileError || !profile?.profile_completed) throw new Error('Passenger profile unavailable');
        dashboardGreeting.textContent = `${getDashboardGreeting()}, ${getPassengerFirstName(profile.full_name)}`;
        dashboardAvatar.textContent = getPassengerInitials(profile.full_name);
        const { data, error } = await supabaseClient.rpc('get_passenger_bookings');
        if (version !== dashboardLoadVersion) return;
        if (error || data?.success !== true || !Array.isArray(data.active_bookings)) throw new Error('Bookings unavailable');
        const bookings = data.active_bookings.filter(b => ['confirmed', 'checked_in', 'onboard'].includes(b.effective_status) && b.reservation_id && Number.isFinite(Date.parse(b.scheduled_departure)));
        bookings.sort((a, b) => Date.parse(a.scheduled_departure) - Date.parse(b.scheduled_departure));
        if (bookings.length) dashboardRenderTrip(bookings[0]);
        else dashboardEmpty('No upcoming reservation', 'Your next ferry trip will appear here once you have a confirmed reservation.');
    } catch (error) {
        if (version !== dashboardLoadVersion) return;
        console.error('AGOS dashboard load failed:', error.code || error.name);
        dashboardEmpty('Unable to load your reservation', 'Please refresh or open My Booking to try again.');
    }
}
window.addEventListener('pagehide', () => { ++dashboardLoadVersion; dashboardEmpty('Loading your next trip...', 'Retrieving your reservations.'); });
window.addEventListener('pageshow', event => { if (event.persisted) initializeDashboard(); });
initializeDashboard();
