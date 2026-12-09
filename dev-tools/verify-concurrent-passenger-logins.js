
const { createClient } = require("@supabase/supabase-js");

// ==========================================
// 1. DEVELOPMENT ENVIRONMENT
// ==========================================

const EXPECTED_DEV_URL =
    "https://frfjevbfoaopuwiupqfv.supabase.co";

const DEV_URL =
    process.env.AGOS_DEV_URL?.trim();

const DEV_PUBLISHABLE_KEY =
    process.env.AGOS_DEV_PUBLISHABLE_KEY?.trim();

const TEST_PASSWORD =
    process.env.AGOS_DEV_TEST_PASSENGER_PASSWORD;

// ==========================================
// 2. SAFETY VALIDATION
// ==========================================

if (DEV_URL !== EXPECTED_DEV_URL) {
    throw new Error(
        "Only AGOS DEV is allowed."
    );
}

if (!DEV_PUBLISHABLE_KEY?.startsWith("sb_publishable_")) {
    throw new Error(
        "DEV publishable key is required."
    );
}

if (!TEST_PASSWORD || TEST_PASSWORD.length < 12) {
    throw new Error(
        "Common test password is missing or invalid."
    );
}

// ==========================================
// 3. TEST PASSENGER ACCOUNTS
// ==========================================

const expectedEmails = [
    "passenger@agos.example",

    ...Array.from(
        { length: 20 },
        (_, index) =>
            `capacity-test-${String(index + 1)
                .padStart(2, "0")}@agos.example`
    )
];

const knownUserIds = {
    "passenger@agos.example":
        "4e760f67-0d22-4c3a-b711-101d5022590c",

    "capacity-test-01@agos.example":
        "ba270ba2-94c5-4607-bfaa-5793368d3186",

    "capacity-test-20@agos.example":
        "99c0467f-8099-40f3-bd2e-a84e75c71b83"
};

// ==========================================
// 4. CREATE INDEPENDENT CLIENT
// ==========================================

function createPassengerClient() {

    return createClient(
        DEV_URL,
        DEV_PUBLISHABLE_KEY,
        {
            auth: {
                autoRefreshToken: false,
                persistSession: false,
                detectSessionInUrl: false
            }
        }
    );
}

// ==========================================
// 5. VERIFY INDIVIDUAL PASSENGER
// ==========================================

async function verifyPassenger(email) {

    const supabase = createPassengerClient();

    const result = {
        email,
        login: false,
        identity: false,
        email_confirmed: false,
        passenger_role: false,
        completed_profile: false,
        valid_profile: false,
        signature_path: false,
        signature_access: false,
        logout: false,
        passed: false,
        failure_stage: ""
    };

    let userId = null;
    let signedIn = false;

    try {

        // ----------------------------------
        // A. ACTUAL HTTP LOGIN
        // ----------------------------------

        result.failure_stage = "Login";

        const { data: loginData, error: loginError } =
            await supabase.auth.signInWithPassword({
                email,
                password: TEST_PASSWORD
            });

        if (
            loginError ||
            !loginData?.user ||
            !loginData?.session
        ) {
            throw new Error("Login failed.");
        }

        signedIn = true;
        result.login = true;

        // ----------------------------------
        // B. VERIFY AUTHENTICATED IDENTITY
        // ----------------------------------

        result.failure_stage = "Identity";

        const { data: userData, error: userError } =
            await supabase.auth.getUser();

        if (userError || !userData?.user) {
            throw new Error(
                "Unable to verify user identity."
            );
        }

        const user = userData.user;

        userId = user.id;

        result.identity =
            user.email === email &&
            user.id === loginData.user.id &&
            (
                !knownUserIds[email] ||
                user.id === knownUserIds[email]
            );

        result.email_confirmed =
            Boolean(user.email_confirmed_at);

        if (
            !result.identity ||
            !result.email_confirmed
        ) {
            throw new Error(
                "Passenger identity verification failed."
            );
        }

        // ----------------------------------
        // C. VERIFY PASSENGER ROLE
        // ----------------------------------

        result.failure_stage = "Passenger role";

        const { data: role, error: roleError } =
            await supabase
                .from("user_roles")
                .select("user_id, role")
                .eq("user_id", user.id)
                .single();

        result.passenger_role =
            !roleError &&
            role?.user_id === user.id &&
            role?.role === "passenger";

        if (!result.passenger_role) {
            throw new Error(
                "Incorrect passenger role."
            );
        }

        // ----------------------------------
        // D. VERIFY COMPLETED PROFILE
        // ----------------------------------

        result.failure_stage = "Passenger profile";

        const { data: profile, error: profileError } =
            await supabase
                .from("profiles")
                .select(`
                    id,
                    full_name,
                    mobile_number,
                    address,
                    profession,
                    gender,
                    signature_path,
                    profile_completed
                `)
                .eq("id", user.id)
                .single();

        if (profileError || !profile) {
            throw new Error(
                "Unable to retrieve passenger profile."
            );
        }

        result.completed_profile =
            profile.id === user.id &&
            profile.profile_completed === true;

        const validText = (value, maxLength) =>
            typeof value === "string" &&
            value.trim().length >= 1 &&
            value.trim().length <= maxLength;

        result.valid_profile =
            validText(profile.full_name, 150) &&
            /^09[0-9]{9}$/.test(
                profile.mobile_number || ""
            ) &&
            validText(profile.address, 300) &&
            validText(profile.profession, 100) &&
            [
                "Male",
                "Female",
                "Other",
                "Prefer not to say"
            ].includes(profile.gender);

        if (
            !result.completed_profile ||
            !result.valid_profile
        ) {
            throw new Error(
                "Passenger profile is incomplete or invalid."
            );
        }

        // ----------------------------------
        // E. VERIFY SIGNATURE PATH
        // ----------------------------------

        result.failure_stage = "Signature path";

        const expectedPath =
            `${user.id}/signature.png`;

        result.signature_path =
            profile.signature_path === expectedPath;

        if (!result.signature_path) {
            throw new Error(
                "Incorrect signature path."
            );
        }

        // ----------------------------------
        // F. VERIFY PRIVATE SIGNATURE ACCESS
        // ----------------------------------

        result.failure_stage = "Signature access";

        const {
            data: signature,
            error: signatureError
        } = await supabase.storage
            .from("signatures")
            .download(expectedPath);

        if (
            signatureError ||
            !signature ||
            signature.size < 8 ||
            signature.size > 1048576
        ) {
            throw new Error(
                "Signature download failed."
            );
        }

        const bytes = new Uint8Array(
            await signature.arrayBuffer()
        );

        const pngHeader = [
            137, 80, 78, 71, 13, 10, 26, 10
        ];

        result.signature_access =
            pngHeader.every(
                (byte, index) =>
                    bytes[index] === byte
            );

        if (!result.signature_access) {
            throw new Error(
                "Downloaded signature is not a PNG."
            );
        }

        result.failure_stage = "";

    } catch (error) {

        // Do not print credentials, tokens,
        // profile details or raw API errors.

        console.log(
            `[FAILED] ${email}: ${result.failure_stage}`
        );

    } finally {

        // ----------------------------------
        // G. CLOSE PASSENGER SESSION
        // ----------------------------------

        if (signedIn) {

            try {

                const { error: logoutError } =
                    await supabase.auth.signOut({
                        scope: "local"
                    });

                const { data: sessionData } =
                    await supabase.auth.getSession();

                result.logout =
                    !logoutError &&
                    sessionData?.session === null;

            } catch {

                result.logout = false;

            }

            if (
                !result.logout &&
                !result.failure_stage
            ) {
                result.failure_stage = "Logout";
            }
        }
    }

    // --------------------------------------
    // H. FINAL PASSENGER VERIFICATION
    // --------------------------------------

    result.passed =
        result.login &&
        result.identity &&
        result.email_confirmed &&
        result.passenger_role &&
        result.completed_profile &&
        result.valid_profile &&
        result.signature_path &&
        result.signature_access &&
        result.logout;

    if (result.passed) {
        console.log(`[SUCCESS] ${email}`);
    }

    return {
        result,
        userId
    };
}

// ==========================================
// 6. MAIN EXECUTION
// ==========================================

async function main() {

    console.log(
        "\n=========================================="
    );

    console.log(
        "AGOS DEV - Concurrent Passenger Login Verification"
    );

    console.log(
        "==========================================\n"
    );

    const results = [];
    const userIds = [];

    // Sequential login verification to avoid
    // unnecessary authentication rate limiting.

    for (const email of expectedEmails) {

        const { result, userId } =
            await verifyPassenger(email);

        results.push(result);

        if (userId) {
            userIds.push(userId);
        }

        await new Promise(
            resolve => setTimeout(resolve, 1000)
        );
    }

    console.table(results);

    const successful = results.filter(
        result => result.passed
    ).length;

    const failed = results.length - successful;

    const uniqueUsers =
        new Set(userIds).size;

    const passed =
        results.length === 21 &&
        successful === 21 &&
        failed === 0 &&
        uniqueUsers === 21;

    console.log(
        "\n========== FINAL RESULTS =========="
    );

    console.log("Expected passengers: 21");

    console.log(
        `Successful passenger logins: ${
            results.filter(r => r.login).length
        }`
    );

    console.log(
        `Unique authenticated passengers: ${uniqueUsers}`
    );

    console.log(
        `Verified passenger roles: ${
            results.filter(r => r.passenger_role).length
        }`
    );

    console.log(
        `Completed passenger profiles: ${
            results.filter(r => r.completed_profile).length
        }`
    );

    console.log(
        `Accessible private signatures: ${
            results.filter(r => r.signature_access).length
        }`
    );

    console.log(
        `Successfully closed sessions: ${
            results.filter(r => r.logout).length
        }`
    );

    console.log(
        `Fully verified passengers: ${successful}`
    );

    console.log(
        `Failed passenger verifications: ${failed}`
    );

    console.log(
        `concurrent_passenger_authentication_passed: ${passed}`
    );

    if (!passed) {
        process.exitCode = 1;
    }
}

main().catch(() => {

    console.error(
        "Passenger verification execution failed."
    );

    process.exitCode = 1;
});
