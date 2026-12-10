// ========================================
// AGOS - PASSENGER LIVE TRACKING
// ========================================

let trackingMap = null;
let trackingTileLayer = null;
let trackingStationLayer = null;
let trackingFerryLayer = null;
let trackingFerryMarker = null;
let trackingMarkerTripId = null;
let trackingMarkerState = null;
let trackingStations = [];
let trackingStationBounds = null;
let isLoadingStations = false;

let activeTrackingFerries = [];
let selectedTrackingTrip = null;
let trackingRequestBusy = false;
let trackingVersion = 0;
let trackingRefreshTimer = null;
let trackingSignalTimer = null;
let trackingServerOffset = 0;
let trackingDataFailed = false;
let trackingRealtimeChannel = null;
let trackingRealtimeRefreshTimer = null;
let trackingRealtimePending = false;

const TRACKING_DEFAULT_CENTER = [14.5830, 121.0250];
const TRACKING_DEFAULT_ZOOM = 13;

const TRACKING_REFRESH_INTERVAL = 10000;
const TRACKING_STALE_THRESHOLD = 30000;
const TRACKING_LOST_THRESHOLD = 60000;


// ========================================
// TRACKING PAGE ELEMENTS
// ========================================

const trackingLayout =
    document.querySelector("[data-protected]");

const trackingElements = {

    map:
        document.getElementById("ferryMap"),

    mapEmptyState:
        document.getElementById("mapEmptyState"),

    message:
        document.getElementById("trackingMessage"),

    refreshButton:
        document.getElementById("refreshTrackingButton"),

    locateButton:
        document.getElementById("locateFerryButton"),

    resetButton:
        document.getElementById("resetMapButton"),

    ferrySelect:
        document.getElementById("ferrySelect"),

    route:
        document.getElementById("trackingRoute"),

    ferryName:
        document.getElementById("trackingFerryName"),

    ferryDescription:
        document.getElementById("trackingFerryDescription"),

    tripStatus:
        document.getElementById("trackingTripStatus"),

    eta:
        document.getElementById("trackingEta"),

    speed:
        document.getElementById("trackingSpeed"),

    origin:
        document.getElementById("trackingOrigin"),

    destination:
        document.getElementById("trackingDestination"),

    signalStatus:
        document.getElementById("trackingSignalStatus"),

    lastUpdate:
        document.getElementById("trackingLastUpdate")

};


// ========================================
// DISPLAY MESSAGE
// ========================================

function showTrackingMessage(message, type = "") {

    trackingElements.message.textContent = message;

    trackingElements.message.className =
        "tracking-message" +
        (type ? " " + type : "");

}


// ========================================
// VALIDATE GPS COORDINATES
// ========================================

function hasValidStationCoordinates(station) {

    if (
        station.latitude == null ||
        station.longitude == null
    ) {
        return false;
    }

    const latitude = Number(station.latitude);
    const longitude = Number(station.longitude);

    return (
        Number.isFinite(latitude) &&
        Number.isFinite(longitude) &&
        latitude >= -90 &&
        latitude <= 90 &&
        longitude >= -180 &&
        longitude <= 180
    );

}


// ========================================
// CREATE STATION MARKER ICON
// ========================================

function createStationIcon() {

    return L.divIcon({

        className: "station-marker-icon",

        html: '<div class="station-marker"></div>',

        iconSize: [12, 12],

        iconAnchor: [6, 6],

        tooltipAnchor: [0, -8]

    });

}


// ========================================
// CREATE STATION POPUP
// ========================================

function createStationPopup(station) {

    const container = document.createElement("div");

    const stationName = document.createElement("strong");

    stationName.textContent =
        station.station_name + " Ferry Station";

    const stationCode = document.createElement("p");

    stationCode.textContent =
        "Station Code: " + station.station_code;

    const stationStatus = document.createElement("p");

    stationStatus.textContent =
        "Station status: Active";

    container.appendChild(stationName);
    container.appendChild(stationCode);
    container.appendChild(stationStatus);

    return container;

}


// ========================================
// DISPLAY STATION MARKERS
// ========================================

function displayStationMarkers() {

    if (!trackingMap || !trackingStationLayer) {
        return;
    }

    trackingStationLayer.clearLayers();

    const stationPositions = [];

    trackingStations.forEach(function (station) {

        const latitude = Number(station.latitude);

        const longitude = Number(station.longitude);

        const position = [latitude, longitude];

        const marker = L.marker(position, {

            icon: createStationIcon(),

            title: station.station_name,

            keyboard: true,

            alt: station.station_name + " Ferry Station"

        });


        // Station name tooltip

        const tooltip = document.createElement("span");

        tooltip.textContent = station.station_name;

        marker.bindTooltip(tooltip, {

            permanent: false,

            direction: "top",

            className: "station-tooltip",

            opacity: 1

        });


        // Station information popup

        marker.bindPopup(
            createStationPopup(station)
        );


        // Add marker to map

        marker.addTo(trackingStationLayer);

        stationPositions.push(position);

    });


    // Calculate station map boundaries

    if (stationPositions.length > 0) {

        trackingStationBounds =
            L.latLngBounds(stationPositions);

        resetTrackingMap();

    } else {

        trackingStationBounds = null;

    }

}


// ========================================
// RETRIEVE STATIONS FROM SUPABASE
// ========================================

async function loadTrackingStations() {

    if (isLoadingStations || !trackingMap) {
        return;
    }

    isLoadingStations = true;

    try {

        showTrackingMessage(
            "Loading ferry stations..."
        );


        // Verify authenticated user

        const {
            data: userData,
            error: userError
        } = await supabaseClient.auth.getUser();

        if (userError || !userData.user) {

            throw new Error(
                "Passenger authentication is required."
            );

        }


        // Retrieve active stations

        const {
            data,
            error
        } = await supabaseClient

            .from("stations")

            .select(`
                id,
                station_code,
                station_name,
                latitude,
                longitude,
                is_active
            `)

            .eq("is_active", true)

            .order("station_name", {
                ascending: true
            });


        if (error) {
            throw error;
        }

        if (trackingLayout.hidden) {
            return;
        }


        // Validate coordinates

        trackingStations = (data || []).filter(
            hasValidStationCoordinates
        );


        // Display markers

        displayStationMarkers();


        if (trackingStations.length === 0) {

            showTrackingMessage(
                "No ferry stations are currently available on the map.",
                "warning"
            );

            return;

        }


        console.log(
            "AGOS ferry stations loaded:",
            trackingStations.length
        );


        if (trackingStations.length !== data.length) {

            showTrackingMessage(
                "Some stations have missing or invalid coordinates.",
                "warning"
            );

        } else {

            showTrackingMessage("");

        }

    } catch (error) {

        console.error(
            "Unable to load ferry stations:",
            error
        );

        trackingStations = [];

        trackingStationBounds = null;

        if (trackingStationLayer) {

            trackingStationLayer.clearLayers();

        }

        showTrackingMessage(
            "Unable to load ferry stations. Please refresh the page.",
            "error"
        );

    } finally {

        isLoadingStations = false;

    }

}


// ========================================
// INITIALIZE LEAFLET MAP
// ========================================

function initializeTrackingMap() {

    if (trackingMap) return;

    if (typeof L === "undefined") {

        showTrackingMessage(
            "Unable to load the map library. Please check your internet connection.",
            "error"
        );

        return;

    }

    try {

        trackingMap = L.map("ferryMap", {

            center: TRACKING_DEFAULT_CENTER,

            zoom: TRACKING_DEFAULT_ZOOM,

            minZoom: 10,

            maxZoom: 19,

            zoomControl: false,

            attributionControl: true,

            scrollWheelZoom: true,

            dragging: true,

            touchZoom: true,

            doubleClickZoom: true

        });


        // OpenStreetMap tiles

        trackingTileLayer = L.tileLayer(

            "https://tile.openstreetmap.org/{z}/{x}/{y}.png",

            {
                maxZoom: 19,

                attribution:
                    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            }

        ).addTo(trackingMap);


        // Map zoom controls

        L.control.zoom({

            position: "bottomleft"

        }).addTo(trackingMap);


        // Station marker layer

        trackingStationLayer = L.layerGroup()

            .addTo(trackingMap);

            // Ferry marker layer

trackingFerryLayer = L.layerGroup()

    .addTo(trackingMap);


        // Handle map tile errors

        trackingTileLayer.on("tileerror", function () {

            showTrackingMessage(
                "Some map tiles could not load. Check your internet connection.",
                "warning"
            );

        });


        // Hide map placeholder

        trackingElements.mapEmptyState.hidden = true;


        // Enable map reset

        trackingElements.resetButton.disabled = false;


        // Ferry marker functionality comes later

        trackingElements.locateButton.disabled = true;

        trackingElements.refreshButton.disabled = true;

        trackingElements.ferrySelect.disabled = true;


        // Recalculate map dimensions

        requestAnimationFrame(function () {

            if (trackingMap) {

                trackingMap.invalidateSize();

            }

        });


        console.log(
            "AGOS passenger tracking map initialized."
        );


        // Load station data first

        loadTrackingStations().then(function () {

            if (!trackingLayout.hidden) {

                startActiveTracking();

            }

        });

    } catch (error) {

        console.error(
            "Map initialization failed:",
            error
        );

        if (trackingMap) {

            trackingMap.remove();

            trackingMap = null;

        }

        trackingStationLayer = null;

        trackingElements.mapEmptyState.hidden = false;

        trackingElements.resetButton.disabled = true;

        showTrackingMessage(
            "Unable to initialize the ferry map.",
            "error"
        );

    }

}


// ========================================
// RESET MAP VIEW
// ========================================

function resetTrackingMap() {

    if (!trackingMap) return;

    trackingMap.invalidateSize();

    if (
        trackingStationBounds &&
        trackingStationBounds.isValid()
    ) {

        trackingMap.fitBounds(

            trackingStationBounds,

            {
                padding: [35, 35],

                maxZoom: 15,

                animate: false
            }

        );

    } else {

        trackingMap.setView(

            TRACKING_DEFAULT_CENTER,

            TRACKING_DEFAULT_ZOOM,

            {
                animate: false
            }

        );

    }

}


// ========================================
// FORMAT PHILIPPINE TIME
// ========================================

function formatTrackingTime(timestamp) {

    if (!timestamp) return "—";

    const date = new Date(timestamp);

    if (!Number.isFinite(date.getTime())) {
        return "—";
    }

    return new Intl.DateTimeFormat("en-PH", {

        timeZone: "Asia/Manila",

        hour: "numeric",

        minute: "2-digit",

        second: "2-digit",

        hour12: true

    }).format(date);

}


// ========================================
// FORMAT FERRY SPEED
// ========================================

function formatTrackingSpeed(speed) {

    if (
        typeof speed !== "number" ||
        !Number.isFinite(speed) ||
        speed < 0
    ) {
        return "—";
    }

    // Convert meters per second to kilometers per hour

    const knots = speed * 3.6;

    return knots.toFixed(1) + " km/h";

}


// ========================================
// UPDATE STATUS BADGES
// ========================================

function setTrackingBadge(
    element,
    label,
    state,
    baseClass
) {

    element.textContent = label;

    element.className =
        baseClass +
        (state ? " " + state : "");

}


// ========================================
// MONITOR GPS SIGNAL STATUS
// ========================================

// ========================================
// CREATE LIVE FERRY ICON
// ========================================

function createTrackingFerryIcon(state) {

    const markerClass =
        state === "stale"
            ? " stale"
            : state === "lost"
                ? " lost"
                : "";

    return L.divIcon({

        className: "ferry-marker-icon",

        html: `
            <div class="ferry-marker${markerClass}"
                 style="display:flex;
                        align-items:center;
                        justify-content:center;">

                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="white"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round">

                    <path d="M12 10.189V14"/>

                    <path d="M12 2v3"/>

                    <path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6"/>

                    <path d="M19 21c-1.5 0-2.5-1-3.5-2-1 1-2 2-3.5 2s-2.5-1-3.5-2c-1 1-2 2-3.5 2"/>

                    <path d="M7 19l-3.5-5.5L12 10l8.5 3.5L17 19"/>

                </svg>

            </div>
        `,

        iconSize: [42, 42],

        iconAnchor: [21, 21],

        popupAnchor: [0, -23],

        tooltipAnchor: [0, -23]

    });

}


// ========================================
// CREATE FERRY INFORMATION POPUP
// ========================================

function createTrackingFerryPopup(ferry, state) {

    const container =
        document.createElement("div");

    const name =
        document.createElement("strong");

    name.textContent =
        ferry.ferry_name || "Unnamed Ferry";

    const route =
        document.createElement("p");

    route.textContent =
        "Route: " + (ferry.route_name || "—");

    const destination =
        document.createElement("p");

    destination.textContent =
        "Destination: " +
        (ferry.destination_station || "—");

    const tripStatus =
        document.createElement("p");

    tripStatus.textContent =
        "Trip status: " +
        (
            ferry.trip_status === "delayed"
                ? "Delayed"
                : "In Transit"
        );

    const gpsStatus =
        document.createElement("p");

    const statusLabels = {

        live: "Live",

        stale: "Stale — Last known position",

        lost: "Signal Lost — Last known position"

    };

    gpsStatus.textContent =
        "GPS: " +
        (statusLabels[state] || "Unavailable");

    const lastUpdate =
        document.createElement("p");

    lastUpdate.textContent =
        "Last updated: " +
        formatTrackingTime(ferry.recorded_at);

    container.appendChild(name);
    container.appendChild(route);
    container.appendChild(destination);
    container.appendChild(tripStatus);
    container.appendChild(gpsStatus);
    container.appendChild(lastUpdate);

    return container;

}


// ========================================
// REMOVE FERRY MARKER
// ========================================

function removeTrackingFerryMarker() {

    if (trackingFerryLayer) {

        trackingFerryLayer.clearLayers();

    }

    trackingFerryMarker = null;

    trackingMarkerTripId = null;

    trackingMarkerState = null;

    trackingElements.locateButton.disabled = true;

}


// ========================================
// DISPLAY AND UPDATE FERRY MARKER
// ========================================

function updateTrackingFerryMarker(ferry, state) {

    if (

        !trackingMap ||

        !trackingFerryLayer ||

        trackingLayout.hidden ||

        trackingDataFailed ||

        !ferry ||

        !hasValidStationCoordinates(ferry) ||

        !Number.isFinite(Date.parse(ferry.recorded_at)) ||

        !["live", "stale", "lost"].includes(state)

    ) {

        removeTrackingFerryMarker();

        return;

    }


    const position = [

        Number(ferry.latitude),

        Number(ferry.longitude)

    ];


    // Check whether a different ferry was selected

    const isDifferentFerry =

        trackingMarkerTripId !== ferry.trip_id;


    // Create marker for newly selected ferry

    if (!trackingFerryMarker || isDifferentFerry) {

        removeTrackingFerryMarker();

        trackingFerryMarker = L.marker(position, {

            icon: createTrackingFerryIcon(state),

            title: ferry.ferry_name,

            alt: ferry.ferry_name + " GPS location",

            keyboard: true,

            zIndexOffset: 1000

        });


        trackingFerryMarker.bindPopup(

            createTrackingFerryPopup(ferry, state)

        );


        const tooltip =
            document.createElement("span");

        tooltip.textContent =
            ferry.ferry_name || "Ferry";


        trackingFerryMarker.bindTooltip(tooltip, {

            direction: "top",

            permanent: false,

            opacity: 1

        });


        trackingFerryMarker.addTo(

            trackingFerryLayer

        );


        trackingMarkerTripId = ferry.trip_id;

        trackingMarkerState = state;
        trackingMap.setView(position, Math.max(trackingMap.getZoom(), 15), {animate:false});

        console.log(

            "AGOS ferry marker created:",

            ferry.ferry_name

        );

    } else {


        // Update marker coordinates

        const previousPosition =
            trackingFerryMarker.getLatLng();


        const positionChanged =

            previousPosition.lat !== position[0] ||

            previousPosition.lng !== position[1];


        if (positionChanged) {

            trackingFerryMarker.setLatLng(position);

            console.log(

                "AGOS ferry marker moved:",

                position

            );

        }


        // Update marker color when GPS status changes

        if (trackingMarkerState !== state) {

            trackingFerryMarker.setIcon(

                createTrackingFerryIcon(state)

            );

            trackingMarkerState = state;

        }


        // Refresh ferry popup information

        trackingFerryMarker.setPopupContent(

            createTrackingFerryPopup(ferry, state)

        );

    }


    // Enable Locate Ferry button

    trackingElements.locateButton.disabled = false;

}


// ========================================
// LOCATE SELECTED FERRY
// ========================================

function locateTrackingFerry() {

    if (

        !trackingMap ||

        !trackingFerryMarker ||

        !selectedTrackingTrip ||

        trackingLayout.hidden

    ) {

        return;

    }


    const position =
        trackingFerryMarker.getLatLng();


    trackingMap.invalidateSize();


    trackingMap.setView(

        position,

        Math.max(trackingMap.getZoom(), 16),

        {

            animate: true

        }

    );


    trackingFerryMarker.openPopup();

}


// ========================================
// LOCATE FERRY BUTTON EVENT
// ========================================

trackingElements.locateButton.addEventListener(

    "click",

    locateTrackingFerry

);

function updateTrackingSignal() {

    const ferry = selectedTrackingTrip;

    let label = "Standby";

    let state = "";

    let lastUpdate = "—";

    let isFresh = false;


    if (trackingDataFailed) {

        label = "Unavailable";

        state = "error";

    } else if (ferry) {

        const timestamp = ferry.recorded_at
            ? Date.parse(ferry.recorded_at)
            : NaN;


        if (
            !Number.isFinite(timestamp) ||
            !hasValidStationCoordinates(ferry)
        ) {

            label = "Waiting for GPS";

        } else {

            const serverNow =
                Date.now() + trackingServerOffset;

            const age = timestamp > serverNow + 10000 ? Infinity : Math.max(0, serverNow - timestamp);

            lastUpdate = formatTrackingTime(
                ferry.recorded_at
            );


            if (age < TRACKING_STALE_THRESHOLD) {

                label = "Live";

                state = "live";

                isFresh = true;

            } else if (age < TRACKING_LOST_THRESHOLD) {

                label = "Stale";

                state = "stale";

            } else {

                label = "Signal Lost";

                state = "lost";

            }

        }

    }


    // Update GPS status badge

    setTrackingBadge(

        trackingElements.signalStatus,

        label,

        state,

        "signal-status-badge"

    );


    // Update last GPS transmission time

    trackingElements.lastUpdate.textContent =
        lastUpdate;


    // Update map live indicator

    const liveDot =
        document.querySelector(".map-live-dot");

    if (liveDot) {

        liveDot.classList.toggle(
            "active",
            isFresh
        );

    }


    const accuracy = document.getElementById("trackingAccuracy");
    accuracy.textContent = ferry && !trackingDataFailed && ["live", "stale", "lost"].includes(state) && ferry.accuracy != null && Number.isFinite(Number(ferry.accuracy)) && Number(ferry.accuracy) >= 0 ? "±" + Math.round(Number(ferry.accuracy)) + " m" : "—";
    document.getElementById("trackingMapLabel").textContent = isFresh ? "PASIG RIVER · LIVE POSITION" : ["stale", "lost"].includes(state) ? "PASIG RIVER · LAST KNOWN POSITION" : "PASIG RIVER · TRACKING";

    // Only show speed from a fresh GPS reading

    trackingElements.speed.textContent =
        isFresh && ferry
            ? formatTrackingSpeed(ferry.speed)
            : "—";
            // Synchronize ferry marker with GPS status

updateTrackingFerryMarker(ferry, state);

}


// ========================================
// DISPLAY SELECTED FERRY INFORMATION
// ========================================

function displaySelectedTrackingFerry() {

    selectedTrackingTrip =
        activeTrackingFerries.find(function (ferry) {

            return ferry.trip_id ===
                trackingElements.ferrySelect.value;

        }) || null;


    const ferry = selectedTrackingTrip;


    // No available ferry

    if (!ferry) {

        trackingElements.route.textContent =
            "Pasig River Ferry Service";

        trackingElements.ferryName.textContent =
            "No Ferry Selected";

        trackingElements.ferryDescription.textContent =
            trackingDataFailed
                ? "Unable to retrieve ferry information."
                : "No ongoing ferry trips are available.";

        setTrackingBadge(

            trackingElements.tripStatus,

            "Unavailable",

            "",

            "trip-status-badge"

        );

        trackingElements.eta.textContent =
            "Unavailable";

        trackingElements.speed.textContent =
            "—";

        trackingElements.origin.textContent =
            "—";

        trackingElements.destination.textContent =
            "—";

        updateTrackingSignal();

        return;

    }


    // Ferry route header

    const routeText = [

        ferry.origin_station,

        ferry.destination_station

    ].filter(Boolean).join(" → ");

    trackingElements.route.textContent =
        routeText ||
        ferry.route_name ||
        "Pasig River Ferry Service";


    // Ferry name

    trackingElements.ferryName.textContent =
        ferry.ferry_name || "Unnamed Ferry";


    // Ferry description

    trackingElements.ferryDescription.textContent = [

        ferry.route_name,

        ferry.destination_station
            ? ferry.destination_station + "-bound"
            : ""

    ].filter(Boolean).join(" · ");


    // Trip status

    if (ferry.trip_status === "delayed") {

        setTrackingBadge(

            trackingElements.tripStatus,

            "Delayed",

            "delayed",

            "trip-status-badge"

        );

    } else {

        setTrackingBadge(

            trackingElements.tripStatus,

            "In Transit",

            "in-transit",

            "trip-status-badge"

        );

    }


    // Origin and destination

    trackingElements.origin.textContent =
        ferry.origin_station || "—";

    trackingElements.destination.textContent =
        ferry.destination_station || "—";


    // Scheduled arrival is not a predicted ETA.
    trackingElements.eta.textContent = formatTrackingTime(ferry.scheduled_end_at);


    // Update GPS and speed

    updateTrackingSignal();

}


// ========================================
// POPULATE ACTIVE FERRY SELECTOR
// ========================================

function populateTrackingFerries() {

    const select = trackingElements.ferrySelect;

    const previousSelection = select.value;

    select.replaceChildren();


    // Empty ferry list

    if (activeTrackingFerries.length === 0) {

        const option = new Option(

            trackingDataFailed
                ? "Unable to load ferries"
                : "No active ferries available",

            ""

        );

        select.add(option);

        select.disabled = true;

        displaySelectedTrackingFerry();

        return;

    }


    // Add active ferry options

    activeTrackingFerries.forEach(function (ferry) {

        const option = new Option(

            ferry.ferry_name +
            " — " +
            ferry.route_name,

            ferry.trip_id

        );

        select.add(option);

    });


    // Preserve the passenger's previous selection

    const previousStillAvailable =
        activeTrackingFerries.some(function (ferry) {

            return ferry.trip_id === previousSelection;

        });


    if (previousStillAvailable) {

        select.value = previousSelection;

    } else {

        // Automatically select first available ferry

        select.value =
            activeTrackingFerries[0].trip_id;

    }


    select.disabled = false;

    displaySelectedTrackingFerry();

}


// ========================================
// RETRIEVE ACTIVE FERRIES FROM SUPABASE
// ========================================

async function loadActiveTrackingFerries() {

    if (
        trackingRequestBusy ||
        trackingLayout.hidden
    ) {
        return;
    }

    trackingRequestBusy = true;

    const requestVersion = trackingVersion;

    trackingElements.refreshButton.disabled = true;

    try {

        // Call secure passenger tracking RPC

        const {
            data,
            error
        } = await supabaseClient.rpc(
            "get_passenger_tracking"
        );


        // Ignore outdated responses

        if (
            requestVersion !== trackingVersion ||
            trackingLayout.hidden
        ) {
            return;
        }


        if (error) {
            throw error;
        }


        // Validate response

        if (
            !data ||
            data.success !== true ||
            !Array.isArray(data.ferries)
        ) {

            throw new Error(
                "Invalid tracking response."
            );

        }


        // Synchronize with server time

        const serverTime =
            Date.parse(data.server_time);

        if (Number.isFinite(serverTime)) {

            trackingServerOffset =
                serverTime - Date.now();

        }


        // Keep ongoing ferry trips only

        activeTrackingFerries =
            data.ferries.filter(function (ferry) {

                return (

                    ferry.trip_id &&

                    ["in_transit", "delayed"]
                        .includes(ferry.trip_status)

                );

            });


        trackingDataFailed = false;


        // Update ferry selector and information

        populateTrackingFerries();


        // Preserve station warnings

        if (trackingStations.length === 0) {

            showTrackingMessage(
                "Ferry stations are currently unavailable.",
                "warning"
            );

        } else {

            showTrackingMessage("");

        }


        console.log(

            "AGOS active ferries loaded:",

            activeTrackingFerries.length

        );

    } catch (error) {

        if (
            requestVersion !== trackingVersion ||
            trackingLayout.hidden
        ) {
            return;
        }

        console.error(
            "Unable to load active ferries:",
            error
        );


        // Avoid displaying outdated ferry information

        trackingDataFailed = true;

        activeTrackingFerries = [];

        populateTrackingFerries();


        showTrackingMessage(

            "Unable to retrieve ferry information. Please refresh.",

            "error"

        );

    } finally {

        trackingRequestBusy = false;

        trackingElements.refreshButton.disabled =
            trackingLayout.hidden ||
            trackingRefreshTimer === null;

    }

}


// ========================================
// START AUTOMATIC TRACKING REFRESH
// ========================================

// ========================================
// SCHEDULE REALTIME FERRY REFRESH
// ========================================

function scheduleTrackingRealtimeRefresh() {

    if (
        trackingLayout.hidden ||
        trackingRefreshTimer === null ||
        !trackingRealtimeChannel
    ) {
        return;
    }

    trackingRealtimePending = true;

    if (trackingRealtimeRefreshTimer !== null) {
        return;
    }

    trackingRealtimeRefreshTimer = setTimeout(
        function () {

            trackingRealtimeRefreshTimer = null;

            if (
                trackingLayout.hidden ||
                trackingRefreshTimer === null ||
                !trackingRealtimeChannel
            ) {
                trackingRealtimePending = false;
                return;
            }

            // Wait if another request is running

            if (trackingRequestBusy) {

                scheduleTrackingRealtimeRefresh();

                return;

            }

            if (trackingRealtimePending) {

                trackingRealtimePending = false;

                loadActiveTrackingFerries();

            }

        },

        500

    );

}


// ========================================
// START SUPABASE REALTIME SUBSCRIPTION
// ========================================

function startTrackingRealtime() {

    if (
        trackingRealtimeChannel ||
        trackingLayout.hidden
    ) {
        return;
    }

    const channel = supabaseClient.channel(
        "agos-passenger-ferry-locations"
    );

    trackingRealtimeChannel = channel;

    channel

        // Listen for the first GPS transmission

        .on(

            "postgres_changes",

            {
                event: "INSERT",
                schema: "public",
                table: "ferry_locations"
            },

            function () {

                if (trackingRealtimeChannel !== channel) {
                    return;
                }

                console.log(
                    "AGOS Realtime: New ferry location received."
                );

                scheduleTrackingRealtimeRefresh();

            }

        )

        // Listen for updated GPS coordinates

        .on(

            "postgres_changes",

            {
                event: "UPDATE",
                schema: "public",
                table: "ferry_locations"
            },

            function () {

                if (trackingRealtimeChannel !== channel) {
                    return;
                }

                console.log(
                    "AGOS Realtime: Ferry location updated."
                );

                scheduleTrackingRealtimeRefresh();

            }

        )

        // Monitor subscription connection

        .subscribe(function (status, error) {

            if (trackingRealtimeChannel !== channel) {
                return;
            }

            if (status === "SUBSCRIBED") {

                console.log(
                    "AGOS Realtime connected successfully."
                );

                scheduleTrackingRealtimeRefresh();

            } else if (

                status === "CHANNEL_ERROR" ||

                status === "TIMED_OUT" ||

                status === "CLOSED"

            ) {

                console.warn(

                    "AGOS Realtime connection status:",

                    status,

                    error || ""

                );

                console.log(
                    "AGOS backup polling remains active."
                );

            }

        });

}


// ========================================
// STOP SUPABASE REALTIME SUBSCRIPTION
// ========================================

function stopTrackingRealtime() {

    clearTimeout(trackingRealtimeRefreshTimer);

    trackingRealtimeRefreshTimer = null;

    trackingRealtimePending = false;

    if (trackingRealtimeChannel) {

        const channel = trackingRealtimeChannel;

        trackingRealtimeChannel = null;

        supabaseClient.removeChannel(channel)

            .catch(function (error) {

                console.warn(
                    "Unable to remove Realtime channel:",
                    error
                );

            });

        console.log(
            "AGOS Realtime subscription stopped."
        );

    }

}

function startActiveTracking() {

    if (
        trackingLayout.hidden ||
        trackingRefreshTimer !== null ||
        !trackingMap
    ) {
        return;
    }


    // Refresh ferry data every 10 seconds

    trackingRefreshTimer = setInterval(

        loadActiveTrackingFerries,

        TRACKING_REFRESH_INTERVAL

    );


    // Update GPS signal every second

    trackingSignalTimer = setInterval(

        updateTrackingSignal,

        1000

    );


    // Retrieve initial ferry data

    loadActiveTrackingFerries();
    // Start Supabase Realtime subscription

startTrackingRealtime();

}


// ========================================
// STOP AUTOMATIC TRACKING REFRESH
// ========================================

function stopActiveTracking() {

    trackingVersion++;

    // Stop Supabase Realtime subscription

stopTrackingRealtime();


    // Stop background timers

    clearInterval(trackingRefreshTimer);

    clearInterval(trackingSignalTimer);

    trackingRefreshTimer = null;

    trackingSignalTimer = null;


    // Clear active ferry information

    activeTrackingFerries = [];

    selectedTrackingTrip = null;

    trackingDataFailed = false;

    populateTrackingFerries();


    trackingElements.refreshButton.disabled = true;

}


// ========================================
// MAP RESET BUTTON
// ========================================

trackingElements.resetButton.addEventListener(

    "click",

    resetTrackingMap

);


// ========================================
// FERRY SELECTOR
// ========================================

trackingElements.ferrySelect.addEventListener(

    "change",

    displaySelectedTrackingFerry

);


// ========================================
// MANUAL REFRESH BUTTON
// ========================================

trackingElements.refreshButton.addEventListener(

    "click",

    loadActiveTrackingFerries

);


// ========================================
// HANDLE SCREEN RESIZING
// ========================================

window.addEventListener("resize", function () {

    if (trackingMap) {

        trackingMap.invalidateSize();

    }

});


// ========================================
// WAIT FOR PASSENGER AUTHENTICATION
// ========================================

function initializePassengerTracking() {

    if (!trackingLayout) return;


    const observer = new MutationObserver(function () {

        if (trackingLayout.hidden) {

            stopActiveTracking();

            return;

        }


        if (!trackingMap) {

            initializeTrackingMap();

        } else {

            trackingMap.invalidateSize();

            startActiveTracking();

        }

    });


    observer.observe(trackingLayout, {

        attributes: true,

        attributeFilter: ["hidden"]

    });


    // Handle an already authenticated passenger

    if (!trackingLayout.hidden) {

        initializeTrackingMap();

    }

}


// ========================================
// HANDLE AUTHENTICATION CHANGES
// ========================================

supabaseClient.auth.onAuthStateChange(function (event) {

    if (event === "SIGNED_OUT") {

        stopActiveTracking();

    }

});


// ========================================
// HANDLE PAGE LIFECYCLE
// ========================================

window.addEventListener("pagehide", function () {

    stopActiveTracking();

});


window.addEventListener("pageshow", function () {

    if (
        !trackingLayout.hidden &&
        trackingMap &&
        !isLoadingStations
    ) {

        startActiveTracking();

    }

});


// ========================================
// START PASSENGER TRACKING PAGE
// ========================================

document.getElementById("viewBoardingTicketButton").addEventListener("click", function () {
    if (!trackingLayout.hidden) window.location.assign("bookings.html");
});
initializePassengerTracking();
