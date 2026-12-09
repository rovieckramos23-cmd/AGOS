const { createClient } = require("@supabase/supabase-js");

// =====================================================
// AGOS DEV - AUTHENTICATED HTTP RESERVATION TEST
// =====================================================

// 1. DEVELOPMENT ENVIRONMENT CONFIGURATION

const EXPECTED_DEV_URL =
    "https://frfjevbfoaopuwiupqfv.supabase.co";

const DEV_URL = process.env.AGOS_DEV_URL;

const PUBLISHABLE_KEY =
    process.env.AGOS_DEV_PUBLISHABLE_KEY;

const PASSENGER_PASSWORD =
    process.env.AGOS_DEV_TEST_PASSENGER_PASSWORD;

// 2. SYNTHETIC PASSENGER ACCOUNT

const PASSENGER_EMAIL =
    "capacity-test-01@agos.example";

const EXPECTED_PASSENGER_ID =
    "ba270ba2-94c5-4607-bfaa-5793368d3186";

// 3. SYNTHETIC TRIP CONFIGURATION

const TRIP_ID =
    "17fb91d6-d89d-47d6-acfb-9f87d9b40a6c";

const ORIGIN_STOP_ID =
    "0c33734e-2c84-4246-9dc6-a438a12959ac";

const DESTINATION_STOP_ID =
    "c7c1bcb0-ba69-44a0-8fb6-6114a4fd74a8";

const EXPECTED_REMAINING_SLOTS = 18;

// 4. TEST MODE

const MODE = process.argv[2] || "auth";

// 5. ENVIRONMENT SAFETY VALIDATION

function validateEnvironment() {

    if (DEV_URL !== EXPECTED_DEV_URL) {
        throw new Error(
            "Invalid DEV URL. Testing stopped."
        );
    }

    if (
        !PUBLISHABLE_KEY ||
        !PUBLISHABLE_KEY.startsWith("sb_publishable_")
    ) {
        throw new Error(
            "A valid DEV publishable key is required."
        );
    }

    if (!PASSENGER_PASSWORD) {
        throw new Error(
            "Test passenger password is not configured."
        );
    }

    if (!["auth", "book"].includes(MODE)) {
        throw new Error(
            "Invalid test mode. Use auth or book."
        );
    }
}

// 6. DISPLAY TEST RESULTS

function displayResult(label, passed) {

    console.log(
        `${passed ? "[PASS]" : "[FAIL]"} ${label}`
    );
}

// 7. MAIN TEST FUNCTION

async function runTest() {

    console.log("\n====================================");
    console.log("AGOS DEV - HTTP RESERVATION TEST");
    console.log("====================================\n");

    validateEnvironment();

    displayResult("DEV environment verified", true);
    displayResult("Publishable key configured", true);

    console.log(`Test mode: ${MODE}`);
    console.log(`Passenger: ${PASSENGER_EMAIL}\n`);

    // Create a normal passenger client.
    // No privileged secret key is used.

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

    try {

        // =============================================
        // 8. AUTHENTICATE PASSENGER
        // =============================================

        console.log("Authenticating test passenger...");

        const { data: authData, error: authError } =
            await supabase.auth.signInWithPassword({
                email: PASSENGER_EMAIL,
                password: PASSENGER_PASSWORD
            });

        if (authError) {
            throw new Error(
                `Authentication failed: ${authError.message}`
            );
        }

        if (!authData.user || !authData.session) {
            throw new Error(
                "Authentication session was not created."
            );
        }

        displayResult("Passenger login successful", true);
        displayResult("Authenticated session created", true);

        // =============================================
        // 9. VERIFY AUTHENTICATED USER IDENTITY
        // =============================================

        const { data: userData, error: userError } =
            await supabase.auth.getUser();

        if (userError || !userData.user) {
            throw new Error(
                "Unable to verify authenticated user."
            );
        }

        const correctPassenger =
            userData.user.id === EXPECTED_PASSENGER_ID &&
            userData.user.email === PASSENGER_EMAIL;

        displayResult(
            "Correct synthetic passenger authenticated",
            correctPassenger
        );

        if (!correctPassenger) {
            throw new Error(
                "Unexpected passenger identity. Testing stopped."
            );
        }

        // =============================================
        // 10. VERIFY PASSENGER ROLE
        // =============================================

        const { data: roleData, error: roleError } =
            await supabase
                .from("user_roles")
                .select("role")
                .eq("user_id", EXPECTED_PASSENGER_ID)
                .single();

        if (roleError) {
            throw new Error(
                `Role verification failed: ${roleError.message}`
            );
        }

        const passengerRole =
            roleData.role === "passenger";

        displayResult(
            "Passenger account role verified",
            passengerRole
        );

        if (!passengerRole) {
            throw new Error(
                "Authenticated account is not a passenger."
            );
        }

        // =============================================
        // 11. VERIFY PASSENGER PROFILE
        // =============================================

        const { data: profileData, error: profileError } =
            await supabase
                .from("profiles")
                .select("profile_completed")
                .eq("id", EXPECTED_PASSENGER_ID)
                .single();

        if (profileError) {
            throw new Error(
                `Profile verification failed: ${profileError.message}`
            );
        }

        displayResult(
            "Passenger profile completed",
            profileData.profile_completed === true
        );

        if (profileData.profile_completed !== true) {
            throw new Error(
                "Passenger profile is incomplete."
            );
        }

        // =============================================
        // 12. AUTHENTICATION-ONLY MODE
        // =============================================

        if (MODE === "auth") {

            console.log("\n====================================");
            console.log("AUTHENTICATION TEST PASSED");
            console.log("No reservation was created.");
            console.log("====================================");

            return;
        }

        // =============================================
        // 13. EXECUTE RESERVATION RPC
        // =============================================

        console.log("\nExecuting reservation RPC...");

        const { data: reservation, error: rpcError } =
            await supabase.rpc(
                "create_passenger_reservation",
                {
                    p_trip_id: TRIP_ID,
                    p_origin_stop_id: ORIGIN_STOP_ID,
                    p_destination_stop_id:
                        DESTINATION_STOP_ID
                }
            );

        if (rpcError) {
            throw new Error(
                `Reservation HTTP RPC failed: ${rpcError.message}`
            );
        }

        if (!reservation || reservation.success !== true) {

            console.log(
                "Response code:",
                reservation?.code || "UNKNOWN"
            );

            throw new Error(
                reservation?.message ||
                "Reservation was not successful."
            );
        }

        // =============================================
        // 14. VERIFY RESERVATION RESPONSE
        // =============================================

        const checks = {

            reservationCreated:
                reservation.code === "RESERVATION_CREATED",

            correctTrip:
                reservation.trip_id === TRIP_ID,

            reservationConfirmed:
                reservation.reservation_status === "confirmed",

            reservationIdPresent:
                typeof reservation.reservation_id === "string",

            ticketIdPresent:
                typeof reservation.ticket_id === "string",

            correctTicketType:
                reservation.ticket_type === "reservation",

            ticketNumberValid:
                /^RES-[A-F0-9]{16}$/.test(
                    reservation.ticket_number || ""
                ),

            qrTokenPresent:
                /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                    reservation.qr_token || ""
                ),

            correctOrigin:
                reservation.origin_station === "Guadalupe",

            correctDestination:
                reservation.destination_station === "Escolta",

            remainingCapacityCorrect:
                reservation.available_slots_remaining ===
                EXPECTED_REMAINING_SLOTS,

            notRebooking:
                reservation.is_rebooking === false,

            validCheckInDeadline:
                Number.isFinite(
                    Date.parse(reservation.check_in_deadline)
                ) &&
                Date.parse(reservation.check_in_deadline) >
                Date.parse(reservation.confirmed_at)
        };

        console.log("\nReservation verification:");

        for (const [label, passed] of Object.entries(checks)) {
            displayResult(label, passed);
        }

        // =============================================
        // 15. DISPLAY SAFE RESERVATION SUMMARY
        // =============================================

        console.table({

            reservation_id:
                reservation.reservation_id,

            reservation_status:
                reservation.reservation_status,

            ticket_id:
                reservation.ticket_id,

            ticket_number:
                reservation.ticket_number,

            ticket_type:
                reservation.ticket_type,

            qr_token_present:
                checks.qrTokenPresent,

            origin_station:
                reservation.origin_station,

            destination_station:
                reservation.destination_station,

            confirmed_at:
                reservation.confirmed_at,

            check_in_deadline:
                reservation.check_in_deadline,

            available_slots_remaining:
                reservation.available_slots_remaining,

            is_rebooking:
                reservation.is_rebooking
        });

        const allPassed =
            Object.values(checks).every(
                value => value === true
            );

        console.log("\n====================================");

        if (allPassed) {

            console.log("HTTP RESERVATION TEST PASSED");

        } else {

            console.log("HTTP RESERVATION VERIFICATION FAILED");
            console.log(
                "A reservation may already exist. Do not retry."
            );

            process.exitCode = 1;
        }

        console.log("====================================");

    } finally {

        // =============================================
        // 16. CLOSE LOCAL AUTHENTICATED SESSION
        // =============================================

        const { error: signOutError } =
            await supabase.auth.signOut({
                scope: "local"
            });

        if (signOutError) {
            console.log(
                "[WARNING] Session sign-out could not be verified."
            );
        } else {
            console.log("\n[PASS] Local session closed.");
        }
    }
}

// 17. EXECUTE TEST

runTest().catch(error => {

    console.error("\n[FAIL]", error.message);

    process.exitCode = 1;
});