
 // ========================================
 // AGOS LOGOUT FUNCTIONALITY
 // ========================================

let isLoggingOut = false;


// ========================================
// LOGOUT FUNCTION
// ========================================

async function logoutUser() {

    if (isLoggingOut) {
        return;
    }


    // CHECK SUPABASE CLIENT

    if (typeof supabaseClient === "undefined") {

        alert(
            "Unable to connect to the AGOS authentication server."
        );

        return;

    }


    // LOGOUT CONFIRMATION

    const confirmLogout = window.confirm(
        "Are you sure you want to log out of AGOS?"
    );

    if (!confirmLogout) {
        return;
    }


    // START LOGOUT PROCESS

    isLoggingOut = true;

    try {

        // ========================================
        // 1. CHECK EXISTING SESSION
        // ========================================

        const {
            data: sessionData,
            error: sessionError
        } = await supabaseClient.auth.getSession();

        if (sessionError) {
            throw sessionError;
        }

        if (!sessionData.session) {

            console.warn(
                "[AGOS] No authenticated session available for backend logout."
            );

            throw new Error(
                "AUTH_SESSION_UNAVAILABLE"
            );

        }

        console.log(
            "[AGOS] Authentication session detected."
        );


        // ========================================
        // 2. SIGN OUT CURRENT SESSION
        // ========================================

        const { error: signOutError } =
            await supabaseClient.auth.signOut({

                scope: "local"

            });

        if (signOutError) {
            throw signOutError;
        }

        console.log(
            "[AGOS] Supabase signOut completed without a reported error."
        );


        // ========================================
        // 3. VERIFY LOCAL SESSION REMOVAL
        // ========================================

        const {
            data: remainingSession,
            error: verificationError
        } = await supabaseClient.auth.getSession();

        if (verificationError) {
            throw verificationError;
        }

        if (remainingSession.session) {

            throw new Error(
                "AUTH_SESSION_STILL_PRESENT"
            );

        }

        console.log(
            "[AGOS] Local authentication session cleared."
        );


        // ========================================
        // 4. REMOVE REMEMBER ME PREFERENCE
        // ========================================

        sessionStorage.removeItem(
            AGOS_REMEMBER_KEY
        );

        // REMOVE LEGACY PREFERENCE KEY

        sessionStorage.removeItem(
            "agos_remember_me"
        );


        // ========================================
        // 5. REDIRECT TO LOGIN PAGE
        // ========================================

        const projectRoot = new URL(
            "../",
            agosLogoutScriptUrl
        );

        window.location.replace(
            new URL(
                "login.html",
                projectRoot
            ).href
        );


    } catch (error) {

        console.error(
            "[AGOS] Logout failed:",
            error.code || error.message || error.name
        );

        alert(
            "Unable to verify logout. Please try again. If the problem persists, close this page and contact the administrator."
        );

    } finally {

        isLoggingOut = false;

    }

}


// ========================================
// GET SCRIPT LOCATION
// ========================================

const agosLogoutScriptUrl =
    document.currentScript.src;


// ========================================
// CONNECT LOGOUT BUTTONS
// ========================================

const logoutButtons =
    document.querySelectorAll("[data-logout]");

logoutButtons.forEach(function (button) {

    button.addEventListener("click", function (event) {

        event.preventDefault();

        logoutUser();

    });

});
