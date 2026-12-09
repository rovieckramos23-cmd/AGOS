
/* ========================================
   AGOS - SCHEDULES & AVAILABILITY
======================================== */

(() => {

    "use strict";

    const elements = {

        layout: document.querySelector(
            ".schedules-layout"
        ),

        summary: document.getElementById(
            "tripSummaryRoute"
        ),

        date: document.getElementById(
            "scheduleCurrentDate"
        ),

        edit: document.getElementById(
            "editTripButton"
        ),

        stationSelection: document.getElementById(
            "stationSelection"
        ),

        stationForm: document.getElementById(
            "stationSelectionForm"
        ),

        origin: document.getElementById(
            "originStation"
        ),

        destination: document.getElementById(
            "destinationStation"
        ),

        direction: document.getElementById(
            "scheduleRouteDirection"
        ),

        find: document.getElementById(
            "findSchedulesButton"
        ),

        message: document.getElementById(
            "schedulesMessage"
        ),

        count: document.getElementById(
            "scheduleResultCount"
        ),

        refresh: document.getElementById(
            "refreshSchedulesButton"
        ),

        loading: document.getElementById(
            "scheduleLoading"
        ),

        empty: document.getElementById(
            "scheduleEmpty"
        ),

        emptyTitle: document.getElementById(
            "scheduleEmptyTitle"
        ),

        emptyDescription: document.getElementById(
            "scheduleEmptyDescription"
        ),

        list: document.getElementById(
            "scheduleList"
        ),

        timetable: document.getElementById(
            "officialTimetable"
        ),

        timetableList: document.getElementById(
            "officialTimetableList"
        ),

        continue: document.getElementById(
            "continueScheduleButton"
        ),

        help: document.getElementById(
            "scheduleHelpButton"
        ),

        helpDialog: document.getElementById(
            "scheduleHelpDialog"
        )

    };


    /* ========================================
       APPLICATION STATE
    ======================================== */

    let routes = [];

    let officialSchedules = [];

    let publishedTrips = [];

    let selectedOrigin = "";

    let selectedDestination = "";

    let selectedRoute = null;
    let selectedTripKey = null;

    let serverDate = "";

    let serverTime = 0;

    let serverTimeReceived = 0;

    let refreshTimer = null;

    let requestBusy = false;
    let continuing = false;

    let dataReady = false;

    let editingStations = false;

    let active = false;

    let requestVersion = 0;
    let availabilityVersion = 0;
    const availabilityResults = new Map();

    function availabilityKey({ trip, origin, destination }) {
        return [trip.trip_id, origin.trip_stop_id,
            destination.trip_stop_id].join(":");
    }

    function clearAvailability() {
        availabilityVersion++;
        availabilityResults.clear();
    }

    async function loadAvailability() {
        clearAvailability();
        const version = availabilityVersion;
        const pageVersion = requestVersion;
        const items = getMatchingTrips();
        renderSchedules();
        const results = await Promise.all(items.map(async item => {
            const { trip, origin, destination } = item;
            try {
                const { data, error } = await supabaseClient.rpc(
                    "get_passenger_trip_availability", {
                        p_trip_id: trip.trip_id,
                        p_origin_stop_id: origin.trip_stop_id,
                        p_destination_stop_id: destination.trip_stop_id
                    });
                if (error) throw error;
                if (!data?.success || data.trip_id !== trip.trip_id ||
                    data.origin_stop_id !== origin.trip_stop_id ||
                    data.destination_stop_id !== destination.trip_stop_id ||
                    !Number.isInteger(data.available_reservation_slots) ||
                    data.available_reservation_slots < 0 ||
                    typeof data.booking_allowed !== "boolean" ||
                    !["available", "limited", "full", "closed", "cancelled"].includes(data.availability_status)) {
                    throw new Error("Invalid availability response");
                }
                return [availabilityKey(item), data];
            } catch (error) {
                console.warn("AGOS availability request failed", error);
                return [availabilityKey(item), null];
            }
        }));
        if (!active || !dataReady || elements.layout.hidden ||
            version !== availabilityVersion || pageVersion !== requestVersion) return;
        results.forEach(([key, value]) => availabilityResults.set(key, value));
        renderSchedules();
    }


    /* ========================================
       UTILITY FUNCTIONS
    ======================================== */

    function refreshIcons() {

        if (window.lucide) {

            window.lucide.createIcons();

        }

    }


    function createElement(tag, className, text) {

        const element = document.createElement(tag);

        if (className) {

            element.className = className;

        }

        if (text !== undefined) {

            element.textContent = text;

        }

        return element;

    }


    function createIcon(name) {

        const icon = document.createElement("i");

        icon.setAttribute("data-lucide", name);

        icon.setAttribute("aria-hidden", "true");

        return icon;

    }


    function getServerNow() {

        if (!serverTime) {

            return Date.now();

        }

        return serverTime +
            (performance.now() - serverTimeReceived);

    }


    function formatDate(dateValue) {

        if (!dateValue) {

            return "Date unavailable";

        }

        const date = new Date(
            `${dateValue}T12:00:00+08:00`
        );

        return new Intl.DateTimeFormat("en-GB", {

            timeZone: "Asia/Manila",

            weekday: "short",

            day: "numeric",

            month: "short",

            year: "numeric"

        }).format(date);

    }


    function formatTime(dateValue) {

        const date = new Date(dateValue);

        if (!dateValue || isNaN(date.getTime())) {

            return {
                time: "--:--",
                period: ""
            };

        }

        const parts = new Intl.DateTimeFormat(
            "en-US",
            {

                timeZone: "Asia/Manila",

                hour: "numeric",

                minute: "2-digit",

                hour12: true

            }
        ).formatToParts(date);

        const hour = parts.find(
            part => part.type === "hour"
        )?.value;

        const minute = parts.find(
            part => part.type === "minute"
        )?.value;

        const period = parts.find(
            part => part.type === "dayPeriod"
        )?.value;

        return {

            time: `${hour}:${minute}`,

            period: period || ""

        };

    }


    function formatOfficialTime(timeValue) {

        if (!timeValue) {

            return "--:--";

        }

        const formatted = formatTime(
            `${serverDate}T${timeValue}+08:00`
        );

        return `${formatted.time} ${formatted.period}`;

    }


    function calculateDuration(departure, arrival) {

        const difference =
            new Date(arrival).getTime() -
            new Date(departure).getTime();

        if (!Number.isFinite(difference) ||
            difference <= 0) {

            return "Duration unavailable";

        }

        const minutes = Math.round(
            difference / 60000
        );

        if (minutes < 60) {

            return `${minutes} min`;

        }

        const hours = Math.floor(minutes / 60);

        const remaining = minutes % 60;

        return remaining
            ? `${hours} hr ${remaining} min`
            : `${hours} hr`;

    }


    /* ========================================
       STATUS MESSAGES
    ======================================== */

    function showMessage(message, type = "warning") {

        elements.message.textContent = message;

        elements.message.className =
            `schedules-message ${type}`;

        elements.message.hidden = false;

    }


    function clearMessage() {

        elements.message.textContent = "";

        elements.message.hidden = true;

    }


    function showEmpty(title, description) {

        elements.emptyTitle.textContent = title;

        elements.emptyDescription.textContent =
            description;

        elements.empty.hidden = false;

    }


    /* ========================================
       STATION MANAGEMENT
    ======================================== */

    function getAllStations() {

        const stationMap = new Map();

        routes.forEach(route => {

            (route.stations || []).forEach(station => {

                stationMap.set(
                    station.station_id,
                    station
                );

            });

        });

        return Array.from(stationMap.values())
            .sort((a, b) =>

                a.station_name.localeCompare(
                    b.station_name
                )

            );

    }


    function getStationName(stationId) {

        const station = getAllStations().find(

            item => item.station_id === stationId

        );

        return station?.station_name || "Unknown station";

    }


    function findMatchingRoutes(originId, destinationId) {

        if (!originId ||
            !destinationId ||
            originId === destinationId) {

            return [];

        }

        return routes.filter(route => {

            const stations = route.stations || [];

            const origin = stations.find(

                station =>
                    station.station_id === originId

            );

            const destination = stations.find(

                station =>
                    station.station_id === destinationId

            );

            return origin &&
                destination &&
                destination.stop_sequence >
                origin.stop_sequence;

        });

    }


    function getValidDestinations(originId) {

        const destinationMap = new Map();

        routes.forEach(route => {

            const stations = route.stations || [];

            const origin = stations.find(

                station =>
                    station.station_id === originId

            );

            if (!origin) {

                return;

            }

            stations.forEach(station => {

                if (station.stop_sequence >
                    origin.stop_sequence) {

                    destinationMap.set(

                        station.station_id,

                        station

                    );

                }

            });

        });

        return Array.from(destinationMap.values())
            .sort((a, b) =>

                a.station_name.localeCompare(
                    b.station_name
                )

            );

    }


    function addOption(select, value, label) {

        const option = document.createElement("option");

        option.value = value;

        option.textContent = label;

        select.appendChild(option);

    }


    function populateOriginStations(preferred = "") {

        elements.origin.replaceChildren();

        addOption(

            elements.origin,

            "",

            "Select boarding station"

        );

        const stations = getAllStations().filter(

            station =>

                getValidDestinations(
                    station.station_id
                ).length > 0

        );

        stations.forEach(station => {

            addOption(

                elements.origin,

                station.station_id,

                station.station_name

            );

        });

        elements.origin.value = preferred;

        elements.origin.disabled =
            !dataReady || stations.length === 0;

    }


    function populateDestinationStations(
        originId,
        preferred = ""
    ) {

        elements.destination.replaceChildren();

        addOption(

            elements.destination,

            "",

            "Select destination"

        );

        const destinations =
            getValidDestinations(originId);

        destinations.forEach(station => {

            addOption(

                elements.destination,

                station.station_id,

                station.station_name

            );

        });

        elements.destination.value = preferred;

        elements.destination.disabled =
            !dataReady || destinations.length === 0;

        updateDirectionPreview();

    }


    function updateDirectionPreview() {

        const matches = findMatchingRoutes(

            elements.origin.value,

            elements.destination.value

        );

        if (matches.length === 0) {

            elements.direction.textContent =
                "Select your boarding and destination stations.";

            elements.find.disabled = true;

            return;

        }

        elements.direction.textContent =
            `Route: ${matches.map(
                route => route.route_name
            ).join(" / ")}`;

        elements.find.disabled = !dataReady;

    }


    function openStationSelection() {

        if (!dataReady) {

            return;

        }

        editingStations = true;
        selectedTripKey = null;
        renderSchedules();

        elements.stationSelection.hidden = false;

        elements.edit.textContent = "Cancel";

        populateOriginStations(selectedOrigin);

        populateDestinationStations(

            selectedOrigin,

            selectedDestination

        );

        elements.origin.focus();

    }


    function closeStationSelection() {

        editingStations = false;

        elements.stationSelection.hidden = true;

        elements.edit.textContent = "Edit";
        renderSchedules();

    }


    function updateTripSummary() {

        if (!selectedOrigin ||
            !selectedDestination) {

            elements.summary.textContent =
                "Select your stations";

            return;

        }

        elements.summary.textContent =

            `${getStationName(selectedOrigin)} → ` +

            `${getStationName(selectedDestination)}`;

    }


    /* ========================================
       TRIP FILTERING
    ======================================== */

    function getMatchingTrips() {

        const matchingRoutes = findMatchingRoutes(

            selectedOrigin,

            selectedDestination

        );

        const routeIds = new Set(

            matchingRoutes.map(route => route.route_id)

        );

        return publishedTrips.map(trip => {

            if (!routeIds.has(trip.route_id)) {

                return null;

            }

            const stops = trip.stops || [];

            const origin = stops.find(

                stop =>

                    stop.station_id === selectedOrigin

            );

            const destination = stops.find(

                stop =>

                    stop.station_id === selectedDestination

            );

            if (!origin ||
                !destination ||
                destination.stop_sequence <=
                origin.stop_sequence) {

                return null;

            }

            return {

                trip,

                origin,

                destination

            };

        }).filter(Boolean)

            .sort((a, b) =>

                new Date(a.origin.scheduled_at) -

                new Date(b.origin.scheduled_at)

            );

    }


    /* ========================================
       TRIP STATUS AND AVAILABILITY
    ======================================== */

    function getTripAvailability(item) {

        const { trip, origin, destination } = item;

        if (trip.trip_status === "cancelled" ||
            origin.stop_status === "cancelled" ||
            destination.stop_status === "cancelled") {

            return {

                className: "cancelled",

                label: "Cancelled"

            };

        }

        if (!origin.boarding_allowed ||
            origin.stop_status === "skipped" ||
            destination.stop_status === "skipped") {

            return {

                className: "closed",

                label: "Station unavailable"

            };

        }

        const closedStatuses = [

            "check_in_closed",

            "arrived",

            "boarding",

            "departed",

            "completed"

        ];

        if (closedStatuses.includes(origin.stop_status) ||
            ["departed", "completed"].includes(
                destination.stop_status
            )) {

            return {

                className: "closed",

                label: "Booking closed"

            };

        }

        const deadline = new Date(
            origin.check_in_deadline
        ).getTime();

        if (!origin.check_in_deadline ||
            !Number.isFinite(deadline)) {

            return {

                className: "unknown",

                label: "Deadline unavailable"

            };

        }

        if (getServerNow() >= deadline) {

            return {

                className: "closed",

                label: "Booking closed"

            };

        }

        const key = availabilityKey(item);
        if (!availabilityResults.has(key)) {
            return { className: "pending", label: "Checking availability..." };
        }
        const result = availabilityResults.get(key);
        if (!result) return { className: "unknown", label: "Availability unavailable" };
        if (result.availability_status === "cancelled") return { className: "cancelled", label: "Cancelled" };
        if (result.availability_status === "closed") return { className: "closed", label: "Booking closed" };
        if (result.has_existing_reservation) return { className: "closed", label: "Already booked" };
        if (result.rebooking_blocked) return { className: "closed", label: "Rebooking unavailable" };
        if (result.availability_status === "full") return { className: "full", label: "Full · 0 slots" };
        if (!result.booking_allowed) return { className: "closed", label: "Booking unavailable" };
        const slots = result.available_reservation_slots;
        return {
            className: result.availability_status,
            label: `${slots} ${slots === 1 ? "slot" : "slots"} ${result.availability_status === "limited" ? "remaining" : "available"}${result.trip_status === "delayed" ? " · Delayed" : ""}`
        };
    }


    /* ========================================
       CREATE SCHEDULE CARD
    ======================================== */

    function canSelectTrip(item) {
        const result = availabilityResults.get(availabilityKey(item));
        return active && dataReady && !editingStations &&
            !elements.layout.hidden && result?.booking_allowed === true &&
            result.available_reservation_slots > 0 &&
            ["available", "limited"].includes(getTripAvailability(item).className);
    }

    function createScheduleCard(item) {

        const { trip, origin, destination } = item;

        const availability = getTripAvailability(item);

        const departure = formatTime(

            origin.scheduled_at

        );

        const arrival = formatTime(

            destination.scheduled_at

        );

        const duration = calculateDuration(

            origin.scheduled_at,

            destination.scheduled_at

        );

        const card = createElement(

            "button",

            "schedule-card"

        );

        card.type = "button";

        const selectable = canSelectTrip(item);
        const key = availabilityKey(item);
        const selected = selectedTripKey === key;
        card.disabled = !selectable;
        card.classList.toggle("unavailable", !selectable);
        card.classList.toggle("selected", selected);
        card.setAttribute("aria-pressed", String(selected));
        card.addEventListener("click", () => {
            if (!canSelectTrip(item) || requestBusy) return;
            selectedTripKey = selectedTripKey === key ? null : key;
            renderSchedules();
            const replacement = Array.from(elements.list.children).find(
                node => node.dataset.tripId === trip.trip_id
            );
            replacement?.focus();
        });

        card.dataset.tripId = trip.trip_id;


        // Top section

        const top = createElement(

            "div",

            "schedule-card-top"

        );

        const radio = createElement(

            "span",

            "schedule-radio"

        );

        radio.setAttribute("aria-hidden", "true");

        const times = createElement(

            "div",

            "schedule-times"

        );

        times.appendChild(

            createElement(

                "span",

                "schedule-time",

                departure.time

            )

        );

        times.appendChild(

            createElement(

                "span",

                "schedule-time-period",

                departure.period

            )

        );

        const arrow = createElement(

            "span",

            "schedule-time-arrow"

        );

        arrow.appendChild(createIcon("arrow-right"));

        times.appendChild(arrow);

        times.appendChild(

            createElement(

                "span",

                "schedule-time",

                arrival.time

            )

        );

        times.appendChild(

            createElement(

                "span",

                "schedule-time-period",

                arrival.period

            )

        );

        top.append(radio, times);


        // Bottom section

        const bottom = createElement(

            "div",

            "schedule-card-bottom"

        );

        const details = createElement(

            "span",

            "schedule-ferry-details",

            `${trip.is_demo === true ? "DEMO TRIP — Not an actual ferry service · " : ""}${trip.ferry_name} · ${duration}`

        );

        const status = createElement(

            "span",

            `schedule-availability ${availability.className}`,

            availability.label

        );

        bottom.append(details, status);

        card.append(top, bottom);

        return card;

    }


    /* ========================================
       RENDER OFFICIAL TIMETABLE
    ======================================== */

    function renderOfficialTimetable() {

        elements.timetableList.replaceChildren();

        elements.timetable.hidden = true;

        if (!selectedOrigin ||
            !selectedDestination) {

            return;

        }

        const matchingRoutes = findMatchingRoutes(

            selectedOrigin,

            selectedDestination

        );

        const routeIds = new Set(

            matchingRoutes.map(route => route.route_id)

        );

        const weekday = new Date(

            `${serverDate}T12:00:00+08:00`

        ).getUTCDay();

        const schedules = officialSchedules.map(schedule => {

            if (!routeIds.has(schedule.route_id)) {

                return null;

            }

            if (!Array.isArray(schedule.operating_days) ||
                !schedule.operating_days.includes(weekday)) {

                return null;

            }

            const stops = schedule.stops || [];

            const origin = stops.find(

                stop =>
                    stop.station_id === selectedOrigin

            );

            const destination = stops.find(

                stop =>
                    stop.station_id === selectedDestination

            );

            if (!origin ||
                !destination ||
                !origin.scheduled_time ||
                !destination.scheduled_time ||
                destination.stop_sequence <=
                origin.stop_sequence) {

                return null;

            }

            return {

                schedule,

                origin,

                destination

            };

        }).filter(Boolean)

            .sort((a, b) =>

                a.origin.scheduled_time.localeCompare(

                    b.origin.scheduled_time

                )

            );

        if (schedules.length === 0) {

            return;

        }

        schedules.forEach(item => {

            const row = createElement(

                "div",

                "timetable-item"

            );

            const code = createElement(

                "span",

                "timetable-code",

                item.schedule.schedule_code

            );

            const times = createElement(

                "span",

                "timetable-times",

                `${formatOfficialTime(
                    item.origin.scheduled_time
                )} → ${formatOfficialTime(
                    item.destination.scheduled_time
                )}`

            );

            row.append(code, times);

            elements.timetableList.appendChild(row);

        });

        elements.timetable.hidden = false;

    }


    /* ========================================
       RENDER SCHEDULE RESULTS
    ======================================== */

    function renderSchedules() {

        elements.list.replaceChildren();

        elements.loading.hidden = true;

        elements.empty.hidden = true;

        elements.continue.disabled = true;

        if (!dataReady) {

            return;

        }

        if (!selectedOrigin ||
            !selectedDestination) {

            elements.count.textContent =
                "Select your stations";

            showEmpty(

                "Plan your ferry trip",

                "Choose your boarding and destination " +
                "stations to view today's ferry schedules."

            );

            renderOfficialTimetable();

            refreshIcons();

            return;

        }

        const matchingTrips = getMatchingTrips();
        const selectedItem = matchingTrips.find(item => availabilityKey(item) === selectedTripKey);
        if (!selectedItem || (!canSelectTrip(selectedItem) &&
            getTripAvailability(selectedItem).className !== "pending" && !editingStations)) {
            selectedTripKey = null;
        }
        elements.continue.disabled = continuing || requestBusy || !selectedTripKey ||
            !selectedItem || !canSelectTrip(selectedItem);

        elements.count.textContent =

            `${matchingTrips.length} published ` +

            `${matchingTrips.length === 1 ? "trip" : "trips"}`;

        if (matchingTrips.length === 0) {

            showEmpty(

                "No available trips",

                `There are currently no published trips ` +
                `from ${getStationName(selectedOrigin)} ` +
                `to ${getStationName(selectedDestination)}.`

            );

        } else {

            matchingTrips.forEach(item => {

                elements.list.appendChild(

                    createScheduleCard(item)

                );

            });

        }

        renderOfficialTimetable();

        refreshIcons();

    }


    /* ========================================
       SUPABASE DATA RETRIEVAL
    ======================================== */

    async function loadSchedules(
        { manual = false } = {}
    ) {

        if (!active ||
            requestBusy ||
            elements.layout.hidden) {

            return;

        }

        requestBusy = true;
        elements.continue.disabled = true;

        const version = requestVersion;

        elements.refresh.disabled = true;

        elements.refresh.classList.add("refreshing");

        if (!dataReady) {

            elements.loading.hidden = false;

            elements.empty.hidden = true;

        }

        try {

            const { data: userData, error: userError } =

                await supabaseClient.auth.getUser();

            if (!active || version !== requestVersion) {

                return;

            }

            if (userError || !userData?.user) {

                throw new Error(
                    "Passenger authentication required."
                );

            }

            const { data, error } =

                await supabaseClient.rpc(

                    "get_passenger_routes_schedules"

                );

            if (!active || version !== requestVersion) {

                return;

            }

            if (error) {

                throw error;

            }

            if (!data?.success ||
                !Array.isArray(data.routes) ||
                !Array.isArray(data.schedules) ||
                !Array.isArray(data.trips) ||
                !data.server_date ||
                !Number.isFinite(
                    new Date(data.server_time).getTime()
                )) {

                throw new Error(

                    "Invalid schedule response."

                );

            }

            const firstLoad = !dataReady;

            routes = data.routes;

            officialSchedules = data.schedules;

            publishedTrips = data.trips.filter(trip =>
                (trip.schedule_type === "official" && trip.is_demo === false) ||
                (data.demo_access_enabled === true &&
                    trip.schedule_type === "development" && trip.is_demo === true)
            );

            serverDate = data.server_date;

            serverTime = new Date(

                data.server_time

            ).getTime();

            serverTimeReceived = performance.now();

            dataReady = true;

            elements.date.textContent = formatDate(

                serverDate

            );

            elements.edit.disabled = false;

            elements.help.disabled = false;

            clearMessage();

            if (selectedOrigin && selectedDestination) {

                const matches = findMatchingRoutes(

                    selectedOrigin,

                    selectedDestination

                );

                if (matches.length === 0) {

                    selectedOrigin = "";

                    selectedDestination = "";

                    selectedRoute = null;

                }

            }

            if (editingStations) {

                const draftOrigin = elements.origin.value;

                const draftDestination =
                    elements.destination.value;

                populateOriginStations(draftOrigin);

                populateDestinationStations(

                    elements.origin.value,

                    draftDestination

                );

            } else if (firstLoad && !selectedOrigin) {

                openStationSelection();

            }

            updateTripSummary();

            await loadAvailability();
            if (!active || version !== requestVersion) return;

            if (manual) {

                showMessage(

                    "Schedules updated successfully.",

                    "success"

                );

            }

            console.log(

                "AGOS schedules loaded:",

                {

                    routes: routes.length,

                    officialSchedules:
                        officialSchedules.length,

                    publishedTrips:
                        publishedTrips.length

                }

            );

        } catch (error) {

            if (!active || version !== requestVersion) {

                return;

            }

            console.error(

                "AGOS schedule loading error:",

                error

            );

            dataReady = false;
            selectedTripKey = null;
            clearAvailability();

            routes = [];

            officialSchedules = [];

            publishedTrips = [];

            elements.list.replaceChildren();

            elements.timetable.hidden = true;

            elements.loading.hidden = true;

            elements.edit.disabled = true;

            elements.origin.disabled = true;

            elements.destination.disabled = true;

            elements.find.disabled = true;

            elements.continue.disabled = true;

            elements.count.textContent =
                "Schedules unavailable";

            showMessage(

                "Unable to retrieve ferry schedules. " +
                "Please refresh and try again.",

                "error"

            );

            showEmpty(

                "Unable to load schedules",

                "Check your internet connection " +
                "and refresh this page."

            );

        } finally {

            requestBusy = false;
            if (active && dataReady && version === requestVersion) renderSchedules();

            if (active && !elements.layout.hidden) {

                elements.loading.hidden = true;

                elements.refresh.disabled = false;

                elements.refresh.classList.remove(

                    "refreshing"

                );

                if (version !== requestVersion) {

                    loadSchedules();

                }

            }

        }

    }


    /* ========================================
       EVENT LISTENERS
    ======================================== */

    elements.edit.addEventListener("click", () => {

        if (editingStations) {

            closeStationSelection();

        } else {

            openStationSelection();

        }

    });


    elements.origin.addEventListener("change", () => {

        populateDestinationStations(

            elements.origin.value

        );

    });


    elements.destination.addEventListener(

        "change",

        updateDirectionPreview

    );


    elements.stationForm.addEventListener(

        "submit",

        event => {

            event.preventDefault();

            if (!dataReady) {

                return;

            }

            const origin = elements.origin.value;

            const destination =
                elements.destination.value;

            const matches = findMatchingRoutes(

                origin,

                destination

            );

            if (matches.length === 0) {

                showMessage(

                    "Please select a valid boarding " +
                    "and destination station.",

                    "warning"

                );

                return;

            }

            selectedTripKey = null;
            selectedOrigin = origin;

            selectedDestination = destination;

            selectedRoute = matches[0];

            clearMessage();

            updateTripSummary();

            clearAvailability();
            closeStationSelection();

            loadAvailability();

        }

    );


    elements.refresh.addEventListener("click", () => {

        loadSchedules({ manual: true });

    });


   
elements.continue.addEventListener("click", async () => {

    const item = getMatchingTrips().find(
        item => availabilityKey(item) === selectedTripKey
    );

    if (continuing) return;
    if (requestBusy || !item || !canSelectTrip(item)) {

        selectedTripKey = null;

        renderSchedules();

        showMessage(
            "Please select an available trip.",
            "warning"
        );

        return;
    }

    const selectionKey = selectedTripKey;
    continuing = true;
    const continueVersion = requestVersion;

    elements.continue.disabled = true;

    try {

        // Verify the authenticated passenger.

        const { data: authData, error: authError } =
            await supabaseClient.auth.getUser();

        if (authError || !authData?.user) {

            window.location.replace("../login.html");

            return;
        }

        const { trip, origin, destination } = item;

        // Retrieve the latest reservation availability.

        const { data, error } =
            await supabaseClient.rpc(
                "get_passenger_trip_availability",
                {
                    p_trip_id: trip.trip_id,

                    p_origin_stop_id:
                        origin.trip_stop_id,

                    p_destination_stop_id:
                        destination.trip_stop_id
                }
            );

        if (error || !data?.success) {

            throw new Error(
                "Unable to verify trip availability."
            );
        }

        // Ensure the selected journey has not changed.

        if (
            selectedTripKey !== selectionKey ||
            continueVersion !== requestVersion ||
            elements.layout.hidden ||
            editingStations ||
            requestBusy ||
            !active
        ) {

            throw new Error(
                "Your trip selection has changed. " +
                "Please select your trip again."
            );
        }

        // Validate the latest availability response.

        if (
            data.trip_id !== trip.trip_id ||

            data.origin_stop_id !==
                origin.trip_stop_id ||

            data.destination_stop_id !==
                destination.trip_stop_id ||

            data.booking_allowed !== true ||

            !["available", "limited"].includes(
                data.availability_status
            ) ||

            !Number.isInteger(
                data.available_reservation_slots
            ) ||

            data.available_reservation_slots <= 0 ||

            data.has_existing_reservation !== false ||

            data.rebooking_blocked !== false
        ) {

            throw new Error(
                data.reason ||
                "This ferry trip is no longer available."
            );
        }

        // Verify the booking cutoff.

        const serverNow =
            new Date(data.server_time).getTime();

        const deadline =
            new Date(data.check_in_deadline).getTime();

        if (
            !Number.isFinite(serverNow) ||
            !Number.isFinite(deadline) ||
            serverNow >= deadline
        ) {

            throw new Error(
                "The check-in deadline has passed."
            );
        }

        // Store only the required booking identifiers.

        const selectedBooking = {

            user_id: authData.user.id,

            trip_id: trip.trip_id,

            origin_stop_id: origin.trip_stop_id,

            destination_stop_id:
                destination.trip_stop_id

        };

        sessionStorage.setItem(
            "agos_selected_booking",
            JSON.stringify(selectedBooking)
        );

        // Navigate to the booking confirmation page.

        window.location.assign(
            "booking-confirmation.html"
        );

    } catch (error) {

        sessionStorage.removeItem(
            "agos_selected_booking"
        );

        selectedTripKey = null;

        clearAvailability();

        renderSchedules();

        showMessage(
            error.message ||
            "Unable to continue with your booking.",
            "warning"
        );

        if (!requestBusy && active) {
            loadSchedules({ manual: true });
        }
    } finally {
        continuing = false;
        if (active && dataReady && !elements.layout.hidden) renderSchedules();
    }

});


    elements.help.addEventListener("click", () => {

        if (!elements.helpDialog.open) {

            elements.helpDialog.showModal();

        }

    });


    /* ========================================
       START AND STOP PAGE
    ======================================== */

    function startSchedules() {

        if (active || elements.layout.hidden) {

            return;

        }

        active = true;

        requestVersion++;

        elements.help.disabled = false;

        loadSchedules();

        refreshTimer = setInterval(() => {

            loadSchedules();

        }, 30000);

    }


    function stopSchedules() {

        active = false;
        selectedTripKey = null;
        clearAvailability();

        requestVersion++;

        if (refreshTimer !== null) {

            clearInterval(refreshTimer);

            refreshTimer = null;

        }

        dataReady = false;

        routes = [];

        officialSchedules = [];

        publishedTrips = [];

        selectedOrigin = "";

        selectedDestination = "";

        selectedRoute = null;

        serverDate = "";

        serverTime = 0;

        elements.list.replaceChildren();

        elements.timetableList.replaceChildren();

        elements.timetable.hidden = true;

        elements.continue.disabled = true;

        elements.edit.disabled = true;

        elements.refresh.disabled = true;

        elements.help.disabled = true;

        elements.origin.disabled = true;

        elements.destination.disabled = true;

        elements.find.disabled = true;

        elements.empty.hidden = true;

        elements.loading.hidden = false;

        elements.date.textContent = "Loading date...";

        elements.count.textContent = "Loading schedules...";

        closeStationSelection();

        updateTripSummary();

        clearMessage();

        if (elements.helpDialog.open) {

            elements.helpDialog.close();

        }

    }


    /* ========================================
       AUTHENTICATION GUARD INTEGRATION
    ======================================== */

    const observer = new MutationObserver(() => {

        if (elements.layout.hidden) {

            stopSchedules();

        } else {

            startSchedules();

        }

    });

    observer.observe(elements.layout, {

        attributes: true,

        attributeFilter: ["hidden"]

    });


    supabaseClient.auth.onAuthStateChange(

        event => {

            if (event === "SIGNED_OUT") {

                stopSchedules();

            }

        }

    );


    window.addEventListener("pagehide", () => {

        stopSchedules();

    });


    window.addEventListener("pageshow", event => {

        if (event.persisted &&
            !elements.layout.hidden) {

            startSchedules();

        }

    });


    document.addEventListener(

        "visibilitychange",

        () => {

            if (document.visibilityState === "visible" &&
                active &&
                !elements.layout.hidden) {

                loadSchedules();

            }

        }

    );


    /* ========================================
       INITIALIZATION
    ======================================== */

    if (!elements.layout.hidden) {

        startSchedules();

    }

    console.log(

        "AGOS Schedules module initialized."

    );

})();
