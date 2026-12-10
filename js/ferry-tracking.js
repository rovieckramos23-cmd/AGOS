// ========================================
// AGOS - FERRY GPS TRACKING ENGINE
// ========================================

const FerryTracking = (() => {

    // ====================================
    // TRACKING CONFIGURATION
    // ====================================

    const UPDATE_INTERVAL = 5000;

    const MAX_ACCURACY = 100;

    const STALE_THRESHOLD = 30000;

    const LOST_THRESHOLD = 60000;


    // ====================================
    // TRACKING STATE
    // ====================================

    let activeTripId = null;

    let watchId = null;

    let monitorInterval = null;

    let isTracking = false;

    let isSending = false;

    let lastAttemptAt = 0;

    let lastTransmissionAt = 0;

    let trackingStartedAt = 0;

    let trackingVersion = 0;

    let latestPosition = null;
    let blockedTripId = null;
    let lastSentTimestamp = 0;
    let map, marker, accuracyCircle;
    const mapNote = document.getElementById('cgMapNote');
    function mapMessage(message) { if(mapNote) mapNote.textContent = message; }
    function clearMap() {
        if(marker) { marker.remove(); marker = null; }
        if(accuracyCircle) { accuracyCircle.remove(); accuracyCircle = null; }
        mapMessage('Waiting for a transmitted GPS position.');
    }
    function showMapPosition(position) {
        if(!window.L || !document.getElementById('cgLiveMap')) { mapMessage('Map unavailable; GPS transmission is independent.'); return; }
        try {
            const point = [position.coords.latitude, position.coords.longitude];
            if(!map) {
                map = L.map('cgLiveMap').setView(point, 16);
                L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom:19, attribution:'&copy; OpenStreetMap contributors'}).addTo(map);
            }
            map.invalidateSize();
            if(!marker) marker = L.marker(point).addTo(map).bindTooltip('Last transmitted ferry position');
            else marker.setLatLng(point);
            if(!accuracyCircle) accuracyCircle = L.circle(point,{radius:position.coords.accuracy}).addTo(map);
            else accuracyCircle.setLatLng(point).setRadius(position.coords.accuracy);
            map.panTo(point);
            mapMessage('Last transmitted GPS reading: '+formatTime(position.timestamp));
        } catch (_) { mapMessage('Map unavailable; GPS transmission is independent.'); }
    }


    // ====================================
    // DASHBOARD ELEMENTS
    // ====================================

    const elements = {

        status: document.getElementById("cgGpsStatus"),

        notice: document.getElementById("cgGpsNotice"),

        latitude: document.getElementById("cgLatitude"),

        longitude: document.getElementById("cgLongitude"),

        accuracy: document.getElementById("cgAccuracy"),

        speed: document.getElementById("cgSpeed"),

        lastTransmission:
            document.getElementById("cgLastTransmission")

    };


    // ====================================
    // UPDATE GPS STATUS
    // ====================================

    function setStatus(label, statusClass = "") {

        elements.status.textContent = label;

        elements.status.className =
            "cg-status-badge" +
            (statusClass ? " " + statusClass : "");

    }


    function setNotice(message) {

        elements.notice.textContent = message;

    }


    // ====================================
    // FORMAT PHILIPPINE TIME
    // ====================================

    function formatTime(timestamp) {

        return new Intl.DateTimeFormat("en-PH", {

            timeZone: "Asia/Manila",

            hour: "numeric",

            minute: "2-digit",

            second: "2-digit",

            hour12: true

        }).format(new Date(timestamp));

    }


    // ====================================
    // RESET GPS DISPLAY
    // ====================================

    function resetDisplay() {

        elements.latitude.textContent = "—";

        elements.longitude.textContent = "—";

        elements.accuracy.textContent = "—";

        elements.speed.textContent = "—";

        elements.lastTransmission.textContent = "—";

    }


    // ====================================
    // VALIDATE GPS POSITION
    // ====================================

    function isValidPosition(position) {

        if (!position || !position.coords) {

            return false;

        }

        const coords = position.coords;

        return (

            Number.isFinite(coords.latitude) &&

            coords.latitude >= -90 &&

            coords.latitude <= 90 &&

            Number.isFinite(coords.longitude) &&

            coords.longitude >= -180 &&

            coords.longitude <= 180 &&

            Number.isFinite(coords.accuracy) &&

            coords.accuracy >= 0 &&

            coords.accuracy <= MAX_ACCURACY &&

            Number.isFinite(position.timestamp) &&

            Date.now() - position.timestamp <= 60000 &&

            position.timestamp <= Date.now() + 10000

        );

    }


    // ====================================
    // DISPLAY GPS POSITION
    // ====================================

    function displayPosition(position) {

        const coords = position.coords;

        elements.latitude.textContent =
            coords.latitude.toFixed(6);

        elements.longitude.textContent =
            coords.longitude.toFixed(6);

        elements.accuracy.textContent =
            `${coords.accuracy.toFixed(1)} m`;


        if (

            Number.isFinite(coords.speed) &&

            coords.speed >= 0

        ) {

            // Convert meters per second to km/h.

            const speedKmh = coords.speed * 3.6;

            elements.speed.textContent =
                `${speedKmh.toFixed(1)} km/h`;

        } else {

            elements.speed.textContent = "Unavailable";

        }

    }


    // ====================================
    // TRANSMIT LOCATION TO SUPABASE
    // ====================================

    async function transmitLocation(position) {

        if (

            !isTracking ||

            !activeTripId ||

            isSending ||

            !isValidPosition(position)

        ) {

            return;

        }


        const now = Date.now();
        if (position.timestamp <= lastSentTimestamp) return;

        if (now - lastAttemptAt < UPDATE_INTERVAL) {

            return;

        }


        const version = trackingVersion;

        const tripId = activeTripId;

        const coords = position.coords;


        isSending = true;

        lastAttemptAt = now;


        try {

            const speed =

                Number.isFinite(coords.speed) &&

                coords.speed >= 0

                    ? coords.speed

                    : null;


            const heading =

                Number.isFinite(coords.heading) &&

                coords.heading >= 0 &&

                coords.heading < 360

                    ? coords.heading

                    : null;


            const { data, error } =

                await supabaseClient.rpc(

                    "update_ferry_location",

                    {

                        p_trip_id: tripId,

                        p_latitude: coords.latitude,

                        p_longitude: coords.longitude,

                        p_accuracy: coords.accuracy,

                        p_recorded_at:

                            new Date(
                                position.timestamp
                            ).toISOString(),

                        p_speed: speed,

                        p_heading: heading

                    }

                );


            // Ignore responses from stopped tracking.

            if (

                version !== trackingVersion ||

                !isTracking ||

                activeTripId !== tripId

            ) {

                return;

            }


            if (error) {

                throw error;

            }


            if (data === true) {

                lastTransmissionAt = Date.now();
                lastSentTimestamp = position.timestamp;
                showMapPosition(position);

                elements.lastTransmission.textContent =
                    formatTime(lastTransmissionAt);

                setStatus("Active", "active");

                setNotice(

                    "Live ferry location is being transmitted to AGOS."

                );

            } else {

                // Server may reject duplicate or
                // excessively frequent GPS updates.

                setNotice(

                    "Waiting for a new GPS position."

                );

            }


        } catch (error) {

            if (version !== trackingVersion) {

                return;

            }


            console.error(

                "Ferry GPS transmission failed:",

                error.code || error.name

            );


            setStatus("Update Failed", "error");

            setNotice(

                "Unable to transmit ferry location. AGOS will retry while tracking remains active."

            );


        } finally {

            if (version === trackingVersion) {

                isSending = false;

            }

        }

    }


    // ====================================
    // HANDLE GPS POSITION
    // ====================================

    function handlePosition(position) {

        if (!isTracking) {

            return;

        }


        displayPosition(position);


        if (!isValidPosition(position)) {

            latestPosition = null;

            setStatus("Weak GPS", "stale");

            setNotice(

                "GPS accuracy is insufficient or the location is outdated. Waiting for a valid position."

            );

            return;

        }


        latestPosition = position;

        transmitLocation(position);

    }


    // ====================================
    // HANDLE GPS ERRORS
    // ====================================

    function handlePositionError(error) {

        if (!isTracking) {

            return;

        }


        latestPosition = null;


        switch (error.code) {

            case 1:

                const deniedTrip = activeTripId;
                stop();
                blockedTripId = deniedTrip;

                setStatus("Permission Denied", "error");

                setNotice(

                    "Location permission was denied. Enable location access and restart tracking."

                );

                break;


            case 2:

                setStatus("Unavailable", "error");

                setNotice(

                    "Device location is unavailable. Check your location services."

                );

                break;


            case 3:

                setStatus("GPS Timeout", "stale");

                setNotice(

                    "GPS request timed out. Waiting for another location reading."

                );

                break;


            default:

                setStatus("GPS Error", "error");

                setNotice(

                    "An unexpected location error occurred."

                );

        }

    }


    // ====================================
    // MONITOR GPS SIGNAL
    // ====================================

    function monitorSignal() {

        if (!isTracking) {

            return;

        }


        const referenceTime =

            lastTransmissionAt || trackingStartedAt;


        const elapsed = Date.now() - referenceTime;


        if (elapsed >= LOST_THRESHOLD) {

            setStatus("Signal Lost", "signal-lost");
            mapMessage("Signal lost: marker is not a live position.");

            setNotice(

                "No successful location transmission for 60 seconds. Check GPS and internet connection."

            );

        } else if (elapsed >= STALE_THRESHOLD) {

            setStatus("Stale Location", "stale");
            mapMessage("Stale GPS: marker shows last transmitted position.");

            setNotice(

                "No successful location transmission for 30 seconds."

            );

        }


        // Retry a recent valid reading if necessary.

        if (

            latestPosition &&

            isValidPosition(latestPosition)

        ) {

            transmitLocation(latestPosition);

        }

    }


    // ====================================
    // START GPS TRACKING
    // ====================================

    function start(tripId) {

        if (!tripId || blockedTripId === tripId) {

            return false;

        }


        if (

            isTracking &&

            activeTripId === tripId

        ) {

            return true;

        }


        stop();


        if (!window.isSecureContext) {

            setStatus("Unavailable", "error");

            setNotice(

                "GPS tracking requires HTTPS or a trusted local development address."

            );

            return false;

        }


        if (!navigator.geolocation) {

            setStatus("Unsupported", "error");

            setNotice(

                "This device does not support browser location tracking."

            );

            return false;

        }


        activeTripId = tripId;

        isTracking = true;

        isSending = false;

        lastAttemptAt = 0;
        lastSentTimestamp = 0;

        lastTransmissionAt = 0;

        trackingStartedAt = Date.now();

        trackingVersion++;


        const version = trackingVersion;


        resetDisplay();

        setStatus("Connecting", "connecting");

        setNotice(

            "Requesting device location. Please allow GPS access."

        );


        try {

            watchId = navigator.geolocation.watchPosition(

                position => {

                    if (version === trackingVersion) {

                        handlePosition(position);

                    }

                },

                error => {

                    if (version === trackingVersion) {

                        handlePositionError(error);

                    }

                },

                {

                    enableHighAccuracy: true,

                    timeout: 15000,

                    maximumAge: 0

                }

            );


            monitorInterval = setInterval(

                monitorSignal,

                UPDATE_INTERVAL

            );


            return true;


        } catch (error) {

            stop();

            setStatus("GPS Error", "error");

            setNotice(

                "Unable to initialize device location tracking."

            );

            return false;

        }

    }


    // ====================================
    // STOP GPS TRACKING
    // ====================================

    function stop() {

        trackingVersion++;


        if (watchId !== null) {

            navigator.geolocation.clearWatch(watchId);

        }


        if (monitorInterval !== null) {

            clearInterval(monitorInterval);

        }


        watchId = null;

        monitorInterval = null;

        activeTripId = null;

        isTracking = false;

        isSending = false;

        latestPosition = null;

        lastAttemptAt = 0;
        lastSentTimestamp = 0;

        lastTransmissionAt = 0;

        trackingStartedAt = 0;


        resetDisplay();
        clearMap();

        setStatus("Standby");

        setNotice(

            "GPS tracking will begin when an authorized ferry trip starts."

        );

    }


    // ====================================
    // CHECK TRACKING STATE
    // ====================================

    function getState() {

        return {

            isTracking,

            activeTripId,

            lastTransmissionAt

        };

    }


    // ====================================
    // STOP TRACKING ON LOGOUT
    // ====================================

    supabaseClient.auth.onAuthStateChange(

        function (event) {

            if (event === "SIGNED_OUT") {

                stop();

            }

        }

    );


    // ====================================
    // STOP WHEN LEAVING THE PAGE
    // ====================================

    window.addEventListener(

        "pagehide",

        stop

    );


    // ====================================
    // EXPOSE TRACKING FUNCTIONS
    // ====================================

    return {

        start,

        stop,

        getState,
        retry(tripId) { blockedTripId = null; stop(); return start(tripId); }

    };

})();