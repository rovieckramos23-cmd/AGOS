
// ========================================
// AGOS LOGIN FUNCTIONALITY
// ========================================

const passwordInput =
    document.getElementById("password");

const togglePassword =
    document.getElementById("togglePassword");

const loginForm =
    document.getElementById("loginForm");

const loginMessage =
    document.getElementById("loginMessage");

const rememberMe =
    document.getElementById("rememberMe");


// ========================================
// SHOW AND HIDE LOGIN PASSWORD
// ========================================

if (togglePassword && passwordInput) {

    togglePassword.addEventListener("click", function () {

        const isHidden =
            passwordInput.type === "password";

        passwordInput.type =
            isHidden ? "text" : "password";

        togglePassword.innerHTML = isHidden
            ? '<i data-lucide="eye-off"></i>'
            : '<i data-lucide="eye"></i>';

        togglePassword.setAttribute(
            "aria-label",
            isHidden ? "Hide password" : "Show password"
        );

        if (window.lucide) {
            lucide.createIcons();
        }

    });

}


// ========================================
// SUPABASE LOGIN FUNCTIONALITY
// ========================================

let isLoggingIn = false;

if (loginForm) {

    loginForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        if (isLoggingIn) {
            return;
        }

        const email =
            document.getElementById("email").value.trim();

        const password =
            passwordInput.value;

        const shouldRemember =
            rememberMe ? rememberMe.checked : false;

        const submitButton =
            loginForm.querySelector('button[type="submit"]');

        const originalButtonContent =
            submitButton.innerHTML;

        loginMessage.textContent = "";
        loginMessage.className = "";


        // VALIDATE REQUIRED FIELDS

        if (!email || !password) {

            showLoginMessage(
                "Please enter your email and password.",
                "error"
            );

            return;

        }


        // CHECK SUPABASE CLIENT

        if (
            typeof supabaseClient === "undefined" ||
            typeof setAgosRememberMe !== "function"
        ) {

            showLoginMessage(
                "Unable to connect to the AGOS authentication server.",
                "error"
            );

            return;

        }


        // START LOADING STATE

        isLoggingIn = true;

        let loginAuthenticated = false;

        submitButton.disabled = true;

        if (rememberMe) {
            rememberMe.disabled = true;
        }

        submitButton.innerHTML = `
            <i data-lucide="loader-circle"
               class="login-loading-spinner"></i>
            Logging in...
        `;

        if (window.lucide) {
            lucide.createIcons();
        }


        try {

            // ========================================
            // 1. CLEAR EXISTING LOGIN SESSION
            // ========================================

            const {
                data: sessionData,
                error: sessionError
            } = await supabaseClient.auth.getSession();

            if (sessionError) {
                throw sessionError;
            }

            if (sessionData.session) {

                const { error: signOutError } =
                    await supabaseClient.auth.signOut({
                        scope: "local"
                    });

                if (signOutError) {
                    throw signOutError;
                }

            }


            // ========================================
            // 2. APPLY REMEMBER ME PREFERENCE
            // ========================================

            setAgosRememberMe(shouldRemember);


            // ========================================
            // 3. AUTHENTICATE PASSENGER
            // ========================================

            const { data, error } =
                await supabaseClient.auth.signInWithPassword({

                    email: email,
                    password: password

                });

            if (error) {
                throw error;
            }

            loginAuthenticated = true;

            const user = data.user;

            if (!user || !data.session) {
                throw new Error("Authentication session unavailable.");
            }


            // ========================================
            // 4. GET ACCOUNT ROLE
            // ========================================

            const {
                data: roleData,
                error: roleError
            } = await supabaseClient

                .from("user_roles")
                .select("role")
                .eq("user_id", user.id)
                .single();

            if (roleError) {
                throw roleError;
            }


            // ========================================
            // 5. CHECK PASSENGER ROLE
            // ========================================

            if (!roleData || roleData.role !== "passenger") {

                const { error: signOutError } =
                    await supabaseClient.auth.signOut({
                        scope: "local"
                    });

                if (signOutError) {
                    throw signOutError;
                }

                loginAuthenticated = false;

                showLoginMessage(
                    "This login page currently supports passenger accounts only.",
                    "error"
                );

                return;

            }


            // ========================================
            // 6. CHECK PROFILE STATUS
            // ========================================

            const {
                data: profile,
                error: profileError
            } = await supabaseClient

                .from("profiles")
                .select("profile_completed")
                .eq("id", user.id)
                .single();

            if (profileError) {
                throw profileError;
            }


            // ========================================
            // 7. INCOMPLETE PROFILE
            // ========================================

            if (!profile.profile_completed) {

                showLoginMessage(
                    "Login successful! Please complete your passenger profile.",
                    "success"
                );

                window.location.href =
                    "complete-profile.html";

                return;

            }


            
// ========================================
// 8. COMPLETED PROFILE
// ========================================

passwordInput.value = "";

showLoginMessage(
    "Login successful! Redirecting to dashboard...",
    "success"
);

// REDIRECT TO PASSENGER DASHBOARD

window.location.replace("Passenger/dashboard.html");

return;



        } catch (error) {

            console.error(
                "Login failed:",
                error.code || error.name
            );


            // CLEAR SESSION IF ACCOUNT VALIDATION FAILED

            if (loginAuthenticated) {

                try {

                    const { error: cleanupError } =
                        await supabaseClient.auth.signOut({
                            scope: "local"
                        });

                    if (cleanupError) {

                        console.error(
                            "Session cleanup failed:",
                            cleanupError.code || cleanupError.name
                        );

                        showLoginMessage(
                            "Account validation failed and the session could not be cleared. Please close this page and try again.",
                            "error"
                        );

                        return;

                    }

                } catch (cleanupError) {

                    showLoginMessage(
                        "Unable to safely complete login. Please try again.",
                        "error"
                    );

                    return;

                }

            }


            const message =
                String(error.message || "").toLowerCase();


            if (
                error.code === "invalid_credentials" ||
                message.includes("invalid login credentials")
            ) {

                showLoginMessage(
                    "Incorrect email or password.",
                    "error"
                );

            } else if (
                error.code === "email_not_confirmed" ||
                message.includes("email not confirmed")
            ) {

                showLoginMessage(
                    "Please verify your email before logging in.",
                    "error"
                );

            } else if (
                error.status === 429 ||
                error.code === "over_request_rate_limit"
            ) {

                showLoginMessage(
                    "Too many login attempts. Please wait before trying again.",
                    "error"
                );

            } else if (
                message.includes("failed to fetch") ||
                message.includes("network")
            ) {

                showLoginMessage(
                    "Connection failed. Please check your internet connection.",
                    "error"
                );

            } else {

                showLoginMessage(
                    "Unable to complete login. Please try again.",
                    "error"
                );

            }


        } finally {

            isLoggingIn = false;

            submitButton.disabled = false;

            if (rememberMe) {
                rememberMe.disabled = false;
            }

            submitButton.innerHTML =
                originalButtonContent;

            if (window.lucide) {
                lucide.createIcons();
            }

        }

    });

}


// ========================================
// DISPLAY LOGIN MESSAGE
// ========================================

function showLoginMessage(message, type) {

    if (loginMessage) {

        loginMessage.textContent = message;
        loginMessage.className = type;

    }

}


// ========================================
// AGOS REGISTRATION FUNCTIONALITY
// ========================================


// SHOW AND HIDE REGISTRATION PASSWORDS

const registerToggles =
    document.querySelectorAll(".register-toggle");

registerToggles.forEach(function (button) {

    button.addEventListener("click", function () {

        const targetId = button.dataset.target;

        const input =
            document.getElementById(targetId);

        if (!input) {
            return;
        }

        const isHidden =
            input.type === "password";

        input.type =
            isHidden ? "text" : "password";

        button.innerHTML = isHidden
            ? '<i data-lucide="eye-off"></i>'
            : '<i data-lucide="eye"></i>';

        button.setAttribute(
            "aria-label",
            isHidden ? "Hide password" : "Show password"
        );

        if (window.lucide) {
            lucide.createIcons();
        }

    });

});


// ========================================
// REGISTRATION FORM ELEMENTS
// ========================================

const registerForm =
    document.getElementById("registerForm");

const registerMessage =
    document.getElementById("registerMessage");

let isRegistering = false;


// ========================================
// SUPABASE ACCOUNT REGISTRATION
// ========================================

if (registerForm) {

    registerForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        if (isRegistering) {
            return;
        }


        // GET PASSENGER INFORMATION

        const fullName =
            document.getElementById("fullName").value.trim();

        const email =
            document.getElementById("registerEmail").value.trim();

        const mobileNumber =
            document.getElementById("mobileNumber").value.trim();

        const password =
            document.getElementById("registerPassword").value;

        const confirmPassword =
            document.getElementById("confirmPassword").value;

        const agreeTerms =
            document.getElementById("agreeTerms").checked;

        const submitButton =
            registerForm.querySelector('button[type="submit"]');


        // CLEAR PREVIOUS MESSAGES

        registerMessage.textContent = "";
        registerMessage.className = "";


        // VALIDATE REQUIRED FIELDS

        if (
            !fullName ||
            !email ||
            !mobileNumber ||
            !password ||
            !confirmPassword
        ) {

            showRegisterMessage(
                "Please complete all required fields.",
                "error"
            );

            return;

        }


        // VALIDATE FULL NAME

        if (fullName.length > 150) {

            showRegisterMessage(
                "Full name must not exceed 150 characters.",
                "error"
            );

            return;

        }


        // VALIDATE EMAIL ADDRESS

        const emailPattern =
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(email)) {

            showRegisterMessage(
                "Please enter a valid email address.",
                "error"
            );

            return;

        }


        // VALIDATE PHILIPPINE MOBILE NUMBER

        const mobilePattern = /^09\d{9}$/;

        if (!mobilePattern.test(mobileNumber)) {

            showRegisterMessage(
                "Please enter a valid 11-digit mobile number.",
                "error"
            );

            return;

        }


        // VALIDATE PASSWORD LENGTH

        if (password.length < 8) {

            showRegisterMessage(
                "Password must contain at least 8 characters.",
                "error"
            );

            return;

        }


        // VALIDATE PASSWORD CONFIRMATION

        if (password !== confirmPassword) {

            showRegisterMessage(
                "Passwords do not match.",
                "error"
            );

            return;

        }


        // VALIDATE TERMS AND CONDITIONS

        if (!agreeTerms) {

            showRegisterMessage(
                "Please agree to the Terms and Conditions and Privacy Policy.",
                "error"
            );

            return;

        }


        // CHECK SUPABASE CONNECTION

        if (typeof supabaseClient === "undefined") {

            showRegisterMessage(
                "Unable to connect to the AGOS authentication server.",
                "error"
            );

            return;

        }


        // START LOADING STATE

        isRegistering = true;

        submitButton.disabled = true;

        submitButton.innerHTML = `
            <i data-lucide="loader-circle"
               class="loading-spinner"></i>
            Creating Account...
        `;

        if (window.lucide) {
            lucide.createIcons();
        }


        try {

            // CREATE SUPABASE ACCOUNT

            const { data, error } =
                await supabaseClient.auth.signUp({

                    email: email,

                    password: password,

                    options: {

                        emailRedirectTo:
                            new URL(
                                "complete-profile.html",
                                window.location.href
                            ).href,

                        data: {

                            full_name: fullName,

                            mobile_number: mobileNumber

                        }

                    }

                });


            // HANDLE REGISTRATION ERROR

            if (error) {
                throw error;
            }


            // ACTIVE SESSION CHECK

            if (data.session) {

                showRegisterMessage(
                    "Account created successfully! Proceeding to your profile.",
                    "success"
                );

                window.location.href =
                    "complete-profile.html";

                return;

            }


            // EMAIL VERIFICATION REQUIRED

            registerForm.reset();

            showRegisterMessage(
                "If your email is eligible for registration, you will receive a confirmation link. Check your inbox and spam folder. If you already have an account, please log in.",
                "success"
            );


        } catch (error) {

            console.error(
                "Registration failed:",
                error.code || error.name
            );

            showRegisterMessage(
                getRegistrationError(error),
                "error"
            );


        } finally {

            // RESTORE SIGN UP BUTTON

            isRegistering = false;

            submitButton.disabled = false;

            submitButton.innerHTML = `
                Sign Up
                <i data-lucide="arrow-right"></i>
            `;

            if (window.lucide) {
                lucide.createIcons();
            }

        }

    });

}


// ========================================
// REGISTRATION ERROR HANDLING
// ========================================

function getRegistrationError(error) {

    const message =
        String(error.message || "").toLowerCase();

    const code = error.code || "";


    if (
        code === "user_already_exists" ||
        message.includes("already registered")
    ) {

        return "Unable to register with this email. If you already have an account, please log in.";

    }


    if (
        code === "over_email_send_rate_limit" ||
        code === "over_request_rate_limit" ||
        error.status === 429
    ) {

        return "Too many registration attempts. Please wait before trying again.";

    }


    if (
        code === "weak_password" ||
        message.includes("password should")
    ) {

        return "Please create a stronger password.";

    }


    if (message.includes("database error")) {

        return "Unable to save your account information. Please contact the system administrator.";

    }


    if (
        message.includes("error sending") ||
        message.includes("smtp") ||
        code === "email_address_not_authorized"
    ) {

        return "Unable to send the verification email. Please contact the system administrator.";

    }


    if (
        message.includes("failed to fetch") ||
        message.includes("network")
    ) {

        return "Connection failed. Please check your internet connection and try again.";

    }


    return "Registration could not be completed. Please try again later.";

}


// ========================================
// DISPLAY REGISTRATION MESSAGE
// ========================================

function showRegisterMessage(message, type) {

    if (registerMessage) {

        registerMessage.textContent = message;

        registerMessage.className = type;

    }

}
