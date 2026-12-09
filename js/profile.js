
// ========================================
// AGOS PASSENGER PROFILE FUNCTIONALITY
// ========================================

const canvas =
    document.getElementById("signaturePad");

const ctx = canvas.getContext("2d");

const clearButton =
    document.getElementById("clearSignature");

const signaturePlaceholder =
    document.getElementById("signaturePlaceholder");

const profileForm =
    document.getElementById("profileForm");

const profileMessage =
    document.getElementById("profileMessage");

const submitButton =
    profileForm.querySelector('button[type="submit"]');


// ========================================
// APPLICATION STATE
// ========================================

let currentUser = null;

let isSaving = false;
let isProfileReady = false;

let isDrawing = false;
let hasSignature = false;
let activePointer = null;

let strokes = [];
let currentStroke = null;


// ========================================
// VERIFY PASSENGER SESSION
// ========================================

async function initializeProfile() {

    submitButton.disabled = true;

    try {

        const { data, error } =
            await supabaseClient.auth.getUser();

        if (error || !data.user) {

            showProfileMessage(
                "Please log in or verify your email before completing your profile.",
                "error"
            );

            return;

        }

        currentUser = data.user;


        // CHECK PASSENGER ACCOUNT ROLE

        const { data: roleData, error: roleError } =
            await supabaseClient

                .from("user_roles")

                .select("role")

                .eq("user_id", currentUser.id)

                .single();

        if (roleError) {
            throw roleError;
        }

        if (roleData.role !== "passenger") {

            showProfileMessage(
                "This page is only available to passenger accounts.",
                "error"
            );

            return;

        }


        // CHECK EXISTING PASSENGER PROFILE

        const { data: profile, error: profileError } =
            await supabaseClient

                .from("profiles")

                .select(
                    "address, profession, gender, profile_completed"
                )

                .eq("id", currentUser.id)

                .single();

        if (profileError) {
            throw profileError;
        }


        // LOAD EXISTING INFORMATION

        document.getElementById("address").value =
            profile.address || "";

        document.getElementById("profession").value =
            profile.profession || "";

        document.getElementById("gender").value =
            profile.gender || "";


        // CHECK PROFILE COMPLETION

        
if (profile.profile_completed) {

    isProfileReady = false;

    lockProfileForm();

    window.location.replace(
        "Passenger/dashboard.html"
    );

    return;

}



        // ENABLE PROFILE SUBMISSION

        isProfileReady = true;

        submitButton.disabled = false;


    } catch (error) {

        console.error(
            "Profile initialization failed:",
            error.code || error.name
        );

        showProfileMessage(
            "Unable to load your passenger account. Please refresh the page.",
            "error"
        );

    }

}


// ========================================
// CONFIGURE SIGNATURE CANVAS
// ========================================

function resizeCanvas() {

    const rect = canvas.getBoundingClientRect();

    if (!rect.width || !rect.height) {
        return;
    }

    const ratio = window.devicePixelRatio || 1;

    canvas.width =
        Math.round(rect.width * ratio);

    canvas.height =
        Math.round(rect.height * ratio);

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    ctx.strokeStyle = "#0B395F";
    ctx.fillStyle = "#0B395F";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    redrawSignature();

}


// ========================================
// PRESERVE SIGNATURE WHEN RESIZING
// ========================================

function redrawSignature() {

    const rect = canvas.getBoundingClientRect();

    ctx.clearRect(0, 0, rect.width, rect.height);

    strokes.forEach(function (stroke) {

        if (stroke.length === 0) {
            return;
        }

        if (stroke.length === 1) {

            ctx.beginPath();

            ctx.arc(
                stroke[0].x * rect.width,
                stroke[0].y * rect.height,
                1.1,
                0,
                Math.PI * 2
            );

            ctx.fill();

            return;

        }

        ctx.beginPath();

        ctx.moveTo(
            stroke[0].x * rect.width,
            stroke[0].y * rect.height
        );

        stroke.slice(1).forEach(function (point) {

            ctx.lineTo(
                point.x * rect.width,
                point.y * rect.height
            );

        });

        ctx.stroke();

    });

}


// ========================================
// GET POINTER POSITION
// ========================================

function getPosition(event) {

    const rect = canvas.getBoundingClientRect();

    return {

        x: Math.max(
            0,
            Math.min(
                1,
                (event.clientX - rect.left) / rect.width
            )
        ),

        y: Math.max(
            0,
            Math.min(
                1,
                (event.clientY - rect.top) / rect.height
            )
        )

    };

}


// ========================================
// START DRAWING
// ========================================

canvas.addEventListener("pointerdown", function (event) {

    if (
        !isProfileReady ||
        isSaving ||
        activePointer !== null ||
        event.button !== 0
    ) {
        return;
    }

    event.preventDefault();

    isDrawing = true;

    activePointer = event.pointerId;

    canvas.setPointerCapture(event.pointerId);

    currentStroke = [getPosition(event)];

    strokes.push(currentStroke);

});


// ========================================
// DRAW SIGNATURE
// ========================================

canvas.addEventListener("pointermove", function (event) {

    if (
        !isDrawing ||
        isSaving ||
        event.pointerId !== activePointer
    ) {
        return;
    }

    event.preventDefault();

    const point = getPosition(event);

    const previous =
        currentStroke[currentStroke.length - 1];

    const rect = canvas.getBoundingClientRect();

    const distance = Math.hypot(

        (point.x - previous.x) * rect.width,

        (point.y - previous.y) * rect.height

    );

    if (distance < 1) {
        return;
    }

    currentStroke.push(point);

    hasSignature = true;

    signaturePlaceholder.style.display = "none";

    redrawSignature();

});


// ========================================
// STOP DRAWING
// ========================================

function stopDrawing(event) {

    if (event.pointerId !== activePointer) {
        return;
    }

    if (currentStroke && currentStroke.length < 2) {

        strokes.pop();

        redrawSignature();

    }

    isDrawing = false;

    currentStroke = null;

    activePointer = null;

    if (canvas.hasPointerCapture(event.pointerId)) {

        canvas.releasePointerCapture(event.pointerId);

    }

}

canvas.addEventListener("pointerup", stopDrawing);

canvas.addEventListener("pointercancel", stopDrawing);

canvas.addEventListener("lostpointercapture", stopDrawing);


// ========================================
// CLEAR SIGNATURE
// ========================================

clearButton.addEventListener("click", function () {

    if (isSaving || !isProfileReady) {
        return;
    }

    const previousPointer = activePointer;

    strokes = [];

    currentStroke = null;

    isDrawing = false;

    hasSignature = false;

    activePointer = null;

    if (
        previousPointer !== null &&
        canvas.hasPointerCapture(previousPointer)
    ) {

        canvas.releasePointerCapture(previousPointer);

    }

    redrawSignature();

    signaturePlaceholder.style.display = "block";

    profileMessage.textContent = "";

    profileMessage.className = "";

});


// ========================================
// RESPONSIVE SIGNATURE CANVAS
// ========================================

resizeCanvas();

const signatureResizeObserver =
    new ResizeObserver(resizeCanvas);

signatureResizeObserver.observe(canvas);


// ========================================
// CONVERT SIGNATURE TO PNG
// ========================================

function getSignatureBlob() {

    return new Promise(function (resolve, reject) {

        const exportCanvas =
            document.createElement("canvas");

        const scale = Math.min(
            1,
            1000 / Math.max(canvas.width, canvas.height)
        );

        exportCanvas.width =
            Math.max(1, Math.round(canvas.width * scale));

        exportCanvas.height =
            Math.max(1, Math.round(canvas.height * scale));

        const exportCtx =
            exportCanvas.getContext("2d");


        // WHITE BACKGROUND FOR PASSENGER MANIFEST

        exportCtx.fillStyle = "#FFFFFF";

        exportCtx.fillRect(
            0,
            0,
            exportCanvas.width,
            exportCanvas.height
        );


        // COPY SIGNATURE

        exportCtx.drawImage(
            canvas,
            0,
            0,
            exportCanvas.width,
            exportCanvas.height
        );


        // CONVERT TO PNG FILE

        exportCanvas.toBlob(function (blob) {

            if (!blob) {

                reject(
                    new Error("Unable to generate signature.")
                );

                return;

            }

            resolve(blob);

        }, "image/png");

    });

}


// ========================================
// PROFILE FORM SUBMISSION
// ========================================

profileForm.addEventListener(
    "submit",
    async function (event) {

        event.preventDefault();

        if (isSaving || !isProfileReady) {
            return;
        }

        const address =
            document.getElementById("address")
            .value.trim();

        const profession =
            document.getElementById("profession")
            .value.trim();

        const gender =
            document.getElementById("gender").value;


        profileMessage.textContent = "";

        profileMessage.className = "";


        // CHECK AUTHENTICATED USER

        if (!currentUser) {

            showProfileMessage(
                "Your session is unavailable. Please verify your account.",
                "error"
            );

            return;

        }


        // CHECK REQUIRED FIELDS

        if (!address || !profession || !gender) {

            showProfileMessage(
                "Please complete all required fields.",
                "error"
            );

            return;

        }


        // CHECK FIELD LENGTHS

        if (
            address.length > 300 ||
            profession.length > 100
        ) {

            showProfileMessage(
                "Please check the length of your information.",
                "error"
            );

            return;

        }


        // CHECK SIGNATURE

        if (!hasSignature || isDrawing) {

            showProfileMessage(
                "Please complete your electronic signature.",
                "error"
            );

            return;

        }


        // ====================================
        // START LOADING STATE
        // ====================================

        isSaving = true;

        lockProfileForm();

        submitButton.innerHTML = `

            <i data-lucide="loader-circle"
               class="profile-loading-spinner"></i>

            Saving Profile...

        `;

        if (window.lucide) {
            lucide.createIcons();
        }


        try {

            // =================================
            // 1. VERIFY CURRENT SESSION
            // =================================

            const { data: authData, error: authError } =
                await supabaseClient.auth.getUser();

            if (
                authError ||
                !authData.user ||
                authData.user.id !== currentUser.id
            ) {

                throw new Error(
                    "Your session has expired."
                );

            }


            // =================================
            // 2. GENERATE SIGNATURE FILE
            // =================================

            const signatureBlob =
                await getSignatureBlob();

            if (signatureBlob.size > 1024 * 1024) {

                throw new Error(
                    "The signature file exceeds 1 MB."
                );

            }


            // =================================
            // 3. GENERATE STORAGE PATH
            // =================================

            const signaturePath =
                currentUser.id + "/signature-" + crypto.randomUUID() + ".png";


            // =================================
            // 4. UPLOAD ELECTRONIC SIGNATURE
            // =================================

            const { error: uploadError } =
                await supabaseClient.storage

                    .from("signatures")

                    .upload(

                        signaturePath,

                        signatureBlob,

                        {

                            contentType: "image/png",

                            upsert: false

                        }

                    );

            if (uploadError) {
                throw uploadError;
            }


            // =================================
            // 5. SAVE PASSENGER INFORMATION
            // =================================

            const { data, error: profileError } =
                await supabaseClient.rpc(

                    "complete_passenger_profile",

                    {

                        p_address: address,

                        p_profession: profession,

                        p_gender: gender,

                        p_signature_path: signaturePath

                    }

                );

            if (profileError) {
                throw profileError;
            }

            if (data !== true) {

                throw new Error(
                    "Profile completion could not be confirmed."
                );

            }


            
// =================================
// 6. PROFILE COMPLETED SUCCESSFULLY
// =================================

isProfileReady = false;

showProfileMessage(
    "Profile completed successfully! Redirecting to your dashboard...",
    "success"
);

submitButton.innerHTML = `
    <i data-lucide="check-circle"></i>
    Profile Completed
`;

if (window.lucide) {
    lucide.createIcons();
}

// REDIRECT TO PASSENGER DASHBOARD

window.location.replace(
    "Passenger/dashboard.html"
);

return;


        } catch (error) {

            console.error(
                "Profile completion failed:",
                error.code || error.name
            );

            showProfileMessage(
                getProfileError(error),
                "error"
            );


        } finally {

            isSaving = false;

            if (isProfileReady) {

                unlockProfileForm();

                submitButton.innerHTML = `

                    Complete Profile

                    <i data-lucide="arrow-right"></i>

                `;

                if (window.lucide) {
                    lucide.createIcons();
                }

            }

        }

    }

);


// ========================================
// LOCK PROFILE FORM
// ========================================

function lockProfileForm() {

    profileForm.querySelectorAll(
        "input, textarea, select, button"
    ).forEach(function (element) {

        element.disabled = true;

    });

    canvas.style.pointerEvents = "none";

}


// ========================================
// UNLOCK PROFILE FORM
// ========================================

function unlockProfileForm() {

    profileForm.querySelectorAll(
        "input, textarea, select, button"
    ).forEach(function (element) {

        element.disabled = false;

    });

    canvas.style.pointerEvents = "auto";

}


// ========================================
// ERROR HANDLING
// ========================================

function getProfileError(error) {

    const message =
        String(error.message || "").toLowerCase();

    if (
        message.includes("session") ||
        message.includes("authentication") ||
        message.includes("jwt")
    ) {

        return "Your session has expired. Please log in again.";

    }

    if (
        message.includes("row-level security") ||
        message.includes("permission denied") ||
        message.includes("unauthorized")
    ) {

        return "Unable to save your profile because of an access permission error.";

    }

    if (
        message.includes("1 mb") ||
        message.includes("too large") ||
        message.includes("maximum allowed size")
    ) {

        return "Your signature file is too large. Please clear it and sign again.";

    }

    if (
        message.includes("signature not found")
    ) {

        return "Your electronic signature could not be verified. Please try again.";

    }

    if (
        message.includes("registration information")
    ) {

        return "Your account is missing required registration information.";

    }

    if (
        message.includes("failed to fetch") ||
        message.includes("network")
    ) {

        return "Connection failed. Please check your internet connection.";

    }

    return "Unable to complete your profile. Please try again.";

}


// ========================================
// DISPLAY VALIDATION MESSAGE
// ========================================

function showProfileMessage(message, type) {

    profileMessage.textContent = message;

    profileMessage.className = type;

}


// ========================================
// INITIALIZE PASSENGER PROFILE
// ========================================

initializeProfile();
