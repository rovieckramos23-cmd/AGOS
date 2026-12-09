const { createClient } = require("@supabase/supabase-js");
const { deflateSync } = require("node:zlib");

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
// PNG GENERATION UTILITIES
// ==========================================

function crc32(buffer) {

    let crc = 0xffffffff;

    for (const byte of buffer) {

        crc ^= byte;

        for (let i = 0; i < 8; i++) {

            crc = (crc >>> 1) ^
                ((crc & 1) ? 0xedb88320 : 0);
        }
    }

    return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {

    const typeBuffer = Buffer.from(type);
    const length = Buffer.alloc(4);
    const checksum = Buffer.alloc(4);

    length.writeUInt32BE(data.length);

    checksum.writeUInt32BE(
        crc32(Buffer.concat([typeBuffer, data]))
    );

    return Buffer.concat([
        length,
        typeBuffer,
        data,
        checksum
    ]);
}

// ==========================================
// GENERATE SYNTHETIC TEST PNG
// ==========================================

function generateTestSignature() {

    const width = 300;
    const height = 100;

    const header = Buffer.alloc(13);

    header.writeUInt32BE(width, 0);
    header.writeUInt32BE(height, 4);

    header[8] = 8;
    header[9] = 2;

    const rowSize = width * 3 + 1;

    const pixels = Buffer.alloc(
        rowSize * height,
        255
    );

    for (let y = 0; y < height; y++) {

        pixels[y * rowSize] = 0;

        for (let x = 0; x < width; x++) {

            // Draw a fictional zigzag test mark.
            const lineY =
                50 + Math.sin(x / 12) * 20;

            if (
                x > 25 &&
                x < 275 &&
                Math.abs(y - lineY) < 2
            ) {

                const offset =
                    y * rowSize + 1 + x * 3;

                pixels[offset] = 0;
                pixels[offset + 1] = 0;
                pixels[offset + 2] = 0;
            }
        }
    }

    return Buffer.concat([

        Buffer.from([
            137, 80, 78, 71,
            13, 10, 26, 10
        ]),

        pngChunk("IHDR", header),

        pngChunk(
            "IDAT",
            deflateSync(pixels)
        ),

        pngChunk(
            "IEND",
            Buffer.alloc(0)
        )
    ]);
}

// ==========================================
// SIGNATURE UPLOAD
// ==========================================

async function uploadTestSignatures() {

    console.log("=================================");
    console.log("AGOS DEV - Test Signature Upload");
    console.log("=================================");

    const { data, error } =
        await supabase.auth.admin.listUsers({
            page: 1,
            perPage: 100
        });

    if (error) {
        throw new Error(error.message);
    }

    // Verify expected DEV passenger.

    const expectedPassenger = data.users.find(
        user =>
            user.id ===
                "4e760f67-0d22-4c3a-b711-101d5022590c" &&
            user.email === "passenger@agos.example"
    );

    if (!expectedPassenger) {
        throw new Error(
            "Expected DEV passenger not found."
        );
    }

    // Select only the 19 synthetic accounts.

    const testPassengers = data.users.filter(
        user =>
            /^capacity-test-(0[1-9]|1[0-9])@agos\.example$/
                .test(user.email || "")
    );

    if (testPassengers.length !== 19) {

        throw new Error(
            "Expected 19 synthetic accounts. Found: " +
            testPassengers.length
        );
    }

    console.log("DEV project verification passed.");
    console.log("Synthetic passengers found: 19");

    const signature = generateTestSignature();

    let uploaded = 0;
    let skipped = 0;
    let failed = 0;

    for (const passenger of testPassengers) {

        const signaturePath =
            `${passenger.id}/signature.png`;

        const { data: files, error: listError } =
            await supabase.storage
                .from("signatures")
                .list(passenger.id);

        if (listError) {

            console.error(
                `[FAILED] ${passenger.email}: ` +
                listError.message
            );

            failed++;
            continue;
        }

        const existingSignature = files.some(
            file => file.name === "signature.png"
        );

        if (existingSignature) {

            console.log(
                `[SKIPPED] ${passenger.email}`
            );

            skipped++;
            continue;
        }

        const { error: uploadError } =
            await supabase.storage
                .from("signatures")
                .upload(signaturePath, signature, {
                    contentType: "image/png",
                    upsert: false
                });

        if (uploadError) {

            console.error(
                `[FAILED] ${passenger.email}: ` +
                uploadError.message
            );

            failed++;

        } else {

            console.log(
                `[UPLOADED] ${passenger.email}`
            );

            uploaded++;
        }
    }

    // ======================================
    // UPLOAD SUMMARY
    // ======================================

    console.log("");
    console.log("=================================");
    console.log("SIGNATURE UPLOAD SUMMARY");
    console.log("=================================");
    console.log(`Uploaded : ${uploaded}`);
    console.log(`Skipped  : ${skipped}`);
    console.log(`Failed   : ${failed}`);
    console.log(`Total    : ${uploaded + skipped + failed}`);
    console.log("=================================");

    if (failed > 0) {
        process.exitCode = 1;
    }
}

uploadTestSignatures().catch(error => {

    console.error("FATAL ERROR:", error.message);

    process.exitCode = 1;
});