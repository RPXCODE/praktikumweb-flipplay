/**
 * Konfigurasi Terpusat API FlipPlay (Modul 6)
 * Base URL disimpan di satu tempat agar mudah diarahkan ke server lokal maupun production.
 * Untuk override di production/browser, set window.FLIPPLAY_API_BASE_URL atau localStorage "flipplay_api_base_url".
 */

(() => {
    const DEFAULT_API_BASE_URL = "http://127.0.0.1:8000/api";

    const rawBaseUrl =
        (typeof window.FLIPPLAY_API_BASE_URL === "string" && window.FLIPPLAY_API_BASE_URL.trim()) ||
        (typeof localStorage !== "undefined" && localStorage.getItem("flipplay_api_base_url")) ||
        DEFAULT_API_BASE_URL;

    const API_BASE_URL = rawBaseUrl.replace(/\/+$/, "");
    const BACKEND_ORIGIN = API_BASE_URL.replace(/\/api$/i, "");

    const STORAGE_KEYS = {
        TOKEN: "flipplay_jwt_token",
        USER: "flipplay_auth_user",
        API_URL: "flipplay_api_base_url",
    };

    window.FlipPlayConfig = {
        API_BASE_URL,
        BACKEND_ORIGIN,
        STORAGE_KEYS,
    };
})();
