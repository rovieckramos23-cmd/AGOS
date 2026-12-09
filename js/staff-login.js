
// ========================================
// AGOS - STAFF LOGIN
// ========================================

const staffLoginForm =
    document.getElementById("staffLoginForm");

const staffEmail =
    document.getElementById("staffEmail");

const staffPassword =
    document.getElementById("staffPassword");

const toggleStaffPassword =
    document.getElementById("toggleStaffPassword");

const staffLoginMessage =
    document.getElementById("staffLoginMessage");

const staffLoginButton =
    document.getElementById("staffLoginButton");

let isStaffLoggingIn = false;


// ========================================
// STAFF DASHBOARD ROUTES
// ========================================

const staffDashboardRoutes = {

    central_admin: "CentralAdmin/dashboard.html",

    station_admin: "StationAdmin/dashboard.html",

    coast_guard: "CoastGuard/dashboard.html"

};


// ========================================
// REFRESH LUCIDE ICONS
// ========================================

function refreshStaffIcons() {

    if (typeof lucide !== "undefined") {

        lucide.createIcons();

    }

}


// ========================================
// SHOW OR HIDE PASSWORD
// ========================================

toggleStaffPassword.addEventListener(
    "click",
    function () {

        const isHidden =
            staffPassword.type === "password";

        staffPassword.type =
            isHidden ? "text" : "password";

        toggleStaffPassword.innerHTML =
            isHidden
                ? '<i data-lucide="eye-off"></i>'
                : '<i data-lucide="eye"></i>';

        toggleStaffPassword.setAttribute(
            "aria-label",
            isHidden
                ? "Hide password"
                : "Show password"
        );

        toggleStaffPassword.setAttribute(
            "aria-pressed",
            String(isHidden)
        );

        refreshStaffIcons();

    }
);


// ========================================
// DISPLAY LOGIN MESSAGE
// ========================================

function showStaffMessage(message, type = "") {

    staffLoginMessage.textContent = message;

    staffLoginMessage.className =
        "staff-message" + (type ? " " + type : "");

}


// ========================================
// LOADING STATE
// ========================================

function setStaffLoading(isLoading) {

    staffEmail.disabled = isLoading;

    staffPassword.disabled = isLoading;

    toggleStaffPassword.disabled = isLoading;

    staffLoginButton.disabled = isLoading;

    staffLoginButton.innerHTML = isLoading

        ? `
            <i data-lucide="loader-circle"
               class="staff-loading-spinner"></i>
            <span>Signing in...</span>
          `

        : `
            <span>Sign In</span>
            <i data-lucide="arrow-right"></i>
          `;

    refreshStaffIcons();

}


// ========================================
// STAFF LOGIN PROCESS
// ========================================

staffLoginForm.addEventListener(
    "submit",
    async function (event) {

        event.preventDefault();

        if (isStaffLoggingIn) {

            return;

        }

        const email = staffEmail.value.trim();

        const password = staffPassword.value;

        showStaffMessage("");


        // Validate required fields

        if (!email || !password) {

            showStaffMessage(
                "Please enter your email and password.",
                "error"
            );

            return;

        }


        // Check Supabase availability

        if (
            typeof supabaseClient === "undefined" ||
            typeof setAgosRememberMe !== "function"
        ) {

            showStaffMessage(
                "Unable to connect to AGOS.",
                "error"
            );

            return;

        }


        isStaffLoggingIn = true;

        let authenticated = false;

        let redirecting = false;

        setStaffLoading(true);


        try {

            // Check existing session

            const {
                data: sessionData,
                error: sessionError
            } = await supabaseClient.auth.getSession();

            if (sessionError) {

                throw sessionError;

            }


            // Remove existing account session

            if (sessionData.session) {

                const {
                    error: signOutError
                } = await supabaseClient.auth.signOut({
                    scope: "local"
                });

                if (signOutError) {

                    throw signOutError;

                }

            }


            // Staff sessions use session storage

            setAgosRememberMe(false);


            // Authenticate staff account

            const {
                data: loginData,
                error: loginError
            } = await supabaseClient.auth
                .signInWithPassword({

                    email: email,

                    password: password

                });

            if (loginError) {

                throw loginError;

            }

            authenticated = Boolean(loginData.session);

            if (!loginData.user || !loginData.session) {

                throw new Error(
                    "Unable to establish staff session."
                );

            }


            // Retrieve account role

            const {
                data: roleData,
                error: roleError
            } = await supabaseClient

                .from("user_roles")

                .select("role")

                .eq("user_id", loginData.user.id)

                .single();

            if (roleError) {

                throw roleError;

            }


            // Verify authorized staff role

            const role = roleData.role;

            if (
                !Object.prototype.hasOwnProperty.call(
                    staffDashboardRoutes,
                    role
                )
            ) {

                const {
                    error: signOutError
                } = await supabaseClient.auth.signOut({
                    scope: "local"
                });

                if (signOutError) {

                    throw signOutError;

                }

                authenticated = false;

                showStaffMessage(
                    "Access denied. This portal is for authorized staff only.",
                    "error"
                );

                return;

            }


            // Successful staff authentication

            staffPassword.value = "";

            showStaffMessage(
                "Login successful! Redirecting to your dashboard...",
                "success"
            );


            // Redirect based on account role

            window.location.replace(
                staffDashboardRoutes[role]
            );

            redirecting = true;


        } catch (error) {

            console.error(
                "Staff login failed:",
                error.code || error.name
            );


            // Clean up unsuccessful login session

            if (authenticated) {

                try {

                    const {
                        error: cleanupError
                    } = await supabaseClient.auth.signOut({
                        scope: "local"
                    });

                    if (cleanupError) {

                        throw cleanupError;

                    }

                } catch (cleanupError) {

                    showStaffMessage(
                        "Unable to clear your session. Please close this tab and try again.",
                        "error"
                    );

                    return;

                }

            }


            // Handle authentication errors

            const errorCode = error.code || "";

            if (errorCode === "invalid_credentials") {

                showStaffMessage(
                    "Incorrect email or password.",
                    "error"
                );

            } else if (
                errorCode === "email_not_confirmed"
            ) {

                showStaffMessage(
                    "Your email address has not been verified.",
                    "error"
                );

            } else if (
                error.status === 429 ||
                errorCode === "over_request_rate_limit"
            ) {

                showStaffMessage(
                    "Too many login attempts. Please try again later.",
                    "error"
                );

            } else if (
                error.name === "AuthRetryableFetchError"
            ) {

                showStaffMessage(
                    "Connection failed. Please check your internet connection.",
                    "error"
                );

            } else {

                showStaffMessage(
                    "Unable to log in. Please try again or contact your administrator.",
                    "error"
                );

            }

        } finally {

            if (!redirecting) {

                isStaffLoggingIn = false;

                setStaffLoading(false);

            }

        }

    }
);


// ========================================
// INITIALIZE STAFF LOGIN
// ========================================

function initializeStaffLogin() {

    if (
        typeof supabaseClient === "undefined" ||
        typeof setAgosRememberMe !== "function"
    ) {

        staffLoginButton.disabled = true;

        showStaffMessage(
            "Unable to connect to AGOS.",
            "error"
        );

        return;

    }

    staffLoginButton.disabled = false;

    refreshStaffIcons();

}

initializeStaffLogin();
