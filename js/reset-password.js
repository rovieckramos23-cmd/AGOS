
// ========================================
// AGOS RESET PASSWORD FUNCTIONALITY
// ========================================

const resetLoading =
    document.getElementById("resetLoading");

const resetContent =
    document.getElementById("resetContent");

const resetSuccess =
    document.getElementById("resetSuccess");

const resetInvalid =
    document.getElementById("resetInvalid");

const resetPasswordForm =
    document.getElementById("resetPasswordForm");

const newPassword =
    document.getElementById("newPassword");

const confirmNewPassword =
    document.getElementById("confirmNewPassword");

const resetPasswordMessage =
    document.getElementById("resetPasswordMessage");

const updatePasswordButton =
    document.getElementById("updatePasswordButton");

const invalidLinkMessage =
    document.getElementById("invalidLinkMessage");

const passwordToggles =
    document.querySelectorAll(".reset-toggle");


// ========================================
// APPLICATION STATE
// ========================================

let isRecoveryVerified = false;
let isUpdating = false;
let recoveryUserId = null;
let recoveryEventReceived = false;
let verificationTimeout = null;


// ========================================
// PAGE STATE MANAGEMENT
// ========================================

function showResetState(state) {

    resetLoading.hidden = true;
    resetContent.hidden = true;
    resetSuccess.hidden = true;
    resetInvalid.hidden = true;

    state.hidden = false;

    if (window.lucide) {
        lucide.createIcons();
    }

}


// ========================================
// ENABLE OR DISABLE PASSWORD FORM
// ========================================

function setFormEnabled(enabled) {

    newPassword.disabled = !enabled;
    confirmNewPassword.disabled = !enabled;
    updatePasswordButton.disabled = !enabled;

    passwordToggles.forEach(function (button) {

        button.disabled = !enabled;

    });

}


// ========================================
// INVALID RECOVERY LINK
// ========================================

function showInvalidLink(message) {

    clearTimeout(verificationTimeout);

    isRecoveryVerified = false;
    recoveryUserId = null;

    setFormEnabled(false);

    resetPasswordForm.reset();

    invalidLinkMessage.textContent = message;

    showResetState(resetInvalid);

}


// ========================================
// VERIFY PASSWORD RECOVERY SESSION
// ========================================

function initializePasswordRecovery() {

    setFormEnabled(false);

    showResetState(resetLoading);


    // CHECK SUPABASE CONNECTION

    if (typeof supabaseClient === "undefined") {

        showInvalidLink(
            "Unable to connect to the AGOS authentication server."
        );

        return;

    }


    // CHECK RECOVERY LINK

    if (
        typeof isRecoveryLink === "undefined" ||
        !isRecoveryLink
    ) {

        showInvalidLink(
            "Please open a valid password reset link from your email."
        );

        return;

    }


    // CHECK FOR EXPIRED OR INVALID LINK

    if (
        recoveryLinkParams.has("error") ||
        recoveryLinkParams.has("error_code")
    ) {

        showInvalidLink(
            "Your password reset link is invalid or has expired."
        );

        return;

    }


    // WAIT FOR SUPABASE RECOVERY EVENT

    verificationTimeout = setTimeout(function () {

        if (!isRecoveryVerified) {

            showInvalidLink(
                "Unable to verify your reset link. Please request a new one."
            );

        }

    }, 15000);


    supabaseClient.auth.onAuthStateChange(
        function (event, session) {

            if (
                event === "PASSWORD_RECOVERY" &&
                session &&
                session.user
            ) {

                recoveryEventReceived = true;

                recoveryUserId = session.user.id;

                // Verify outside the auth callback.

                setTimeout(function () {

                    verifyRecoveryUser();

                }, 0);

            }


            if (event === "SIGNED_OUT" && !isUpdating) {

                if (isRecoveryVerified) {

                    showInvalidLink(
                        "Your recovery session has ended. Please request a new reset link."
                    );

                }

            }

        }
    );

}


// ========================================
// VERIFY AUTHENTICATED RECOVERY USER
// ========================================

async function verifyRecoveryUser() {

    if (!recoveryEventReceived || !recoveryUserId) {
        return;
    }

    try {

        const { data, error } =
            await supabaseClient.auth.getUser();

        if (error) {
            throw error;
        }

        if (
            !data.user ||
            data.user.id !== recoveryUserId
        ) {

            throw new Error(
                "Invalid recovery session."
            );

        }

        clearTimeout(verificationTimeout);

        isRecoveryVerified = true;

        showResetState(resetContent);

        setFormEnabled(true);

        newPassword.focus();

    } catch (error) {

        showInvalidLink(
            "Your recovery session could not be verified. Please request a new reset link."
        );

    }

}


// ========================================
// SHOW AND HIDE PASSWORD
// ========================================

passwordToggles.forEach(function (button) {

    button.addEventListener("click", function () {

        const targetId = button.dataset.target;

        const targetInput =
            document.getElementById(targetId);

        if (!targetInput || targetInput.disabled) {
            return;
        }

        const isHidden =
            targetInput.type === "password";

        targetInput.type =
            isHidden ? "text" : "password";

        button.innerHTML = isHidden

            ? '<i data-lucide="eye-off"></i>'

            : '<i data-lucide="eye"></i>';

        button.setAttribute(
            "aria-label",
            isHidden ? "Hide password" : "Show password"
        );

        button.setAttribute(
            "aria-pressed",
            String(isHidden)
        );

        if (window.lucide) {
            lucide.createIcons();
        }

    });

});


// ========================================
// RESET PASSWORD FORM SUBMISSION
// ========================================

resetPasswordForm.addEventListener(
    "submit",
    async function (event) {

        event.preventDefault();

        if (isUpdating) {
            return;
        }

        resetPasswordMessage.textContent = "";
        resetPasswordMessage.className = "";


        // CHECK RECOVERY SESSION

        if (!isRecoveryVerified || !recoveryUserId) {

            showInvalidLink(
                "Your recovery session is invalid or has expired."
            );

            return;

        }


        const password = newPassword.value;

        const confirmation =
            confirmNewPassword.value;


        // CHECK EMPTY FIELDS

        if (!password || !confirmation) {

            showResetMessage(
                "Please complete all password fields.",
                "error"
            );

            return;

        }


        // CHECK PASSWORD LENGTH

        if (password.length < 8) {

            showResetMessage(
                "Password must contain at least 8 characters.",
                "error"
            );

            return;

        }


        // CHECK PASSWORD MATCH

        if (password !== confirmation) {

            showResetMessage(
                "Passwords do not match.",
                "error"
            );

            return;

        }


        // ====================================
        // START LOADING STATE
        // ====================================

        isUpdating = true;

        setFormEnabled(false);

        updatePasswordButton.innerHTML = `

            <i data-lucide="loader-circle"
               class="reset-loading-spinner"></i>

            Updating Password...

        `;

        if (window.lucide) {
            lucide.createIcons();
        }


        try {

            // VERIFY CURRENT AUTHENTICATED USER

            const {
                data: userData,
                error: userError
            } = await supabaseClient.auth.getUser();

            if (
                userError ||
                !userData.user ||
                userData.user.id !== recoveryUserId
            ) {

                showInvalidLink(
                    "Your recovery session has expired. Please request a new reset link."
                );

                return;

            }


            // =================================
            // UPDATE PASSWORD IN SUPABASE
            // =================================

            const { error } =
                await supabaseClient.auth.updateUser({

                    password: password

                });

            if (error) {
                throw error;
            }


            // =================================
            // PASSWORD SUCCESSFULLY UPDATED
            // =================================

            isRecoveryVerified = false;

            recoveryUserId = null;

            resetPasswordForm.reset();


            // SIGN OUT EXISTING SESSIONS

            const { error: signOutError } =
                await supabaseClient.auth.signOut({
                    scope: "global"
                });

            if (signOutError) {

                console.warn(
                    "Session sign-out failed:",
                    signOutError.code
                );

            }


            // DISPLAY SUCCESS SCREEN

            showResetState(resetSuccess);

            if (signOutError) {

                resetSuccess.querySelector(
                    ".reset-instructions"
                ).textContent =
                    "Your password was updated, but automatic sign-out could not be completed. Please sign out before logging in again.";

            }


        } catch (error) {

            console.error(
                "Password update failed:",
                error.code || error.name
            );

            const message =
                String(error.message || "")
                .toLowerCase();


            // SAME PASSWORD ERROR

            if (
                error.code === "same_password" ||
                message.includes("different from")
            ) {

                showResetMessage(
                    "Your new password must be different from your current password.",
                    "error"
                );

            }


            // WEAK PASSWORD ERROR

            else if (
                error.code === "weak_password" ||
                message.includes("weak password")
            ) {

                showResetMessage(
                    "Please choose a stronger password.",
                    "error"
                );

            }


            // EXPIRED SESSION

            else if (
                error.code === "session_not_found" ||
                error.code === "session_expired" ||
                error.status === 401
            ) {

                showInvalidLink(
                    "Your recovery session has expired. Please request a new reset link."
                );

            }


            // NETWORK ERROR

            else if (
                message.includes("failed to fetch") ||
                message.includes("network")
            ) {

                showResetMessage(
                    "Connection failed. Please check your internet connection.",
                    "error"
                );

            }


            // GENERAL ERROR

            else {

                showResetMessage(
                    "Unable to update your password. Please try again.",
                    "error"
                );

            }


        } finally {

            isUpdating = false;

            updatePasswordButton.innerHTML = `

                Reset Password

                <i data-lucide="arrow-right"></i>

            `;

            if (isRecoveryVerified) {

                setFormEnabled(true);

            }

            if (window.lucide) {
                lucide.createIcons();
            }

        }

    }

);


// ========================================
// DISPLAY VALIDATION MESSAGE
// ========================================

function showResetMessage(message, type) {

    resetPasswordMessage.textContent = message;

    resetPasswordMessage.className = type;

}


// ========================================
// INITIALIZE RESET PASSWORD PAGE
// ========================================

initializePasswordRecovery();
