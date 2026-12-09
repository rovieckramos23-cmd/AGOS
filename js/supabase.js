
 // ========================================
// AGOS SUPABASE CONFIGURATION
// DEVELOPMENT ENVIRONMENT
// ========================================

const AGOS_ENVIRONMENT = "development";

const SUPABASE_URL =
    "https://frfjevbfoaopuwiupqfv.supabase.co";

const SUPABASE_KEY =
    "sb_publishable_RUoqi8eZ-8qOAhYB-9BBQQ__CFa9hu_";


// ========================================
// DEVELOPMENT SAFETY CHECK
// ========================================

if (
    SUPABASE_URL !==
    "https://frfjevbfoaopuwiupqfv.supabase.co"
) {

    throw new Error(
        "AGOS DEV: Incorrect Supabase project URL."
    );

}

if (!SUPABASE_KEY.startsWith("sb_publishable_")) {

    throw new Error(
        "AGOS DEV: A valid publishable key is required."
    );

}


// ========================================
// AGOS SESSION STORAGE CONFIGURATION
// ========================================

const AGOS_REMEMBER_KEY = "agos_dev_remember_me";

let agosRememberMe =
    sessionStorage.getItem(AGOS_REMEMBER_KEY) !== "false";


// ========================================
// CUSTOM AUTHENTICATION STORAGE
// ========================================

const agosAuthStorage = {

    getItem: function (key) {

        if (!agosRememberMe) {

            return sessionStorage.getItem(key);

        }

        return localStorage.getItem(key);

    },


    setItem: function (key, value) {

        if (agosRememberMe) {

            localStorage.setItem(key, value);

            sessionStorage.removeItem(key);

        } else {

            sessionStorage.setItem(key, value);

            localStorage.removeItem(key);

        }

    },


    removeItem: function (key) {

        localStorage.removeItem(key);

        sessionStorage.removeItem(key);

    }

};


// ========================================
// SET REMEMBER ME PREFERENCE
// ========================================

function setAgosRememberMe(remember) {

    agosRememberMe = Boolean(remember);

    sessionStorage.setItem(
        AGOS_REMEMBER_KEY,
        String(agosRememberMe)
    );

}


// ========================================
// INITIALIZE SUPABASE CLIENT
// ========================================

const supabaseClient = window.supabase.createClient(

    SUPABASE_URL,

    SUPABASE_KEY,

    {

        auth: {

            persistSession: true,

            autoRefreshToken: true,

            detectSessionInUrl: true,

            storage: agosAuthStorage,

            flowType: "implicit"

        }

    }

);


// ========================================
// INITIALIZATION MESSAGE
// ========================================

console.log(
    "[AGOS DEV] Supabase client initialized."
);

console.log(
    "[AGOS DEV] Environment:",
    AGOS_ENVIRONMENT
);

console.log(
    "[AGOS DEV] Project:",
    SUPABASE_URL
);
