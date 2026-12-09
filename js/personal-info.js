// ========================================
// AGOS PERSONAL INFORMATION
// ========================================

document.addEventListener("DOMContentLoaded", function () {

    "use strict";

    // ========================================
    // 1. ELEMENT REFERENCES
    // ========================================

    const $ = (id) => document.getElementById(id);

    const loadingState = $("loadingState");
    const errorState = $("errorState");
    const errorMessage = $("errorMessage");
    const profileContent = $("profileContent");

    const profileInitials = $("profileInitials");
    const profileName = $("profileName");

    const form = $("personalInfoForm");

    const fullName = $("fullName");
    const email = $("email");
    const mobileNumber = $("mobileNumber");
    const address = $("address");
    const profession = $("profession");
    const gender = $("gender");

    const editButton = $("editButton");
    const formActions = $("formActions");
    const saveButton = $("saveButton");
    const saveButtonText = $("saveButtonText");
    const cancelEditButton = $("cancelEditButton");

    const signatureImage = $("signatureImage");
    const signatureLoading = $("signatureLoading");
    const signatureUnavailable = $("signatureUnavailable");

    const replaceSignatureButton =
        $("replaceSignatureButton");

    const signatureModal = $("signatureModal");
    const discardModal = $("discardModal");

    const canvas = $("signatureCanvas");
    const ctx = canvas.getContext("2d");

    const signaturePlaceholder =
        $("signaturePlaceholder");

    const signatureConsent = $("signatureConsent");
    const signatureError = $("signatureError");

    const saveSignatureButton =
        $("saveSignatureButton");

    const saveSignatureButtonText =
        $("saveSignatureButtonText");

    const toast = $("toast");

    const editableFields = [
        fullName,
        mobileNumber,
        address,
        profession,
        gender
    ];


    // ========================================
    // 2. APPLICATION STATE
    // ========================================

    let currentUser = null;
    let currentProfile = null;

    let isEditing = false;
    let isSaving = false;
    let isLoading = false;

    let isDrawing = false;
    let hasSignature = false;

    let activePointerId = null;

    let signatureObjectUrl = null;
    let signatureRequestId = 0;

    let pendingSignaturePath = null;

    let toastTimeout = null;


    // ========================================
    // 3. RESPONSE MESSAGES
    // ========================================

    const responseMessages = {

        AUTHENTICATION_REQUIRED:
            "Please log in to continue.",

        UNAUTHORIZED_ROLE:
            "This page is available to passengers only.",

        PROFILE_NOT_FOUND:
            "Your passenger profile could not be found.",

        PROFILE_INCOMPLETE:
            "Please complete your passenger profile first.",

        INVALID_FULL_NAME:
            "Please enter a valid full name.",

        INVALID_MOBILE_NUMBER:
            "Enter a valid 11-digit Philippine mobile number.",

        INVALID_ADDRESS:
            "Please enter a valid address.",

        INVALID_PROFESSION:
            "Please enter a valid profession.",

        INVALID_GENDER:
            "Please select a valid gender.",

        INVALID_SIGNATURE_PATH:
            "The electronic signature is invalid.",

        SIGNATURE_NOT_FOUND:
            "The uploaded electronic signature could not be found."

    };


    // ========================================
    // 4. INITIALIZE ICONS
    // ========================================

    function initializeIcons() {

        if (window.lucide) {

            window.lucide.createIcons();

        }

    }


    // ========================================
    // 5. TOAST NOTIFICATIONS
    // ========================================

    function showToast(type, title, message) {

        clearTimeout(toastTimeout);

        toast.classList.remove("success", "error");

        toast.classList.add(type);

        $("toastTitle").textContent = title;
        $("toastMessage").textContent = message;

        const icon = document.createElement("i");

        icon.setAttribute(
            "data-lucide",
            type === "success"
                ? "check-circle"
                : "alert-circle"
        );

        $("toastIcon").replaceChildren(icon);

        toast.hidden = false;

        initializeIcons();

        toastTimeout = setTimeout(function () {

            toast.hidden = true;

        }, 5000);

    }

    $("closeToastButton").addEventListener(
        "click",
        function () {

            clearTimeout(toastTimeout);

            toast.hidden = true;

        }
    );


    // ========================================
    // 6. PROFILE INITIALS
    // ========================================

    function getInitials(name) {

        const words = String(name || "")
            .trim()
            .split(/\s+/)
            .filter(Boolean);

        if (words.length === 0) {

            return "P";

        }

        if (words.length === 1) {

            return Array.from(words[0])
                .slice(0, 2)
                .join("")
                .toUpperCase();

        }

        return (
            Array.from(words[0])[0] +
            Array.from(words[words.length - 1])[0]
        ).toUpperCase();

    }


    // ========================================
    // 7. DISPLAY PROFILE INFORMATION
    // ========================================

    function renderProfile() {

        if (!currentProfile) {

            return;

        }

        profileName.textContent =
            currentProfile.full_name || "Passenger";

        profileInitials.textContent =
            getInitials(currentProfile.full_name);

        fullName.value =
            currentProfile.full_name || "";

        email.value =
            currentProfile.email || "";

        mobileNumber.value =
            currentProfile.mobile_number || "";

        address.value =
            currentProfile.address || "";

        profession.value =
            currentProfile.profession || "";

        gender.value =
            currentProfile.gender || "";

    }


    // ========================================
    // 8. RETRIEVE PERSONAL INFORMATION
    // ========================================

    async function loadPersonalInformation() {

        if (isLoading || isSaving) {

            return;

        }

        isLoading = true;

        loadingState.hidden = false;
        errorState.hidden = true;
        profileContent.hidden = true;

        try {

            if (typeof supabaseClient === "undefined") {

                throw new Error(
                    "Supabase client unavailable."
                );

            }

            const {
                data: userData,
                error: userError
            } = await supabaseClient.auth.getUser();

            if (userError || !userData?.user) {

                redirectAgosPage("login.html");

                return;

            }

            currentUser = userData.user;

            const {
                data,
                error
            } = await supabaseClient.rpc(
                "get_passenger_personal_information"
            );

            if (error) {

                throw error;

            }

            if (!data?.success) {

                throw new Error(
                    responseMessages[data?.response_code] ||
                    "Unable to retrieve your information."
                );

            }

            if (!data.profile) {

                throw new Error(
                    "Passenger information unavailable."
                );

            }

            currentProfile = data.profile;

            renderProfile();

            setEditMode(false);

            loadingState.hidden = true;
            profileContent.hidden = false;

            await loadSignature();

        } catch (error) {

            console.error(
                "AGOS profile retrieval failed:",
                error.code || error.name
            );

            loadingState.hidden = true;
            profileContent.hidden = true;
            errorState.hidden = false;

            errorMessage.textContent =
                "Unable to retrieve your personal information. Please try again.";

        } finally {

            isLoading = false;

        }

    }


    // ========================================
    // 9. RETRIEVE ELECTRONIC SIGNATURE
    // ========================================

    async function loadSignature() {

        const requestId = ++signatureRequestId;

        signatureLoading.hidden = false;
        signatureImage.hidden = true;
        signatureUnavailable.hidden = true;

        signatureImage.removeAttribute("src");

        if (signatureObjectUrl) {

            URL.revokeObjectURL(signatureObjectUrl);

            signatureObjectUrl = null;

        }

        try {

            const signaturePath =
                currentProfile?.signature_path;

            if (!signaturePath || !currentUser) {

                throw new Error(
                    "Signature unavailable."
                );

            }

            if (
                !signaturePath.startsWith(
                    currentUser.id + "/"
                )
            ) {

                throw new Error(
                    "Invalid signature ownership."
                );

            }

            const {
                data,
                error
            } = await supabaseClient.storage

                .from("signatures")

                .download(signaturePath);

            if (error) {

                throw error;

            }

            if (
                !data ||
                data.size === 0 ||
                data.size > 1048576 ||
                data.type !== "image/png"
            ) {

                throw new Error(
                    "Invalid signature file."
                );

            }

            // Verify that the image can be decoded.

            const objectUrl =
                URL.createObjectURL(data);

            const image = new Image();

            image.src = objectUrl;

            try {

                await image.decode();

            } catch (error) {

                URL.revokeObjectURL(objectUrl);

                throw error;

            }

            if (requestId !== signatureRequestId) {

                URL.revokeObjectURL(objectUrl);

                return;

            }

            signatureObjectUrl = objectUrl;

            signatureImage.src =
                signatureObjectUrl;

            signatureLoading.hidden = true;
            signatureImage.hidden = false;

        } catch (error) {

            if (requestId !== signatureRequestId) {

                return;

            }

            console.error(
                "AGOS signature retrieval failed:",
                error.code || error.name
            );

            signatureLoading.hidden = true;
            signatureImage.hidden = true;
            signatureUnavailable.hidden = false;

        }

    }


    // ========================================
    // 10. EDIT MODE
    // ========================================

    function setEditMode(enabled) {

        isEditing = enabled;

        editableFields.forEach(function (field) {

            if (field.tagName === "SELECT") {

                field.disabled = !enabled;

            } else {

                field.readOnly = !enabled;

            }

        });

        email.readOnly = true;

        editButton.hidden = enabled;
        formActions.hidden = !enabled;

        replaceSignatureButton.disabled =
            enabled || isSaving;

        if (!enabled) {

            clearFieldErrors();

        }

    }

    editButton.addEventListener("click", function () {

        if (!currentProfile || isSaving) {

            return;

        }

        setEditMode(true);

        fullName.focus();

    });


    // ========================================
    // 11. DETECT UNSAVED CHANGES
    // ========================================

    function hasUnsavedChanges() {

        if (!currentProfile || !isEditing) {

            return false;

        }

        return (

            fullName.value !==
                (currentProfile.full_name || "") ||

            mobileNumber.value !==
                (currentProfile.mobile_number || "") ||

            address.value !==
                (currentProfile.address || "") ||

            profession.value !==
                (currentProfile.profession || "") ||

            gender.value !==
                (currentProfile.gender || "")

        );

    }


    // ========================================
    // 12. CANCEL EDITING
    // ========================================

    function discardChanges() {

        renderProfile();

        setEditMode(false);

        clearFieldErrors();

    }

    cancelEditButton.addEventListener(
        "click",
        function () {

            if (isSaving) {

                return;

            }

            if (hasUnsavedChanges()) {

                discardModal.showModal();

            } else {

                discardChanges();

            }

        }
    );

    $("continueEditingButton").addEventListener(
        "click",
        function () {

            discardModal.close();

        }
    );

    $("discardChangesButton").addEventListener(
        "click",
        function () {

            discardModal.close();

            discardChanges();

        }
    );


    // ========================================
    // 13. FIELD ERROR HANDLING
    // ========================================

    function setFieldError(field, message) {

        const errorElement =
            $(field.id + "Error");

        field.setAttribute(
            "aria-invalid",
            "true"
        );

        if (errorElement) {

            errorElement.textContent = message;

            field.setAttribute(
                "aria-describedby",
                errorElement.id
            );

        }

    }

    function clearFieldError(field) {

        field.removeAttribute("aria-invalid");

        field.removeAttribute("aria-describedby");

        const errorElement =
            $(field.id + "Error");

        if (errorElement) {

            errorElement.textContent = "";

        }

    }

    function clearFieldErrors() {

        editableFields.forEach(clearFieldError);

    }

    editableFields.forEach(function (field) {

        field.addEventListener("input", function () {

            clearFieldError(field);

        });

        field.addEventListener("change", function () {

            clearFieldError(field);

        });

    });


    // ========================================
    // 14. MOBILE NUMBER INPUT
    // ========================================

    mobileNumber.addEventListener(
        "input",
        function () {

            mobileNumber.value =
                mobileNumber.value
                    .replace(/[^0-9]/g, "")
                    .slice(0, 11);

        }
    );


    // ========================================
    // 15. VALIDATE PERSONAL INFORMATION
    // ========================================

    function validatePersonalInformation() {

        clearFieldErrors();

        let valid = true;

        const values = {

            full_name: fullName.value.trim(),

            mobile_number:
                mobileNumber.value.trim(),

            address: address.value.trim(),

            profession: profession.value.trim(),

            gender: gender.value.trim()

        };

        if (
            !values.full_name ||
            Array.from(values.full_name).length > 150
        ) {

            setFieldError(
                fullName,
                "Enter a valid full name."
            );

            valid = false;

        }

        if (
            !/^09[0-9]{9}$/.test(
                values.mobile_number
            )
        ) {

            setFieldError(
                mobileNumber,
                "Enter an 11-digit number starting with 09."
            );

            valid = false;

        }

        if (
            !values.address ||
            Array.from(values.address).length > 300
        ) {

            setFieldError(
                address,
                "Enter a valid address."
            );

            valid = false;

        }

        if (
            !values.profession ||
            Array.from(values.profession).length > 100
        ) {

            setFieldError(
                profession,
                "Enter a valid profession."
            );

            valid = false;

        }

        const allowedGenders = [

            "Male",
            "Female",
            "Other",
            "Prefer not to say"

        ];

        if (
            !allowedGenders.includes(values.gender)
        ) {

            setFieldError(
                gender,
                "Please select your gender."
            );

            valid = false;

        }

        if (!valid) {

            const invalidField =
                form.querySelector(
                    '[aria-invalid="true"]'
                );

            invalidField?.focus();

            return null;

        }

        return values;

    }


    // ========================================
    // 16. SECURE PROFILE UPDATE RPC
    // ========================================

    async function updatePersonalInformation(
        values,
        signaturePath = null
    ) {

        const {
            data,
            error
        } = await supabaseClient.rpc(

            "update_passenger_personal_information",

            {

                p_full_name:
                    values.full_name,

                p_mobile_number:
                    values.mobile_number,

                p_address:
                    values.address,

                p_profession:
                    values.profession,

                p_gender:
                    values.gender,

                p_signature_path:
                    signaturePath

            }

        );

        if (error) {

            throw error;

        }

        if (!data?.success) {

            throw new Error(

                responseMessages[
                    data?.response_code
                ] ||

                "Unable to update your information."

            );

        }

        if (!data.profile) {

            throw new Error(
                "Updated profile unavailable."
            );

        }

        return data.profile;

    }


    // ========================================
    // 17. CONTROL SAVING STATE
    // ========================================

    function setSavingState(saving) {

        isSaving = saving;

        saveButton.disabled = saving;

        cancelEditButton.disabled = saving;

        editButton.disabled = saving;

        replaceSignatureButton.disabled =
            saving || isEditing;

        editableFields.forEach(function (field) {

            if (field.tagName === "SELECT") {

                field.disabled =
                    saving || !isEditing;

            } else {

                field.readOnly =
                    saving || !isEditing;

            }

        });

        saveButtonText.textContent = saving

            ? "Saving..."

            : "Save Changes";

    }


    // ========================================
    // 18. SAVE PERSONAL INFORMATION
    // ========================================

    form.addEventListener(
        "submit",
        async function (event) {

            event.preventDefault();

            if (
                !isEditing ||
                isSaving ||
                !currentProfile
            ) {

                return;

            }

            const values =
                validatePersonalInformation();

            if (!values) {

                return;

            }

            if (!hasUnsavedChanges()) {

                setEditMode(false);

                return;

            }

            setSavingState(true);

            try {

                const updatedProfile =
                    await updatePersonalInformation(
                        values,
                        null
                    );

                currentProfile = {

                    ...currentProfile,

                    ...updatedProfile

                };

                renderProfile();

                setEditMode(false);

                showToast(

                    "success",

                    "Information Updated",

                    "Your personal information has been saved successfully."

                );

            } catch (error) {

                console.error(

                    "AGOS profile update failed:",

                    error.code || error.name

                );

                showToast(

                    "error",

                    "Update Failed",

                    "Unable to save your changes. Please verify your information and try again."

                );

            } finally {

                setSavingState(false);

            }

        }
    );


    // ========================================
    // 19. INITIALIZE SIGNATURE CANVAS
    // ========================================

    function initializeCanvas() {

        ctx.fillStyle = "#FFFFFF";

        ctx.fillRect(
            0,
            0,
            canvas.width,
            canvas.height
        );

        ctx.strokeStyle = "#103956";

        ctx.fillStyle = "#103956";

        ctx.lineWidth = 3;

        ctx.lineCap = "round";

        ctx.lineJoin = "round";

        isDrawing = false;

        activePointerId = null;

        hasSignature = false;

        pendingSignaturePath = null;

        signaturePlaceholder.hidden = false;

        signatureConsent.checked = false;

        signatureError.textContent = "";

        updateSignatureSaveButton();

    }


    // ========================================
    // 20. OPEN SIGNATURE MODAL
    // ========================================

    replaceSignatureButton.addEventListener(
        "click",
        function () {

            if (
                isSaving ||
                isEditing ||
                !currentProfile
            ) {

                return;

            }

            initializeCanvas();

            signatureModal.showModal();

        }
    );


    // ========================================
    // 21. CLOSE SIGNATURE MODAL
    // ========================================

    function closeSignatureModal() {

        if (isSaving) {

            return;

        }

        if (
            hasSignature &&
            !window.confirm(
                "Discard your unsaved signature?"
            )
        ) {

            return;

        }

        signatureModal.close();

        initializeCanvas();

    }

    $("closeSignatureModal").addEventListener(
        "click",
        closeSignatureModal
    );

    $("cancelSignatureButton").addEventListener(
        "click",
        closeSignatureModal
    );

    signatureModal.addEventListener(
        "cancel",
        function (event) {

            event.preventDefault();

            closeSignatureModal();

        }
    );


    // ========================================
    // 22. SIGNATURE CANVAS COORDINATES
    // ========================================

    function getCanvasPosition(event) {

        const rect =
            canvas.getBoundingClientRect();

        return {

            x: (event.clientX - rect.left) *

                (canvas.width / rect.width),

            y: (event.clientY - rect.top) *

                (canvas.height / rect.height)

        };

    }


    // ========================================
    // 23. START DRAWING
    // ========================================

    canvas.addEventListener(
        "pointerdown",
        function (event) {

            if (
                isSaving ||
                isDrawing ||
                !event.isPrimary ||
                event.button !== 0
            ) {

                return;

            }

            event.preventDefault();

            isDrawing = true;

            activePointerId = event.pointerId;

            canvas.setPointerCapture(
                event.pointerId
            );

            pendingSignaturePath = null;

            signatureConsent.checked = false;

            signatureError.textContent = "";

            const position =
                getCanvasPosition(event);

            ctx.beginPath();

            ctx.moveTo(
                position.x,
                position.y
            );

            updateSignatureSaveButton();

        }
    );


    // ========================================
    // 24. DRAW SIGNATURE
    // ========================================

    canvas.addEventListener(
        "pointermove",
        function (event) {

            if (
                !isDrawing ||
                isSaving ||
                event.pointerId !== activePointerId
            ) {

                return;

            }

            event.preventDefault();

            const position =
                getCanvasPosition(event);

            ctx.lineTo(
                position.x,
                position.y
            );

            ctx.stroke();

            hasSignature = true;

            signaturePlaceholder.hidden = true;

            updateSignatureSaveButton();

        }
    );


    // ========================================
    // 25. STOP DRAWING
    // ========================================

    function stopDrawing(event) {

        if (
            event.pointerId !== activePointerId
        ) {

            return;

        }

        isDrawing = false;

        activePointerId = null;

        ctx.closePath();

        if (
            canvas.hasPointerCapture(
                event.pointerId
            )
        ) {

            canvas.releasePointerCapture(
                event.pointerId
            );

        }

        updateSignatureSaveButton();

    }

    canvas.addEventListener(
        "pointerup",
        stopDrawing
    );

    canvas.addEventListener(
        "pointercancel",
        stopDrawing
    );

    canvas.addEventListener(
        "lostpointercapture",
        stopDrawing
    );


    // ========================================
    // 26. CLEAR SIGNATURE
    // ========================================

    $("clearSignatureButton").addEventListener(
        "click",
        function () {

            if (!isSaving) {

                initializeCanvas();

            }

        }
    );


    // ========================================
    // 27. SIGNATURE CONSENT
    // ========================================

    function updateSignatureSaveButton() {

        saveSignatureButton.disabled =

            !hasSignature ||

            !signatureConsent.checked ||

            isDrawing ||

            isSaving;

    }

    signatureConsent.addEventListener(
        "change",
        updateSignatureSaveButton
    );


    // ========================================
    // 28. CONVERT SIGNATURE TO PNG
    // ========================================

    function createSignatureBlob() {

        return new Promise(function (
            resolve,
            reject
        ) {

            canvas.toBlob(

                function (blob) {

                    if (!blob) {

                        reject(
                            new Error(
                                "Unable to create signature."
                            )
                        );

                        return;

                    }

                    if (
                        blob.type !== "image/png" ||
                        blob.size === 0 ||
                        blob.size > 1048576
                    ) {

                        reject(
                            new Error(
                                "Invalid signature file."
                            )
                        );

                        return;

                    }

                    resolve(blob);

                },

                "image/png"

            );

        });

    }


    // ========================================
    // 29. UPLOAD VERSIONED SIGNATURE
    // ========================================

    async function uploadSignature(blob) {

        if (!currentUser) {

            throw new Error(
                "Authentication required."
            );

        }

        // Reuse a successful upload when retrying
        // a failed profile update.

        if (pendingSignaturePath) {

            return pendingSignaturePath;

        }

        const signaturePath =

            currentUser.id +

            "/signature-" +

            crypto.randomUUID() +

            ".png";

        const {
            error
        } = await supabaseClient.storage

            .from("signatures")

            .upload(

                signaturePath,

                blob,

                {

                    contentType: "image/png",

                    cacheControl: "0",

                    upsert: false

                }

            );

        if (error) {

            throw error;

        }

        pendingSignaturePath = signaturePath;

        return signaturePath;

    }


    // ========================================
    // 30. SIGNATURE SAVING STATE
    // ========================================

    function setSignatureSavingState(saving) {

        setSavingState(saving);

        $("closeSignatureModal").disabled =
            saving;

        $("cancelSignatureButton").disabled =
            saving;

        $("clearSignatureButton").disabled =
            saving;

        signatureConsent.disabled = saving;

        saveSignatureButtonText.textContent =

            saving

                ? "Saving Signature..."

                : "Save Signature";

        updateSignatureSaveButton();

    }


    // ========================================
    // 31. SAVE NEW ELECTRONIC SIGNATURE
    // ========================================

    saveSignatureButton.addEventListener(
        "click",
        async function () {

            if (
                isSaving ||
                isDrawing ||
                !hasSignature ||
                !signatureConsent.checked ||
                !currentProfile
            ) {

                return;

            }

            signatureError.textContent = "";

            setSignatureSavingState(true);

            try {

                // Refresh profile before replacing
                // the signature to reduce stale updates.

                const {
                    data: latestData,
                    error: latestError
                } = await supabaseClient.rpc(
                    "get_passenger_personal_information"
                );

                if (
                    latestError ||
                    !latestData?.success ||
                    !latestData.profile
                ) {

                    throw new Error(
                        "Unable to verify current profile."
                    );

                }

                currentProfile = latestData.profile;

                const blob =
                    await createSignatureBlob();

                const signaturePath =
                    await uploadSignature(blob);

                const values = {

                    full_name:
                        currentProfile.full_name,

                    mobile_number:
                        currentProfile.mobile_number,

                    address:
                        currentProfile.address,

                    profession:
                        currentProfile.profession,

                    gender:
                        currentProfile.gender

                };

                const updatedProfile =
                    await updatePersonalInformation(

                        values,

                        signaturePath

                    );

                currentProfile = {

                    ...currentProfile,

                    ...updatedProfile

                };

                pendingSignaturePath = null;

                signatureModal.close();

                initializeCanvas();

                renderProfile();

                await loadSignature();

                showToast(

                    "success",

                    "Signature Updated",

                    "Your electronic signature has been saved successfully."

                );

            } catch (error) {

                console.error(

                    "AGOS signature update failed:",

                    error.code || error.name

                );

                signatureError.textContent =

                    "Unable to save your signature. Please try again.";

            } finally {

                setSignatureSavingState(false);

            }

        }
    );


    // ========================================
    // 32. RETRY BUTTONS
    // ========================================

    $("retryButton").addEventListener(

        "click",

        loadPersonalInformation

    );

    $("retrySignatureButton").addEventListener(

        "click",

        loadSignature

    );


    // ========================================
    // 33. PREVENT UNSAVED DATA LOSS
    // ========================================

    window.addEventListener(
        "beforeunload",
        function (event) {

            if (

                isSaving ||

                hasUnsavedChanges() ||

                (
                    signatureModal.open &&
                    hasSignature
                )

            ) {

                event.preventDefault();

                event.returnValue = "";

            }

        }
    );


    // ========================================
    // 34. AUTHENTICATION CHANGES
    // ========================================

    if (typeof supabaseClient !== "undefined") {

        supabaseClient.auth.onAuthStateChange(

            function (event, session) {

                if (

                    event === "SIGNED_OUT" ||

                    (
                        currentUser &&
                        session?.user &&
                        session.user.id !== currentUser.id
                    )

                ) {

                    signatureRequestId++;

                    profileContent.hidden = true;

                    currentProfile = null;

                    currentUser = null;

                    editableFields.forEach(
                        function (field) {

                            field.value = "";

                        }
                    );

                    email.value = "";

                    profileName.textContent = "";

                    profileInitials.textContent = "";

                    signatureImage.removeAttribute(
                        "src"
                    );

                    if (signatureObjectUrl) {

                        URL.revokeObjectURL(
                            signatureObjectUrl
                        );

                        signatureObjectUrl = null;

                    }

                    signatureModal.close();

                    discardModal.close();

                    initializeCanvas();

                    redirectAgosPage("login.html");

                }

            }

        );

    }


    // ========================================
    // 35. CLEAN UP PRIVATE SIGNATURE URL
    // ========================================

    window.addEventListener(
        "pagehide",
        function () {

            signatureRequestId++;

            if (signatureObjectUrl) {

                URL.revokeObjectURL(
                    signatureObjectUrl
                );

                signatureObjectUrl = null;

            }

            signatureImage.removeAttribute("src");

        }
    );


    // ========================================
    // 36. RESTORE PAGE AFTER BACK NAVIGATION
    // ========================================

    window.addEventListener(
        "pageshow",
        function (event) {

            if (event.persisted) {

                window.location.reload();

            }

        }
    );


    // ========================================
    // 37. WAIT FOR EXISTING AUTH GUARD
    // ========================================

    function initializePage() {

        initializeIcons();

        const protectedContent =
            document.querySelector(
                "main[data-protected]"
            );

        if (!protectedContent) {

            loadingState.hidden = true;

            errorState.hidden = false;

            errorMessage.textContent =

                "Page protection is not configured correctly.";

            return;

        }

        if (!protectedContent.hidden) {

            loadPersonalInformation();

            return;

        }

        const observer =
            new MutationObserver(function () {

                if (!protectedContent.hidden) {

                    observer.disconnect();

                    loadPersonalInformation();

                }

            });

        observer.observe(

            protectedContent,

            {

                attributes: true,

                attributeFilter: ["hidden"]

            }

        );

    }


    // ========================================
    // 38. START PERSONAL INFORMATION PAGE
    // ========================================

    initializePage();

});