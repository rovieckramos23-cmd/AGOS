
// ========================================
// AGOS - COAST GUARD AUTHENTICATION GUARD
// ========================================

const coastGuardProjectRoot = new URL(
    "../",
    document.currentScript.src
);

const coastGuardLoginURL = new URL(
    "staff-login.html",
    coastGuardProjectRoot
).href;

let coastGuardAccessVersion = 0;


// ========================================
// SHOW OR HIDE PROTECTED CONTENT
// ========================================

function setCoastGuardAccess(allowed) {

    const protectedElements =
        document.querySelectorAll(
            "[data-coast-guard-protected]"
        );

    protectedElements.forEach(function (element) {

        element.hidden = !allowed;

    });

}


// ========================================
// REDIRECT TO LOGIN
// ========================================

function redirectCoastGuardToLogin(message) {

    coastGuardAccessVersion++;

    setCoastGuardAccess(false);

    if (message) {

        alert(message);

    }

    window.location.replace(coastGuardLoginURL);

}


// ========================================
// VERIFY COAST GUARD ACCOUNT
// ========================================

async function requireCoastGuard() {

    const accessVersion = ++coastGuardAccessVersion;

    setCoastGuardAccess(false);

    try {

        // Check Supabase connection

        if (typeof supabaseClient === "undefined") {

            throw new Error(
                "Supabase client is unavailable."
            );

        }


        // Verify authenticated user

        const {
            data: userData,
            error: userError
        } = await supabaseClient.auth.getUser();

        if (accessVersion !== coastGuardAccessVersion) {

            return null;

        }

        if (userError || !userData.user) {

            redirectCoastGuardToLogin(
                "Please log in to continue."
            );

            return null;

        }

        const user = userData.user;


        // Retrieve account role

        const {
            data: roleData,
            error: roleError
        } = await supabaseClient

            .from("user_roles")
            .select("role")
            .eq("user_id", user.id)
            .single();

        if (accessVersion !== coastGuardAccessVersion) {

            return null;

        }

        if (roleError) {

            throw roleError;

        }


        // Restrict access to Coast Guard accounts

        if (
            !roleData ||
            roleData.role !== "coast_guard"
        ) {

            redirectCoastGuardToLogin(
                "Access denied. Coast Guard accounts only."
            );

            return null;

        }


        // Retrieve officer profile

        const {
            data: profileData,
            error: profileError
        } = await supabaseClient

            .from("profiles")
            .select("id, full_name")
            .eq("id", user.id)
            .single();

        if (accessVersion !== coastGuardAccessVersion) {

            return null;

        }

        if (profileError) {

            throw profileError;

        }


        // Grant dashboard access

        setCoastGuardAccess(true);

        return {

            user: user,

            role: roleData.role,

            profile: profileData

        };

    } catch (error) {

        if (accessVersion !== coastGuardAccessVersion) {

            return null;

        }

        console.error(
            "Coast Guard authentication failed:",
            error.code || error.name
        );

        redirectCoastGuardToLogin(
            "Unable to verify your account. Please log in again."
        );

        return null;

    }

}


// ========================================
// MONITOR AUTHENTICATION STATE
// ========================================

function initializeCoastGuardGuard() {

    setCoastGuardAccess(false);

    if (typeof supabaseClient === "undefined") {

        redirectCoastGuardToLogin(
            "Unable to connect to AGOS."
        );

        return Promise.resolve(null);

    }


    // Monitor logout events

    supabaseClient.auth.onAuthStateChange(
        function (event) {

            if (event === "SIGNED_OUT") {

                redirectCoastGuardToLogin();

            }

        }
    );


    // Hide protected content when leaving

    window.addEventListener(
        "pagehide",
        function () {

            coastGuardAccessVersion++;

            setCoastGuardAccess(false);

        }
    );


    // Recheck access when returning to the page

    window.addEventListener(
        "pageshow",
        function (event) {

            if (event.persisted) {

                requireCoastGuard();

            }

        }
    );

    return requireCoastGuard();

}


// ========================================
// INITIALIZE AUTHENTICATION GUARD
// ========================================

const coastGuardAuthReady =
    initializeCoastGuardGuard();
