// ========================================
// AGOS - COAST GUARD DASHBOARD
// ========================================

let cgAssignments = [];
let cgTrips = [];
let cgSelectedTrip = null;
let cgIsLoading = false;
let cgIsStarting = false;
let cgIsEnding = false;
let cgRefreshInterval = null;
let cgOfficerId = null;


// ========================================
// DASHBOARD ELEMENTS
// ========================================

const cgElements = {
    date: document.getElementById("cgCurrentDate"),
    greeting: document.getElementById("cgGreeting"),
    avatar: document.getElementById("cgOfficerAvatar"),
    message: document.getElementById("cgDashboardMessage"),
    emptyAssignment: document.getElementById("cgEmptyAssignment"),
    activeAssignment: document.getElementById("cgActiveAssignment"),
    ferryName: document.getElementById("cgFerryName"),
    ferryCapacity: document.getElementById("cgFerryCapacity"),
    routeName: document.getElementById("cgRouteName"),
    scheduleCode: document.getElementById("cgScheduleCode"),
    tripSelect: document.getElementById("cgTripSelect"),
    tripStatus: document.getElementById("cgTripStatus"),
    departure: document.getElementById("cgDepartureTime"),
    arrival: document.getElementById("cgArrivalTime"),
    station: document.getElementById("cgCurrentStation"),
    startButton: document.getElementById("cgStartTripButton"),
    endButton: document.getElementById("cgEndTripButton")
};


// ========================================
// REFRESH ICONS
// ========================================

function refreshCgIcons() {
    if (typeof lucide !== "undefined") {
        lucide.createIcons();
    }
}


// ========================================
// DASHBOARD MESSAGE
// ========================================

function showCgMessage(message, type = "") {
    cgElements.message.textContent = message;

    cgElements.message.className =
        "cg-message" + (type ? " " + type : "");
}


// ========================================
// PHILIPPINE DATE AND TIME
// ========================================

function formatCgTime(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return new Intl.DateTimeFormat("en-PH", {
        timeZone: "Asia/Manila",
        hour: "numeric",
        minute: "2-digit",
        hour12: true
    }).format(date);
}


function getCgToday() {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Manila",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(new Date());

    const values = Object.fromEntries(
        parts.map(part => [part.type, part.value])
    );

    return `${values.year}-${values.month}-${values.day}`;
}


function updateCgGreeting(fullName) {
    const now = new Date();

    cgElements.date.textContent =
        new Intl.DateTimeFormat("en-PH", {
            timeZone: "Asia/Manila",
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric"
        }).format(now);

    const hour = Number(
        new Intl.DateTimeFormat("en-GB", {
            timeZone: "Asia/Manila",
            hour: "numeric",
            hourCycle: "h23"
        }).format(now)
    );

    let greeting = "Good evening";

    if (hour < 12) {
        greeting = "Good morning";
    } else if (hour < 18) {
        greeting = "Good afternoon";
    }

    const name = fullName?.trim() || "Officer";

    cgElements.greeting.textContent =
        `${greeting}, ${name}`;

    const initials = name
        .split(/\s+/)
        .slice(0, 2)
        .map(word => word.charAt(0).toUpperCase())
        .join("");

    cgElements.avatar.textContent =
        initials || "CG";
}


// ========================================
// TRIP STATUS
// ========================================

function formatCgStatus(status) {
    const labels = {
        scheduled: "Scheduled",
        boarding: "Boarding",
        in_transit: "In Transit",
        delayed: "Delayed",
        completed: "Completed",
        cancelled: "Cancelled",
        draft: "Draft"
    };

    return labels[status] || "No Trip";
}


function setCgTripStatus(status) {
    const allowedStatuses = [
        "scheduled",
        "boarding",
        "in_transit",
        "delayed",
        "completed",
        "cancelled",
        "draft"
    ];

    const statusClass = allowedStatuses.includes(status)
        ? status.replaceAll("_", "-")
        : "";

    cgElements.tripStatus.textContent =
        formatCgStatus(status);

    cgElements.tripStatus.className =
        "cg-status-badge" +
        (statusClass ? " " + statusClass : "");
}


// ========================================
// CHECK ONGOING TRIP
// ========================================

function isCgTripOngoing(trip) {
    return Boolean(
        trip &&
        trip.actual_started_at &&
        !trip.actual_completed_at &&
        ["in_transit", "delayed"].includes(
            trip.trip_status
        )
    );
}


// ========================================
// CHECK START TRIP ELIGIBILITY
// ========================================

function canCgStartTrip(trip) {
    if (!trip) return false;

    const anotherTripOngoing = cgTrips.some(
        item =>
            item.trip_id !== trip.trip_id &&
            isCgTripOngoing(item)
    );

    return Boolean(
        cgOfficerId &&
        trip.trip_status === "boarding" &&
        trip.trip_date === getCgToday() &&
        trip.assignment?.deployment_status === "confirmed" &&
        trip.assignment?.ferry_status === "operational" &&
        !trip.actual_started_at &&
        !trip.actual_completed_at &&
        !anotherTripOngoing
    );
}


// ========================================
// CHECK END TRIP ELIGIBILITY
// ========================================

function canCgEndTrip(trip) {
    return Boolean(
        cgOfficerId &&
        trip &&
        isCgTripOngoing(trip)
    );
}


// ========================================
// SYNCHRONIZE GPS TRACKING
// ========================================

function syncCgTracking() {
    if (typeof FerryTracking === "undefined") {
        return;
    }

    const ongoingTrip = cgTrips.find(isCgTripOngoing);

    const trackingState = FerryTracking.getState();

    if (cgOfficerId && ongoingTrip) {
        if (
            !trackingState.isTracking ||
            trackingState.activeTripId !== ongoingTrip.trip_id
        ) {
            FerryTracking.start(ongoingTrip.trip_id);
        }
    } else if (trackingState.isTracking) {
        FerryTracking.stop();
    }
}


// ========================================
// STOP GPS TRACKING
// ========================================

function stopCgTracking() {
    if (typeof FerryTracking !== "undefined") {
        FerryTracking.stop();
    }
}


// ========================================
// UPDATE TRIP CONTROL BUTTONS
// ========================================

function updateCgTripControls() {
    const isBusy =
        cgIsLoading ||
        cgIsStarting ||
        cgIsEnding;

    cgElements.startButton.disabled =
        isBusy ||
        !canCgStartTrip(cgSelectedTrip);

    cgElements.endButton.disabled =
        isBusy ||
        !canCgEndTrip(cgSelectedTrip);

    cgElements.tripSelect.disabled =
        isBusy ||
        cgTrips.length === 0 ||
        Boolean(cgTrips.find(isCgTripOngoing));
}


// ========================================
// RESET TRIP DETAILS
// ========================================

function resetCgTripDetails() {
    cgSelectedTrip = null;

    setCgTripStatus(null);

    cgElements.departure.textContent = "—";
    cgElements.arrival.textContent = "—";
    cgElements.station.textContent = "—";
    cgElements.routeName.textContent = "—";
    cgElements.scheduleCode.textContent = "—";

    updateCgTripControls();
}


// ========================================
// EMPTY ASSIGNMENT
// ========================================

function showCgEmptyAssignment() {
    cgElements.emptyAssignment.hidden = false;
    cgElements.activeAssignment.hidden = true;

    cgElements.tripSelect.replaceChildren(
        new Option("No available trips", "")
    );

    cgElements.tripSelect.disabled = true;

    resetCgTripDetails();
}


// ========================================
// DISPLAY FERRY ASSIGNMENT
// ========================================

function displayCgAssignment(assignment) {
    cgElements.emptyAssignment.hidden = true;
    cgElements.activeAssignment.hidden = false;

    cgElements.ferryName.textContent =
        assignment.ferry_name || "Assigned Ferry";

    cgElements.ferryCapacity.textContent =
        `${assignment.max_capacity}-passenger capacity`;
}


// ========================================
// DISPLAY SELECTED TRIP
// ========================================

function displayCgTrip(trip) {
    if (!trip) {
        resetCgTripDetails();
        return;
    }

    cgSelectedTrip = trip;

    displayCgAssignment(trip.assignment);

    setCgTripStatus(trip.trip_status);

    cgElements.routeName.textContent =
        trip.route_name || "—";

    cgElements.scheduleCode.textContent =
        trip.schedule_code || "—";

    cgElements.departure.textContent =
        formatCgTime(trip.scheduled_start_at);

    cgElements.arrival.textContent =
        formatCgTime(trip.scheduled_end_at);

    cgElements.station.textContent =
        trip.current_station || "Not recorded";

    updateCgTripControls();
}


// ========================================
// POPULATE TRIP SELECTOR
// ========================================

function populateCgTrips() {
    const previousTripId =
        cgSelectedTrip?.trip_id;

    cgTrips = cgAssignments.flatMap(
        assignment =>
            (assignment.trips || []).map(
                trip => ({
                    ...trip,
                    assignment: assignment
                })
            )
    );

    cgTrips.sort(
        (a, b) =>
            new Date(a.scheduled_start_at) -
            new Date(b.scheduled_start_at)
    );

    cgElements.tripSelect.replaceChildren();

    if (cgTrips.length === 0) {
        cgElements.tripSelect.add(
            new Option("No available trips", "")
        );

        resetCgTripDetails();
        return;
    }

    cgTrips.forEach(function (trip) {
        const label =
            `${trip.schedule_code} · ` +
            `${formatCgTime(trip.scheduled_start_at)} · ` +
            `${formatCgStatus(trip.trip_status)}`;

        cgElements.tripSelect.add(
            new Option(label, trip.trip_id)
        );
    });

    const ongoingTrip =
        cgTrips.find(isCgTripOngoing);

    const previousTrip = cgTrips.find(
        trip => trip.trip_id === previousTripId
    );

    const boardingTrip = cgTrips.find(
        trip => trip.trip_status === "boarding"
    );

    const scheduledTrip = cgTrips.find(
        trip => trip.trip_status === "scheduled"
    );

    const selectedTrip =
        ongoingTrip ||
        previousTrip ||
        boardingTrip ||
        scheduledTrip ||
        cgTrips[0];

    cgElements.tripSelect.value =
        selectedTrip.trip_id;

    displayCgTrip(selectedTrip);
}


// ========================================
// RETRIEVE DASHBOARD
// ========================================

async function loadCgDashboard(force = false) {
    if (
        cgIsLoading ||
        !cgOfficerId ||
        ((cgIsStarting || cgIsEnding) && !force)
    ) {
        return false;
    }

    cgIsLoading = true;

    updateCgTripControls();

    try {
        const {
            data: userData,
            error: userError
        } = await supabaseClient.auth.getUser();

        if (
            userError ||
            userData.user?.id !== cgOfficerId
        ) {
            stopCgTracking();

            redirectCoastGuardToLogin();

            return false;
        }

        const { data, error } =
            await supabaseClient.rpc(
                "get_coast_guard_dashboard"
            );

        if (error) throw error;

        if (
            !data ||
            data.success !== true ||
            !Array.isArray(data.assignments)
        ) {
            throw new Error(
                "Invalid dashboard response."
            );
        }

        if (!cgOfficerId) return false;

        cgAssignments = data.assignments;

        if (
            cgElements.message.classList.contains("error") &&
            !cgIsStarting &&
            !cgIsEnding
        ) {
            showCgMessage("");
        }

        if (cgAssignments.length === 0) {
            cgTrips = [];

            syncCgTracking();

            showCgEmptyAssignment();

            return true;
        }

        displayCgAssignment(cgAssignments[0]);

        populateCgTrips();

        syncCgTracking();

        return true;

    } catch (error) {
        console.error(
            "Dashboard retrieval failed:",
            error.code || error.name
        );

        cgAssignments = [];
        cgTrips = [];

        syncCgTracking();

        showCgEmptyAssignment();

        cgElements.emptyAssignment.hidden = true;

        showCgMessage(
            "Unable to retrieve ferry information. AGOS will retry automatically.",
            "error"
        );

        return false;

    } finally {
        cgIsLoading = false;

        updateCgTripControls();
    }
}


// ========================================
// START BUTTON LOADING STATE
// ========================================

function setCgStartLoading(loading) {
    cgElements.startButton.innerHTML = loading
        ? `
            <i data-lucide="loader-circle"
               class="cg-loading-spinner"></i>
            <span>Starting Ferry Trip...</span>
          `
        : `
            <i data-lucide="play-circle"></i>
            <span>Start Ferry Trip</span>
          `;

    refreshCgIcons();

    updateCgTripControls();
}


// ========================================
// END BUTTON LOADING STATE
// ========================================

function setCgEndLoading(loading) {
    cgElements.endButton.innerHTML = loading
        ? `
            <i data-lucide="loader-circle"
               class="cg-loading-spinner"></i>
            <span>Ending Ferry Trip...</span>
          `
        : `
            <i data-lucide="square"></i>
            <span>End Ferry Trip</span>
          `;

    refreshCgIcons();

    updateCgTripControls();
}


// ========================================
// START FERRY TRIP
// ========================================

async function startCgTrip() {
    if (
        cgIsStarting ||
        cgIsEnding ||
        cgIsLoading ||
        !canCgStartTrip(cgSelectedTrip)
    ) {
        return;
    }

    const trip = cgSelectedTrip;

    const confirmed = window.confirm(
        `Start ferry trip ${trip.schedule_code}?\n\n` +
        `Ferry: ${trip.assignment.ferry_name}\n` +
        `Route: ${trip.route_name}\n` +
        `Scheduled departure: ${formatCgTime(trip.scheduled_start_at)}\n\n` +
        "Confirm only when the ferry is ready to depart."
    );

    if (!confirmed) return;

    cgIsStarting = true;

    setCgStartLoading(true);

    showCgMessage("");

    try {
        const {
            data: userData,
            error: userError
        } = await supabaseClient.auth.getUser();

        if (
            userError ||
            userData.user?.id !== cgOfficerId
        ) {
            stopCgTracking();

            redirectCoastGuardToLogin();

            return;
        }

        const { data, error } =
            await supabaseClient.rpc(
                "start_ferry_trip",
                {
                    p_trip_id: trip.trip_id
                }
            );

        if (error) throw error;

        if (data !== true) {
            throw new Error(
                "Trip start was not confirmed."
            );
        }

        const refreshed =
            await loadCgDashboard(true);

        if (refreshed) {
            showCgMessage(
                "Ferry trip started successfully! Check the GPS panel for tracking status.",
                "success"
            );
        } else {
            showCgMessage(
                "Trip started, but dashboard refresh failed. Please reload the page.",
                "warning"
            );
        }

    } catch (error) {
        console.error(
            "Start ferry trip failed:",
            error.code || error.name
        );

        await loadCgDashboard(true);

        showCgMessage(
            "Unable to confirm the trip start. Check the updated trip status before trying again.",
            "error"
        );

    } finally {
        cgIsStarting = false;

        setCgStartLoading(false);
    }
}


// ========================================
// END FERRY TRIP
// ========================================

async function endCgTrip() {
    if (
        cgIsEnding ||
        cgIsStarting ||
        cgIsLoading ||
        !canCgEndTrip(cgSelectedTrip)
    ) {
        return;
    }

    const trip = cgSelectedTrip;

    const confirmed = window.confirm(
        `End ferry trip ${trip.schedule_code}?\n\n` +
        `Ferry: ${trip.assignment.ferry_name}\n` +
        `Route: ${trip.route_name}\n\n` +
        "Confirm only when the ferry has finished its trip.\n\n" +
        "GPS tracking will stop."
    );

    if (!confirmed) return;

    cgIsEnding = true;

    setCgEndLoading(true);

    showCgMessage("");

    try {
        // Recheck authenticated officer.

        const {
            data: userData,
            error: userError
        } = await supabaseClient.auth.getUser();

        if (
            userError ||
            userData.user?.id !== cgOfficerId
        ) {
            stopCgTracking();

            redirectCoastGuardToLogin();

            return;
        }

        // Call the secure Supabase function.

        const { data, error } =
            await supabaseClient.rpc(
                "end_ferry_trip",
                {
                    p_trip_id: trip.trip_id
                }
            );

        if (error) throw error;

        if (data !== true) {
            throw new Error(
                "Trip completion was not confirmed."
            );
        }

        // Stop GPS only after successful completion.

        stopCgTracking();

        // Prevent stale local trip data from
        // restarting GPS tracking.

        cgTrips = cgTrips.filter(
            item => item.trip_id !== trip.trip_id
        );

        cgSelectedTrip = null;

        setCgTripStatus("completed");

        updateCgTripControls();

        // Retrieve the latest database status.

        const refreshed =
            await loadCgDashboard(true);

        if (refreshed) {
            const completedTrip = cgTrips.find(
                item => item.trip_id === trip.trip_id
            );

            if (
                completedTrip &&
                completedTrip.trip_status === "completed" &&
                !cgTrips.some(isCgTripOngoing)
            ) {
                cgElements.tripSelect.value =
                    completedTrip.trip_id;

                displayCgTrip(completedTrip);
            }

            showCgMessage(
                "Ferry trip completed successfully! GPS tracking has stopped for this trip.",
                "success"
            );

        } else {
            showCgMessage(
                "Trip completed and GPS stopped, but dashboard refresh failed. Please reload the page.",
                "warning"
            );
        }

    } catch (error) {
        console.error(
            "End ferry trip failed:",
            error.code || error.name
        );

        // Recheck the database before retrying.
        // GPS continues if the trip remains ongoing.

        await loadCgDashboard(true);

        showCgMessage(
            "Unable to confirm trip completion. Check the updated trip status before trying again.",
            "error"
        );

    } finally {
        cgIsEnding = false;

        setCgEndLoading(false);
    }
}


// ========================================
// EVENT LISTENERS
// ========================================

cgElements.tripSelect.addEventListener(
    "change",
    function () {
        const selectedTrip = cgTrips.find(
            trip =>
                trip.trip_id ===
                cgElements.tripSelect.value
        );

        displayCgTrip(selectedTrip);
    }
);


cgElements.startButton.addEventListener(
    "click",
    startCgTrip
);


cgElements.endButton.addEventListener(
    "click",
    endCgTrip
);


// ========================================
// INITIALIZE DASHBOARD
// ========================================

async function initializeCgDashboard() {
    const auth = await coastGuardAuthReady;

    if (!auth) return;

    cgOfficerId = auth.user.id;

    updateCgGreeting(auth.profile.full_name);

    await loadCgDashboard();

    if (!cgOfficerId) return;

    cgRefreshInterval = setInterval(
        function () {
            updateCgGreeting(auth.profile.full_name);

            loadCgDashboard();
        },
        15000
    );
}


// ========================================
// MONITOR LOGOUT
// ========================================

supabaseClient.auth.onAuthStateChange(
    function (event) {
        if (event === "SIGNED_OUT") {
            clearInterval(cgRefreshInterval);

            cgOfficerId = null;
            cgAssignments = [];
            cgTrips = [];

            stopCgTracking();

            resetCgTripDetails();
        }
    }
);


// ========================================
// START DASHBOARD
// ========================================

document.getElementById('cgRetryGps')?.addEventListener('click', () => {
    const trip = cgTrips.find(isCgTripOngoing);
    if (cgOfficerId && trip) FerryTracking.retry(trip.trip_id);
    else showCgMessage('Start an authorized ferry trip before retrying GPS.', 'warning');
});
initializeCgDashboard();
