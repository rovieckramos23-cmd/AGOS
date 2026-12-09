
const { createClient } = require("@supabase/supabase-js");
const { performance } = require("node:perf_hooks");

// ==========================================
// 1. DEV ENVIRONMENT CONFIGURATION
// ==========================================

const EXPECTED_DEV_URL =
    "https://frfjevbfoaopuwiupqfv.supabase.co";

const DEV_URL =
    process.env.AGOS_DEV_URL?.trim();

const DEV_KEY =
    process.env.AGOS_DEV_PUBLISHABLE_KEY?.trim();

const TEST_PASSWORD =
    process.env.AGOS_DEV_TEST_PASSENGER_PASSWORD;

const TRIP_ID =
    "17fb91d6-d89d-47d6-acfb-9f87d9b40a6c";

const ORIGIN_ID =
    "0c33734e-2c84-4246-9dc6-a438a12959ac";

const DESTINATION_ID =
    "c7c1bcb0-ba69-44a0-8fb6-6114a4fd74a8";

const EXPECTED_CUTOFF =
    new Date("2026-11-27T07:00:00+08:00");

// ==========================================
// 2. SAFETY CHECKS
// ==========================================

if (DEV_URL !== EXPECTED_DEV_URL) {
    throw new Error("Only AGOS DEV is allowed.");
}

if (!DEV_KEY?.startsWith("sb_publishable_")) {
    throw new Error("DEV publishable key required.");
}

if (!TEST_PASSWORD || TEST_PASSWORD.length < 12) {
    throw new Error("Test password is missing.");
}

if (process.env.AGOS_DEV_SECRET_KEY) {
    throw new Error("Remove the DEV secret key first.");
}

// ==========================================
// 3. TEST PASSENGER ACCOUNTS
// ==========================================

const emails = [
    "passenger@agos.example",
    ...Array.from(
        { length: 20 },
        (_, i) =>
            `capacity-test-${String(i + 1)
                .padStart(2, "0")}@agos.example`
    )
];

const knownIds = {
    "passenger@agos.example":
        "4e760f67-0d22-4c3a-b711-101d5022590c",

    "capacity-test-01@agos.example":
        "ba270ba2-94c5-4607-bfaa-5793368d3186",

    "capacity-test-20@agos.example":
        "99c0467f-8099-40f3-bd2e-a84e75c71b83"
};

const sessions = new Map();

const sleep = ms =>
    new Promise(resolve => setTimeout(resolve, ms));

// ==========================================
// 4. CHECK REMAINING TESTING TIME
// ==========================================

function verifyTestingTime() {

    const remaining =
        (EXPECTED_CUTOFF.getTime() - Date.now()) / 60000;

    if (remaining < 10) {
        throw new Error(
            "Insufficient time before booking cutoff."
        );
    }

    console.log(
        `Minutes before cutoff: ${remaining.toFixed(2)}`
    );
}

// ==========================================
// 5. CREATE INDEPENDENT PASSENGER CLIENT
// ==========================================

function createPassengerClient() {

    return createClient(
        DEV_URL,
        DEV_KEY,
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
// 6. AUTHENTICATE PASSENGER
// ==========================================

async function authenticatePassenger(email) {

    if (sessions.has(email)) {
        return sessions.get(email);
    }

    const client = createPassengerClient();

    const { data, error } =
        await client.auth.signInWithPassword({
            email,
            password: TEST_PASSWORD
        });

    if (error || !data?.user || !data?.session) {
        throw new Error(`Login failed: ${email}`);
    }

    const passenger = {
        email,
        userId: data.user.id,
        client
    };

    sessions.set(email, passenger);

    if (
        data.user.email !== email ||
        !data.user.email_confirmed_at ||
        (
            knownIds[email] &&
            data.user.id !== knownIds[email]
        )
    ) {
        throw new Error(`Identity failed: ${email}`);
    }

    const { data: role, error: roleError } =
        await client
            .from("user_roles")
            .select("role")
            .eq("user_id", data.user.id)
            .single();

    if (roleError || role?.role !== "passenger") {
        throw new Error(`Role failed: ${email}`);
    }

    const { data: profile, error: profileError } =
        await client
            .from("profiles")
            .select("profile_completed")
            .eq("id", data.user.id)
            .single();

    if (
        profileError ||
        profile?.profile_completed !== true
    ) {
        throw new Error(`Profile failed: ${email}`);
    }

    console.log(`[AUTHENTICATED] ${email}`);

    return passenger;
}

// ==========================================
// 7. AUTHENTICATE REQUIRED ACCOUNTS
// ==========================================

async function authenticateAccounts(accounts) {

    const passengers = [];

    for (const email of accounts) {

        passengers.push(
            await authenticatePassenger(email)
        );

        await sleep(1000);
    }

    if (
        new Set(
            passengers.map(p => p.userId)
        ).size !== passengers.length
    ) {
        throw new Error(
            "Passenger identities are not unique."
        );
    }

    return passengers;
}

// ==========================================
// 8. SEND RESERVATION REQUEST
// ==========================================

async function reserve(passenger, requestNumber) {

    const startedAt = performance.now();

    try {

        const { data, error } =
            await passenger.client.rpc(
                "create_passenger_reservation",
                {
                    p_trip_id: TRIP_ID,
                    p_origin_stop_id: ORIGIN_ID,
                    p_destination_stop_id: DESTINATION_ID
                }
            );

        const duration =
            Math.round(performance.now() - startedAt);

        if (error) {

            return {
                request: requestNumber,
                email: passenger.email,
                success: false,
                code: "RPC_ERROR",
                error_code: error.code || "UNKNOWN",
                duration_ms: duration
            };
        }

        return {
            request: requestNumber,
            email: passenger.email,
            success: data?.success === true,
            code: data?.code || "UNKNOWN",
            reservation_id: data?.reservation_id || null,
            ticket_id: data?.ticket_id || null,
            qr_token: data?.qr_token || null,
            remaining_slots:
                data?.available_slots_remaining ?? null,
            duration_ms: duration
        };

    } catch {

        return {
            request: requestNumber,
            email: passenger.email,
            success: false,
            code: "REQUEST_ERROR",
            duration_ms:
                Math.round(performance.now() - startedAt)
        };
    }
}

// ==========================================
// 9. EXECUTE CONCURRENT REQUESTS
// ==========================================

async function runConcurrent(passengers) {

    verifyTestingTime();

    console.log(
        `Sending ${passengers.length} concurrent requests...`
    );

    const startedAt = performance.now();

    const results = await Promise.all(
        passengers.map(
            (passenger, index) =>
                reserve(passenger, index + 1)
        )
    );

    console.log(
        `Total request duration: ${
            Math.round(performance.now() - startedAt)
        } ms`
    );

    return results;
}

// ==========================================
// 10. VERIFY REQUEST RESULTS
// ==========================================

function verifyResults(
    results,
    expectedAccepted,
    expectedRejected,
    expectedRejectionCode
) {

    const accepted = results.filter(r => r.success);
    const rejected = results.filter(r => !r.success);

    const uniqueReservations =
        new Set(
            accepted.map(r => r.reservation_id)
        ).size;

    const uniqueTickets =
        new Set(
            accepted.map(r => r.ticket_id)
        ).size;

    const uniqueTokens =
        new Set(
            accepted.map(r => r.qr_token)
        ).size;

    const validAccepted = accepted.every(
        r =>
            r.code === "RESERVATION_CREATED" &&
            Boolean(r.reservation_id) &&
            Boolean(r.ticket_id) &&
            Boolean(r.qr_token)
    );

    const validRejected = rejected.every(
        r =>
            r.code === expectedRejectionCode &&
            !r.reservation_id &&
            !r.ticket_id &&
            !r.qr_token
    );

    // Never print raw QR tokens.

    console.table(
        results.map(r => ({
            request: r.request,
            email: r.email,
            success: r.success,
            code: r.code,
            remaining_slots: r.remaining_slots,
            duration_ms: r.duration_ms
        }))
    );

    const passed =
        results.length ===
            expectedAccepted + expectedRejected &&
        accepted.length === expectedAccepted &&
        rejected.length === expectedRejected &&
        uniqueReservations === accepted.length &&
        uniqueTickets === accepted.length &&
        uniqueTokens === accepted.length &&
        validAccepted &&
        validRejected;

    console.log("\n========== FINAL RESULTS ==========");

    console.log(`Total requests: ${results.length}`);
    console.log(`Accepted reservations: ${accepted.length}`);
    console.log(`Rejected reservations: ${rejected.length}`);
    console.log(`Unique reservation IDs: ${uniqueReservations}`);
    console.log(`Unique ticket IDs: ${uniqueTickets}`);
    console.log(`Unique QR tokens: ${uniqueTokens}`);
    console.log(`Correct accepted responses: ${validAccepted}`);
    console.log(`Correct rejected responses: ${validRejected}`);
    console.log(`concurrent_response_test_passed: ${passed}`);

    if (!passed) {
        process.exitCode = 1;
    }
}

// ==========================================
// 11. CLOSE ALL PASSENGER SESSIONS
// ==========================================

async function closeSessions() {

    let closed = 0;

    for (const passenger of sessions.values()) {

        try {

            const { error } =
                await passenger.client.auth.signOut({
                    scope: "local"
                });

            const { data } =
                await passenger.client.auth.getSession();

            if (!error && data?.session === null) {
                closed++;
            }

        } catch {
            console.log(
                `[LOGOUT FAILED] ${passenger.email}`
            );
        }
    }

    console.log(
        `Closed sessions: ${closed}/${sessions.size}`
    );

    if (closed !== sessions.size) {
        process.exitCode = 1;
    }
}

// ==========================================
// 12. MAIN EXECUTION
// ==========================================

async function main() {

    const mode = process.argv[2] || "verify";

    console.log(
        "\nAGOS DEV - Concurrent Reservation Testing\n"
    );

    console.log("DEV URL verified: true");
    console.log(`Execution mode: ${mode}`);

    verifyTestingTime();

    if (mode === "verify") {

        console.log(`Configured passengers: ${emails.length}`);
        console.log("Target ferry capacity: 40");
        console.log("Target reservation limit: 20");
        console.log("Journey: Guadalupe to Escolta");

        await authenticateAccounts([emails[0]]);

        console.log("DEV sentinel authentication: true");
        console.log("No reservation requests were sent.");
        console.log("concurrency_script_readiness_passed: true");

        return;
    }

    if (process.argv[3] !== "--apply") {
        throw new Error(
            "Booking tests require explicit --apply."
        );
    }

    if (mode === "sufficient") {

        const passengers =
            await authenticateAccounts(emails.slice(0, 5));

        const results = await runConcurrent(passengers);

        verifyResults(results, 5, 0, null);

    } else if (mode === "last-slot") {

        const passengers =
            await authenticateAccounts(emails.slice(19, 21));

        const results = await runConcurrent(passengers);

        verifyResults(
            results,
            1,
            1,
            "NO_AVAILABLE_SLOTS"
        );

    } else if (mode === "duplicate") {

        const passenger =
            await authenticatePassenger(emails[0]);

        const results = await runConcurrent([
            passenger,
            passenger
        ]);

        verifyResults(
            results,
            1,
            1,
            "DUPLICATE_RESERVATION"
        );

    } else if (mode === "maximum") {

        const passengers =
            await authenticateAccounts(emails);

        const results = await runConcurrent(passengers);

        verifyResults(
            results,
            20,
            1,
            "NO_AVAILABLE_SLOTS"
        );

    } else {

        throw new Error("Unknown testing mode.");
    }
}

main()
    .catch(error => {

        console.error("Execution failed:", error.message);

        process.exitCode = 1;
    })
    .finally(closeSessions);
