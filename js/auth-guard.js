
// ========================================
// AGOS PASSENGER AUTHENTICATION GUARD
// ========================================

const agosGuardScriptUrl =
    document.currentScript.src;

const agosProjectRoot =
    new URL("../", agosGuardScriptUrl);

let isCheckingAccess = false;


// ========================================
// CHECK MANUAL LOGOUT STATUS
// ========================================

function isAgosManualLogoutInProgress() {

    return (
        typeof isLoggingOut !== "undefined" &&
        isLoggingOut === true
    );

}


// ========================================
// REDIRECT FUNCTION
// ========================================

function redirectAgosPage(page) {

    window.location.replace(
        new URL(page, agosProjectRoot).href
    );

}


// ========================================
// CONTROL PROTECTED CONTENT
// ========================================

function setPassengerAccess(allowed) {

    document.querySelectorAll("[data-protected]")
        .forEach(function (element) {

            element.hidden = !allowed;

        });

}


// ========================================
// VERIFY PASSENGER AUTHENTICATION
// ========================================

async function requirePassenger() {

    if (
        isCheckingAccess ||
        isAgosManualLogoutInProgress()
    ) {
        return null;
    }

    isCheckingAccess = true;

    setPassengerAccess(false);

    try {

        // 1. CHECK SUPABASE CLIENT

        if (typeof supabaseClient === "undefined") {

            throw new Error(
                "Supabase client is unavailable."
            );

        }


        // 2. VERIFY AUTHENTICATED USER

        const {
            data: userData,
            error: userError
        } = await supabaseClient.auth.getUser();

        if (isAgosManualLogoutInProgress()) {
            return null;
        }

        if (userError || !userData.user) {

            redirectAgosPage("login.html");

            return null;

        }

        const user = userData.user;


        // 3. VERIFY ACCOUNT ROLE

        const {
            data: roleData,
            error: roleError
        } = await supabaseClient

            .from("user_roles")
            .select("role")
            .eq("user_id", user.id)
            .single();

        if (isAgosManualLogoutInProgress()) {
            return null;
        }

        if (roleError) {
            throw roleError;
        }


        // 4. RESTRICT NON-PASSENGER ACCOUNTS

        if (!roleData || roleData.role !== "passenger") {

            alert(
                "Access denied. This page is for passenger accounts only."
            );

            redirectAgosPage("login.html");

            return null;

        }


        // 5. RETRIEVE PASSENGER PROFILE

        const {
            data: profile,
            error: profileError
        } = await supabaseClient

            .from("profiles")
            .select(`
                id,
                full_name,
                mobile_number,
                address,
                profession,
                gender,
                profile_completed
            `)
            .eq("id", user.id)
            .single();

        if (isAgosManualLogoutInProgress()) {
            return null;
        }

        if (profileError) {
            throw profileError;
        }


        // 6. VERIFY PROFILE COMPLETION

        if (!profile || !profile.profile_completed) {

            redirectAgosPage("complete-profile.html");

            return null;

        }


        // 7. GRANT PASSENGER ACCESS

        setPassengerAccess(true);

        console.log(
            "AGOS passenger access granted."
        );

        return {

            user: user,

            profile: profile,

            role: roleData.role

        };


    } catch (error) {

        setPassengerAccess(false);

        if (isAgosManualLogoutInProgress()) {
            return null;
        }

        console.error(
            "AGOS access verification failed:",
            error.code || error.name
        );

        alert(
            "Unable to verify your account. Please log in and try again."
        );

        redirectAgosPage("login.html");

        return null;


    } finally {

        isCheckingAccess = false;

    }

}


// ========================================
// INITIALIZE PASSENGER PAGE PROTECTION
// ========================================

async function initializePassengerGuard() {

    setPassengerAccess(false);

    if (typeof supabaseClient === "undefined") {

        redirectAgosPage("login.html");

        return;

    }


    // MONITOR AUTHENTICATION CHANGES

    supabaseClient.auth.onAuthStateChange(
        function (event) {

            if (event === "SIGNED_OUT") {

                setPassengerAccess(false);


                // ALLOW MANUAL LOGOUT TO FINISH

                if (isAgosManualLogoutInProgress()) {

                    console.log(
                        "[AGOS Guard] Manual logout detected. Waiting for logout handler."
                    );

                    return;

                }


                // HANDLE EXTERNAL SESSION TERMINATION

                console.log(
                    "[AGOS Guard] Session ended. Redirecting to login."
                );

                redirectAgosPage("login.html");

            }

        }
    );


    // VERIFY INITIAL PAGE ACCESS

    await requirePassenger();

}


// ========================================
// HIDE CONTENT WHEN LEAVING THE PAGE
// ========================================

window.addEventListener("pagehide", function () {

    setPassengerAccess(false);

});


// ========================================
// RECHECK ACCESS AFTER BROWSER RESTORATION
// ========================================

window.addEventListener("pageshow", function (event) {

    if (event.persisted) {

        requirePassenger();

    }

});


// ========================================
// START AUTHENTICATION GUARD
// ========================================

initializePassengerGuard();
