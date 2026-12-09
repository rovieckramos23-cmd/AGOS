const { createClient } = require("@supabase/supabase-js");

// =====================================================
// AGOS DEV - VERIFY TEST PASSENGER LOGIN
// =====================================================

const EXPECTED_DEV_URL =
    "https://frfjevbfoaopuwiupqfv.supabase.co";

const DEV_URL = process.env.AGOS_DEV_URL;

const PUBLISHABLE_KEY =
    process.env.AGOS_DEV_PUBLISHABLE_KEY;

const PASSWORD =
    process.env.AGOS_DEV_TEST_PASSENGER_PASSWORD;

const EXPECTED_EMAIL =
    "capacity-test-01@agos.example";

const EXPECTED_USER_ID =
    "ba270ba2-94c5-4607-bfaa-5793368d3186";

// 1. SAFETY VALIDATION

function validateEnvironment() {

    if (DEV_URL !== EXPECTED_DEV_URL) {
        throw new Error("Invalid DEV environment.");
    }

    if (
        !PUBLISHABLE_KEY ||
        !PUBLISHABLE_KEY.startsWith("sb_publishable_")
    ) {
        throw new Error("Invalid publishable key.");
    }

    if (!PASSWORD || PASSWORD.length < 12) {
        throw new Error("Test password is not configured.");
    }

    if (process.env.AGOS_DEV_SECRET_KEY !== undefined) {
        throw new Error(
            "Remove the administrative secret key first."
        );
    }
}

// 2. MAIN AUTHENTICATION TEST

async function verifyLogin() {

    console.log("\n====================================");
    console.log("AGOS DEV - PASSENGER LOGIN TEST");
    console.log("====================================\n");

    validateEnvironment();

    console.log("[PASS] DEV URL verified");
    console.log("[PASS] Publishable key configured");
    console.log("[PASS] Test password configured");
    console.log("[PASS] Administrative secret key absent");

    const supabase = createClient(
        DEV_URL,
        PUBLISHABLE_KEY,
        {
            auth: {
                persistSession: false,
                autoRefreshToken: false,
                detectSessionInUrl: false
            }
        }
    );

    let signedIn = false;

    try {

        // 3. ACTUAL PASSENGER LOGIN

        const { data, error } =
            await supabase.auth.signInWithPassword({
                email: EXPECTED_EMAIL,
                password: PASSWORD
            });

        if (error) {
            throw new Error(
                "Passenger login failed: " + error.message
            );
        }

        signedIn = true;

        if (!data.session || !data.user) {
            throw new Error("Authenticated session missing.");
        }

        console.log("[PASS] Passenger login successful");
        console.log("[PASS] Authenticated session created");

        // 4. VERIFY AUTHENTICATED IDENTITY

        const {
            data: userData,
            error: userError
        } = await supabase.auth.getUser();

        if (userError) {
            throw new Error(
                "User verification failed: " +
                userError.message
            );
        }

        if (
            userData.user?.id !== EXPECTED_USER_ID ||
            userData.user?.email !== EXPECTED_EMAIL
        ) {
            throw new Error("Unexpected passenger identity.");
        }

        console.log("[PASS] Passenger UUID verified");
        console.log("[PASS] Passenger email verified");

        // 5. VERIFY PASSENGER ROLE

        const {
            data: roleData,
            error: roleError
        } = await supabase
            .from("user_roles")
            .select("role")
            .eq("user_id", EXPECTED_USER_ID)
            .single();

        if (roleError) {
            throw new Error(
                "Role verification failed: " +
                roleError.message
            );
        }

        if (roleData?.role !== "passenger") {
            throw new Error("Incorrect account role.");
        }

        console.log("[PASS] Passenger role verified");

        // 6. VERIFY COMPLETED PROFILE

        const {
            data: profileData,
            error: profileError
        } = await supabase
            .from("profiles")
            .select("profile_completed, signature_path")
            .eq("id", EXPECTED_USER_ID)
            .single();

        if (profileError) {
            throw new Error(
                "Profile verification failed: " +
                profileError.message
            );
        }

        if (profileData?.profile_completed !== true) {
            throw new Error("Passenger profile incomplete.");
        }

        console.log("[PASS] Passenger profile completed");

        const expectedSignaturePath =
            `${EXPECTED_USER_ID}/signature.png`;

        if (
            profileData.signature_path !==
            expectedSignaturePath
        ) {
            throw new Error("Invalid signature path.");
        }

        console.log("[PASS] Signature path verified");

        // 7. VERIFY PRIVATE SIGNATURE ACCESS

        const {
            data: signatureData,
            error: signatureError
        } = await supabase.storage
            .from("signatures")
            .download(expectedSignaturePath);

        if (
            signatureError ||
            !signatureData ||
            signatureData.size === 0
        ) {
            throw new Error(
                "Signature verification failed: " +
                (signatureError?.message || "Empty signature")
            );
        }

        console.log("[PASS] Own private signature accessible");

    } finally {

        // 8. CLOSE AUTHENTICATED SESSION

        if (signedIn) {

            const { error: logoutError } =
                await supabase.auth.signOut({
                    scope: "local"
                });

            if (logoutError) {
                throw new Error(
                    "Session cleanup failed: " +
                    logoutError.message
                );
            }

            console.log("[PASS] Authenticated session closed");
        }
    }

    console.log("\n====================================");
    console.log("PASSENGER AUTHENTICATION TEST PASSED");
    console.log("====================================");
}

verifyLogin().catch(error => {

    console.error("\n[FAIL]", error.message);

    process.exitCode = 1;
});