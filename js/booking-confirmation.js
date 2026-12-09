
/* =========================================
   AGOS - BOOKING CONFIRMATION MODULE
   ========================================= */

(() => {
    "use strict";

    const STORAGE_KEY = "agos_selected_booking";
    const REFRESH_INTERVAL = 15000;

    const state = {
        user: null,
        profile: null,
        selection: null,
        trip: null,
        origin: null,
        destination: null,
        availability: null,
        signatureVerified: false,
        refreshing: false,
        refreshTimer: null,
        serverTime: null,
        serverTimeReference: null,
        submitting: false,
        submissionLocked: false,
        stopped: false
    };

    const elements = {};

    /* =====================================
       ELEMENT REFERENCES
       ===================================== */

    function cacheElements() {

        const ids = [
            "bookingMessage",
            "bookingLoading",
            "bookingContent",
            "bookingError",
            "bookingErrorMessage",
            "bookingRoute",
            "bookingDate",
            "departureTime",
            "arrivalTime",
            "boardingStation",
            "destinationStation",
            "bookingFerry",
            "bookingDuration",
            "bookingAvailability",
            "passengerName",
            "passengerAddress",
            "passengerMobile",
            "passengerProfession",
            "passengerGender",
            "signatureStatus",
            "signatureStatusText",
            "bookingDeadline",
            "deadlineStation",
            "bookingAgreement",
            "confirmBookingButton"
        ];

        ids.forEach((id) => {
            elements[id] = document.getElementById(id);
        });

        if (ids.some((id) => !elements[id])) {
            throw new Error(
                "Required booking page elements are missing."
            );
        }
    }

    /* =====================================
       GENERAL UTILITIES
       ===================================== */

    function setText(element, value) {
        if (element) {
            element.textContent = value ?? "—";
        }
    }

    function isValidUUID(value) {

        return typeof value === "string" &&
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
                .test(value);
    }

    function formatTime(value) {

        const date = new Date(value);

        if (!value || Number.isNaN(date.getTime())) {
            return "—";
        }

        return new Intl.DateTimeFormat("en-PH", {
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
            timeZone: "Asia/Manila"
        }).format(date).toUpperCase();
    }

    function formatDate(value) {

        if (!value) {
            return "—";
        }

        const date = new Date(
            /^\d{4}-\d{2}-\d{2}$/.test(value)
                ? `${value}T12:00:00+08:00`
                : value
        );

        if (Number.isNaN(date.getTime())) {
            return "—";
        }

        return new Intl.DateTimeFormat("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
            timeZone: "Asia/Manila"
        }).format(date);
    }

    function formatDuration(start, end) {

        const minutes = Math.round(
            (new Date(end).getTime() -
                new Date(start).getTime()) / 60000
        );

        if (!Number.isFinite(minutes) || minutes <= 0) {
            return "—";
        }

        const hours = Math.floor(minutes / 60);
        const remaining = minutes % 60;

        if (hours === 0) {
            return `${minutes} minutes`;
        }

        return remaining
            ? `${hours} hr ${remaining} min`
            : `${hours} hr`;
    }

    function updateServerTime(value) {

        const timestamp = new Date(value).getTime();

        if (!Number.isFinite(timestamp)) {
            throw new Error("Invalid server time.");
        }

        state.serverTime = timestamp;
        state.serverTimeReference = performance.now();
    }

    function getServerTime() {

        if (state.serverTime === null) {
            return null;
        }

        return state.serverTime +
            (performance.now() - state.serverTimeReference);
    }

    /* =====================================
       STATUS MESSAGES
       ===================================== */

    function showMessage(message, type = "info") {

        elements.bookingMessage.className =
            `booking-message ${type}`;

        setText(elements.bookingMessage, message);

        elements.bookingMessage.hidden = false;
    }

    function clearMessage() {

        elements.bookingMessage.hidden = true;

        setText(elements.bookingMessage, "");
    }

    function showLoading() {

        elements.bookingLoading.hidden = false;
        elements.bookingContent.hidden = true;
        elements.bookingError.hidden = true;
    }

    function showContent() {

        elements.bookingLoading.hidden = true;
        elements.bookingContent.hidden = false;
        elements.bookingError.hidden = true;
    }

    function showError(message) {

        stopRefresh();

        elements.bookingLoading.hidden = true;
        elements.bookingContent.hidden = true;
        elements.bookingError.hidden = false;

        elements.bookingAgreement.disabled = true;
        elements.confirmBookingButton.disabled = true;

        setText(elements.bookingErrorMessage, message);
    }

    /* =====================================
       AUTHENTICATED PASSENGER
       ===================================== */

    async function loadPassenger() {

        const { data, error } =
            await supabaseClient.auth.getUser();

        if (error || !data?.user) {

            window.location.replace("../login.html");

            return false;
        }

        state.user = data.user;

        const { data: role, error: roleError } =
            await supabaseClient
                .from("user_roles")
                .select("role")
                .eq("user_id", state.user.id)
                .single();

        if (roleError || role?.role !== "passenger") {

            showError(
                "This page is available to passenger accounts only."
            );

            return false;
        }

        const { data: profile, error: profileError } =
            await supabaseClient
                .from("profiles")
                .select(`
                    id,
                    full_name,
                    address,
                    mobile_number,
                    profession,
                    gender,
                    signature_path,
                    profile_completed
                `)
                .eq("id", state.user.id)
                .single();

        if (profileError || !profile) {
            throw new Error(
                "Unable to retrieve your passenger profile."
            );
        }

        if (!profile.profile_completed) {

            window.location.replace(
                "../complete-profile.html"
            );

            return false;
        }

        state.profile = profile;

        return true;
    }

    /* =====================================
       SELECTED BOOKING
       ===================================== */

    function loadSelectedBooking() {

        const raw = sessionStorage.getItem(STORAGE_KEY);

        if (!raw) {

            throw new Error(
                "No ferry trip was selected. " +
                "Please return to Schedules."
            );
        }

        let selection;

        try {
            selection = JSON.parse(raw);
        } catch {
            throw new Error("Invalid booking selection.");
        }

        if (
            !selection ||
            selection.user_id !== state.user.id ||
            !isValidUUID(selection.trip_id) ||
            !isValidUUID(selection.origin_stop_id) ||
            !isValidUUID(selection.destination_stop_id) ||
            selection.origin_stop_id ===
                selection.destination_stop_id
        ) {

            throw new Error(
                "Your booking selection is invalid. " +
                "Please select your ferry trip again."
            );
        }

        state.selection = selection;
    }

    /* =====================================
       LOAD OFFICIAL TRIP DETAILS
       ===================================== */

    async function loadTripDetails() {

        const { data, error } =
            await supabaseClient.rpc(
                "get_passenger_routes_schedules"
            );

        if (error || !data?.success) {

            throw new Error(
                "Unable to retrieve ferry schedules."
            );
        }

        const trips = Array.isArray(data.trips)
            ? data.trips
            : [];

        const trip = trips.find(
            (item) =>
                (item.trip_id ?? item.id) ===
                state.selection.trip_id
        );

        if (!trip) {

            throw new Error(
                "The selected ferry trip is no longer available."
            );
        }

        const stops = Array.isArray(trip.stops)
            ? trip.stops
            : Array.isArray(trip.trip_stops)
                ? trip.trip_stops
                : [];

        const origin = stops.find(
            (stop) =>
                (stop.trip_stop_id ?? stop.id) ===
                state.selection.origin_stop_id
        );

        const destination = stops.find(
            (stop) =>
                (stop.trip_stop_id ?? stop.id) ===
                state.selection.destination_stop_id
        );

        if (
            !origin ||
            !destination ||
            !(Number(destination.stop_sequence) >
                Number(origin.stop_sequence))
        ) {

            throw new Error(
                "The selected ferry journey is invalid."
            );
        }

        if (trip.is_demo === true || trip.schedule_type === "development") {
            if (data.demo_access_enabled !== true ||
                trip.is_demo !== true || trip.schedule_type !== "development") {
                throw new Error("This demonstration trip is not available to your account.");
            }
        } else if (trip.schedule_type !== "official" || trip.is_demo !== false) {
            throw new Error("The selected trip classification could not be verified.");
        }

        state.trip = trip;
        state.origin = origin;
        state.destination = destination;
    }

    /* =====================================
       ELECTRONIC SIGNATURE VERIFICATION
       ===================================== */

    async function verifySignature() {

        const expectedPath = state.profile.signature_path;
        const prefix = `${state.user.id}/`;
        state.signatureVerified = false;

        const filename = typeof expectedPath === "string" &&
            expectedPath.startsWith(prefix)
            ? expectedPath.slice(prefix.length) : "";

        if (filename !== "signature.png" &&
            !/^signature-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$/.test(filename)) {
            renderSignatureStatus();
            return;
        }

        const { data, error } =
            await supabaseClient.storage
                .from("signatures")
                .download(expectedPath);

        state.signatureVerified =
            !error &&
            data instanceof Blob &&
            data.size > 0 &&
            data.type === "image/png";

        renderSignatureStatus();
    }

    function renderSignatureStatus() {

        elements.signatureStatus.className =
            state.signatureVerified
                ? "signature-status verified"
                : "signature-status invalid";

        setText(
            elements.signatureStatusText,
            state.signatureVerified
                ? "Electronic signature verified"
                : "Electronic signature unavailable"
        );
    }

    /* =====================================
       RENDER PASSENGER INFORMATION
       ===================================== */

    function renderPassenger() {

        const profile = state.profile;

        setText(
            elements.passengerName,
            profile.full_name
        );

        setText(
            elements.passengerAddress,
            profile.address
        );

        setText(
            elements.passengerMobile,
            profile.mobile_number
        );

        setText(
            elements.passengerProfession,
            profile.profession
        );

        setText(
            elements.passengerGender,
            profile.gender
        );
    }

    /* =====================================
       RENDER TRIP INFORMATION
       ===================================== */

    function renderTrip() {

        const trip = state.trip;
        if (trip.is_demo === true) {
            const warning = document.createElement("div");
            warning.className = "booking-message warning";
            warning.id = "demoTripWarning";
            warning.setAttribute("role", "note");
            warning.textContent = "Demo Trip — Not an actual ferry service. This reservation is for system testing only. Do not travel to the station for this trip.";
            elements.bookingContent.prepend(warning);
        }

        const origin = state.origin;
        const destination = state.destination;

        const departure =
            origin.expected_at ?? origin.scheduled_at;

        const arrival =
            destination.expected_at ??
            destination.scheduled_at;

        setText(
            elements.bookingRoute,
            `${origin.station_name} → ${destination.station_name}`
        );

        setText(
            elements.bookingDate,
            formatDate(trip.trip_date)
        );

        setText(
            elements.departureTime,
            formatTime(departure)
        );

        setText(
            elements.arrivalTime,
            formatTime(arrival)
        );

        setText(
            elements.boardingStation,
            origin.station_name
        );

        setText(
            elements.destinationStation,
            destination.station_name
        );

        setText(
            elements.bookingFerry,
            trip.ferry_name ?? trip.ferry?.ferry_name
        );

        setText(
            elements.bookingDuration,
            formatDuration(departure, arrival)
        );

        setText(
            elements.bookingDeadline,
            formatTime(origin.check_in_deadline)
        );

        setText(
            elements.deadlineStation,
            `${origin.station_name} Station`
        );
    }

    /* =====================================
       LIVE AVAILABILITY
       ===================================== */

    async function refreshAvailability(forSubmission = false) {

        if (state.refreshing || state.stopped ||
            state.submissionLocked || (state.submitting && !forSubmission)) {
            return false;
        }

        state.refreshing = true;

        updateConfirmButton();

        try {

            const { data, error } =
                await supabaseClient.rpc(
                    "get_passenger_trip_availability",
                    {
                        p_trip_id:
                            state.selection.trip_id,

                        p_origin_stop_id:
                            state.selection.origin_stop_id,

                        p_destination_stop_id:
                            state.selection.destination_stop_id
                    }
                );

            if (error || !data?.success) {

                throw new Error(
                    data?.message ??
                    "Unable to verify trip availability."
                );
            }

            if (
                data.trip_id !== state.selection.trip_id ||
                data.origin_stop_id !==
                    state.selection.origin_stop_id ||
                data.destination_stop_id !==
                    state.selection.destination_stop_id
            ) {
                throw new Error(
                    "The availability response does not match your journey."
                );
            }

            if (state.stopped) {
                return false;
            }

            updateServerTime(data.server_time);

            state.availability = data;

            renderAvailability();

            setText(
                elements.bookingDeadline,
                formatTime(data.check_in_deadline)
            );

            if (!data.booking_allowed) {

                elements.bookingAgreement.checked = false;

                showMessage(
                    data.reason ??
                    "This trip is no longer available for booking.",
                    "warning"
                );

            } else if (!state.signatureVerified) {

                showMessage(
                    "Your electronic signature could not be verified.",
                    "warning"
                );

            } else {

                clearMessage();
            }

            return true;

        } catch (error) {

            state.availability = null;

            elements.bookingAgreement.checked = false;

            elements.bookingAvailability.className =
                "availability-text error";

            setText(
                elements.bookingAvailability,
                "Unable to verify"
            );

            showMessage(
                "Availability could not be verified. " +
                "Please wait for the next refresh.",
                "error"
            );

            console.warn(
                "AGOS availability verification failed."
            );

            return false;

        } finally {

            state.refreshing = false;

            updateConfirmButton();
        }
    }

    function renderAvailability() {

        const availability = state.availability;

        if (!availability) {
            return;
        }

        const status = availability.availability_status;
        const slots = availability.available_reservation_slots;

        const validStatuses = [
            "available",
            "limited",
            "full",
            "closed",
            "cancelled"
        ];

        elements.bookingAvailability.className =
            "availability-text " +
            (validStatuses.includes(status)
                ? status
                : "error");

        let label;

        switch (status) {

            case "available":
                label = `${slots} slots available`;
                break;

            case "limited":
                label = `${slots} slots remaining`;
                break;

            case "full":
                label = "Full · 0 slots";
                break;

            case "closed":
                label = "Booking closed";
                break;

            case "cancelled":
                label = "Trip cancelled";
                break;

            default:
                label = "Unavailable";
        }

        if (availability.has_existing_reservation) {
            label = "Already reserved";
        }

        setText(elements.bookingAvailability, label);
    }

    /* =====================================
       BOOKING ELIGIBILITY
       ===================================== */

    function canConfirmBooking(forSubmission = false) {

        const availability = state.availability;
        const profile = state.profile;

        if (
            state.stopped ||
            state.submissionLocked ||
            (state.submitting && !forSubmission) ||
            state.refreshing ||
            !availability ||
            !profile ||
            !state.signatureVerified
        ) {
            return false;
        }

        const validProfile =
            typeof profile.full_name === "string" &&
            profile.full_name.trim().length > 0 &&
            profile.full_name.length <= 150 &&
            typeof profile.address === "string" &&
            profile.address.trim().length > 0 &&
            profile.address.length <= 300 &&
            /^09[0-9]{9}$/.test(profile.mobile_number) &&
            typeof profile.profession === "string" &&
            profile.profession.trim().length > 0 &&
            profile.profession.length <= 100 &&
            [
                "Male",
                "Female",
                "Other",
                "Prefer not to say"
            ].includes(profile.gender);

        const deadline = new Date(
            availability.check_in_deadline
        ).getTime();

        const serverNow = getServerTime();

        return (
            validProfile &&
            availability.success === true &&
            availability.booking_allowed === true &&
            ["available", "limited"].includes(
                availability.availability_status
            ) &&
            Number.isInteger(
                availability.available_reservation_slots
            ) &&
            availability.available_reservation_slots > 0 &&
            availability.has_existing_reservation === false &&
            availability.rebooking_blocked === false &&
            serverNow !== null &&
            Number.isFinite(deadline) &&
            serverNow < deadline
        );
    }

    function updateConfirmButton() {

        const allowed = canConfirmBooking();

        elements.bookingAgreement.disabled = !allowed;

        elements.confirmBookingButton.disabled =
            !allowed ||
            !elements.bookingAgreement.checked;
    }

    /* =====================================
       ACTUAL RESERVATION SUBMISSION
       ===================================== */

    async function handleConfirmBooking() {
        if (state.submitting || state.submissionLocked ||
            !canConfirmBooking() || !elements.bookingAgreement.checked) {
            return;
        }

        // Set the lock before the first await to prevent double clicks.
        state.submitting = true;
        updateConfirmButton();
        const label = elements.confirmBookingButton.querySelector("span");
        setText(label, "Confirming Reservation...");
        let requestSent = false;

        try {
            const verified = await refreshAvailability(true);
            if (!verified || !canConfirmBooking(true) ||
                !elements.bookingAgreement.checked) {
                showMessage("Booking could not be verified. Please review availability again.", "warning");
                return;
            }

            // Only the server may create reservations and tickets.
            requestSent = true;
            const { data, error } = await supabaseClient.rpc(
                "create_passenger_reservation", {
                    p_trip_id: state.selection.trip_id,
                    p_origin_stop_id: state.selection.origin_stop_id,
                    p_destination_stop_id: state.selection.destination_stop_id
                });

            if (error) throw new Error("Reservation response unavailable.");
            if (state.stopped) return;

            if (data?.success === false) {
                const messages = {
                    DUPLICATE_RESERVATION: "You already have a reservation for this trip.",
                    NO_AVAILABLE_SLOTS: "No reservation slots remain for this journey.",
                    BOOKING_CLOSED: "Booking is closed for this journey.",
                    TRIP_CANCELLED: "This ferry trip has been cancelled.",
                    REBOOKING_NOT_ALLOWED: "Your previous reservation must be resolved before rebooking.",
                    SIGNATURE_REQUIRED: "Your electronic signature is required.",
                    PROFILE_INCOMPLETE: "Please complete your passenger profile.",
                    UNAUTHORIZED_ROLE: "Only passenger accounts can reserve a trip.",
                    AUTHENTICATION_REQUIRED: "Please sign in again."
                };
                const message = messages[data.code] || "Reservation was not approved. Please review your booking details.";
                elements.bookingAgreement.checked = false;
                // Refresh after a definitive rejection, without resubmitting.
                await refreshAvailability(true);
                if (!state.stopped) showMessage(message, "warning");
                return;
            }

            if (data?.success !== true || data.code !== "RESERVATION_CREATED" ||
                data.trip_id !== state.selection.trip_id ||
                !isValidUUID(data.reservation_id) || !isValidUUID(data.ticket_id) ||
                !/^RES-[0-9A-F]{16}$/.test(data.ticket_number || "") ||
                data.reservation_status !== "confirmed") {
                throw new Error("Unexpected reservation response.");
            }

            // Stop polling so success is not overwritten by duplicate-booking checks.
            state.submissionLocked = true;
            stopRefresh();
            try { sessionStorage.removeItem(STORAGE_KEY); } catch {}
            elements.bookingAgreement.checked = false;
            const remaining = data.available_slots_remaining;
            elements.bookingAvailability.className = "availability-text";
            setText(elements.bookingAvailability,
                Number.isInteger(remaining) && remaining >= 0
                    ? `${remaining} slots remaining after booking` : "Reservation confirmed");
            setText(elements.bookingDeadline, formatTime(data.check_in_deadline));
            showMessage(
    `Reservation successful! Ticket reference: ${data.ticket_number}. Redirecting to your e-ticket...`,
    "success"
);

setText(label, "Reservation Confirmed");

elements.bookingMessage.scrollIntoView({
    behavior: "auto",
    block: "center"
});

console.info("AGOS reservation created successfully.");

// Automatically redirect to the passenger's e-ticket.
const ticketURL = new URL(
    "e-ticket.html",
    window.location.href
);

ticketURL.searchParams.set(
    "reservation_id",
    data.reservation_id
);

window.location.replace(ticketURL.href);

        } catch (error) {
            if (state.stopped) return;
            if (requestSent) {
                // A lost response does not prove the database rolled back.
                // Do not retry automatically or claim that the booking failed.
                state.submissionLocked = true;
                stopRefresh();
                elements.bookingAgreement.checked = false;
                setText(elements.bookingAvailability, "Confirmation status unknown");
                setText(label, "Verification Required");
                showMessage("The reservation result could not be verified. Your booking may have been created. Do not submit again. Check My Bookings to verify whether your reservation was created; contact the administrator if needed.", "warning");
            } else {
                showMessage("Unable to verify booking details. Please try again.", "error");
            }
            console.warn("AGOS reservation verification interrupted.");
        } finally {
            state.submitting = false;
            if (!state.submissionLocked) setText(label, "Confirm Reservation");
            updateConfirmButton();
        }
    }

    /* =====================================
       AUTOMATIC REFRESH
       ===================================== */

    function startRefresh() {

        stopRefresh();

        state.stopped = false;

        state.refreshTimer = window.setInterval(
            async () => {

                updateConfirmButton();

                if (!document.hidden) {
                    await refreshAvailability();
                }

            },
            REFRESH_INTERVAL
        );
    }

    function stopRefresh() {

        state.stopped = true;

        if (state.refreshTimer !== null) {

            window.clearInterval(state.refreshTimer);

            state.refreshTimer = null;
        }
    }

    /* =====================================
       EVENT LISTENERS
       ===================================== */

    function bindEvents() {

        elements.bookingAgreement.addEventListener(
            "change",
            updateConfirmButton
        );

        elements.confirmBookingButton.addEventListener(
            "click",
            handleConfirmBooking
        );

        document.addEventListener(
            "visibilitychange",
            () => {

                if (
                    !document.hidden &&
                    !state.stopped &&
                    state.selection
                ) {
                    refreshAvailability();
                }
            }
        );

        window.addEventListener(
            "pagehide",
            stopRefresh
        );

        window.addEventListener(
            "pageshow",
            (event) => {

                if (event.persisted) {
                    window.location.reload();
                }
            }
        );

        supabaseClient.auth.onAuthStateChange(
            (event, session) => {

                if (
                    event === "SIGNED_OUT" ||
                    (
                        state.user &&
                        session?.user &&
                        session.user.id !== state.user.id
                    )
                ) {

                    stopRefresh();

                    sessionStorage.removeItem(STORAGE_KEY);

                    window.location.replace("../login.html");
                }
            }
        );
    }

    /* =====================================
       INITIALIZATION
       ===================================== */

    async function initialize() {

        try {

            cacheElements();

            showLoading();

            const authenticated =
                await loadPassenger();

            if (!authenticated) {
                return;
            }

            loadSelectedBooking();

            await loadTripDetails();

            renderPassenger();

            renderTrip();

            await verifySignature();

            bindEvents();

            await refreshAvailability();

            showContent();

            startRefresh();

            updateConfirmButton();

            if (window.lucide) {
                window.lucide.createIcons();
            }

            console.info(
                "AGOS Booking Confirmation module initialized."
            );

        } catch (error) {

            console.error(
                "AGOS Booking Confirmation initialization failed."
            );

            if (elements.bookingError) {

                showError(
                    error.message ??
                    "Unable to load booking details."
                );
            }
        }
    }

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initialize,
            { once: true }
        );

    } else {

        initialize();
    }

})();
