
const { createClient } = require("@supabase/supabase-js");

// ==========================================
// 1. DEVELOPMENT ENVIRONMENT CONFIGURATION
// ==========================================

const EXPECTED_DEV_URL =
    "https://frfjevbfoaopuwiupqfv.supabase.co";

const DEV_URL =
    process.env.AGOS_DEV_URL?.trim();

const DEV_SECRET_KEY =
    process.env.AGOS_DEV_SECRET_KEY?.trim();

const TEST_PASSWORD =
    process.env.AGOS_DEV_TEST_PASSENGER_PASSWORD;

const SENTINEL_USER_ID =
    "4e760f67-0d22-4c3a-b711-101d5022590c";

const ADDITIONAL_USER_ID =
    "99c0467f-8099-40f3-bd2e-a84e75c71b83";

// ==========================================
// 2. SAFETY VALIDATION
// ==========================================

if (DEV_URL !== EXPECTED_DEV_URL) {
    throw new Error(
        "Invalid environment. Only AGOS DEV is allowed."
    );
}

if (!DEV_SECRET_KEY?.startsWith("sb_secret_")) {
    throw new Error(
        "A valid DEV secret key is required."
    );
}

if (
    !TEST_PASSWORD ||
    TEST_PASSWORD.length < 12 ||
    !/[A-Z]/.test(TEST_PASSWORD) ||
    !/[a-z]/.test(TEST_PASSWORD) ||
    !/[0-9]/.test(TEST_PASSWORD) ||
    !/[^A-Za-z0-9]/.test(TEST_PASSWORD)
) {
    throw new Error(
        "Use a password with at least 12 characters, " +
        "uppercase, lowercase, number and symbol."
    );
}

const supabase = createClient(
    DEV_URL,
    DEV_SECRET_KEY,
    {
        auth: {
            autoRefreshToken: false,
            persistSession: false,
            detectSessionInUrl: false
        }
    }
);

// ==========================================
// 3. EXACT TEST ACCOUNT ALLOWLIST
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

// ==========================================
// 4. RETRIEVE ALL AUTHENTICATION USERS
// ==========================================

async function getAllUsers() {

    const users = [];

    let page = 1;

    while (true) {

        const { data, error } =
            await supabase.auth.admin.listUsers({
                page,
                perPage: 100
            });

        if (error) {
            throw new Error(
                "Unable to retrieve DEV users."
            );
        }

        users.push(...data.users);

        if (data.users.length < 100) {
            break;
        }

        page++;
    }

    return users;
}

// ==========================================
// 5. VERIFY TARGET ACCOUNTS
// ==========================================

async function verifyAccounts() {

    const users = await getAllUsers();

    const sentinel = users.find(
        user =>
            user.id === SENTINEL_USER_ID &&
            user.email === "passenger@agos.example"
    );

    if (!sentinel) {
        throw new Error(
            "DEV sentinel account verification failed."
        );
    }

    const additionalPassenger = users.find(
        user =>
            user.id === ADDITIONAL_USER_ID &&
            user.email ===
                "capacity-test-20@agos.example"
    );

    if (!additionalPassenger) {
        throw new Error(
            "Additional passenger verification failed."
        );
    }

    const targets = [];

    for (const email of expectedEmails) {

        const matches = users.filter(
            user => user.email === email
        );

        if (matches.length !== 1) {
            throw new Error(
                `Account verification failed: ${email}`
            );
        }

        const user = matches[0];

        if (!user.email_confirmed_at) {
            throw new Error(
                `Email is not confirmed: ${email}`
            );
        }

        targets.push(user);
    }

    if (
        targets.length !== 21 ||
        new Set(targets.map(user => user.id)).size !== 21
    ) {
        throw new Error(
            "Expected exactly 21 unique test accounts."
        );
    }

    return targets;
}

// ==========================================
// 6. RESET SYNTHETIC PASSENGER PASSWORDS
// ==========================================

async function resetPasswords(targets) {

    let successful = 0;
    let failed = 0;

    const results = [];

    for (const user of targets) {

        const { data, error } =
            await supabase.auth.admin.updateUserById(
                user.id,
                {
                    password: TEST_PASSWORD
                }
            );

        const passed =
            !error &&
            data?.user?.id === user.id &&
            data?.user?.email === user.email;

        if (passed) {

            successful++;

            console.log(
                `[SUCCESS] ${user.email}`
            );

        } else {

            failed++;

            console.log(
                `[FAILED] ${user.email}`
            );
        }

        results.push({
            email: user.email,
            password_reset: passed
        });
    }

    console.table(results);

    return {
        successful,
        failed
    };
}

// ==========================================
// 7. MAIN EXECUTION
// ==========================================

async function main() {

    console.log(
        "\n=========================================="
    );

    console.log(
        "AGOS DEV - Concurrent Passenger Password Reset"
    );

    console.log(
        "==========================================\n"
    );

    const targets = await verifyAccounts();

    console.log("DEV environment verified: true");

    console.log(
        `Verified test accounts: ${targets.length}`
    );

    // Require explicit confirmation before mutation.

    if (process.argv[2] !== "--apply") {

        console.log("\nVerification-only mode.");

        console.table(
            targets.map(user => ({
                email: user.email,
                email_confirmed:
                    Boolean(user.email_confirmed_at)
            }))
        );

        console.log(
            "No passwords were changed."
        );

        console.log(
            "Run again with --apply to reset passwords."
        );

        return;
    }

    const result = await resetPasswords(targets);

    const passed =
        result.successful === 21 &&
        result.failed === 0;

    console.log("\n========== FINAL RESULTS ==========");

    console.log("Expected accounts: 21");

    console.log(
        `Successful password resets: ${result.successful}`
    );

    console.log(
        `Failed password resets: ${result.failed}`
    );

        console.log(
        `concurrent_password_reset_passed: ${passed}`
    );

    if (!passed) {
        process.exitCode = 1;
    }
}

main().catch(error => {
    console.error(
        "Execution failed:",
        error.message
    );

    process.exitCode = 1;
});