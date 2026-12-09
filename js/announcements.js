// ========================================
// AGOS PASSENGER ANNOUNCEMENTS
// ========================================

(function () {

    "use strict";

    const PAGE_SIZE = 20;

    const CATEGORY_LABELS = {
        general: "General",
        delay: "Delay",
        cancellation: "Cancellation",
        schedule_update: "Schedule Update",
        service_advisory: "Service Advisory"
    };

    const CATEGORY_ICONS = {
        general: "megaphone",
        delay: "clock",
        cancellation: "circle-x",
        schedule_update: "calendar-days",
        service_advisory: "info"
    };

    const PRIORITY_LABELS = {
        normal: "Normal",
        important: "Important",
        urgent: "Urgent"
    };


    // ========================================
    // PAGE ELEMENTS
    // ========================================

    const elements = {

        protectedLayout:
            document.querySelector("[data-protected]"),

        totalCount:
            document.getElementById("totalAnnouncementCount"),

        urgentCount:
            document.getElementById("urgentAnnouncementCount"),

        importantCount:
            document.getElementById("importantAnnouncementCount"),

        filters:
            document.querySelectorAll(".announcement-filter"),

        refresh:
            document.getElementById("refreshAnnouncements"),

        retry:
            document.getElementById("retryAnnouncements"),

        loading:
            document.getElementById("announcementLoading"),

        empty:
            document.getElementById("announcementEmpty"),

        emptyMessage:
            document.getElementById("announcementEmptyMessage"),

        error:
            document.getElementById("announcementError"),

        errorMessage:
            document.getElementById("announcementErrorMessage"),

        list:
            document.getElementById("announcementList"),

        resultCount:
            document.getElementById("announcementResultCount"),

        pagination:
            document.getElementById("announcementPagination"),

        loadMore:
            document.getElementById("loadMoreAnnouncements"),

        lastUpdated:
            document.getElementById("announcementLastUpdated"),

        lastUpdatedText:
            document.getElementById("announcementLastUpdatedText")

    };


    // ========================================
    // APPLICATION STATE
    // ========================================

    let selectedCategory = null;
    let selectedAnnouncementType = "official";
    let demoEnabled = false;
    const demoPanel = document.getElementById("announcementDemoPanel");
    const demoStatus = document.getElementById("announcementDemoStatus");
    const demoNotice = document.getElementById("announcementDemoNotice");
    const modeButtons = demoPanel.querySelectorAll("[data-announcement-type]");

    function updateDemoControls() {
        demoPanel.hidden = !demoEnabled || !hasPassengerAccess();
        demoNotice.hidden = selectedAnnouncementType !== "development";
        modeButtons.forEach(button => {
            button.disabled = !demoEnabled || !hasPassengerAccess() || isLoading;
            button.setAttribute("aria-pressed", String(button.dataset.announcementType === selectedAnnouncementType));
        });
    }

    async function checkDemoAccess(version) {
        let status = null;
        try {
            const { data, error } = await supabaseClient.rpc("get_passenger_demo_status");
            if (!error && data?.success === true) status = data;
        } catch (error) {
            console.warn("[AGOS] Demo status unavailable");
        }
        if (version !== requestVersion || !hasPassengerAccess()) return false;
        demoEnabled = status?.demo_access_enabled === true;
        demoStatus.textContent = demoEnabled ? (status.expires_at === null ? "Non-expiring authorization. Select a feed below." : "Authorized until " + formatDateTime(status.expires_at)) : "";
        updateDemoControls();
        return true;
    }

    modeButtons.forEach(button => button.addEventListener("click", () => {
        const type = button.dataset.announcementType;
        if (isLoading || !demoEnabled || !hasPassengerAccess() || type === selectedAnnouncementType || !["official", "development"].includes(type)) return;
        selectedAnnouncementType = type;
        selectedCategory = null;
        announcements = [];
        renderedIds.clear();
        elements.list.replaceChildren();
        currentOffset = 0;
        hasMore = false;
        updateFilters();
        updateDemoControls();
        loadAnnouncements(false);
    }));

    let currentOffset = 0;

    let filteredCount = 0;

    let hasMore = false;

    let isLoading = false;

    let initialized = false;

    let requestVersion = 0;

    let announcements = [];

    const renderedIds = new Set();


    // ========================================
    // ICON INITIALIZATION
    // ========================================

    function refreshIcons() {

        if (window.lucide) {

            window.lucide.createIcons();

        }

    }


    // ========================================
    // SAFE ELEMENT CREATION
    // ========================================

    function createElement(tag, className, text) {

        const element = document.createElement(tag);

        if (className) {

            element.className = className;

        }

        if (text !== undefined && text !== null) {

            element.textContent = String(text);

        }

        return element;

    }


    function createIcon(name) {

        const icon = document.createElement("i");

        icon.setAttribute("data-lucide", name);

        icon.setAttribute("aria-hidden", "true");

        return icon;

    }


    // ========================================
    // PHILIPPINE DATE AND TIME
    // ========================================

    function formatDateTime(value) {

        if (!value) {

            return "Date unavailable";

        }

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) {

            return "Date unavailable";

        }

        return new Intl.DateTimeFormat("en-PH", {

            timeZone: "Asia/Manila",

            month: "short",

            day: "numeric",

            year: "numeric",

            hour: "numeric",

            minute: "2-digit",

            hour12: true

        }).format(date) + " PHT";

    }


    function formatTripDate(value) {

        if (!value) {

            return "";

        }

        const date = new Date(value + "T00:00:00+08:00");

        if (Number.isNaN(date.getTime())) {

            return "";

        }

        return new Intl.DateTimeFormat("en-PH", {

            timeZone: "Asia/Manila",

            month: "short",

            day: "numeric",

            year: "numeric"

        }).format(date);

    }


    // ========================================
    // AUTHORIZATION READINESS
    // ========================================

    function hasPassengerAccess() {

        return Boolean(

            elements.protectedLayout &&

            !elements.protectedLayout.hidden

        );

    }


    // ========================================
    // CONTROL INTERACTIVE ELEMENTS
    // ========================================

    function updateControls() {

        const allowed = hasPassengerAccess();
        updateDemoControls();

        elements.refresh.disabled =
            !allowed || isLoading;

        elements.retry.disabled =
            !allowed || isLoading;

        elements.loadMore.disabled =
            !allowed || isLoading || !hasMore;

        elements.filters.forEach(function (button) {

            button.disabled =
                !allowed || isLoading;

        });

        elements.refresh.classList.toggle(
            "is-refreshing",
            isLoading
        );

        elements.list.setAttribute(
            "aria-busy",
            String(isLoading)
        );

    }


    // ========================================
    // UPDATE CATEGORY FILTERS
    // ========================================

    function updateFilters() {

        elements.filters.forEach(function (button) {

            const category =
                button.dataset.category === "all"

                    ? null

                    : button.dataset.category;

            const active =
                category === selectedCategory;

            button.classList.toggle(
                "active",
                active
            );

            button.setAttribute(
                "aria-pressed",
                String(active)
            );

        });

    }


    // ========================================
    // UPDATE STATISTICS
    // ========================================

    function updateStatistics(statistics) {

        elements.totalCount.textContent =
            statistics.total_count ?? 0;

        elements.urgentCount.textContent =
            statistics.urgent_count ?? 0;

        elements.importantCount.textContent =
            statistics.important_count ?? 0;

    }


    // ========================================
    // CREATE CONTEXT INFORMATION
    // ========================================

    function createContextItem(iconName, text) {

        const item = createElement(
            "div",
            "announcement-context-item"
        );

        item.appendChild(
            createIcon(iconName)
        );

        item.appendChild(
            createElement("span", "", text)
        );

        return item;

    }


    // ========================================
    // CREATE ANNOUNCEMENT CARD
    // ========================================

    function createAnnouncementCard(announcement) {

        const priority = Object.hasOwn(
            PRIORITY_LABELS,
            announcement.priority
        )

            ? announcement.priority

            : "normal";

        const category = Object.hasOwn(
            CATEGORY_LABELS,
            announcement.category
        )

            ? announcement.category

            : "general";


        // CARD CONTAINER

        const card = createElement(

            "article",

            "announcement-card priority-" + priority

        );

        card.dataset.announcementId =
            announcement.announcement_id;


        // CARD HEADER

        const header = createElement(
            "div",
            "announcement-card-header"
        );

        const labels = createElement(
            "div",
            "announcement-card-labels"
        );

        const iconContainer = createElement(
            "div",
            "announcement-card-icon"
        );

        iconContainer.appendChild(

            createIcon(CATEGORY_ICONS[category])

        );

        labels.appendChild(iconContainer);


        // PRIORITY LABEL

        labels.appendChild(

            createElement(

                "span",

                "announcement-priority priority-" + priority,

                PRIORITY_LABELS[priority]

            )

        );

        if (announcement.is_demo === true) {
            labels.appendChild(createElement("span", "announcement-demo-label", "Development"));
        }
        header.appendChild(labels);


        // CATEGORY LABEL

        header.appendChild(

            createElement(

                "span",

                "announcement-category",

                CATEGORY_LABELS[category]

            )

        );

        card.appendChild(header);


        // ANNOUNCEMENT TITLE

        card.appendChild(

            createElement(

                "h4",

                "announcement-card-title",

                announcement.title

            )

        );


        // ANNOUNCEMENT MESSAGE

        card.appendChild(

            createElement(

                "p",

                "announcement-card-message",

                announcement.message

            )

        );


        // OPTIONAL FERRY AND STATION DETAILS

        const context = createElement(
            "div",
            "announcement-context"
        );

        if (announcement.ferry_name) {

            context.appendChild(

                createContextItem(

                    "ship",

                    announcement.ferry_name +

                    (announcement.ferry_code

                        ? " (" + announcement.ferry_code + ")"

                        : "")

                )

            );

        }

        if (announcement.station_name) {

            context.appendChild(

                createContextItem(

                    "map-pin",

                    announcement.station_name

                )

            );

        }

        if (announcement.trip_date) {

            const tripDate =
                formatTripDate(announcement.trip_date);

            if (tripDate) {

                context.appendChild(

                    createContextItem(
                        "calendar-days",
                        "Trip: " + tripDate
                    )

                );

            }

        }

        if (context.childElementCount > 0) {

            card.appendChild(context);

        }


        // PUBLICATION DATE

        const footer = createElement(
            "div",
            "announcement-card-footer"
        );

        const publishedDate = createElement(
            "div",
            "announcement-date"
        );

        publishedDate.appendChild(
            createIcon("calendar-days")
        );

        publishedDate.appendChild(

            createElement(

                "span",

                "",

                "Published: " +

                formatDateTime(announcement.published_at)

            )

        );

        footer.appendChild(publishedDate);


        // EDITED INDICATOR

        const publishedTime =
            Date.parse(announcement.published_at);

        const updatedTime =
            Date.parse(announcement.updated_at);

        if (

            Number.isFinite(publishedTime) &&

            Number.isFinite(updatedTime) &&

            updatedTime > publishedTime

        ) {

            const edited = createElement(
                "div",
                "announcement-edited"
            );

            edited.appendChild(
                createIcon("pencil")
            );

            edited.appendChild(

                createElement(

                    "span",

                    "",

                    "Updated: " +

                    formatDateTime(announcement.updated_at)

                )

            );

            footer.appendChild(edited);

        }

        card.appendChild(footer);

        return card;

    }


    // ========================================
    // RENDER ANNOUNCEMENTS
    // ========================================

    function renderAnnouncements() {

        elements.list.replaceChildren();

        const fragment =
            document.createDocumentFragment();

        announcements.forEach(function (announcement) {

            fragment.appendChild(

                createAnnouncementCard(announcement)

            );

        });

        elements.list.appendChild(fragment);

        refreshIcons();

    }


    // ========================================
    // LOADING STATE
    // ========================================

    function showLoading(append) {

        elements.error.hidden = true;

        elements.empty.hidden = true;

        if (!append) {

            elements.loading.hidden = false;

            elements.list.hidden = true;

            elements.pagination.hidden = true;

            elements.lastUpdated.hidden = true;

            elements.resultCount.textContent = "";

            elements.totalCount.textContent = "—";

            elements.urgentCount.textContent = "—";

            elements.importantCount.textContent = "—";

        }

        updateControls();

    }


    // ========================================
    // SUCCESS STATE
    // ========================================

    function showSuccess(serverTime) {

        elements.loading.hidden = true;

        elements.error.hidden = true;

        const count = announcements.length;

        elements.list.hidden = count === 0;

        elements.empty.hidden = count !== 0;

        elements.pagination.hidden =
            !hasMore || count === 0;

        elements.resultCount.textContent =

            "Showing " + count + " of " +

            filteredCount + " updates";

        if (count === 0) {

            elements.emptyMessage.textContent =

                selectedCategory

                    ? "There are no published announcements in this category."

                    : "There are no published announcements at the moment. Please check again later.";

        }

        elements.lastUpdated.hidden = false;

        elements.lastUpdatedText.textContent =

            "Last checked: " +

            formatDateTime(serverTime);

        refreshIcons();

    }


    // ========================================
    // ERROR STATE
    // ========================================

    function showError(message, append) {

        elements.loading.hidden = true;

        elements.empty.hidden = true;

        elements.error.hidden = false;

        elements.errorMessage.textContent = message;

        elements.list.hidden =

            !append || announcements.length === 0;

        elements.pagination.hidden = true;

        if (!append) {

            elements.resultCount.textContent = "";

            elements.lastUpdated.hidden = true;

        }

        refreshIcons();

    }


    // ========================================
    // RETRIEVE ANNOUNCEMENTS FROM SUPABASE
    // ========================================

    async function loadAnnouncements(append = false) {

        if (isLoading || !hasPassengerAccess()) {

            return;

        }

        if (append && !hasMore) {

            return;

        }

        isLoading = true;

        const version = ++requestVersion;

        let offset = append ? currentOffset : 0;

        showLoading(append);

        try {

            if (!await checkDemoAccess(version)) return;
            if (selectedAnnouncementType === "development" && !demoEnabled) {
                selectedAnnouncementType = "official";
                selectedCategory = null;
                append = false;
                offset = 0;
                announcements = [];
                renderedIds.clear();
                elements.list.replaceChildren();
                currentOffset = 0;
                hasMore = false;
                updateFilters();
                updateDemoControls();
                showLoading(false);
            }
            const { data, error } =

                await supabaseClient.rpc(

                    "get_passenger_announcements",

                    {

                        p_category: selectedCategory,

                        p_limit: PAGE_SIZE,

                        p_offset: offset,
                        p_announcement_type: selectedAnnouncementType

                    }

                );


            // IGNORE OUTDATED OR UNAUTHORIZED RESULTS

            if (

                version !== requestVersion ||

                !hasPassengerAccess()

            ) {

                return;

            }


            // SUPABASE REQUEST ERROR

            if (error) {

                throw error;

            }


            // BACKEND RESPONSE VALIDATION

            if (

                !data ||

                data.success !== true ||

                !Array.isArray(data.announcements) ||

                data.announcement_type !== selectedAnnouncementType ||
                data.is_demo !== (selectedAnnouncementType === "development") ||
                data.announcements.some(item => item.announcement_type !== selectedAnnouncementType || item.is_demo !== (selectedAnnouncementType === "development")) ||
                !data.statistics ||

                !data.pagination

            ) {

                throw new Error(
                    data?.code || "INVALID_RESPONSE"
                );

            }


            // RESET FEED FOR A NEW REQUEST

            if (!append) {

                announcements = [];

                renderedIds.clear();

                currentOffset = 0;

            }


            // PREVENT DUPLICATE ANNOUNCEMENT CARDS

            data.announcements.forEach(

                function (announcement) {

                    const id =
                        announcement.announcement_id;

                    if (!id || renderedIds.has(id)) {

                        return;

                    }

                    renderedIds.add(id);

                    announcements.push(announcement);

                }

            );


            // UPDATE PAGINATION

            currentOffset =

                offset + data.announcements.length;

            filteredCount =

                Number(data.pagination.filtered_count) || 0;

            hasMore =

                data.pagination.has_more === true &&

                data.announcements.length > 0;


            // UPDATE INTERFACE

            updateStatistics(data.statistics);

            renderAnnouncements();

            showSuccess(data.server_time);

            console.log(

                "[AGOS] Announcements retrieved:",

                data.announcements.length

            );


        } catch (error) {

            if (

                version !== requestVersion ||

                !hasPassengerAccess()

            ) {

                return;

            }

            console.error(

                "[AGOS] Announcement retrieval failed:",

                error.code || error.message

            );

            if (selectedAnnouncementType === "development") {
                demoEnabled = false;
                selectedAnnouncementType = "official";
                selectedCategory = null;
                announcements = [];
                renderedIds.clear();
                elements.list.replaceChildren();
                currentOffset = 0;
                hasMore = false;
                append = false;
                updateFilters();
                updateDemoControls();
                updateStatistics({});
            }
            showError(

                "Unable to retrieve announcements. Please refresh and try again.",

                append

            );


        } finally {

            if (version === requestVersion) {

                isLoading = false;

                updateControls();

            }

        }

    }


    // ========================================
    // CATEGORY FILTER EVENTS
    // ========================================

    elements.filters.forEach(function (button) {

        button.addEventListener("click", function () {

            if (isLoading || !hasPassengerAccess()) {

                return;

            }

            const category =

                button.dataset.category === "all"

                    ? null

                    : button.dataset.category;

            if (category === selectedCategory) {

                return;

            }

            selectedCategory = category;

            updateFilters();

            loadAnnouncements(false);

        });

    });


    // ========================================
    // REFRESH EVENT
    // ========================================

    elements.refresh.addEventListener(

        "click",

        function () {

            loadAnnouncements(false);

        }

    );


    // ========================================
    // RETRY EVENT
    // ========================================

    elements.retry.addEventListener(

        "click",

        function () {

            loadAnnouncements(false);

        }

    );


    // ========================================
    // LOAD MORE EVENT
    // ========================================

    elements.loadMore.addEventListener(

        "click",

        function () {

            loadAnnouncements(true);

        }

    );


    // ========================================
    // CLEAR PROTECTED ANNOUNCEMENT DATA
    // ========================================

    function clearProtectedData() {

        requestVersion++;

        isLoading = false;

        initialized = false;
        demoEnabled = false;
        selectedAnnouncementType = "official";
        selectedCategory = null;
        demoStatus.textContent = "";
        updateFilters();
        updateDemoControls();

        currentOffset = 0;

        filteredCount = 0;

        hasMore = false;

        announcements = [];

        renderedIds.clear();

        elements.list.replaceChildren();

        elements.list.hidden = true;

        elements.error.hidden = true;

        elements.empty.hidden = true;

        elements.pagination.hidden = true;

        elements.lastUpdated.hidden = true;

        elements.loading.hidden = false;

        elements.resultCount.textContent = "";

        elements.totalCount.textContent = "—";

        elements.urgentCount.textContent = "—";

        elements.importantCount.textContent = "—";

        updateControls();

    }


    // ========================================
    // INITIALIZE ANNOUNCEMENTS
    // ========================================

    function initializeAnnouncements() {

        if (initialized || !hasPassengerAccess()) {

            return;

        }

        initialized = true;

        updateFilters();

        updateControls();

        loadAnnouncements(false);

    }


    // ========================================
    // WAIT FOR EXISTING AUTHENTICATION GUARD
    // ========================================

    const accessObserver = new MutationObserver(

        function () {

            if (hasPassengerAccess()) {

                initializeAnnouncements();

            } else {

                clearProtectedData();

            }

        }

    );

    accessObserver.observe(

        elements.protectedLayout,

        {

            attributes: true,

            attributeFilter: ["hidden"]

        }

    );


    window.addEventListener("pageshow", function (event) {
        if (event.persisted) initializeAnnouncements();
    });

    // HANDLE ACCESS ALREADY GRANTED

    initializeAnnouncements();


    // ========================================
    // CLEAR DATA WHEN LEAVING THE PAGE
    // ========================================

    window.addEventListener(

        "pagehide",

        clearProtectedData

    );

})();
