
// ========================================
// AGOS PASSENGER ACCOUNT
// ========================================

(() => {

    "use strict";

    // ========================================
    // DOM ELEMENTS
    // ========================================

    const profileInitials =
        document.getElementById("profileInitials");

    const profileName =
        document.getElementById("profileName");

    const profileEmail =
        document.getElementById("profileEmail");

    const totalBookings =
        document.getElementById("totalBookings");

    const tripsTaken =
        document.getElementById("tripsTaken");

    const passengerRating =
        document.getElementById("passengerRating");

    const accountError =
        document.getElementById("accountError");


    // ========================================
    // GENERATE PROFILE INITIALS
    // ========================================

    function generateInitials(fullName) {

        const names = String(fullName || "")
            .trim()
            .split(/\s+/)
            .filter(Boolean);

        if (names.length === 0) {
            return "P";
        }

        if (names.length === 1) {
            return names[0]
                .charAt(0)
                .toUpperCase();
        }

        return (
            names[0].charAt(0) +
            names[names.length - 1].charAt(0)
        ).toUpperCase();

    }


    // ========================================
    // FORMAT STATISTICS
    // ========================================

    function formatCount(value) {

        if (value === null || value === undefined) {
            return "—";
        }

        const number = Number(value);

        return Number.isInteger(number) && number >= 0
            ? number.toLocaleString("en-PH")
            : "—";

    }


    function formatRating(value) {

        if (value === null || value === undefined) {
            return "—";
        }

        const rating = Number(value);

        if (
            !Number.isFinite(rating) ||
            rating < 1 ||
            rating > 5
        ) {
            return "—";
        }

        return rating.toFixed(1);

    }


    // ========================================
    // LOADING STATE
    // ========================================

    function showLoading() {

        profileInitials.textContent = "--";

        profileName.textContent =
            "Loading profile...";

        profileEmail.textContent =
            "Loading email...";

        totalBookings.textContent = "--";

        tripsTaken.textContent = "--";

        passengerRating.textContent = "--";

        accountError.textContent = "";

        accountError.hidden = true;

    }


    // ========================================
    // ERROR STATE
    // ========================================

    function showError(message) {

        profileInitials.textContent = "P";

        profileName.textContent = "Passenger";

        profileEmail.textContent =
            "Account information unavailable";

        totalBookings.textContent = "—";

        tripsTaken.textContent = "—";

        passengerRating.textContent = "—";

        accountError.textContent = message;

        accountError.hidden = false;

    }


    // ========================================
    // RENDER ACCOUNT INFORMATION
    // ========================================

    function renderAccount(user, summary) {

        const profile = summary.profile || {};

        const statistics = summary.statistics || {};

        const fullName =
            String(profile.full_name || "").trim()
            || "Passenger";


        // PASSENGER PROFILE

        profileName.textContent = fullName;

        profileInitials.textContent =
            generateInitials(fullName);

        profileEmail.textContent =
            user.email || "Email unavailable";


        // PASSENGER STATISTICS

        totalBookings.textContent =
            formatCount(statistics.total_bookings);

        tripsTaken.textContent =
            formatCount(statistics.trips_taken);

        passengerRating.textContent =
            formatRating(statistics.average_rating_given);


        // RATING DESCRIPTION

        passengerRating.title =
            statistics.average_rating_given == null
                ? "No reviews submitted yet"
                : "Average rating submitted by passenger";


        // CLEAR ERROR

        accountError.textContent = "";

        accountError.hidden = true;

    }


    // ========================================
    // LOAD ACCOUNT FROM SUPABASE
    // ========================================

    async function loadAccount() {

        showLoading();

        try {

            // VERIFY AUTHENTICATED USER

            const {
                data: authData,
                error: authError
            } = await supabaseClient.auth.getUser();

            if (authError || !authData?.user) {

                showError(
                    "Unable to verify your account. " +
                    "Please sign in again."
                );

                return;

            }

            const user = authData.user;


            // RETRIEVE ACCOUNT SUMMARY

            const {
                data: summary,
                error: summaryError
            } = await supabaseClient.rpc(
                "get_passenger_account_summary"
            );


            // HANDLE RPC ERRORS

            if (summaryError) {

                console.error(
                    "Account summary request failed:",
                    summaryError.code
                );

                showError(
                    "Unable to load your account information. " +
                    "Please refresh the page and try again."
                );

                return;

            }


            // VALIDATE BACKEND RESPONSE

            if (
                !summary ||
                summary.success !== true ||
                summary.code !== "ACCOUNT_SUMMARY_RETRIEVED" ||
                !summary.profile ||
                !summary.statistics
            ) {

                showError(
                    "Your account information is currently " +
                    "unavailable. Please try again."
                );

                return;

            }


            // DISPLAY REAL ACCOUNT DATA

            renderAccount(user, summary);


        } catch (error) {

            console.error(
                "Account loading failed:",
                error.name
            );

            showError(
                "Something went wrong while loading " +
                "your account. Please refresh the page."
            );

        }

    }


    // ========================================
    // INITIALIZE ACCOUNT PAGE
    // ========================================

    function initializeAccount() {

        if (
            !profileInitials ||
            !profileName ||
            !profileEmail ||
            !totalBookings ||
            !tripsTaken ||
            !passengerRating ||
            !accountError
        ) {

            console.error(
                "Required account elements are missing."
            );

            return;

        }

        loadAccount();

    }


    // ========================================
    // START APPLICATION
    // ========================================

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initializeAccount
        );

    } else {

        initializeAccount();

    }

})();
