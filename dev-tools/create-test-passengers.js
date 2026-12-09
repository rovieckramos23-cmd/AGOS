const { createClient } = require("@supabase/supabase-js");
const { randomBytes } = require("node:crypto");

// ==========================================
// AGOS DEV CONFIGURATION
// ==========================================

const EXPECTED_DEV_URL =
    "https://frfjevbfoaopuwiupqfv.supabase.co";

const SUPABASE_URL = process.env.AGOS_DEV_URL;
const SUPABASE_SECRET_KEY =
    process.env.AGOS_DEV_SECRET_KEY;

// ==========================================
// DEVELOPMENT SAFETY CHECKS
// ==========================================

if (SUPABASE_URL !== EXPECTED_DEV_URL) {
    console.error("ERROR: Incorrect DEV project URL.");
    process.exit(1);
}

if (
    !SUPABASE_SECRET_KEY ||
    !SUPABASE_SECRET_KEY.startsWith("sb_secret_")
) {
    console.error("ERROR: Invalid DEV secret key.");
    process.exit(1);
}

const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_SECRET_KEY,
    {
        auth: {
            autoRefreshToken: false,
            persistSession: false,
            detectSessionInUrl: false
        }
    }
);

// ==========================================
// ACCOUNT GENERATION
// ==========================================

async function createTestPassengers() {

    console.log("=================================");
    console.log("AGOS DEV - Capacity Test Accounts");
    console.log("=================================");

    // Verify administrative API access.

    const { data, error } =
        await supabase.auth.admin.listUsers({
            page: 1,
            perPage: 100
        });

    if (error) {
        throw new Error(
            "DEV authentication failed: " + error.message
        );
    }

    // Verify the expected existing DEV passenger.

    const expectedPassenger = data.users.find(
        user =>
            user.id ===
                "4e760f67-0d22-4c3a-b711-101d5022590c" &&
            user.email === "passenger@agos.example"
    );

    if (!expectedPassenger) {
        throw new Error(
            "Expected DEV passenger not found. Aborting."
        );
    }

    console.log("DEV project verification passed.");
    console.log("");

    let created = 0;
    let skipped = 0;
    let failed = 0;

    for (let i = 1; i <= 19; i++) {

        const number = String(i).padStart(2, "0");

        const email =
            `capacity-test-${number}@agos.example`;

        const fullName =
            `DEV Capacity Passenger ${number}`;

        const mobileNumber =
            "09" + String(i).padStart(9, "0");

        const password =
            randomBytes(24).toString("hex") + "Aa1!";

        const existingUser = data.users.find(
            user => user.email === email
        );

        if (existingUser) {
            console.log(`[SKIPPED] ${email}`);
            skipped++;
            continue;
        }

        const { error: createError } =
            await supabase.auth.admin.createUser({
                email: email,
                password: password,
                email_confirm: true,

                user_metadata: {
                    full_name: fullName,
                    mobile_number: mobileNumber
                }
            });

        if (createError) {

            console.error(
                `[FAILED] ${email}: ${createError.message}`
            );

            failed++;

        } else {

            console.log(`[CREATED] ${email}`);
            created++;

        }
    }

    // ======================================
    // GENERATION SUMMARY
    // ======================================

    console.log("");
    console.log("=================================");
    console.log("ACCOUNT GENERATION SUMMARY");
    console.log("=================================");
    console.log(`Created : ${created}`);
    console.log(`Skipped : ${skipped}`);
    console.log(`Failed  : ${failed}`);
    console.log(`Total   : ${created + skipped + failed}`);
    console.log("=================================");

    if (failed > 0) {
        process.exitCode = 1;
    }
}

createTestPassengers().catch(error => {
    console.error("FATAL ERROR:", error.message);
    process.exitCode = 1;
});