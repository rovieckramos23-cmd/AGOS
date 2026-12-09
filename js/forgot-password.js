
// ========================================
// AGOS FORGOT PASSWORD FUNCTIONALITY
// ========================================

const forgotForm =
    document.getElementById("forgotForm");

const resetEmail =
    document.getElementById("resetEmail");

const forgotMessage =
    document.getElementById("forgotMessage");

const forgotContent =
    document.getElementById("forgotContent");

const resetConfirmation =
    document.getElementById("resetConfirmation");

const submittedEmail =
    document.getElementById("submittedEmail");

const tryAgain =
    document.getElementById("tryAgain");

const resetButton =
    document.getElementById("resetButton");


// ========================================
// APPLICATION STATE
// ========================================

let isSending = false;


// ========================================
// EMAIL VALIDATION
// ========================================

function isValidEmail(email) {

    const emailPattern =
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    return emailPattern.test(email);

}


// ========================================
// PASSWORD RESET REQUEST
// ========================================

forgotForm.addEventListener(
    "submit",
    async function (event) {

        event.preventDefault();

        if (isSending) {
            return;
        }

        const email = resetEmail.value.trim();

        forgotMessage.textContent = "";
        forgotMessage.className = "";


        // CHECK EMPTY EMAIL

        if (!email) {

            showForgotMessage(
                "Please enter your email address.",
                "error"
            );

            return;

        }


        // CHECK EMAIL FORMAT

        if (!isValidEmail(email)) {

            showForgotMessage(
                "Please enter a valid email address.",
                "error"
            );

            return;

        }


        // CHECK SUPABASE CLIENT

        if (typeof supabaseClient === "undefined") {

            showForgotMessage(
                "Unable to connect to the AGOS authentication server.",
                "error"
            );

            return;

        }


        // ====================================
        // START LOADING STATE
        // ====================================

        isSending = true;

        resetButton.disabled = true;
        resetEmail.disabled = true;

        resetButton.innerHTML = `

            <i data-lucide="loader-circle"
               class="forgot-loading-spinner"></i>

            Sending Reset Link...

        `;

        if (window.lucide) {
            lucide.createIcons();
        }


        try {

            // =================================
            // SEND PASSWORD RESET EMAIL
            // =================================

            const { error } =
                await supabaseClient.auth
                    .resetPasswordForEmail(email, {

                        redirectTo:
                            new URL(
                                "reset-password.html",
                                window.location.href
                            ).href

                    });

            if (error) {
                throw error;
            }


            // =================================
            // DISPLAY CONFIRMATION SCREEN
            // =================================

            showResetConfirmation(email);


        } catch (error) {

            console.error(
                "Password reset request failed:",
                error.code || error.name
            );

            const message =
                String(error.message || "")
                .toLowerCase();


            // RATE LIMIT ERROR

            if (
                error.status === 429 ||
                error.code === "over_email_send_rate_limit" ||
                error.code === "over_request_rate_limit" ||
                message.includes("rate limit") ||
                message.includes("security purposes")
            ) {

                showForgotMessage(
                    "Too many requests. Please wait before trying again.",
                    "error"
                );

            }


            // NETWORK ERROR

            else if (
                message.includes("failed to fetch") ||
                message.includes("network")
            ) {

                showForgotMessage(
                    "Connection failed. Please check your internet connection.",
                    "error"
                );

            }


            // PREVENT ACCOUNT ENUMERATION

            else if (
                error.code === "user_not_found" ||
                message.includes("user not found")
            ) {

                showResetConfirmation(email);

            }


            // GENERAL ERROR

            else {

                showForgotMessage(
                    "Unable to process your request. Please try again later.",
                    "error"
                );

            }


        } finally {

            // =================================
            // RESTORE BUTTON STATE
            // =================================

            isSending = false;

            resetButton.disabled = false;
            resetEmail.disabled = false;

            resetButton.innerHTML = `

                Send Reset Link

                <i data-lucide="arrow-right"></i>

            `;

            if (window.lucide) {
                lucide.createIcons();
            }

        }

    }

);


// ========================================
// DISPLAY RESET CONFIRMATION
// ========================================

function showResetConfirmation(email) {

    submittedEmail.textContent = email;

    forgotContent.hidden = true;

    resetConfirmation.hidden = false;

    tryAgain.focus();

}


// ========================================
// TRY ANOTHER EMAIL
// ========================================

tryAgain.addEventListener("click", function () {

    resetConfirmation.hidden = true;

    forgotContent.hidden = false;

    forgotForm.reset();

    submittedEmail.textContent = "";

    forgotMessage.textContent = "";

    forgotMessage.className = "";

    resetEmail.focus();

});


// ========================================
// DISPLAY VALIDATION MESSAGE
// ========================================

function showForgotMessage(message, type) {

    forgotMessage.textContent = message;

    forgotMessage.className = type;

}
