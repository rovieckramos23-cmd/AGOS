
(function () {
    "use strict";

    /* =========================================
       CONFIGURATION
       ========================================= */

    const REFRESH_INTERVAL = 15000;
    const COUNTDOWN_INTERVAL = 1000;
    const TIME_ZONE = "Asia/Manila";

    const state = {
        user: null,
        reservationId: null,
        ticket: null,
        loading: false,
        stopped: false,
        refreshTimer: null,
        countdownTimer: null,
        serverTime: null,
        serverTimeReference: null,
        requestStartedAt: null,
        renderedToken: null
    };

    const elements = {};

    /* =========================================
       CACHE HTML ELEMENTS
       ========================================= */

    function cacheElements() {
        const ids = [
            "ticketMessage",
            "ticketLoading",
            "ticketError",
            "ticketErrorMessage",
            "retryTicketButton",
            "ticketContent",
            "ticketDepartureTime",
            "ticketArrivalTime",
            "ticketOrigin",
            "ticketDestination",
            "ticketStatus",
            "ticketPassenger",
            "ticketDate",
            "ticketFerry",
            "ticketDuration",
            "ticketConfirmedAt",
            "qrCodeWrapper",
            "ticketQRCode",
            "qrUnavailable",
            "qrUnavailableTitle",
            "qrUnavailableMessage",
            "ticketNumber",
            "qrInstruction",
            "checkInReminder",
            "checkInReminderTitle",
            "ticketDeadline",
            "checkInReminderMessage",
            "countdownWrapper",
            "ticketCountdown",
            "ticketStatusNotice",
            "ticketStatusNoticeText",
            "refreshTicketButton",
            "ticketLastUpdated"
        ];

        ids.forEach((id) => {
            elements[id] = document.getElementById(id);

            if (!elements[id]) {
                throw new Error(
                    "Missing HTML element: " + id
                );
            }
        });
    }

    /* =========================================
       GENERAL UTILITIES
       ========================================= */

    function setText(id, value) {
        elements[id].textContent = value ?? "—";
    }

    function isValidUUID(value) {
        return typeof value === "string" &&
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
                .test(value);
    }

    function formatTime(value) {
        if (!value) return "—";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {
            return "—";
        }

        return new Intl.DateTimeFormat("en-PH", {
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
            timeZone: TIME_ZONE
        }).format(date);
    }

    function formatDate(value) {
        if (!value) return "—";

        const normalized =
            /^\d{4}-\d{2}-\d{2}$/.test(value)
                ? value + "T00:00:00+08:00"
                : value;

        const date = new Date(normalized);

        if (Number.isNaN(date.getTime())) {
            return "—";
        }

        return new Intl.DateTimeFormat("en-PH", {
            month: "short",
            day: "numeric",
            year: "numeric",
            timeZone: TIME_ZONE
        }).format(date);
    }

    function formatDuration(start, end) {
        const startTime = new Date(start).getTime();
        const endTime = new Date(end).getTime();

        if (
            !Number.isFinite(startTime) ||
            !Number.isFinite(endTime) ||
            endTime <= startTime
        ) {
            return "—";
        }

        const minutes = Math.round(
            (endTime - startTime) / 60000
        );

        const hours = Math.floor(minutes / 60);
        const remainingMinutes = minutes % 60;

        if (hours === 0) {
            return minutes + " minutes";
        }

        return (
            hours + (hours === 1 ? " hour" : " hours") +
            (
                remainingMinutes > 0
                    ? " " + remainingMinutes + " min"
                    : ""
            )
        );
    }

    /* =========================================
       SERVER TIME SYNCHRONIZATION
       ========================================= */

    function updateServerTime(value) {
        const timestamp = new Date(value).getTime();

        if (!Number.isFinite(timestamp)) {
            throw new Error("Invalid server time.");
        }

        const now = performance.now();

        const requestDuration = Math.max(
            0,
            now - state.requestStartedAt
        );

        // Conservative estimate to avoid showing
        // a QR code beyond the check-in deadline.
        state.serverTime = timestamp + requestDuration;
        state.serverTimeReference = now;
    }

    function getServerTime() {
        if (
            state.serverTime === null ||
            state.serverTimeReference === null
        ) {
            return null;
        }

        return state.serverTime +
            Math.max(
                0,
                performance.now() -
                state.serverTimeReference
            );
    }

    /* =========================================
       PAGE MESSAGES
       ========================================= */

    function showMessage(message, type = "warning") {
        elements.ticketMessage.className =
            "ticket-message " + type;

        elements.ticketMessage.textContent = message;
        elements.ticketMessage.hidden = false;
    }

    function clearMessage() {
        elements.ticketMessage.hidden = true;
        elements.ticketMessage.textContent = "";
    }

    function showLoading() {
        elements.ticketLoading.hidden = false;
        elements.ticketContent.hidden = true;
        elements.ticketError.hidden = true;
    }

    function showContent() {
        elements.ticketLoading.hidden = true;
        elements.ticketError.hidden = true;
        elements.ticketContent.hidden = false;
    }

    function showError(message) {
        clearQRCode();

        state.ticket = null;

        elements.ticketLoading.hidden = true;
        elements.ticketContent.hidden = true;
        elements.ticketError.hidden = false;

        setText("ticketErrorMessage", message);
    }

    /* =========================================
       PASSENGER AUTHENTICATION
       ========================================= */

    async function loadPassenger() {
        const { data, error } =
            await supabaseClient.auth.getUser();

        if (error || !data?.user) {
            window.location.replace("../login.html");
            return false;
        }

        const user = data.user;

        const { data: role, error: roleError } =
            await supabaseClient
                .from("user_roles")
                .select("role")
                .eq("user_id", user.id)
                .single();

        if (roleError || role?.role !== "passenger") {
            window.location.replace("../login.html");
            return false;
        }

        const { data: profile, error: profileError } =
            await supabaseClient
                .from("profiles")
                .select("profile_completed")
                .eq("id", user.id)
                .single();

        if (profileError) {
            throw new Error(
                "Unable to verify your passenger profile."
            );
        }

        if (!profile?.profile_completed) {
            window.location.replace(
                "../complete-profile.html"
            );

            return false;
        }

        state.user = user;

        return true;
    }

    /* =========================================
       RESERVATION REFERENCE
       ========================================= */

    function loadReservationId() {
        const params = new URLSearchParams(
            window.location.search
        );

        const reservationId = params.get("reservation_id");

        if (!isValidUUID(reservationId)) {
            throw new Error(
                "No valid reservation was selected. " +
                "Please open your ticket from your booking."
            );
        }

        state.reservationId = reservationId;
    }

    /* =========================================
       QR CODE MANAGEMENT
       ========================================= */

    function clearQRCode() {
        elements.ticketQRCode.replaceChildren();

        // QRCode.js may place the encoded value
        // in the container's title attribute.
        elements.ticketQRCode.removeAttribute("title");

        elements.qrCodeWrapper.hidden = true;

        state.renderedToken = null;
    }

    function showQRUnavailable(title, message) {
        clearQRCode();

        elements.qrUnavailable.hidden = false;

        setText("qrUnavailableTitle", title);
        setText("qrUnavailableMessage", message);
    }

    function generateQRCode(token) {
        if (!isValidUUID(token)) {
            showQRUnavailable(
                "QR Code Unavailable",
                "A valid QR token could not be verified."
            );

            return false;
        }

        if (typeof window.QRCode !== "function") {
            showQRUnavailable(
                "QR Generator Unavailable",
                "Please refresh the page and try again."
            );

            return false;
        }

        if (
            state.renderedToken === token &&
            !elements.qrCodeWrapper.hidden
        ) {
            return true;
        }

        clearQRCode();

        try {
            new window.QRCode(
                elements.ticketQRCode,
                {
                    text: token,
                    width: 200,
                    height: 200,
                    colorDark: "#000000",
                    colorLight: "#FFFFFF",
                    correctLevel:
                        window.QRCode.CorrectLevel.M
                }
            );

            elements.ticketQRCode.removeAttribute("title");

            state.renderedToken = token;

            elements.qrUnavailable.hidden = true;
            elements.qrCodeWrapper.hidden = false;

            return true;

        } catch {
            showQRUnavailable(
                "QR Generation Failed",
                "Please refresh your ticket."
            );

            return false;
        }
    }

    /* =========================================
       EFFECTIVE TICKET STATUS
       ========================================= */

    function getEffectiveStatus(ticket) {
        if (!ticket) {
            return "unavailable";
        }

        const status = ticket.effective_status ||
            ticket.reservation_status;

        if (ticket.trip_status === "cancelled") {
            return "cancelled";
        }

        if (
            status === "expired" ||
            status === "cancelled" ||
            status === "completed" ||
            status === "no_show"
        ) {
            return status;
        }

        if (ticket.ticket_status === "revoked") {
            return "revoked";
        }

        if (ticket.trip_status === "completed") {
            return "unavailable";
        }

        if (status === "confirmed") {
            const deadline = new Date(
                ticket.check_in_deadline
            ).getTime();

            const now = getServerTime();

            if (
                !Number.isFinite(deadline) ||
                now === null
            ) {
                return "unavailable";
            }

            if (now >= deadline) {
                return "expired";
            }
        }

        return [
            "confirmed",
            "checked_in",
            "onboard"
        ].includes(status)
            ? status
            : "unavailable";
    }

    /* =========================================
       STATUS NOTICE
       ========================================= */

    function showStatusNotice(message, type = "warning") {
        elements.ticketStatusNotice.className =
            "ticket-status-notice " + type;

        setText("ticketStatusNoticeText", message);

        elements.ticketStatusNotice.hidden = false;
    }

    function hideStatusNotice() {
        elements.ticketStatusNotice.hidden = true;

        setText("ticketStatusNoticeText", "");
    }

    /* =========================================
       RENDER TICKET INFORMATION
       ========================================= */

    function renderClassification(ticket) {
        const official = ticket.is_demo === false &&
            ticket.schedule_type === "official" &&
            ticket.ferry_type === "official";
        const demo = ticket.is_demo === true;
        const label = document.querySelector(".ticket-type");
        if (label) label.textContent = official ? "ONLINE RESERVATION" :
            demo ? "DEMO RESERVATION" : "UNVERIFIED RESERVATION";
        let warning = document.getElementById("demoTicketWarning");
        if (!warning) {
            warning = document.createElement("div");
            warning.id = "demoTicketWarning";
            warning.className = "ticket-message warning";
            warning.setAttribute("role", "note");
            document.querySelector(".e-ticket-header").after(warning);
        }
        warning.textContent = demo ?
            "DEMO TICKET — NOT VALID FOR ACTUAL TRAVEL. For AGOS testing only." :
            "Ticket classification unverified — not valid for travel.";
        warning.hidden = official;
        return official || demo;
    }

    function renderTicketDetails() {
        const ticket = state.ticket;

        if (!ticket) return;

        renderClassification(ticket);

        const departure =
            ticket.expected_departure ||
            ticket.scheduled_departure;

        const arrival =
            ticket.expected_arrival ||
            ticket.scheduled_arrival;

        setText(
            "ticketDepartureTime",
            formatTime(departure)
        );

        setText(
            "ticketArrivalTime",
            formatTime(arrival)
        );

        setText("ticketOrigin", ticket.origin_station);

        setText(
            "ticketDestination",
            ticket.destination_station
        );

        setText("ticketPassenger", ticket.passenger_name);

        setText(
            "ticketDate",
            formatDate(ticket.trip_date)
        );

        setText("ticketFerry", ticket.ferry_name);

        setText(
            "ticketDuration",
            formatDuration(departure, arrival)
        );

        setText(
            "ticketConfirmedAt",
            formatDate(ticket.confirmed_at)
        );

        setText("ticketNumber", ticket.ticket_number);

        setText(
            "ticketDeadline",
            formatTime(ticket.check_in_deadline)
        );

        setText(
            "ticketLastUpdated",
            "Last verified: " +
            formatTime(ticket.server_time)
        );
    }

    /* =========================================
       RENDER TICKET STATUS
       ========================================= */

    function renderTicketStatus() {
        const ticket = state.ticket;

        if (!ticket) return;

        const status = getEffectiveStatus(ticket);

        const labels = {
            confirmed: "Confirmed",
            checked_in: "Checked In",
            onboard: "Onboard",
            completed: "Completed",
            expired: "Expired",
            cancelled: "Cancelled",
            no_show: "No Show",
            revoked: "Revoked",
            unavailable: "Unavailable"
        };

        elements.ticketStatus.className =
            "ticket-status " + status;

        setText(
            "ticketStatus",
            labels[status] || "Unavailable"
        );

        elements.checkInReminder.className =
            "check-in-reminder";

        elements.checkInReminder.hidden = false;
        elements.countdownWrapper.hidden = true;

        hideStatusNotice();

        setText(
            "checkInReminderTitle",
            "Check-in Deadline"
        );

        setText(
            "ticketDeadline",
            formatTime(ticket.check_in_deadline)
        );

        setText("qrInstruction", "");

        const qrAllowed =
            ticket.can_display_qr === true &&
            (ticket.is_demo === true ||
                (ticket.is_demo === false && ticket.schedule_type === "official" &&
                 ticket.ferry_type === "official")) &&
            navigator.onLine !== false && !document.hidden &&
            ticket.ticket_status === "active" &&
            ["confirmed", "checked_in", "onboard"]
                .includes(status) &&
            isValidUUID(ticket.qr_token);

        if (qrAllowed) {
            generateQRCode(ticket.qr_token);
        } else {
            showQRUnavailable(
                "QR Code Unavailable",
                "This ticket currently has no usable QR code."
            );
        }

        switch (status) {

            case "confirmed":

                elements.countdownWrapper.hidden = false;

                setText(
                    "checkInReminderMessage",
                    "Check in at " +
                    ticket.origin_station +
                    " Station before the indicated deadline."
                );

                setText(
                    "qrInstruction",
                    "Present this QR code to the station " +
                    "administrator for check-in."
                );

                break;

            case "checked_in":

                elements.checkInReminder.classList.add(
                    "checked-in"
                );

                setText(
                    "checkInReminderTitle",
                    "Check-in Successful"
                );

                setText(
                    "ticketDeadline",
                    formatTime(ticket.checked_in_at)
                );

                setText(
                    "checkInReminderMessage",
                    "Please wait for boarding instructions."
                );

                setText(
                    "qrInstruction",
                    "Present this QR code when boarding the ferry."
                );

                showStatusNotice(
                    "Your station check-in has been recorded.",
                    "success"
                );

                break;

            case "onboard":

                elements.checkInReminder.hidden = true;

                setText(
                    "qrInstruction",
                    "Present this QR code when exiting at " +
                    ticket.destination_station +
                    " Station."
                );

                showStatusNotice(
                    "You are currently onboard the ferry.",
                    "success"
                );

                break;

            case "completed":

                elements.checkInReminder.hidden = true;

                showQRUnavailable(
                    "Trip Completed",
                    "This ticket is retained for your booking history."
                );

                showStatusNotice(
                    "Thank you for using the Pasig River Ferry Service.",
                    "success"
                );

                break;

            case "expired":

                elements.checkInReminder.classList.add(
                    "expired"
                );

                setText(
                    "checkInReminderTitle",
                    "Check-in Deadline Missed"
                );

                setText(
                    "checkInReminderMessage",
                    "Your reservation is no longer valid " +
                    "because the check-in deadline has passed."
                );

                showQRUnavailable(
                    "Reservation Expired",
                    "This QR code can no longer be used."
                );

                showStatusNotice(
                    "Your reservation slot is no longer held.",
                    "warning"
                );

                break;

            case "cancelled":

                elements.checkInReminder.hidden = true;

                showQRUnavailable(
                    "Reservation Cancelled",
                    "This ticket is no longer valid."
                );

                showStatusNotice(
                    ticket.trip_status === "cancelled"
                        ? "The ferry trip has been cancelled."
                        : "Your reservation has been cancelled.",
                    "error"
                );

                break;

            case "no_show":

                elements.checkInReminder.hidden = true;

                showQRUnavailable(
                    "Passenger No Show",
                    "This ticket is no longer valid."
                );

                showStatusNotice(
                    "You were recorded as a no-show for this trip.",
                    "warning"
                );

                break;

            case "revoked":

                elements.checkInReminder.hidden = true;

                showQRUnavailable(
                    "Ticket Revoked",
                    "This QR code can no longer be used."
                );

                showStatusNotice(
                    "Your ticket has been revoked.",
                    "error"
                );

                break;

            default:

                elements.checkInReminder.hidden = true;

                showQRUnavailable(
                    "Ticket Unavailable",
                    "Please contact an authorized station administrator."
                );

                break;
        }

        if (!qrAllowed || elements.qrCodeWrapper.hidden) {
            setText("qrInstruction", "No usable QR code is currently available. Refresh your ticket to verify its status.");
        }

        if (!qrAllowed) {
            // Do not retain an ineligible QR token in memory.
            ticket.qr_token = null;
        }

        updateCountdown();
    }

    /* =========================================
       CHECK-IN COUNTDOWN
       ========================================= */

    function updateCountdown() {
        if (
            !state.ticket ||
            state.stopped ||
            document.hidden
        ) {
            return;
        }

        const status = getEffectiveStatus(state.ticket);

        if (status !== "confirmed") {
            elements.countdownWrapper.hidden = true;

            if (
                status === "expired" &&
                elements.ticketStatus.textContent !== "Expired"
            ) {
                state.ticket.qr_token = null;

                renderTicketStatus();

                if (!state.loading) {
                    refreshTicket();
                }
            }

            return;
        }

        const deadline = new Date(
            state.ticket.check_in_deadline
        ).getTime();

        const now = getServerTime();

        if (
            now === null ||
            !Number.isFinite(deadline)
        ) {
            elements.countdownWrapper.hidden = true;

            showQRUnavailable(
                "Verification Required",
                "Please refresh your ticket."
            );

            return;
        }

        const remaining = Math.max(
            0,
            deadline - now
        );

        const totalSeconds = Math.ceil(
            remaining / 1000
        );

        const hours = Math.floor(
            totalSeconds / 3600
        );

        const minutes = Math.floor(
            (totalSeconds % 3600) / 60
        );

        const seconds = totalSeconds % 60;

        const formatted = [
            hours,
            minutes,
            seconds
        ].map((value) =>
            String(value).padStart(2, "0")
        ).join(":");

        setText("ticketCountdown", formatted);

        elements.countdownWrapper.hidden = false;

        elements.checkInReminder.classList.toggle(
            "urgent",
            remaining <= 15 * 60 * 1000
        );
    }

    /* =========================================
       SECURE TICKET RETRIEVAL
       ========================================= */

    async function refreshTicket() {
        if (
            state.loading ||
            state.stopped ||
            !state.reservationId
        ) {
            return false;
        }

        state.loading = true;

        elements.refreshTicketButton.disabled = true;
        elements.retryTicketButton.disabled = true;

        // Hide previously displayed QR while verifying.
        showQRUnavailable(
            "Verifying QR Code",
            "Checking the current ticket status."
        );

        if (state.ticket) {
            state.ticket.qr_token = null;
        }

        try {
            const { data: authData, error: authError } =
                await supabaseClient.auth.getUser();

            if (
                authError ||
                !authData?.user ||
                authData.user.id !== state.user?.id
            ) {
                stopTimers();

                state.ticket = null;

                window.location.replace("../login.html");

                return false;
            }

            if (state.stopped) {
                return false;
            }

            state.requestStartedAt = performance.now();

            const { data, error } =
                await supabaseClient.rpc(
                    "get_passenger_ticket",
                    {
                        p_reservation_id:
                            state.reservationId
                    }
                );

            if (state.stopped) {
                return false;
            }

            if (error) {
                throw new Error(
                    "Unable to connect to the ticket service."
                );
            }

            if (
                data?.success !== true ||
                data?.code !== "TICKET_RETRIEVED" ||
                !data?.ticket
            ) {
                showError(
                    data?.message ||
                    "Your ticket could not be retrieved."
                );

                return false;
            }

            const ticket = data.ticket;

            if (
                ticket.reservation_id !==
                    state.reservationId ||
                ticket.ticket_type !== "reservation" ||
                !isValidUUID(ticket.ticket_id)
            ) {
                throw new Error(
                    "The ticket response could not be verified."
                );
            }

            updateServerTime(ticket.server_time);

            state.ticket = ticket;

            renderTicketDetails();
            renderTicketStatus();

            clearMessage();
            showContent();

            if (document.hidden) {
                clearQRCode();

                state.ticket.qr_token = null;
            }

            return true;

        } catch (error) {
            clearQRCode();

            if (state.ticket) {
                state.ticket.qr_token = null;

                elements.ticketStatus.className =
                    "ticket-status unavailable";

                setText(
                    "ticketStatus",
                    "Verification Required"
                );

                showQRUnavailable(
                    "Connection Unavailable",
                    "Refresh your ticket to verify its validity."
                );

                showMessage(
                    "Your ticket could not be verified. " +
                    "Please check your internet connection.",
                    "warning"
                );

                elements.countdownWrapper.hidden = true;

                // Discard stale status so countdown cannot
                // restore a previously verified QR.
                state.ticket = null;

                showContent();

            } else {
                showError(
                    error.message ||
                    "Unable to retrieve your ticket."
                );
            }

            return false;

        } finally {
            state.loading = false;

            elements.refreshTicketButton.disabled = false;
            elements.retryTicketButton.disabled = false;
        }
    }

    /* =========================================
       AUTOMATIC REFRESH
       ========================================= */

    function startTimers() {
        clearInterval(state.refreshTimer);
        clearInterval(state.countdownTimer);

        state.stopped = false;

        state.refreshTimer = setInterval(() => {
            if (
                !document.hidden &&
                !state.stopped &&
                !state.loading
            ) {
                refreshTicket();
            }
        }, REFRESH_INTERVAL);

        state.countdownTimer = setInterval(() => {
            updateCountdown();
        }, COUNTDOWN_INTERVAL);
    }

    function stopTimers() {
        state.stopped = true;

        clearInterval(state.refreshTimer);
        clearInterval(state.countdownTimer);

        state.refreshTimer = null;
        state.countdownTimer = null;

        clearQRCode();

        if (state.ticket) {
            state.ticket.qr_token = null;
        }
    }

    /* =========================================
       EVENT LISTENERS
       ========================================= */

    function bindEvents() {
        elements.refreshTicketButton.addEventListener(
            "click",
            refreshTicket
        );

        elements.retryTicketButton.addEventListener(
            "click",
            async () => {
                if (state.loading) return;

                showLoading();

                await refreshTicket();
            }
        );

        document.addEventListener(
            "visibilitychange",
            () => {
                if (document.hidden) {
                    clearQRCode();

                    if (state.ticket) {
                        state.ticket.qr_token = null;
                    }

                    showQRUnavailable(
                        "Verification Required",
                        "Your ticket will be verified again."
                    );

                    return;
                }

                if (!state.stopped) {
                    refreshTicket();
                }
            }
        );

        window.addEventListener("offline", () => {
            if (state.stopped) return;

            clearQRCode();

            if (state.ticket) {
                state.ticket.qr_token = null;
            }

            showQRUnavailable(
                "Connection Unavailable",
                "Reconnect to verify your ticket."
            );

            showMessage(
                "You are offline. Your QR code is hidden " +
                "until your ticket can be verified.",
                "warning"
            );
        });

        window.addEventListener("online", () => {
            if (!state.stopped) {
                refreshTicket();
            }
        });

        window.addEventListener("pagehide", () => {
            stopTimers();
        });

        window.addEventListener("pageshow", (event) => {
            if (event.persisted) {
                window.location.reload();
            }
        });

        supabaseClient.auth.onAuthStateChange(
            (event, session) => {
                const differentUser =
                    session?.user &&
                    state.user &&
                    session.user.id !== state.user.id;

                if (
                    event === "SIGNED_OUT" ||
                    differentUser
                ) {
                    stopTimers();

                    state.ticket = null;

                    window.location.replace("../login.html");
                }
            }
        );
    }

    /* =========================================
       INITIALIZATION
       ========================================= */

    async function initialize() {
        try {
            cacheElements();

            showLoading();

            if (window.lucide) {
                window.lucide.createIcons();
            }

            const authenticated = await loadPassenger();

            if (!authenticated) {
                return;
            }

            loadReservationId();

            bindEvents();

            await refreshTicket();

            if (!state.stopped) {
                startTimers();
            }

            if (window.lucide) {
                window.lucide.createIcons();
            }

            console.info(
                "AGOS passenger e-ticket initialized."
            );

        } catch (error) {
            if (elements.ticketError) {
                showError(
                    error.message ||
                    "Unable to initialize your ticket."
                );
            }

            console.error(
                "AGOS e-ticket initialization failed."
            );
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            initialize
        );
    } else {
        initialize();
    }

})();
