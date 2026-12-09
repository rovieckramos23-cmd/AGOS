
// ========================================
// AGOS - CENTRAL ADMIN AUTHENTICATION GUARD
// ========================================

const centralAdminProjectRoot = new URL(
    "../",
    document.currentScript.src
);

const centralAdminLoginURL = new URL(
    "staff-login.html",
    centralAdminProjectRoot
).href;

let centralAdminAccessVersion = 0;


// ========================================
// SHOW OR HIDE PROTECTED CONTENT
// ========================================

function setCentralAdminAccess(allowed) {

    const adminApp =
        document.getElementById("adminApp");

    const authLoading =
        document.getElementById("authLoading");

    if (adminApp) {

        adminApp.hidden = !allowed;

    }

    if (authLoading) {

        authLoading.hidden = allowed;

    }

}


// ========================================
// REDIRECT TO STAFF LOGIN
// ========================================

function redirectCentralAdminToLogin(message) {

    centralAdminAccessVersion++;

    setCentralAdminAccess(false);

    if (message) {

        alert(message);

    }

    window.location.replace(
        centralAdminLoginURL
    );

}


// ========================================
// VERIFY CENTRAL ADMIN ACCOUNT
// ========================================

async function requireCentralAdmin() {

    const accessVersion =
        ++centralAdminAccessVersion;

    setCentralAdminAccess(false);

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

        if (
            accessVersion !==
            centralAdminAccessVersion
        ) {

            return null;

        }

        if (userError || !userData?.user) {

            redirectCentralAdminToLogin(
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

        if (
            accessVersion !==
            centralAdminAccessVersion
        ) {

            return null;

        }

        if (roleError) {

            throw roleError;

        }


        // Restrict access to Central Admin

        if (
            !roleData ||
            roleData.role !== "central_admin"
        ) {

            redirectCentralAdminToLogin(
                "Access denied. Central Station Administrator accounts only."
            );

            return null;

        }


        // Retrieve administrator profile

        const {
            data: profileData,
            error: profileError
        } = await supabaseClient

            .from("profiles")
            .select("id, full_name")
            .eq("id", user.id)
            .single();

        if (
            accessVersion !==
            centralAdminAccessVersion
        ) {

            return null;

        }

        if (profileError || !profileData) {

            throw profileError || new Error(
                "Administrator profile unavailable."
            );

        }


        // Grant dashboard access

        setCentralAdminAccess(true);

        return {

            user: user,

            role: roleData.role,

            profile: profileData

        };

    } catch (error) {

        if (
            accessVersion !==
            centralAdminAccessVersion
        ) {

            return null;

        }

        console.error(
            "Central Admin authentication failed:",
            error.code || error.name
        );

        redirectCentralAdminToLogin(
            "Unable to verify your account. Please log in again."
        );

        return null;

    }

}


// ========================================
// MONITOR AUTHENTICATION STATE
// ========================================

function initializeCentralAdminGuard() {

    setCentralAdminAccess(false);

    if (typeof supabaseClient === "undefined") {

        redirectCentralAdminToLogin(
            "Unable to connect to AGOS."
        );

        return Promise.resolve(null);

    }


    // Monitor logout events

    supabaseClient.auth.onAuthStateChange(
        function (event) {

            if (event === "SIGNED_OUT") {

                redirectCentralAdminToLogin();

            }

        }
    );


    // Hide protected content when leaving

    window.addEventListener(
        "pagehide",
        function () {

            centralAdminAccessVersion++;

            setCentralAdminAccess(false);

        }
    );


    // Recheck access when returning

    window.addEventListener(
        "pageshow",
        function (event) {

            if (event.persisted) {

                requireCentralAdmin();

            }

        }
    );

    return requireCentralAdmin();

}


// ========================================
// INITIALIZE AUTHENTICATION GUARD
// ========================================

const centralAdminAuthReady =
    initializeCentralAdminGuard();
