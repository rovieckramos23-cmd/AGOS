// =====================================================
// AGOS - CENTRAL STATION ADMIN DASHBOARD
// =====================================================

"use strict";


// =====================================================
// DASHBOARD STATE
// =====================================================

const centralAdminState = {

    auth: null,

    activeSection: "overview",

    initialized: false,

    loggingOut: false,
    operationsMode: "official",
    dashboardData: null,
    dashboardRequest: 0,
    dashboardLoading: false

};


// =====================================================
// SECTION TITLES
// =====================================================

const centralAdminSectionTitles = {

    overview: "Operations Dashboard",

    ferries: "Ferry Management",

    schedules: "Schedule Management",

    monitoring: "Live Monitoring",

    stations: "Station Management",

    manifests: "Passenger Manifests",

    announcements: "Announcements",

    feedback: "Reviews & Complaints",

    accounts: "Account Management"

};


// =====================================================
// DOM HELPERS
// =====================================================

function adminElement(id) {

    return document.getElementById(id);

}


function adminSetText(id, value) {

    const element = adminElement(id);

    if (element) {

        element.textContent = value;

    }

}


// =====================================================
// INITIALIZE LUCIDE ICONS
// =====================================================

function initializeAdminIcons() {

    if (window.lucide) {

        window.lucide.createIcons();

    }

}


// =====================================================
// PHILIPPINE DATE AND TIME
// =====================================================

function getAdminPhilippineDate() {

    return new Intl.DateTimeFormat("en-PH", {

        timeZone: "Asia/Manila",

        weekday: "long",

        year: "numeric",

        month: "long",

        day: "numeric"

    }).format(new Date());

}


function getAdminPhilippineHour() {

    return Number(

        new Intl.DateTimeFormat("en-GB", {

            timeZone: "Asia/Manila",

            hour: "2-digit",

            hourCycle: "h23"

        }).format(new Date())

    );

}


function getAdminGreeting() {

    const hour = getAdminPhilippineHour();

    if (hour < 12) {

        return "Good morning";

    }

    if (hour < 18) {

        return "Good afternoon";

    }

    return "Good evening";

}


// =====================================================
// ADMINISTRATOR PROFILE
// =====================================================

function getAdminInitials(fullName) {

    const words = String(fullName || "")
        .trim()
        .split(/\s+/)
        .filter(Boolean);

    if (!words.length) {

        return "CA";

    }

    if (words.length === 1) {

        return words[0]
            .slice(0, 2)
            .toUpperCase();

    }

    return (

        words[0][0] +

        words[words.length - 1][0]

    ).toUpperCase();

}


function renderAdminProfile(auth) {

    const fullName =

        auth?.profile?.full_name?.trim() ||

        "Administrator";

    const firstName = fullName.split(/\s+/)[0];

    const initials = getAdminInitials(fullName);

    adminSetText(

        "sidebarAdminName",

        fullName

    );

    adminSetText(

        "sidebarAvatar",

        initials

    );

    adminSetText(

        "headerAvatar",

        initials

    );

    adminSetText(

        "welcomeGreeting",

        `${getAdminGreeting()}, ${firstName}`

    );

}


// =====================================================
// DATE DISPLAY
// =====================================================

function renderAdminDate() {

    const date = getAdminPhilippineDate();

    adminSetText("headerDate", date);

    adminSetText("welcomeDate", date);

}


// =====================================================
// SIDEBAR NAVIGATION
// =====================================================

function openAdminSection(sectionName) {

    if (!centralAdminState.auth) {

        return;

    }

    if (

        !Object.prototype.hasOwnProperty.call(

            centralAdminSectionTitles,

            sectionName

        )

    ) {

        return;

    }

    const targetSection = adminElement(

        `section-${sectionName}`

    );

    if (!targetSection) {

        return;

    }

    document.querySelectorAll(

        ".dashboard-section"

    ).forEach(function (section) {

        section.hidden = true;

    });

    targetSection.hidden = false;

    document.querySelectorAll(

        ".nav-item[data-section]"

    ).forEach(function (button) {

        const active =

            button.dataset.section === sectionName;

        button.classList.toggle("active", active);

        if (active) {

            button.setAttribute(

                "aria-current",

                "page"

            );

        } else {

            button.removeAttribute("aria-current");

        }

    });

    centralAdminState.activeSection = sectionName;
    lmSection();
    if (sectionName === "stations") void stLoad();
    if (sectionName === "ferries") void fmLoad();
    if (sectionName === "schedules") void smLoad();
    if (sectionName === "manifests") void pmLoad();
    if (sectionName === "announcements") void anLoad();

    adminSetText(

        "pageTitle",

        centralAdminSectionTitles[sectionName]

    );

    document.title =

        `AGOS | ${centralAdminSectionTitles[sectionName]}`;

    closeAdminSidebar();

    window.scrollTo({

        top: 0,

        behavior: "auto"

    });

    initializeAdminIcons();

}


// =====================================================
// MOBILE SIDEBAR
// =====================================================

function openAdminSidebar() {

    const sidebar = adminElement("sidebar");

    const overlay = adminElement("sidebarOverlay");

    const toggle = adminElement("menuToggle");

    if (sidebar) {

        sidebar.classList.add("open");

    }

    if (overlay) {

        overlay.hidden = false;

    }

    if (toggle) {

        toggle.setAttribute(

            "aria-expanded",

            "true"

        );

    }

}


function closeAdminSidebar() {

    const sidebar = adminElement("sidebar");

    const overlay = adminElement("sidebarOverlay");

    const toggle = adminElement("menuToggle");

    if (sidebar) {

        sidebar.classList.remove("open");

    }

    if (overlay) {

        overlay.hidden = true;

    }

    if (toggle) {

        toggle.setAttribute(

            "aria-expanded",

            "false"

        );

    }

}


function toggleAdminSidebar() {

    const sidebar = adminElement("sidebar");

    if (!sidebar) {

        return;

    }

    if (sidebar.classList.contains("open")) {

        closeAdminSidebar();

    } else {

        openAdminSidebar();

    }

}


// =====================================================
// TOAST NOTIFICATIONS
// =====================================================

function showAdminToast(message, type = "info") {

    const container = adminElement("toastContainer");

    if (!container) {

        return;

    }

    const toast = document.createElement("div");

    const allowedTypes = [

        "info",

        "success",

        "error"

    ];

    const safeType = allowedTypes.includes(type)

        ? type

        : "info";

    toast.className = `toast ${safeType}`;

    toast.setAttribute(

        "role",

        safeType === "error" ? "alert" : "status"

    );

    const icon = document.createElement("i");

    icon.setAttribute(

        "data-lucide",

        safeType === "success"

            ? "check-circle"

            : safeType === "error"

                ? "alert-circle"

                : "info"

    );

    const text = document.createElement("span");

    text.textContent = message;

    toast.append(icon, text);

    container.appendChild(toast);

    initializeAdminIcons();

    window.setTimeout(function () {

        toast.remove();

    }, 4000);

}


// =====================================================
// DASHBOARD MESSAGES
// =====================================================

function showAdminMessage(message, type = "info") {

    const element = adminElement("dashboardMessage");

    if (!element) {

        return;

    }

    element.className = "dashboard-message";

    if (type === "error" || type === "success") {

        element.classList.add(type);

    }

    element.textContent = message;

    element.hidden = false;

}


function clearAdminMessage() {

    const element = adminElement("dashboardMessage");

    if (element) {

        element.hidden = true;

        element.textContent = "";

    }

}


// =====================================================
// LOGOUT
// =====================================================

async function logoutCentralAdmin() {

    if (centralAdminState.loggingOut) {

        return;

    }

    const confirmed = window.confirm(

        "Are you sure you want to log out?"

    );

    if (!confirmed) {

        return;

    }

    centralAdminState.loggingOut = true;
    lmReset();
    fmReset();
    smReset();
    pmReset();
    anReset();
    stReset();
    resetAdminOperationalData();

    const button = adminElement("logoutButton");

    if (button) {

        button.disabled = true;

    }

    try {

        const { error } =

            await supabaseClient.auth.signOut({

                scope: "local"

            });

        if (error) {

            throw error;

        }

        centralAdminState.auth = null;

        redirectCentralAdminToLogin();

    } catch (error) {

        console.error(

            "Central Admin logout failed:",

            error.code || error.name

        );

        showAdminToast(

            "Unable to log out. Please try again.",

            "error"

        );

        centralAdminState.loggingOut = false;
        void loadAdminOperationalData();

        if (button) {

            button.disabled = false;

        }

    }

}


// =====================================================
// INITIAL DASHBOARD STATUS
// =====================================================

function renderAdminInitialStatus() {
    overviewEmpty("Operational records not loaded.");

    adminSetText(

        "deployedFerriesCount",

        "—"

    );

    adminSetText(

        "activeTripsCount",

        "—"

    );

    adminSetText(

        "onboardPassengersCount",

        "—"

    );

    adminSetText(

        "activeStationsCount",

        "—"

    );

    adminSetText(

        "operationStatusTitle",

        "Daily Ferry Operations"

    );

    adminSetText(

        "operationStatusDescription",

        "Operational statistics are not loaded."

    );

    const badge = adminElement(

        "operationStatusBadge"

    );

    if (badge) {

        badge.className = "status-badge neutral";

        badge.textContent = "Not loaded";

    }

}


// =====================================================
// OPERATIONAL OVERVIEW
// =====================================================

function installAdminOperationsSelector() {
    const refresh = adminElement("refreshDashboardButton");
    if (!refresh || adminElement("operationsModeSelector")) return;

    const wrapper = document.createElement("label");
    wrapper.style.cssText = "display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;margin:4px 8px 4px 0;font-size:13px;";
    wrapper.append(document.createTextNode("Overview mode: "));
    const select = document.createElement("select");
    select.id = "operationsModeSelector";
    select.style.cssText = "padding:8px;border:1px solid #94a3b8;border-radius:8px;background:#fff;color:#17324d;max-width:100%;";
    for (const [value, label] of [["official", "Official Operations"], ["demo", "Demo Operations"]]) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        select.append(option);
    }
    select.value = centralAdminState.operationsMode;
    wrapper.append(select);
    refresh.before(wrapper);
    select.addEventListener("change", () => {
        centralAdminState.operationsMode = select.value === "demo" ? "demo" : "official";
        if (centralAdminState.dashboardData) renderAdminOperationalData();
    });
    refresh.addEventListener("click", () => loadAdminOperationalData(true));
    refresh.disabled = false;
}

function validateAdminDashboard(data) {
    const validCount = value => Number.isSafeInteger(value) && value >= 0;
    if (data?.success !== true || data.code !== "CENTRAL_ADMIN_DASHBOARD_RETRIEVED" ||
        data.administrator?.id !== centralAdminState.auth?.user?.id ||
        data.administrator?.role !== "central_admin" ||
        typeof data.is_operating_day !== "boolean" ||
        !validCount(data.active_stations) || !validCount(data.pending_deployments) ||
        !Number.isFinite(Date.parse(data.evaluated_at))) {
        throw new Error("INVALID_DASHBOARD_RESPONSE");
    }
    for (const mode of ["official", "demo"]) {
        for (const key of ["deployed_ferries", "active_trips", "onboard_passengers"]) {
            if (!validCount(data[mode]?.[key])) throw new Error("INVALID_DASHBOARD_COUNT");
        }
    }
}

function overviewNode(tag, text, cls) {
    const el = document.createElement(tag);
    if (text != null) el.textContent = String(text);
    if (cls) el.className = cls;
    return el;
}
function overviewEmpty(message) {
    const tr = overviewNode('tr'), td = overviewNode('td', message, 'overview-empty');
    td.colSpan = 6; tr.append(td);
    adminElement('ferryOperationsTable').replaceChildren(tr);
    for (const id of ['recentActivityList','operationalAlertsList']) {
        adminElement(id).replaceChildren(overviewNode('p', message, 'overview-empty'));
    }
}
function renderOverviewDetails(data) {
    const demo = centralAdminState.operationsMode === 'demo';
    const trips = data.details.trips.filter(t => t.is_demo === demo);
    const deployments = data.details.deployments.filter(d => d.is_demo === demo);
    const assignments = data.details.assignments.filter(a => a.is_demo === demo);
    const body = adminElement('ferryOperationsTable');
    body.replaceChildren();
    const events = [], alerts = [];
    const event = (title, name, time) => { if (time && Number.isFinite(Date.parse(time))) events.push({title,name,time}); };
    const alert = (title, detail) => alerts.push({title,detail});
    const dateTime = value => new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'}).format(new Date(value));
    const row = (values, section) => {
        const tr = overviewNode('tr');
        for (const value of values) tr.append(overviewNode('td', value));
        const td = overviewNode('td'), button = overviewNode('button','View','secondary-button');
        button.type = 'button'; button.addEventListener('click',()=>openAdminSection(section));
        td.append(button); tr.append(td); body.append(tr);
    };
    for (const t of trips) {
        row([t.ferry_name,t.schedule_code,t.route_name,`${t.onboard_passengers} / ${t.max_capacity} onboard`,t.trip_status], 'schedules');
        event('Trip generated',t.ferry_name,t.created_at);
        event('Trip published',t.ferry_name,t.published_at);
        event('Trip started',t.ferry_name,t.actual_started_at);
        event('Trip completed',t.ferry_name,t.actual_completed_at);
        const unresolved = !['completed','cancelled'].includes(t.trip_status);
        if (unresolved && t.has_been_published && !t.has_active_coast_guard_assignment) alert('Missing Coast Guard assignment',t.ferry_name+' / '+t.schedule_code);
        if (unresolved && Date.parse(t.scheduled_end_at) < Date.parse(data.evaluated_at)) alert('Trip past scheduled end',t.ferry_name+' / '+t.schedule_code+' remains '+t.trip_status);
        if (t.is_over_capacity) alert('Overcapacity',t.ferry_name+' exceeds physical capacity');
    }
    for (const d of deployments) {
        if (!trips.some(t=>t.deployment_id===d.deployment_id)) row([d.ferry_name,'No generated trip','—',`${d.current_ferry_capacity} seats`,d.deployment_status], 'ferries');
        event('Deployment created',d.ferry_name,d.created_at);
        event('Deployment confirmed',d.ferry_name,d.confirmed_at);
        event('Deployment withdrawn',d.ferry_name,d.withdrawn_at);
        event('Deployment completed',d.ferry_name,d.completed_at);
        if(d.deployment_status==='pending') alert('Pending deployment',d.ferry_name);
    }
    for(const a of assignments) {
        event('Schedule assigned',a.ferry_name+' / '+a.schedule_code,a.created_at);
        if(a.has_assignment_trip_mismatch) alert('Assignment inconsistency',a.schedule_code);
    }
    if(!body.children.length) { const tr=overviewNode('tr'),td=overviewNode('td','No operations for this date and mode.','overview-empty');td.colSpan=6;tr.append(td);body.append(tr); }
    const list = (id, items, cls, empty) => {
        const root=adminElement(id); root.replaceChildren();
        for(const item of items) { const el=overviewNode('div',null,cls), content=overviewNode('div'); content.append(overviewNode('strong',item.title),overviewNode('p',item.detail));el.append(content);root.append(el); }
        if(!items.length) root.append(overviewNode('p',empty,'overview-empty'));
    };
    list('recentActivityList',events.sort((a,b)=>Date.parse(b.time)-Date.parse(a.time)).slice(0,8).map(e=>({title:e.title,detail:e.name+' · '+dateTime(e.time)})),'activity-item','No recorded activity for this date and mode.');
    list('operationalAlertsList',alerts,'alert-item','No alerts detected in today’s retrieved records.');
}

function renderAdminOperationalData() {
    const data = centralAdminState.dashboardData;
    if (!data || !centralAdminState.auth || centralAdminState.loggingOut) return;
    const demo = centralAdminState.operationsMode === "demo";
    const stats = data[demo ? "demo" : "official"];
    renderOverviewDetails(data);
    adminSetText("deployedFerriesCount", stats.deployed_ferries);
    adminSetText("activeTripsCount", stats.active_trips);
    adminSetText("onboardPassengersCount", stats.onboard_passengers);
    adminSetText("activeStationsCount", data.active_stations);
    adminSetText("operationStatusTitle", demo ? "Demo Ferry Operations" : "Official Ferry Operations");
    const updated = new Intl.DateTimeFormat("en-PH", {
        timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short"
    }).format(new Date(data.evaluated_at));
    const day = data.is_operating_day ? "Regular operating day" : "Sunday: no regular service";
    adminSetText("operationStatusDescription", `${day}. ${demo ? "Prototype/development records only." : "Official records only."} Enabled stations are shared. Updated: ${updated} (PH time).`);
    const badge = adminElement("operationStatusBadge");
    if (badge) {
        badge.className = "status-badge neutral";
        badge.textContent = demo ? "Demo mode" : (data.is_operating_day ? "Operating day" : "Non-operating day");
    }
}

async function loadAdminOperationalData(manual = false) {
    if (!centralAdminState.auth || centralAdminState.loggingOut || centralAdminState.dashboardLoading) return;
    const request = ++centralAdminState.dashboardRequest;
    const auth = centralAdminState.auth;
    const current = () => request === centralAdminState.dashboardRequest && centralAdminState.auth === auth && !centralAdminState.loggingOut;
    centralAdminState.dashboardLoading = true;
    centralAdminState.dashboardData = null;
    const refresh = adminElement("refreshDashboardButton");
    if (refresh) refresh.disabled = true;
    clearAdminMessage();
    renderAdminInitialStatus();
    adminSetText("operationStatusDescription", "Retrieving operational statistics...");
    adminSetText("operationStatusBadge", "Loading");
    overviewEmpty("Loading operational records…");
    try {
        const { data, error } = await supabaseClient.rpc("get_central_admin_dashboard");
        if (!current()) return;
        if (error) throw error;
        validateAdminDashboard(data);
        const specs = [
            ['get_central_admin_ferry_trips','p_trip_date','trips','FERRY_TRIPS_RETRIEVED','trip_date'],
            ['get_daily_ferry_deployments','p_deployment_date','deployments','DEPLOYMENTS_RETRIEVED','deployment_date'],
            ['get_daily_schedule_assignments','p_assignment_date','assignments','ASSIGNMENTS_RETRIEVED','assignment_date']
        ];
        if (!/^\d{4}-\d{2}-\d{2}$/.test(data.operation_date)) throw new Error('INVALID_OPERATION_DATE');
        const results = await Promise.all(specs.map(async ([rpc,arg,key,code,dateKey])=>{
            const result = await supabaseClient.rpc(rpc,{[arg]:data.operation_date});
            if(result.error) throw result.error;
            const r=result.data;
            if(r?.success!==true || r.response_code!==code || r[dateKey]!==data.operation_date || !Array.isArray(r[key]) || r[key].some(x=>typeof x?.is_demo!=='boolean')) throw new Error('INVALID_OPERATIONAL_DETAILS');
            return [key,r[key]];
        }));
        if (!current()) return;
        data.details = Object.fromEntries(results);
        centralAdminState.dashboardData = data;
        renderAdminOperationalData();
        if (manual) showAdminToast("Dashboard refreshed.", "success");
    } catch (error) {
        if (!current()) return;
        console.error("Central Admin dashboard retrieval failed:", error?.code || error?.name);
        renderAdminInitialStatus();
        adminSetText("operationStatusDescription", "Operational statistics unavailable. Please refresh to retry.");
        adminSetText("operationStatusBadge", "Unavailable");
        overviewEmpty("Operational records unavailable. Refresh to retry.");
        showAdminMessage("Unable to retrieve operational statistics. Please try again.", "error");
        if (manual) showAdminToast("Dashboard refresh failed.", "error");
    } finally {
        if (request === centralAdminState.dashboardRequest) {
            centralAdminState.dashboardLoading = false;
            if (refresh) refresh.disabled = !centralAdminState.auth || centralAdminState.loggingOut;
        }
    }
}

function resetAdminOperationalData() {
    ++centralAdminState.dashboardRequest;
    centralAdminState.dashboardLoading = false;
    centralAdminState.dashboardData = null;
    renderAdminInitialStatus();
    const refresh = adminElement("refreshDashboardButton");
    if (refresh) refresh.disabled = true;
}

// =====================================================
// EVENT LISTENERS
// =====================================================

function bindAdminDashboardEvents() {

    document.querySelectorAll(

        ".nav-item[data-section]"

    ).forEach(function (button) {

        button.addEventListener(

            "click",

            function () {

                openAdminSection(

                    button.dataset.section

                );

            }

        );

    });

    document.querySelectorAll(

        "[data-open-section]"

    ).forEach(function (button) {

        button.addEventListener(

            "click",

            function () {

                openAdminSection(

                    button.dataset.openSection

                );

            }

        );

    });

    adminElement("menuToggle")?.addEventListener(

        "click",

        toggleAdminSidebar

    );

    adminElement("sidebarOverlay")?.addEventListener(

        "click",

        closeAdminSidebar

    );

    adminElement("logoutButton")?.addEventListener(

        "click",

        logoutCentralAdmin

    );

    document.addEventListener(

        "keydown",

        function (event) {

            if (event.key === "Escape") {

                closeAdminSidebar();

            }

        }

    );

    window.addEventListener(

        "resize",

        function () {

            if (window.innerWidth > 900) {

                closeAdminSidebar();

            }

        }

    );

    // Refresh date and greeting every minute.

    window.setInterval(function () {

        if (!centralAdminState.auth) {

            return;

        }

        renderAdminDate();

        renderAdminProfile(

            centralAdminState.auth

        );

    }, 60000);

}


// =====================================================
// RESTORED PAGE AUTHORIZATION
// =====================================================

window.addEventListener(

    "pageshow",

    async function (event) {

        if (!event.persisted) {

            return;

        }

        centralAdminState.auth = null;
        lmReset();
    fmReset();
    smReset();
        pmReset();
    anReset();
    stReset();
        resetAdminOperationalData();

        const auth = await requireCentralAdmin();

        if (!auth) {

            return;

        }

        centralAdminState.auth = auth;

        renderAdminProfile(auth);

        renderAdminDate();
        await loadAdminOperationalData();
        if (centralAdminState.activeSection === "stations") void stLoad();
        if (centralAdminState.activeSection === "ferries") void fmLoad();
        if (centralAdminState.activeSection === "schedules") void smLoad();
        if (centralAdminState.activeSection === "manifests") void pmLoad();
        if (centralAdminState.activeSection === "announcements") void anLoad();

    }

);


// =====================================================
// DASHBOARD INITIALIZATION
// =====================================================

async function initializeCentralAdminDashboard() {

    if (centralAdminState.initialized) {

        return;

    }

    try {

        // Wait for authentication guard.

        const auth = await centralAdminAuthReady;

        if (!auth) {

            return;

        }

        centralAdminState.auth = auth;

        renderAdminProfile(auth);

        renderAdminDate();

        renderAdminInitialStatus();

        bindAdminDashboardEvents();
        installAdminOperationsSelector();
        fmInstall();
        smInstall();
        pmInstall();
        anInstall();
        stInstall();
        lmInstall();

        openAdminSection("overview");

        initializeAdminIcons();

        centralAdminState.initialized = true;
        await loadAdminOperationalData();

        console.info(

            "AGOS Central Admin Dashboard initialized."

        );

    } catch (error) {

        console.error(

            "Central Admin initialization failed:",

            error.code || error.name

        );

        showAdminMessage(

            "Unable to initialize the dashboard.",

            "error"

        );

    }

}


// =====================================================
// START APPLICATION
// =====================================================

window.addEventListener("pagehide", () => {
    centralAdminState.auth = null;
    lmReset();
    fmReset();
    smReset();
    pmReset();
    anReset();
    stReset();
    resetAdminOperationalData();
});

// Ferry management
const fm = {ferries:[], deployments:[], date:'', tab:'inventory', request:0, busy:false, loaded:false, action:null};
const fe = adminElement;
const ft = adminSetText;
function fmToday(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function fmNode(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=String(text);if(cls)n.className=cls;return n;}
function fmAllowed(){return !!centralAdminState.auth && !centralAdminState.loggingOut && !fe('adminApp').hidden;}
function fmMode(){return fe('ferryClassificationFilter').value;}
function fmMessage(id,text){const e=fe(id);e.textContent=text;e.hidden=!text;}
function fmDateTime(v){return v?new Date(v).toLocaleString('en-PH',{timeZone:'Asia/Manila'}):'Not recorded';}
function fmButton(text,fn,cls='secondary-button'){const b=fmNode('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;}
function fmBadge(s){return fmNode('span',s,'status-badge '+({active:'success',operational:'success',maintenance:'warning',inactive:'neutral',pending:'pending',confirmed:'confirmed',completed:'completed',withdrawn:'withdrawn'}[s]||'neutral'));}
async function fmRpc(name,args={}){if(!fmAllowed())throw new Error('AUTHENTICATION_REQUIRED');const {data,error}=await supabaseClient.rpc(name,args);if(error)throw new Error(error.code||'REQUEST_FAILED');if(!data||typeof data.success!=='boolean')throw new Error('INVALID_RESPONSE');return data;}
function fmError(data){let s=data.response_code||data.code||'REQUEST_FAILED';if(Array.isArray(data.blockers))s+=': '+data.blockers.join(', ');if(data.dependencies)s+=': '+Object.entries(data.dependencies).map(([k,v])=>`${k}: ${v}`).join(', ');return s;}
function fmControls(){fe('refreshFerryManagementButton').disabled=fm.busy||!fmAllowed();fe('createDeploymentButton').disabled=fm.busy||!fm.loaded||!fmAllowed()||!fm.ferries.some(f=>f.ferry_type===fmMode()&&f.is_operational);for(const id of ['submitDeploymentButton','submitDeploymentActionButton']){if(fm.busy)fe(id).disabled=true;} }
function fmReset(){++fm.request;fm.loaded=false;fm.busy=false;fm.ferries=[];fm.deployments=[];fm.action=null;for(const id of ['createDeploymentModal','deploymentActionModal','deploymentDetailsModal'])if(fe(id)?.open)fe(id).close();if(fe('ferryInventoryList'))fmRender();}
function fmEmpty(parent,text,table=false){parent.replaceChildren();const e=fmNode('div',text,'empty-state');if(table){const tr=fmNode('tr'),td=fmNode('td');td.colSpan=6;td.append(e);tr.append(td);parent.append(tr);}else parent.append(e);}
function fmRender(){const mode=fmMode(), fs=fm.ferries.filter(f=>f.ferry_type===mode),ds=fm.deployments.filter(d=>d.ferry_type===mode);fe('ferryDevelopmentNotice').hidden=mode!=='development';for(const [id,n] of [['registeredFerriesCount',fs.length],['operationalFerriesCount',fs.filter(f=>f.is_operational).length],['pendingDeploymentsCount',ds.filter(d=>d.deployment_status==='pending').length],['confirmedDeploymentsCount',ds.filter(d=>d.deployment_status==='confirmed').length]])ft(id,fm.loaded?n:'—');const list=fe('ferryInventoryList'),body=fe('dailyDeploymentsTableBody');fmEmpty(list,fm.loaded?'No matching ferries.':'Ferry inventory not loaded.');fmEmpty(body,fm.loaded?'No matching deployments.':'Deployments not loaded.',true);if(fm.loaded&&fs.length){list.replaceChildren();for(const f of fs){const card=fmNode('article',null,'panel');card.style.padding='20px';card.append(fmNode('h3',f.ferry_name),fmNode('p',f.ferry_code||'No assigned ferry code'),fmBadge(f.status),fmNode('p',`Capacity: ${f.max_capacity} | Reserved: ${f.reservation_limit} | Walk-in: ${f.walk_in_limit}`));const bar=fmNode('div');bar.style.cssText='display:flex;height:8px;border-radius:8px;overflow:hidden;margin-top:12px';for(const [n,c] of [[f.reservation_limit,'#105fa5'],[f.walk_in_limit,'#16865d']]){const seg=fmNode('div');seg.style.background=c;seg.style.flex=String(n);bar.append(seg);}card.append(bar);fmStatusControls(card,f);list.append(card);}}
if(fm.loaded&&ds.length){body.replaceChildren();for(const d of ds){const tr=fmNode('tr');for(const v of [d.ferry_name+' ('+d.ferry_code+')',d.deployment_date,d.current_ferry_capacity])tr.append(fmNode('td',v));const status=fmNode('td');status.append(fmBadge(d.deployment_status));if(d.is_legacy)status.append(fmNode('p','Legacy record'));tr.append(status,fmNode('td',fmDateTime(d.created_at)));const actions=fmNode('td');actions.style.cssText='display:flex;gap:6px;flex-wrap:wrap';actions.append(fmButton('Details',()=>fmDetails(d)));if(!d.is_legacy&&!fm.busy){if(d.deployment_status==='pending'&&d.deployment_date>=fmToday())actions.append(fmButton('Confirm',()=>fmAction(d,'confirm')));if(['pending','confirmed'].includes(d.deployment_status))actions.append(fmButton('Withdraw',()=>fmAction(d,'withdraw')));if(d.deployment_status==='confirmed')actions.append(fmButton('Check completion',()=>fmAction(d,'complete')));}tr.append(actions);body.append(tr);}}
fmControls();}
async function fmLoad(){if(!fmAllowed()||fm.busy)return;const req=++fm.request,auth=centralAdminState.auth,date=fe('deploymentDateFilter').value||fmToday();fm.busy=true;fm.loaded=false;fmRender();fmMessage('ferryManagementMessage','Loading ferry records...');try{const [f,d]=await Promise.all([fmRpc('get_central_admin_ferries'),fmRpc('get_daily_ferry_deployments',{p_deployment_date:date})]);if(req!==fm.request||auth!==centralAdminState.auth||!fmAllowed())return;if(!f.success||!d.success||!Array.isArray(f.ferries)||!Array.isArray(d.deployments)||d.deployment_date!==date)throw new Error('RETRIEVAL_FAILED');fm.ferries=f.ferries;fm.deployments=d.deployments;fm.date=date;fm.loaded=true;fe('deploymentOperatingNotice').hidden=false;ft('deploymentOperatingTitle',d.is_operating_day?'Regular operating day':'Non-operating day');ft('deploymentOperatingDescription',date+' — Philippine time');fmMessage('ferryManagementMessage','');}catch(e){if(req===fm.request)fmMessage('ferryManagementMessage','Unable to load ferry records: '+e.message);}finally{if(req===fm.request){fm.busy=false;fmRender();if(fe('deploymentDateFilter').value!==date)void fmLoad();}}}
function fmTab(tab){fm.tab=tab;fe('ferryInventoryPanel').hidden=tab!=='inventory';fe('dailyDeploymentsPanel').hidden=tab!=='deployments';fe('deploymentDateFilterGroup').hidden=tab!=='deployments';document.querySelectorAll('[data-ferry-tab]').forEach(b=>{const a=b.dataset.ferryTab===tab;b.classList.toggle('active',a);b.setAttribute('aria-pressed',String(a));});}
function fmDetails(d){if(!fmAllowed()||fm.busy)return;const p=fe('deploymentDetailsContent');p.replaceChildren();for(const [k,v] of Object.entries(d)){p.append(fmNode('p',k.replaceAll('_',' ')+': '+(k.endsWith('_at')?fmDateTime(v):v??'Not recorded')));}fe('deploymentDetailsModal').showModal();}
function fmCreate(){if(!fmAllowed()||fm.busy||!fm.loaded)return;const s=fe('deploymentFerrySelect');fe('createDeploymentForm').reset();s.replaceChildren(new Option('Select an operational ferry',''));for(const f of fm.ferries.filter(f=>f.ferry_type===fmMode()&&f.is_operational))s.add(new Option(f.ferry_name+' ('+f.ferry_code+')',f.ferry_id));fe('newDeploymentDate').min=fmToday();fe('newDeploymentDate').value=fm.date>=fmToday()?fm.date:fmToday();fe('deploymentFerryPreview').hidden=true;fmMessage('createDeploymentError','');fe('submitDeploymentButton').disabled=false;fe('createDeploymentModal').showModal();}
async function fmAction(d,action){if(!fmAllowed()||fm.busy||!fm.loaded)return;fm.action={d,action,eligible:false};const ctx=fm.action;fe('deploymentActionForm').reset();ft('deploymentActionTitle',({confirm:'Confirm Deployment',withdraw:'Withdraw Deployment',complete:'Completion Eligibility'})[action]);ft('deploymentActionDescription','Review the deployment before continuing.');ft('deploymentActionSummary',`${d.ferry_name} — ${d.deployment_date} — ${d.deployment_status}`);fe('withdrawalReasonGroup').hidden=action!=='withdraw';fe('deploymentWithdrawalReason').required=action==='withdraw';fe('deploymentEligibilityContent').hidden=action!=='complete';fmMessage('deploymentActionError','');const b=fe('submitDeploymentActionButton');b.textContent=action==='complete'?'Complete Deployment':action==='confirm'?'Confirm Deployment':'Withdraw Deployment';b.disabled=action==='complete';fe('deploymentActionModal').showModal();if(action==='complete'){ft('deploymentEligibilityContent','Checking eligibility...');try{const r=await fmRpc('get_deployment_completion_eligibility',{p_deployment_id:d.deployment_id});if(fm.action!==ctx||!fmAllowed()||!fe('deploymentActionModal').open)return;if(!r.success)throw new Error(fmError(r));ctx.eligible=r.eligible===true;ft('deploymentEligibilityContent',ctx.eligible?'Eligible. Manual confirmation is required.':(r.blockers||[]).join(' • ')||'Not eligible');b.disabled=!ctx.eligible;}catch(e){if(fm.action===ctx)fmMessage('deploymentActionError',e.message);}}}
async function fmMutate(name,args,modal,errorId,expected){if(fm.busy||!fmAllowed())return;const auth=centralAdminState.auth,req=++fm.request;fm.busy=true;fmControls();fmMessage(errorId,'');let ok=false;try{const r=await fmRpc(name,args);if(req!==fm.request||auth!==centralAdminState.auth||!fmAllowed())return;if(!r.success||r.response_code!==expected)throw new Error(fmError(r));ok=true;fe(modal).close();showAdminToast(expected.replaceAll('_',' '),'success');}catch(e){if(req===fm.request)fmMessage(errorId,e.message+' — Refresh records before retrying if the request outcome is uncertain.');}finally{if(req===fm.request){fm.busy=false;fmControls();if(ok){fmTab('deployments');if(args.p_deployment_date)fe('deploymentDateFilter').value=args.p_deployment_date;await fmLoad();void loadAdminOperationalData();}else{fe('submitDeploymentButton').disabled=false;fe('submitDeploymentActionButton').disabled=fm.action?.action==='complete'&&!fm.action.eligible;}}}}
function fmInstall(){fe('deploymentDateFilter').value=fmToday();document.querySelectorAll('[data-ferry-tab]').forEach(b=>b.addEventListener('click',()=>fmTab(b.dataset.ferryTab)));fe('ferryClassificationFilter').addEventListener('change',fmRender);fe('deploymentDateFilter').addEventListener('change',fmLoad);fe('refreshFerryManagementButton').addEventListener('click',fmLoad);fe('createDeploymentButton').addEventListener('click',fmCreate);document.querySelectorAll('[data-close-ferry-modal]').forEach(b=>b.addEventListener('click',()=>{if(!fm.busy)fe(b.dataset.closeFerryModal).close();}));for(const id of ['createDeploymentModal','deploymentActionModal','deploymentDetailsModal'])fe(id).addEventListener('cancel',e=>{if(fm.busy)e.preventDefault();});fe('deploymentFerrySelect').addEventListener('change',()=>{const f=fm.ferries.find(x=>x.ferry_id===fe('deploymentFerrySelect').value);fe('deploymentFerryPreview').hidden=!f;if(f)ft('deploymentFerryPreview',`Capacity ${f.max_capacity}: ${f.reservation_limit} reserved / ${f.walk_in_limit} walk-in`);});fe('createDeploymentForm').addEventListener('submit',e=>{e.preventDefault();const date=fe('newDeploymentDate').value,f= fm.ferries.find(x=>x.ferry_id===fe('deploymentFerrySelect').value&&x.ferry_type===fmMode()&&x.is_operational);if(!f||!date||date<fmToday()||new Date(date+'T00:00:00Z').getUTCDay()===0){fmMessage('createDeploymentError','Choose an operational ferry and a valid non-Sunday date.');return;}void fmMutate('create_daily_ferry_deployment',{p_ferry_id:f.ferry_id,p_deployment_date:date,p_notes:fe('deploymentNotes').value.trim()||null},'createDeploymentModal','createDeploymentError','DEPLOYMENT_CREATED');});fe('deploymentActionForm').addEventListener('submit',e=>{e.preventDefault();const a=fm.action;if(!a||a.d.is_legacy||a.action==='complete'&&!a.eligible)return;const args={p_deployment_id:a.d.deployment_id};if(a.action==='withdraw'){args.p_reason=fe('deploymentWithdrawalReason').value.trim();if(!args.p_reason){fmMessage('deploymentActionError','Withdrawal reason is required.');return;}}void fmMutate(a.action+'_daily_ferry_deployment',args,'deploymentActionModal','deploymentActionError',({confirm:'DEPLOYMENT_CONFIRMED',withdraw:'DEPLOYMENT_WITHDRAWN',complete:'DEPLOYMENT_COMPLETED'})[a.action]);});fmControls();}

// Schedule management: existing authorized RPCs only.
const sm={route:'DS',history:[],routeStatus:[],request:0,busy:false,loaded:false,tab:'home',schedules:[],deployments:[],assignments:[],trips:[],date:'',mode:'official'};
function smInstall(){fe('smDate').value=fmToday();for(const id of ['smDate','smMode'])fe(id).addEventListener('change',smLoad);fe('smRefresh').addEventListener('click',smLoad);document.querySelectorAll('[data-sm-tab]').forEach(b=>b.addEventListener('click',()=>{sm.tab=b.dataset.smTab;smRender();}));}
function smRender(){smRenderRoutes();const root=fe('smRecords');root.replaceChildren();smCustomRender();smAssignmentPanel();const mode=sm.mode;const schedules=sm.schedules.filter(s=>mode==='development'?s.schedule_type!=='official':s.schedule_type==='official');const ds=sm.deployments.filter(d=>d.ferry_type===mode&&d.deployment_status==='confirmed'&&d.ferry_status==='operational'&&!d.is_legacy);const as=sm.assignments.filter(a=>a.ferry_type===mode&&a.schedule_type===mode);const ts=sm.trips.filter(t=>t.ferry_type===mode&&t.schedule_type===mode);ft('smSummary',`${schedules.length} schedules | ${ds.length} confirmed deployments | ${as.length} assignments | ${ts.filter(t=>t.has_been_published).length} published trips`);for(const id of ['smDate','smMode','smRefresh'])fe(id).disabled=sm.busy;document.querySelectorAll('[data-sm-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.smTab===sm.tab)));if(!sm.loaded){root.append(fmNode('p','Records not loaded.'));return;}if(sm.tab==='home')return;const rows=(['schedules','custom'].includes(sm.tab)?schedules.filter(s=>sm.tab==='custom'?s.simulation_only===true:s.simulation_only!==true):['assignments','manage'].includes(sm.tab)?as:sm.tab==='history'?sm.history.filter(t=>t.ferry_type===mode):ts.filter(t=>!['completed','cancelled'].includes(t.trip_status))).filter(r=>r.route_code===sm.route);for(const r of rows){const card=fmNode('article',null,'panel');card.style.cssText='padding:16px;margin:12px 0';card.append(fmNode('h3',r.schedule_code+' | '+(r.ferry_name||r.route_name||'')),fmNode('p',`${r.first_station||'Unknown'} to ${r.last_station||'Unknown'} | ${r.schedule_type}`));if(['schedules','custom'].includes(sm.tab)){card.append(fmNode('p',`${r.first_scheduled_time||'Missing'} - ${r.last_scheduled_time||'Missing'} | ${r.is_active?'Active':'Inactive'} | ${r.is_verified?'Verified':'Unverified'}`));}else{card.append(fmNode('p',r.assignment_status||r.trip_status||r.status));}if(Array.isArray(r.stops)){const details=fmNode('details');details.append(fmNode('summary','View station stops'));for(const s of r.stops)details.append(fmNode('p',`${s.station_name}: ${s.scheduled_time|| (s.scheduled_at?fmDateTime(s.scheduled_at):s.stop_status||'Missing')}`));card.append(details);}const validDate=sm.date>=fmToday()&&new Date(sm.date+'T00:00:00Z').getUTCDay()!==0;if(!sm.busy&&validDate&&['assignments','manage'].includes(sm.tab)&&r.assignment_status==='assigned'&&!r.has_generated_trip&&!r.has_assignment_trip_mismatch&&r.deployment_status==='confirmed')card.append(fmButton('Generate trip',()=>smMutate('generate_central_admin_ferry_trip',{p_assignment_id:r.assignment_id}),'primary-button'));if(sm.tab==='history'){card.append(fmNode('p',fmDateTime(r.scheduled_start_at)+' — '+fmDateTime(r.scheduled_end_at)),fmNode('p','Mode: '+r.operation_mode),fmNode('p','Started: '+fmDateTime(r.simulation_started_at||r.actual_started_at)+' | Completed: '+fmDateTime(r.simulation_completed_at||r.actual_completed_at)));}if(sm.tab==='trips'){card.append(fmNode('p',`${fmDateTime(r.scheduled_start_at)} | Capacity ${r.max_capacity} | Reserved allocation ${r.reservation_limit} | Walk-in allocation ${r.walk_in_limit}`));if(!sm.busy&&validDate&&r.trip_status==='draft'&&!r.has_been_published&&r.deployment_status==='confirmed'&&r.ferry_status==='operational'&&r.schedule_is_active&&r.schedule_is_verified&&new Date(r.scheduled_start_at)>new Date())card.append(fmButton(r.simulation_only?'Publish simulation':'Publish actual trip',()=>smMutate(r.simulation_only?'publish_simulation_trip':'publish_ferry_trip',{p_trip_id:r.trip_id}),'primary-button'));}if(sm.tab==='trips'&&r.has_been_published){const timer=fmNode('p','Timer not loaded','sm-timer');card.append(timer);void smTimer(r.trip_id,timer);}root.append(card);}if(!rows.length)root.append(fmNode('p','No matching records.'));}
async function smLoad(){if(sm.busy||!fmAllowed())return;const auth=centralAdminState.auth;sm.busy=true;sm.loaded=false;sm.date=fe('smDate').value||fmToday();sm.mode=fe('smMode').value;smRender();ft('smMessage','Loading records...');try{const [s,d,a,t,rs,history]=await Promise.all([fmRpc('get_central_admin_schedules'),fmRpc('get_daily_ferry_deployments',{p_deployment_date:sm.date}),fmRpc('get_daily_schedule_assignments',{p_assignment_date:sm.date}),fmRpc('get_central_admin_ferry_trips',{p_trip_date:sm.date}),supabaseClient.rpc('get_route_operation_status',{p_date:sm.date}),supabaseClient.rpc('get_operation_history',{p_from_date:sm.date,p_to_date:sm.date})]);if(auth!==centralAdminState.auth||!fmAllowed())return;for(const [r,k] of [[s,'schedules'],[d,'deployments'],[a,'assignments'],[t,'trips']]){if(!r.success||!Array.isArray(r[k]))throw new Error(r.response_code||'INVALID_RESPONSE');sm[k]=r[k];}if(rs.error||history.error||!Array.isArray(rs.data)||!Array.isArray(history.data))throw new Error('ROUTE_OR_HISTORY_RETRIEVAL_FAILED');sm.routeStatus=rs.data;sm.history=history.data;sm.loaded=true;ft('smMessage','Records loaded.');}catch(e){ft('smMessage','Unable to load: '+e.message);}finally{sm.busy=false;if(fmAllowed()&&auth===centralAdminState.auth)smRender();else smReset();}}
async function smMutate(name,args){if(sm.busy||!sm.loaded||!fmAllowed())return;if(!window.confirm(name.replaceAll('_',' ')+' for '+sm.date+' ('+sm.mode+')?'))return;const auth=centralAdminState.auth;sm.busy=true;smRender();let message;try{const r=await fmRpc(name,args);message=(r.success?'Success: ':'Rejected: ')+(r.response_code||'Unknown response');}catch(e){message='Request failed: '+e.message+'; verify records before retrying.';}finally{sm.busy=false;if(auth===centralAdminState.auth&&fmAllowed()){await smLoad();ft('smMessage',message);void loadAdminOperationalData();}else smReset();}}
function smReset(){fe('smAssignPanel')?.replaceChildren();if(fe('smAssignPanel'))fe('smAssignPanel').hidden=true;sm.tab='home';++sm.request;sm.routeStatus=[];sm.history=[];fe('smRoutes')?.replaceChildren();sm.loaded=false;sm.schedules=[];sm.deployments=[];sm.assignments=[];sm.trips=[];if(fe('smRecords')){fe('smRecords').replaceChildren();ft('smSummary','');ft('smMessage','');}}

// Passenger manifests: read-only RPCs and isolated fictional preview.
const pm={request:0,trips:[],data:null};
function pmReset(){++pm.request;pm.trips=[];pm.data=null;for(const id of ['pmTrip','pmStation','pmOutput'])fe(id)?.replaceChildren();if(fe('pmPrint'))fe('pmPrint').disabled=true;}
function pmInstall(){fe('pmDate').value=fmToday();for(const id of ['pmDate','pmMode'])fe(id).addEventListener('change',pmLoad);fe('pmRefresh').addEventListener('click',pmLoad);fe('pmTrip').addEventListener('change',pmSelect);fe('pmStation').addEventListener('change',pmFetch);fe('pmPrint').addEventListener('click',()=>{if(pm.data&&fmAllowed()&&centralAdminState.activeSection==='manifests'){document.body.classList.add('pm-printing');try{window.print();}finally{document.body.classList.remove('pm-printing');}}});}
function pmClear(){pm.data=null;fe('pmOutput').replaceChildren();fe('pmPrint').disabled=true;}
function pmOptions(el,items){el.replaceChildren();for(const [value,label] of items)el.add(new Option(label,value));}
async function pmLoad(){if(!fmAllowed())return;pmReset();const req=pm.request,auth=centralAdminState.auth,mode=fe('pmMode').value,date=fe('pmDate').value;const current=()=>req===pm.request&&auth===centralAdminState.auth&&fmAllowed();ft('pmMessage','Loading trips...');if(mode==='sample'){pm.trips=[{trip_id:'sample',ferry_name:'Sample Ferry',schedule_code:'SAMPLE',stops:[{station_id:'a',station_name:'Guadalupe'},{station_id:'b',station_name:'PUP'}]}];}else{try{const r=await fmRpc('get_central_admin_ferry_trips',{p_trip_date:date});if(!current())return;if(!r.success||!Array.isArray(r.trips))throw new Error('TRIP_RETRIEVAL_FAILED');pm.trips=r.trips.filter(t=>mode==='official'?t.schedule_type==='official'&&t.ferry_type==='official':t.schedule_type!=='official'||t.ferry_type!=='official');}catch(e){if(current())ft('pmMessage','Unable to load trips: '+e.message);return;}}if(!current())return;pmOptions(fe('pmTrip'),[['','Select ferry trip'],...pm.trips.map(t=>[t.trip_id,t.schedule_code+' — '+t.ferry_name])]);ft('pmMessage',pm.trips.length?'Select a ferry trip.':'No matching trips.');if(pm.trips.length===1){fe('pmTrip').value=pm.trips[0].trip_id;pmSelect();}}
function pmSelect(){++pm.request;pmClear();const t=pm.trips.find(x=>x.trip_id===fe('pmTrip').value);pmOptions(fe('pmStation'),[['','All stations'],...(t?.stops||[]).filter(s=>s.station_id).map(s=>[s.station_id,s.station_name])]);if(t)void pmFetch();else ft('pmMessage','Select a ferry trip.');}
function pmSample(){const station=fe('pmStation').value;const rows=[['a',24,'regular','male'],['a',20,'student','female'],['b',65,'senior','female'],['b',21,'student','male'],['a',35,'regular','male']].map(([s,age,classification,gender],i)=>({full_name:'Demo Passenger '+String(i+1).padStart(2,'0'),address:'Fictional address',emergency_contact_number:'Sample only',profession:classification==='student'?'Student':'Sample occupation',age,classification,gender,origin_station:s==='a'?'Guadalupe':'PUP',destination_station:'Escolta',sampleStation:s})).filter(p=>!station||p.sampleStation===station);return {success:true,trip:{ferry_name:'Sample Ferry',trip_date:fe('pmDate').value,max_capacity:40,is_demo:true},station_name:station?(station==='a'?'Guadalupe':'PUP'):'All Stations',scheduled_departure_at:null,passengers:rows,sample:true,summary:{total_passengers:rows.length,...Object.fromEntries(['regular','senior','student','male','female'].map(k=>[k,rows.filter(p=>p.classification===k||p.gender===k).length]))}};}
async function pmFetch(){if(!fmAllowed())return;const req=++pm.request,auth=centralAdminState.auth,trip=fe('pmTrip').value,station=fe('pmStation').value,mode=fe('pmMode').value;pmClear();if(!trip)return;ft('pmMessage','Loading manifest...');try{const r=mode==='sample'?pmSample():await fmRpc('get_central_admin_passenger_manifest',{p_trip_id:trip,p_station_id:station||null});if(req!==pm.request||auth!==centralAdminState.auth||!fmAllowed())return;if(!r.success||!Array.isArray(r.passengers)||!r.summary||!r.trip||(!r.sample&&(r.trip.trip_id!==trip||r.station_id!==(station||null)||r.trip.is_demo!==(mode==='development'))))throw new Error(r.response_code||'INVALID_MANIFEST');pm.data=r;pmRender(r);ft('pmMessage',r.sample?'Fictional preview only — not an operational record.':'Boarding snapshots only. '+r.passengers.length+' records.');fe('pmPrint').disabled=false;}catch(e){if(req===pm.request){pmClear();ft('pmMessage','Unable to retrieve manifest: '+e.message);}}}
function pmRender(r){const root=fe('pmOutput');root.replaceChildren();const stats=fmNode('div',null,'statistics-grid pm-stats');for(const [k,label] of [['total_passengers','Total passengers'],['regular','Regular'],['senior','Senior'],['student','Student']]){const c=fmNode('div',null,'stat-card');c.append(fmNode('p',label),fmNode('h2',r.summary[k]??'—'));stats.append(c);}root.append(stats);const rows=r.passengers;for(let offset=0;offset<Math.max(1,rows.length);offset+=30){const page=fmNode('article',null,'pm-sheet');page.append(fmNode('h3',r.sample?'DEMONSTRATION — FICTIONAL RECORDS':r.trip.is_demo?'DEVELOPMENT — NOT OFFICIAL':'UNCERTIFIED MANIFEST PREVIEW','pm-warning'),fmNode('p','Republic of the Philippines • Office of the President'),fmNode('h3','METROPOLITAN MANILA DEVELOPMENT AUTHORITY'),fmNode('p','Pasig River Ferry Service'),fmNode('h2','PASSENGER MANIFEST'),fmNode('p','PRFS-001 Rev.4 — Revised 2025 | AGOS adaptation'),fmNode('p',`Date: ${r.trip.trip_date} | Station: ${r.station_name} | M/V Name: ${r.trip.ferry_name} | M/V Capacity: ${r.trip.max_capacity}`),fmNode('p','Schedule Time of Departure: '+(r.scheduled_departure_at?fmDateTime(r.scheduled_departure_at):'Not recorded')));const table=fmNode('table',null,'pm-table'),head=fmNode('tr');for(const h of ['No.','Name','Address','Contact # (Emergency)','Profession','Age','Gender','Signature','Destination'])head.append(fmNode('th',h));const thead=fmNode('thead');thead.append(head);table.append(thead);const body=fmNode('tbody');for(let i=0;i<30;i++){const p=rows[offset+i],tr=fmNode('tr');for(const v of [offset+i+1,...(p?[p.full_name,p.address,p.emergency_contact_number??'Not recorded',p.profession,p.age??'Not recorded',p.gender,'Unavailable',p.destination_station]:Array(8).fill(''))])tr.append(fmNode('td',v));body.append(tr);}table.append(body);page.append(table,fmNode('p','The Data Privacy Act of 2012 (Republic Act 10173).'),fmNode('p',`Trip/filter totals: ${r.summary.total_passengers} | Regular: ${r.summary.regular} | Senior: ${r.summary.senior} | Student: ${r.summary.student} | Male: ${r.summary.male} | Female: ${r.summary.female} | Cancel: Not calculated`),fmNode('p','Unclassified: '+(r.summary.unclassified??0)+' | Signatures and certification not available.'),fmNode('p','____________________ DISPATCHER     ____________________ ADMIN OFFICER','pm-sign'),fmNode('p',`Page ${offset/30+1} of ${Math.max(1,Math.ceil(rows.length/30))}`));root.append(page);}}


// Announcements: explicit classification, authorized RPCs only.
const an={request:0,formRequest:0,offset:0,limit:10,busy:false,loaded:false,data:null,edit:null,trips:[],tripBusy:false};
function anReset(){++an.request;++an.formRequest;an.busy=false;an.tripBusy=false;an.loaded=false;an.data=null;an.edit=null;an.trips=[];an.offset=0;if(fe('anDialog')?.open)fe('anDialog').close();if(fe('anForm'))fe('anForm').reset();if(fe('anRecords'))anRender();}
function anMode(){return fe('anMode').value;}
function anRender(){const r=an.data,root=fe('anRecords');root.replaceChildren();const stats=fe('anStats');stats.replaceChildren();for(const [k,label] of [['total_count','Total'],['published_count','Published'],['draft_count','Draft'],['archived_count','Archived']]){const card=fmNode('div',null,'stat-card');card.append(fmNode('p',label),fmNode('h2',r?.statistics?.[k]??'—'));stats.append(card);}ft('anNotice',anMode()==='development'?'DEVELOPMENT — visible only to authorized demo passengers.':'OFFICIAL — published notices are visible to passengers.');for(const id of ['anMode','anStatus','anRefresh'])fe(id).disabled=an.busy;fe('createAnnouncementButton').disabled=an.busy||!an.loaded||!fmAllowed();fe('anPrev').disabled=an.busy||!an.loaded||an.offset===0;fe('anNext').disabled=an.busy||!r?.pagination?.has_more;ft('anPage',r?`${r.pagination.filtered_count?an.offset+1:0}–${an.offset+r.announcements.length} of ${r.pagination.filtered_count}`:'');if(!r){root.append(fmNode('p',an.busy?'Loading…':'Records not loaded.','empty-state'));return;}for(const a of r.announcements){const card=fmNode('article',null,'an-card');const badges=fmNode('div',null,'an-actions');for(const [v,cls] of [[a.status,a.status==='published'?'success':'neutral'],[a.priority,a.priority==='urgent'?'danger':a.priority==='important'?'warning':'neutral'],[a.category,'info']])badges.append(fmNode('span',v.replaceAll('_',' '),'status-badge '+cls));card.append(badges,fmNode('h3',a.title),fmNode('p',a.message,'an-body'),fmNode('p',`Scope: ${a.ferry_name||'No trip'} / ${a.station_name||'All stations'} | Updated: ${fmDateTime(a.updated_at)}`,'ferry-muted'));const actions=fmNode('div',null,'an-actions');if(!an.busy){if(a.can_edit)actions.append(fmButton('Edit',()=>anOpen(a)));if(a.can_publish)actions.append(fmButton('Publish',()=>anAction(a,'publish'),'primary-button'));if(a.can_archive)actions.append(fmButton('Archive',()=>anAction(a,'archive'),'secondary-button ferry-danger-button'));}card.append(actions);root.append(card);}if(!r.announcements.length)root.append(fmNode('p','No matching announcements.','empty-state'));}
async function anLoad(){if(!fmAllowed()||an.busy)return;const req=++an.request,auth=centralAdminState.auth,mode=anMode(),status=fe('anStatus').value;const current=()=>req===an.request&&auth===centralAdminState.auth&&fmAllowed();an.busy=true;an.loaded=false;an.data=null;anRender();ft('anMessage','Loading announcements…');try{const r=await fmRpc('get_admin_announcements',{p_status:status||null,p_limit:an.limit,p_offset:an.offset,p_announcement_type:mode});if(!current())return;if(!r.success||r.code!=='ADMIN_ANNOUNCEMENTS_RETRIEVED'||r.announcement_type!==mode||!Array.isArray(r.announcements)||!r.statistics||!r.pagination||r.announcements.some(a=>a.announcement_type!==mode))throw new Error(fmError(r));an.data=r;an.loaded=true;ft('anMessage','Records loaded.');}catch(e){if(current())ft('anMessage','Unable to load: '+e.message);}finally{if(current()){an.busy=false;anRender();}}}
function anStationOptions(preferred=''){const t=an.trips.find(x=>x.trip_id===fe('anTrip').value);const stops=t?t.stops||[]:an.trips.flatMap(x=>x.stops||[]);const map=new Map(stops.filter(s=>s.station_id).map(s=>[s.station_id,s.station_name]));if(preferred&&!map.has(preferred)&&an.edit?.station_id===preferred)map.set(preferred,an.edit.station_name||'Existing station');pmOptions(fe('anStation'),[['','No station'],...map]);fe('anStation').value=map.has(preferred)?preferred:'';}
function anOpen(a=null){if(!fmAllowed()||an.busy||!an.loaded)return;++an.formRequest;an.edit=a;an.trips=[];an.tripBusy=false;fe('anForm').reset();ft('anHeading',a?'Edit announcement':'New announcement');ft('anScope',anMode().toUpperCase()+' — classification cannot be changed.');fe('anTitle').value=a?.title||'';fe('anBody').value=a?.message||'';fe('anCategory').value=a?.category||'general';fe('anPriority').value=a?.priority||'normal';fe('anDate').value=a?.trip_date||fmToday();pmOptions(fe('anTrip'),[['','No trip'],...(a?.trip_id?[[a.trip_id,a.ferry_name||'Existing trip']]:[])]);fe('anTrip').value=a?.trip_id||'';anStationOptions(a?.station_id||'');ft('anFormMessage','');fe('anSave').disabled=false;fe('anTripsLoad').disabled=false;fe('anDialog').showModal();}
async function anLoadTrips(){if(!fmAllowed()||an.busy||an.tripBusy)return;const req=++an.formRequest,auth=centralAdminState.auth,mode=anMode(),date=fe('anDate').value;const current=()=>req===an.formRequest&&auth===centralAdminState.auth&&fmAllowed()&&fe('anDialog').open;const oldTrip=fe('anTrip').value,oldStation=fe('anStation').value;an.tripBusy=true;fe('anSave').disabled=true;fe('anTripsLoad').disabled=true;ft('anFormMessage','Loading trips…');try{const r=await fmRpc('get_central_admin_ferry_trips',{p_trip_date:date});if(!current())return;if(!r.success||!Array.isArray(r.trips))throw new Error(fmError(r));an.trips=r.trips.filter(t=>t.schedule_type===mode&&t.ferry_type===mode);const options=an.trips.map(t=>[t.trip_id,t.schedule_code+' — '+t.ferry_name]);if(oldTrip&&!options.some(x=>x[0]===oldTrip))options.push([oldTrip,'Previously selected trip']);pmOptions(fe('anTrip'),[['','No trip'],...options]);fe('anTrip').value=oldTrip;anStationOptions(oldStation);ft('anFormMessage','Trips loaded.');}catch(e){if(current())ft('anFormMessage','Unable to load trips: '+e.message);}finally{if(current()){an.tripBusy=false;fe('anSave').disabled=false;fe('anTripsLoad').disabled=false;}}}
async function anMutate(name,args,expected,form=false){if(!fmAllowed()||an.busy||an.tripBusy)return;const req=++an.request,auth=centralAdminState.auth;const current=()=>req===an.request&&auth===centralAdminState.auth&&fmAllowed();an.busy=true;anRender();fe('anSave').disabled=true;fe('anClose').disabled=true;let msg='',ok=false;try{const r=await fmRpc(name,args);if(!current())return;if(!r.success||r.code!==expected)throw new Error(fmError(r));ok=true;msg=expected.replaceAll('_',' ');if(form)fe('anDialog').close();showAdminToast(msg,'success');}catch(e){if(current()){msg=e.message+' — Refresh records before retrying if outcome is uncertain.';if(form)ft('anFormMessage',msg);else ft('anMessage',msg);}}finally{if(current()){an.busy=false;fe('anSave').disabled=false;fe('anClose').disabled=false;if(ok){an.offset=0;await anLoad();if(fmAllowed()&&auth===centralAdminState.auth)ft('anMessage',msg);}else anRender();}}}
function anAction(a,action){if(!fmAllowed()||an.busy||a.announcement_type!==anMode())return;if(!window.confirm(`${action==='publish'?'Publish':'Archive'} ${anMode()} announcement: ${a.title}? This does not change ferry operations.`))return;void anMutate(action+'_announcement',{p_announcement_id:a.announcement_id},action==='publish'?'ANNOUNCEMENT_PUBLISHED':'ANNOUNCEMENT_ARCHIVED');}
function anInstall(){for(const id of ['anMode','anStatus'])fe(id).addEventListener('change',()=>{an.offset=0;void anLoad();});fe('anRefresh').addEventListener('click',()=>anLoad());fe('anPrev').addEventListener('click',()=>{an.offset=Math.max(0,an.offset-an.limit);void anLoad();});fe('anNext').addEventListener('click',()=>{if(an.data?.pagination?.has_more){an.offset+=an.limit;void anLoad();}});fe('createAnnouncementButton').addEventListener('click',()=>anOpen());fe('anTripsLoad').addEventListener('click',anLoadTrips);fe('anTrip').addEventListener('change',()=>anStationOptions());fe('anClose').addEventListener('click',()=>{if(!an.busy)fe('anDialog').close();});fe('anDialog').addEventListener('cancel',e=>{if(an.busy)e.preventDefault();});fe('anDialog').addEventListener('close',()=>{++an.formRequest;an.tripBusy=false;an.edit=null;an.trips=[];});fe('anForm').addEventListener('submit',e=>{e.preventDefault();if(an.busy||an.tripBusy||!fmAllowed())return;const args={p_title:fe('anTitle').value.trim(),p_message:fe('anBody').value.trim(),p_category:fe('anCategory').value,p_priority:fe('anPriority').value,p_trip_id:fe('anTrip').value||null,p_station_id:fe('anStation').value||null};if(!args.p_title||!args.p_message){ft('anFormMessage','Title and message are required.');return;}if(an.edit){args.p_announcement_id=an.edit.announcement_id;void anMutate('update_announcement',args,'ANNOUNCEMENT_UPDATED',true);}else{args.p_announcement_type=anMode();void anMutate('create_announcement',args,'ANNOUNCEMENT_CREATED',true);}});anRender();}


// Station and Coast Guard management
const st={tab:'station',request:0,busy:false,data:null};
function stReset(){++st.request;st.busy=false;st.data=null;fe('stRecords')?.replaceChildren();fe('stStats')?.replaceChildren();ft('stMessage','');}
function stInstall(){fe('cgDate').value=fmToday();fe('stTab').onclick=()=>{if(!st.busy){st.tab='station';void stLoad();}};fe('cgTab').onclick=()=>{if(!st.busy){st.tab='coast';void stLoad();}};fe('stRefresh').onclick=()=>stLoad();fe('cgDate').onchange=()=>stLoad();fe('cgMode').onchange=()=>stRender();}
function stControls(){const coast=st.tab==='coast';for(const id of ['cgDateGroup','cgModeGroup'])fe(id).hidden=!coast;for(const id of ['stTab','cgTab','stRefresh','cgDate','cgMode'])fe(id).disabled=st.busy;fe('stTab').setAttribute('aria-pressed',String(!coast));fe('cgTab').setAttribute('aria-pressed',String(coast));}
async function stLoad(){if(!fmAllowed()||st.busy)return;const req=++st.request,auth=centralAdminState.auth,coast=st.tab==='coast',date=fe('cgDate').value||fmToday();st.busy=true;st.data=null;stRender();ft('stMessage','Loading assignment records...');try{const r=await fmRpc(coast?'get_central_admin_coast_guard_assignments':'get_central_admin_station_management',coast?{p_assignment_date:date}:{});if(req!==st.request||auth!==centralAdminState.auth||!fmAllowed())return;if(!r.success||!Array.isArray(r.personnel)||!Array.isArray(r.assignments)||!Array.isArray(coast?r.deployments:r.stations)||!r.statistics||(coast&&r.assignment_date!==date))throw new Error(fmError(r));st.data=r;ft('stMessage','Records loaded.');}catch(e){if(req===st.request)ft('stMessage','Unable to load: '+e.message);}finally{if(req===st.request){st.busy=false;stRender();}}}
function stRender(){stControls();const root=fe('stRecords'),stats=fe('stStats');root.replaceChildren();stats.replaceChildren();const r=st.data;if(!r)return;const coast=st.tab==='coast',demo=fe('cgMode').value==='development';const personnel=r.personnel.filter(x=>coast?x.is_available===true:x.role==='station_admin'&&x.has_active_station_assignment===false);const targets=coast?r.deployments.filter(x=>x.is_demo===demo&&x.can_assign===true):r.stations.filter(x=>x.is_active===true&&x.has_active_assignment===false);const records=r.assignments.filter(x=>!coast||x.is_demo===demo);for(const [label,n] of [['Available personnel',personnel.length],['Eligible '+(coast?'deployments':'stations'),targets.length],['Active assignments',records.filter(x=>x.is_active).length],['Historical assignments',records.filter(x=>!x.is_active).length]]){const card=fmNode('div',null,'stat-card');card.append(fmNode('p',label),fmNode('h2',n));stats.append(card);}
const form=fmNode('form',null,'st-form');const user=fmNode('select'),target=fmNode('select');user.required=target.required=true;user.setAttribute('aria-label','Personnel');target.setAttribute('aria-label',coast?'Ferry deployment':'Station');user.add(new Option('Select personnel',''));target.add(new Option(coast?'Select deployment':'Select station',''));for(const x of personnel)user.add(new Option(x.full_name||x.user_id,x.user_id));for(const x of targets)target.add(new Option(coast?x.ferry_name:x.station_name,coast?x.deployment_id:x.station_id));const notes=fmNode('textarea');notes.maxLength=1000;notes.placeholder='Optional assignment notes';notes.setAttribute('aria-label','Assignment notes');const submit=fmNode('button','Assign','primary-button');submit.disabled=st.busy||!personnel.length||!targets.length;form.append(user,target);if(coast)form.append(notes);form.append(submit);form.onsubmit=e=>{e.preventDefault();if(!user.value||!target.value||!window.confirm('Confirm this '+(coast?'Coast Guard':'station')+' assignment?'))return;void stMutate(coast?'assign_coast_guard':'assign_station_admin',coast?{p_user_id:user.value,p_deployment_id:target.value,p_notes:notes.value.trim()||null}:{p_user_id:user.value,p_station_id:target.value},coast?'uuid':'json');};root.append(fmNode('h3','New assignment'),form);
root.append(fmNode('h3',coast?'Ferry deployments':'Station directory'));for(const x of (coast?r.deployments.filter(x=>x.is_demo===demo):r.stations)){const card=fmNode('article',null,'st-card');card.append(fmNode('strong',coast?x.ferry_name:x.station_name),fmNode('p',coast?(x.deployment_status||'')+' | '+(x.can_assign?'Eligible':'Not eligible'):(x.is_active?'Active':'Inactive')+' | '+(x.assigned_admin_name||'Unassigned')));root.append(card);}
root.append(fmNode('h3','Assignment history'));for(const x of records){const card=fmNode('article',null,'st-card');card.append(fmNode('strong',(x.full_name||x.user_id)+' - '+(coast?x.ferry_name:x.station_name)),fmNode('p',x.is_active?'Active':'Inactive'),fmNode('p','Created: '+fmDateTime(x.created_at)));if(x.notes)card.append(fmNode('p',x.notes));if(x.deactivation_reason)card.append(fmNode('p',x.deactivation_reason));if(coast&&x.can_cancel===true&&!st.busy)card.append(fmButton('Cancel assignment',()=>{const reason=window.prompt('Cancellation reason (1-500 characters)');if(reason&&reason.trim()&&reason.trim().length<=500&&window.confirm('Cancel this assignment?'))void stMutate('cancel_coast_guard_assignment',{p_assignment_id:x.assignment_id,p_reason:reason.trim()},'boolean');}));if(!coast&&x.is_active)card.append(fmNode('p','Deactivation disabled pending operational handover safeguards.','ferry-muted'));root.append(card);}if(!records.length)root.append(fmNode('p','No matching assignments.'));}
async function stMutate(name,args,type){if(st.busy||!st.data||!fmAllowed())return;const req=++st.request,auth=centralAdminState.auth;st.busy=true;stRender();let msg;try{const {data,error}=await supabaseClient.rpc(name,args);if(error)throw new Error(error.message||error.code);if(type==='uuid'?typeof data!=='string'||!/^[0-9a-f-]{36}$/i.test(data):type==='boolean'?data!==true:data?.success!==true||data.response_code!=='STATION_ADMIN_ASSIGNED')throw new Error(fmError(data||{}));msg='Assignment operation successful.';}catch(e){msg='Request rejected or uncertain: '+e.message+'; verify refreshed records.';}finally{if(req===st.request&&auth===centralAdminState.auth&&fmAllowed()){st.busy=false;await stLoad();ft('stMessage',msg+' '+fe('stMessage').textContent);void loadAdminOperationalData();}}}

function smRenderRoutes(){
 const root=fe('smRoutes'); if(!root)return; root.replaceChildren();
 for(const [code,name,from,to] of [['DS','Downstream','Pinagbuhatan','Escolta'],['US','Upstream','Escolta','Pinagbuhatan']]){
 const card=fmNode('article',null,'sm-route-card'+(sm.route===code?' selected':''));
 const records=sm.assignments.filter(a=>a.route_code===code&&a.ferry_type===sm.mode&&a.schedule_type===sm.mode&&a.deployment_status==='confirmed'&&['assigned','generated'].includes(a.assignment_status));
 const trips=sm.trips.filter(t=>t.route_code===code&&t.ferry_type===sm.mode&&t.schedule_type===sm.mode);
 const active=records.filter(a=>!trips.some(t=>t.assignment_id===a.assignment_id&&['completed','cancelled'].includes(t.trip_status)));
 card.append(fmNode('h3',name),fmNode('p',from+' → '+to),fmBadge(sm.loaded?(active.length?'active':'inactive'):'not loaded'),fmNode('p',sm.loaded?new Set(active.map(a=>a.ferry_id)).size+' assigned ferries · '+trips.filter(t=>['scheduled','boarding','in_transit','delayed'].includes(t.trip_status)).length+' active trips':'Loading status…'));
 const b=fmButton('Manage Route',()=>{sm.route=code;sm.tab='manage';smRender();fe('smAssignPanel').scrollIntoView({block:'nearest'});},'primary-button');b.disabled=sm.busy;card.append(b);root.append(card);
 }
}
async function smTimer(id,el){
 const auth=centralAdminState.auth;el.textContent='Loading timer…';
 try{const r=await fmRpc('get_ferry_operation_timer',{p_trip_id:id});if(auth!==centralAdminState.auth||!fmAllowed()||!el.isConnected)return;if(!r.success)throw new Error(fmError(r));
 const start=performance.now();const fmt=n=>{n=Math.max(0,Math.floor(n));return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,'0')).join(':');};
 const tick=()=>{if(!el.isConnected||!fmAllowed()||auth!==centralAdminState.auth||centralAdminState.activeSection!=='schedules')return;const delta=(performance.now()-start)/1000;const terminal=['completed','cancelled'].includes(r.status);const running=['in_transit','delayed'].includes(r.status);el.textContent=r.operation_mode+' · '+r.status+' | Elapsed '+fmt(r.elapsed_seconds+(running?delta:0))+' | Scheduled remaining '+fmt(r.remaining_seconds-(terminal?0:delta));if(!terminal){if(delta<30)setTimeout(tick,1000);else if(el.isConnected)void smTimer(id,el);}};tick();
 }catch(e){if(el.isConnected)el.textContent='Timer unavailable: '+e.message;}
}

function smCustomRender(){
 const root=fe('smCustom');if(!root)return;root.replaceChildren();
 if(sm.tab!=='custom'||sm.mode!=='development'||!sm.loaded||sm.busy)return;
 root.append(fmButton('Create custom simulation schedule',()=>void smCustomForm(root),'primary-button'));
}
async function smCustomForm(root){
 const route=sm.route,auth=centralAdminState.auth;
 const ids={DS:'b01a79a8-7afc-4d9c-8e29-873792321f1c',US:'1070cea8-5474-43be-905c-1e7afe24874e'};
 root.replaceChildren(fmNode('p','Loading route stations…'));
 try{
 const r=await fmRpc('get_custom_schedule_route_stations',{p_route_id:ids[route]});
 if(!r.success||!Array.isArray(r.stations)||!r.stations.length)throw new Error(r.response_code||'No stations');
 if(auth!==centralAdminState.auth||!fmAllowed()||sm.route!==route||sm.tab!=='custom'||sm.mode!=='development')return;
 const form=fmNode('form',null,'sm-custom-form');form.append(fmNode('h3','Custom timetable — '+r.route_name),fmNode('p','Simulation only. All times are Manila local time.'));
 const field=(label,type)=>{const l=fmNode('label',label);const i=fmNode('input');i.type=type;l.append(i);form.append(l);return i;};
 const code=field('Schedule code','text');code.required=true;code.placeholder='DEV-CUSTOM-01';code.pattern='DEV-[A-Z0-9-]{1,16}';
 const days=fmNode('fieldset');days.append(fmNode('legend','Operating days'));const checks=[];for(let d=1;d<=6;d++){const l=fmNode('label',['Mon','Tue','Wed','Thu','Fri','Sat'][d-1]);const i=fmNode('input');i.type='checkbox';i.checked=true;l.prepend(i);days.append(l);checks.push(i);}form.append(days);
 const stops=r.stations.map(s=>{const i=field(s.station_name,'time');i.required=true;return {station_id:s.station_id,input:i};});
 const notes=field('Notes (optional)','text');notes.maxLength=1000;
 const submit=fmNode('button','Create schedule','primary-button');submit.type='submit';form.append(submit,fmButton('Cancel',smCustomRender));
 form.addEventListener('submit',async e=>{e.preventDefault();const selected=checks.flatMap((x,i)=>x.checked?[i+1]:[]);const times=stops.map(s=>({station_id:s.station_id,scheduled_time:s.input.value}));if(!selected.length||times.some((s,i)=>i>0&&s.scheduled_time<=times[i-1].scheduled_time)){ft('smMessage','Select operating days and strictly increasing station times.');return;}await smMutate('create_custom_ferry_schedule',{p_route_id:ids[route],p_schedule_code:code.value.trim().toUpperCase(),p_operating_days:selected,p_stops:times,p_notes:notes.value.trim()||null});});
 root.replaceChildren(form);
 }catch(e){root.replaceChildren(fmNode('p','Unable to load stations: '+e.message),fmButton('Retry',()=>void smCustomForm(root)));}
}
setInterval(()=>{if(fmAllowed()&&centralAdminState.activeSection==='schedules'&&sm.loaded&&!sm.busy&&['trips','history'].includes(sm.tab))void smLoad();},30000);



function fmStatusControls(card,f){
 const wrap=fmNode('div',null,'ferry-status-controls');
 const label=fmNode('label','Operational status');
 const select=document.createElement('select');
 select.setAttribute('aria-label','Operational status for '+f.ferry_name);
 for(const value of ['operational','maintenance','inactive']){const option=document.createElement('option');option.value=value;option.textContent=value.charAt(0).toUpperCase()+value.slice(1);select.append(option);}
 select.value=f.status;
 const button=fmNode('button','Save Ferry Status','secondary-button');button.type='button';
 select.disabled=fm.busy;button.disabled=true;
 select.addEventListener('change',()=>{button.disabled=fm.busy||select.value===f.status;});
 button.addEventListener('click',async()=>{
  if(fm.busy||!fmAllowed()||!fm.loaded||select.value===f.status)return;
  const status=select.value;
  if(!window.confirm('Change '+f.ferry_name+' to '+status+'?'))return;
  const auth=centralAdminState.auth,req=++fm.request;
  fm.busy=true;fmRender();fmControls();let message='';
  try{const r=await fmRpc('set_ferry_operational_status',{p_ferry_id:f.ferry_id,p_status:status});if(!r.success||r.response_code!=='FERRY_STATUS_UPDATED')throw new Error(fmError(r));message='Ferry status updated.';}
  catch(e){message='Unable to update ferry status: '+e.message+' — verify refreshed records before retrying.';}
  finally{if(req===fm.request&&auth===centralAdminState.auth&&fmAllowed()){fm.busy=false;fmControls();await fmLoad();if(auth===centralAdminState.auth&&fmAllowed()){fmMessage('ferryManagementMessage',message);void loadAdminOperationalData();}}}
 });
 label.append(select);wrap.append(label,button);card.append(wrap);
}

// Read-only Central Admin live monitoring.
const lm={maps:{},rows:[],stations:[],stationLoaded:false,busy:false,epoch:0,server:0,received:0,ok:false};
function lmVisible(){return fmAllowed()&&['overview','monitoring'].includes(centralAdminState.activeSection)&&!document.hidden;}
function lmReset(){lm.epoch++;lm.busy=false;lm.rows=[];lm.stations=[];lm.stationLoaded=false;lm.ok=false;for(const m of Object.values(lm.maps))m.map.remove();lm.maps={};for(const id of ['overviewMap','fullTrackingMap','lmRecords'])fe(id)?.replaceChildren();ft('trackingStatus','Not connected');ft('mapLastUpdated','No location data loaded');ft('lmStatus','Not connected');}
function lmCoords(r){return r.latitude!=null&&r.longitude!=null&&Number.isFinite(Number(r.latitude))&&Number.isFinite(Number(r.longitude))&&Math.abs(Number(r.latitude))<=90&&Math.abs(Number(r.longitude))<=180;}
function lmSignal(r){const t=Date.parse(r.recorded_at);if(!lmCoords(r)||!Number.isFinite(t))return 'No GPS';if(!lm.ok)return 'Unverified / last known';const age=(lm.server+Math.max(0,Date.now()-lm.received)-t)/1000;if(age< -10)return 'Invalid timestamp';return age>60?'Signal lost':age>30?'Stale':'Live';}
function lmRows(id){const mode=id==='overviewMap'?(centralAdminState.operationsMode==='demo'?'development':'official'):fe('lmFleet').value;const route=id==='overviewMap'?'all':fe('lmRoute').value;return lm.rows.filter(r=>(mode==='all'||r.ferry_type===mode)&&(route==='all'||r.route_code===route));}
function lmMap(id){if(!window.L)return null;if(lm.maps[id])return lm.maps[id];const el=fe(id);el.replaceChildren();const map=L.map(el).setView([14.58,121.03],12);L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);return lm.maps[id]={map,stations:L.layerGroup().addTo(map),ferries:L.layerGroup().addTo(map),fitted:false};}
function lmPopup(r){const d=fmNode('div');d.append(fmNode('strong',r.ferry_name),fmNode('p',r.route_name+' | '+lmSignal(r)),fmNode('p','GPS: '+fmDateTime(r.recorded_at)));return d;}
function lmRender(fit=false){if(!lmVisible())return;const id=centralAdminState.activeSection==='overview'?'overviewMap':'fullTrackingMap';const rows=lmRows(id),m=lmMap(id);if(m){m.map.invalidateSize();m.stations.clearLayers();m.ferries.clearLayers();for(const s of lm.stations.filter(lmCoords))L.circleMarker([+s.latitude,+s.longitude],{radius:4,color:'#64748b'}).bindTooltip(fmNode('span',s.station_name)).addTo(m.stations);const bounds=[];for(const r of rows.filter(lmCoords)){const xy=[+r.latitude,+r.longitude];bounds.push(xy);const signal=lmSignal(r);L.circleMarker(xy,{radius:9,color:signal==='Live'?'#16865d':signal==='Stale'?'#d97706':'#64748b',fillOpacity:.85}).bindPopup(lmPopup(r)).bindTooltip(fmNode('span',r.ferry_name)).addTo(m.ferries);}if(bounds.length&&(fit||!m.fitted)){m.map.fitBounds(bounds,{padding:[35,35],maxZoom:15});m.fitted=true;}}const status=lm.ok?`${rows.length} ongoing trips | ${rows.filter(r=>lmSignal(r)==='Live').length} live GPS`:'Tracking unavailable; displayed positions are last known.';ft('trackingStatus',lm.ok?'Connected':'Unavailable');ft('mapLastUpdated',lm.ok?fmDateTime(new Date(lm.server)):status);ft('lmStatus',status+(window.L?'':' | Map library unavailable.')+(lm.stationLoaded?'':' | Station markers unavailable.'));const root=fe('lmRecords');if(id==='fullTrackingMap'){root.replaceChildren();for(const r of rows){const card=fmNode('article');card.append(fmNode('h3',r.ferry_name),fmNode('p',(r.ferry_code||'No code')+' | '+r.route_name+' | '+r.ferry_type),fmNode('p',r.trip_status+' | '+lmSignal(r)),fmNode('p','Scheduled arrival: '+fmDateTime(r.scheduled_end_at)),fmNode('p','Last GPS: '+fmDateTime(r.recorded_at)),fmNode('p','Speed: '+(r.speed!=null&&Number.isFinite(+r.speed)?(+r.speed*3.6).toFixed(1)+' km/h':'Unavailable')),fmNode('p','Accuracy: '+(r.accuracy!=null?Math.round(+r.accuracy)+' m':'Unavailable')));root.append(card);}if(!rows.length)root.append(fmNode('p',lm.ok?'No ongoing ferries match this filter.':'Tracking records unavailable.'));}}
async function lmLoad(){if(!lmVisible()||lm.busy)return;const epoch=lm.epoch,auth=centralAdminState.auth;lm.busy=true;try{const r=await fmRpc('get_central_admin_live_tracking');if(epoch!==lm.epoch||auth!==centralAdminState.auth||!fmAllowed())return;if(!r.success||r.response_code!=='LIVE_TRACKING_RETRIEVED'||!Array.isArray(r.ferries)||!Number.isFinite(Date.parse(r.server_time)))throw Error('INVALID_TRACKING_RESPONSE');lm.rows=r.ferries;lm.server=Date.parse(r.server_time);lm.received=Date.now();lm.ok=true;if(!lm.stationLoaded){const {data,error}=await supabaseClient.from('stations').select('station_name,latitude,longitude').eq('is_active',true);if(epoch!==lm.epoch||auth!==centralAdminState.auth||!fmAllowed())return;if(!error&&Array.isArray(data)){lm.stations=data;lm.stationLoaded=true;}}}catch(e){if(epoch===lm.epoch)lm.ok=false;}finally{if(epoch===lm.epoch){lm.busy=false;lmRender();}}}
function lmSection(){if(lmVisible()){lmRender();void lmLoad();}}
function lmInstall(){for(const id of ['lmFleet','lmRoute'])fe(id).addEventListener('change',()=>lmRender(true));fe('lmRefresh').addEventListener('click',lmLoad);fe('lmFit').addEventListener('click',()=>lmRender(true));fe('operationsModeSelector')?.addEventListener('change',()=>lmRender(true));document.addEventListener('visibilitychange',lmSection);window.setInterval(lmLoad,10000);}
initializeCentralAdminDashboard();

function smAssignmentPanel(){
 const root=fe('smAssignPanel'); root.replaceChildren();root.hidden=sm.tab!=='manage';if(root.hidden)return;
 root.append(fmNode('h3', (sm.route==='DS'?'Downstream':'Upstream')+' — Assign ferry'),fmNode('p','Choose a confirmed deployment and timetable. Assignment does not publish a trip.'));
 if(!sm.loaded||sm.busy)return;
 const day=new Date(sm.date+'T00:00:00Z').getUTCDay();
 const schedules=sm.schedules.filter(s=>s.route_code===sm.route&&s.schedule_type===sm.mode&&s.is_active&&s.is_verified&&s.route_is_active&&Array.isArray(s.operating_days)&&s.operating_days.includes(day)&&s.first_scheduled_time&&Date.parse(sm.date+'T'+s.first_scheduled_time+'+08:00')>Date.now()&&!sm.assignments.some(a=>a.schedule_id===s.schedule_id)).sort((a,b)=>a.first_scheduled_time.localeCompare(b.first_scheduled_time));
 const ds=sm.deployments.filter(d=>d.ferry_type===sm.mode&&d.deployment_status==='confirmed'&&d.ferry_status==='operational'&&!d.is_legacy);
 const ferry=fmNode('select'),method=fmNode('select'),schedule=fmNode('select');
 function field(label,el){const l=fmNode('label',label,'form-group');l.append(el);root.append(l);}
 ferry.add(new Option('Select ferry',''));for(const d of ds)ferry.add(new Option(d.ferry_name,d.deployment_id));
 method.add(new Option('Manual timetable','manual'));method.add(new Option('Next available timetable (suggestion)','auto'));
 schedule.add(new Option('Select timetable',''));for(const s of schedules)schedule.add(new Option(s.schedule_code+' | '+s.first_scheduled_time+' - '+s.last_scheduled_time+' | '+s.first_station+' to '+s.last_station,s.schedule_id));
 field('Confirmed ferry',ferry);field('Selection method',method);field('Departure timetable',schedule);
 const note=fmNode('p','Backend checks ferry conflicts and turnaround before accepting an assignment.');root.append(note);
 const button=fmButton('Assign ferry',()=>{if(ferry.value&&schedule.value)void smMutate('assign_central_admin_ferry_schedule',{p_schedule_id:schedule.value,p_deployment_id:ferry.value});},'primary-button');root.append(button);
 function update(){if(method.value==='auto')schedule.value=schedules[0]?.schedule_id||'';schedule.disabled=method.value==='auto';button.disabled=!ferry.value||!schedule.value||sm.date<fmToday()||day===0;}
 for(const el of [ferry,method,schedule])el.addEventListener('change',update);update();
 if(!ds.length||!schedules.length)root.append(fmNode('p','No confirmed ferry or future unassigned timetable available for this date.'));
 root.append(fmNode('h3','Route assignments'));
}