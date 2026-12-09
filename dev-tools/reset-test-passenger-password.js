const { createClient } = require("@supabase/supabase-js");

// =====================================================
// AGOS DEV - TEST PASSENGER PASSWORD RESET
// =====================================================

// 1. DEVELOPMENT ENVIRONMENT

const EXPECTED_DEV_URL =
    "https://frfjevbfoaopuwiupqfv.supabase.co";

const DEV_URL = process.env.AGOS_DEV_URL;

const SECRET_KEY =
    process.env.AGOS_DEV_SECRET_KEY;

const NEW_PASSWORD =
    process.env.AGOS_DEV_TEST_PASSENGER_PASSWORD;

// 2. TARGET SYNTHETIC PASSENGER

const TARGET_EMAIL =
    "capacity-test-01@agos.example";

const TARGET_USER_ID =
    "ba270ba2-94c5-4607-bfaa-5793368d3186";

// 3. DEV SENTINEL ACCOUNT

const SENTINEL_USER_ID =
    "4e760f67-0d22-4c3a-b711-101d5022590c";

const SENTINEL_EMAIL =
    "passenger@agos.example";

// 4. SAFETY VALIDATION

function validateEnvironment() {

    if (DEV_URL !== EXPECTED_DEV_URL) {
        throw new Error(
            "Invalid DEV URL. Reset stopped."
        );
    }

    if (
        !SECRET_KEY ||
        !SECRET_KEY.startsWith("sb_secret_")
    ) {
        throw new Error(
            "Valid DEV secret key required."
        );
    }

    if (!NEW_PASSWORD || NEW_PASSWORD.length < 12) {
        throw new Error(
            "Password must contain at least 12 characters."
        );
    }

    if (process.argv[2] !== "reset") {
        throw new Error(
            "Explicit reset mode is required."
        );
    }
}

// 5. MAIN FUNCTION

async function resetPassword() {

    console.log("\n====================================");
    console.log("AGOS DEV - TEST PASSWORD RESET");
    console.log("====================================\n");

    validateEnvironment();

    console.log("[PASS] DEV URL verified");
    console.log("[PASS] Secret key configured");
    console.log("[PASS] New password configured");

    const supabase = createClient(
        DEV_URL,
        SECRET_KEY,
        {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false
            }
        }
    );

    // 6. VERIFY DEV SENTINEL

    const {
        data: sentinelData,
        error: sentinelError
    } = await supabase.auth.admin.getUserById(
        SENTINEL_USER_ID
    );

    if (
        sentinelError ||
        sentinelData?.user?.id !== SENTINEL_USER_ID ||
        sentinelData?.user?.email !== SENTINEL_EMAIL
    ) {
        throw new Error(
            "DEV sentinel verification failed."
        );
    }

    console.log("[PASS] DEV sentinel account verified");

    // 7. VERIFY TARGET PASSENGER

    const {
        data: targetData,
        error: targetError
    } = await supabase.auth.admin.getUserById(
        TARGET_USER_ID
    );

    if (
        targetError ||
        targetData?.user?.id !== TARGET_USER_ID ||
        targetData?.user?.email !== TARGET_EMAIL
    ) {
        throw new Error(
            "Target passenger verification failed."
        );
    }

    console.log(
        "[PASS] Correct synthetic passenger verified"
    );

    if (!targetData.user.email_confirmed_at) {
        throw new Error(
            "Target passenger email is not confirmed."
        );
    }

    console.log("[PASS] Passenger email confirmed");

    // 8. ROLE AND PROFILE PRECHECK
    //
    // Role and profile were independently verified
    // using the DEV SQL Editor.
    //
    // No direct public table access is required.
    // Existing database permissions remain unchanged.

    console.log(
        "[INFO] Role and profile prechecked through SQL"
    );

    console.log(
        "[INFO] Runtime role and profile verification pending"
    );

    // 9. RESET PASSWORD

    console.log(`\nTarget passenger: ${TARGET_EMAIL}`);
    console.log("Resetting password...");

    const {
        data: updatedData,
        error: updateError
    } = await supabase.auth.admin.updateUserById(
        TARGET_USER_ID,
        {
            password: NEW_PASSWORD
        }
    );

    if (updateError) {
        throw new Error(
            "Password reset failed: " +
            updateError.message
        );
    }

    if (
        updatedData?.user?.id !== TARGET_USER_ID ||
        updatedData?.user?.email !== TARGET_EMAIL
    ) {
        throw new Error(
            "Reset response verification failed."
        );
    }

    console.log("[PASS] Password reset successful");
    console.log("[PASS] Passenger UUID preserved");
    console.log("[PASS] Passenger email preserved");

    console.log("\n====================================");
    console.log("TEST PASSENGER PASSWORD RESET PASSED");
    console.log("====================================");

    console.log(
        "\nNext step: remove temporary secret key."
    );
}

// 10. EXECUTE SCRIPT

resetPassword().catch(error => {

    console.error("\n[FAIL]", error.message);

    process.exitCode = 1;
});