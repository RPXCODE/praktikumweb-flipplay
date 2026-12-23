/**
 * Centralized API Client & Auth/Role Helper untuk FlipPlay (Modul 4, 5, & 6)
 * - Seluruh request ke Laravel REST API melewati SATU fungsi apiFetch()
 * - Otomatis menyertakan Authorization: Bearer <token> & pengecekan response.ok
 * - Menangani JSON & FormData (file upload)
 * - Menangani 401 (sesi habis / token dihapus -> redirect ke login), 403 (role ditolak), & 422 (error per field)
 * - Mengelola Navbar berbasis role (user vs creator) & tombol Logout
 */

(() => {
    const { API_BASE_URL, BACKEND_ORIGIN, STORAGE_KEYS } = window.FlipPlayConfig;

    const escapeHTML = (value) =>
        String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");

    const getToken = () => {
        try {
            return localStorage.getItem(STORAGE_KEYS.TOKEN) || "";
        } catch {
            return "";
        }
    };

    const getCurrentUser = () => {
        try {
            const raw = localStorage.getItem(STORAGE_KEYS.USER);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    };

    const setAuthSession = (token, user) => {
        localStorage.setItem(STORAGE_KEYS.TOKEN, token);
        localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
    };

    const clearAuthSession = () => {
        localStorage.removeItem(STORAGE_KEYS.TOKEN);
        localStorage.removeItem(STORAGE_KEYS.USER);
    };

    const isLoggedIn = () => Boolean(getToken() && getCurrentUser());

    const isCreator = () => {
        const user = getCurrentUser();
        return Boolean(getToken() && user && user.role === "creator");
    };

    /**
     * Membuat URL gambar thumbnail yang valid (atau fallback lokal bila media belum punya thumbnail).
     */
    const resolveMediaImage = (media) => {
        if (media?.thumbnail_url) {
            if (/^https?:\/\//i.test(media.thumbnail_url)) {
                return media.thumbnail_url;
            }
            return `${BACKEND_ORIGIN}/${String(media.thumbnail_url).replace(/^\/+/, "")}`;
        }
        return media?.type === "music" ? "./assets/scene-4.jpg" : "./assets/scene-3.jpg";
    };

    /**
     * Mengosongkan semua pesan error validasi per field pada sebuah form.
     */
    const clearFieldErrors = (formEl) => {
        if (!formEl) return;
        formEl.querySelectorAll("[data-error-for]").forEach((el) => {
            el.textContent = "";
        });
        formEl.querySelectorAll("[data-field-invalid]").forEach((input) => {
            input.removeAttribute("data-field-invalid");
            input.classList.remove("border-red-500");
        });
    };

    /**
     * Menampilkan pesan error 422 Laravel per field secara spesifik (bukan alert generik).
     */
    const applyFieldErrors = (formEl, errors) => {
        if (!formEl || !errors || typeof errors !== "object") return;
        Object.entries(errors).forEach(([field, messages]) => {
            const errorEl = formEl.querySelector(`[data-error-for="${field}"]`);
            const text = Array.isArray(messages) ? messages[0] : String(messages);
            if (errorEl) {
                errorEl.textContent = text;
            }
            const inputEl = formEl.querySelector(`[name="${field}"]`);
            if (inputEl) {
                inputEl.setAttribute("data-field-invalid", "true");
                inputEl.classList.add("border-red-500");
            }
        });
    };

    /**
     * Mengatur status tombol submit saat loading (disable tombol & ganti label).
     */
    const setButtonLoading = (buttonEl, isLoading, loadingText = "MEMPROSES...") => {
        if (!buttonEl) return;
        if (isLoading) {
            if (!buttonEl.dataset.originalText) {
                buttonEl.dataset.originalText = buttonEl.textContent.trim();
            }
            buttonEl.disabled = true;
            buttonEl.classList.add("opacity-60", "cursor-not-allowed");
            buttonEl.textContent = loadingText;
        } else {
            buttonEl.disabled = false;
            buttonEl.classList.remove("opacity-60", "cursor-not-allowed");
            if (buttonEl.dataset.originalText) {
                buttonEl.textContent = buttonEl.dataset.originalText;
            }
        }
    };

    /**
     * Fungsi apiFetch terpusat untuk seluruh komunikasi ke Backend REST API Laravel.
     */
    const apiFetch = async (endpoint, options = {}) => {
        const {
            method = "GET",
            body = null,
            auth = true,
            redirectOn401 = true,
            timeoutMs = 15000,
        } = options;

        const cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
        const url = `${API_BASE_URL}${cleanEndpoint}`;

        const headers = {
            Accept: "application/json",
        };

        const token = getToken();
        if (auth && token) {
            headers.Authorization = `Bearer ${token}`;
        }

        let payload = undefined;
        if (body instanceof FormData) {
            // Jangan set Content-Type manual agar browser otomatis menambahkan multipart boundary
            payload = body;
        } else if (body !== null && body !== undefined) {
            headers["Content-Type"] = "application/json";
            payload = JSON.stringify(body);
        }

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);

        try {
            const response = await fetch(url, {
                method: method.toUpperCase(),
                headers,
                body: payload,
                signal: controller.signal,
            });
            clearTimeout(timer);

            const contentType = response.headers.get("content-type") || "";
            const data = contentType.includes("application/json")
                ? await response.json().catch(() => ({}))
                : { message: await response.text().catch(() => "") };

            if (!response.ok) {
                const err = new Error(
                    data?.message || `Permintaan gagal dengan status HTTP ${response.status}.`
                );
                err.status = response.status;
                err.errors = data?.errors || null;
                err.data = data;

                // Bila token tidak valid / dihapus di DevTools / sudah logout (401)
                if (response.status === 401 && redirectOn401) {
                    clearAuthSession();
                    const currentPath = window.location.pathname || "";
                    if (!currentPath.endsWith("login.html")) {
                        window.location.href = "./login.html?reason=session_expired";
                    }
                }

                throw err;
            }

            return data;
        } catch (error) {
            clearTimeout(timer);
            if (error.name === "AbortError") {
                const timeoutErr = new Error("Permintaan ke server backend melebihi batas waktu (timeout).");
                timeoutErr.status = 0;
                throw timeoutErr;
            }
            if (!error.status) {
                error.isNetworkError = true;
                error.message = `Tidak dapat terhubung ke server API (${API_BASE_URL}). Pastikan backend Laravel berjalan (php artisan serve) dan CORS aktif.`;
            }
            throw error;
        }
    };

    /**
     * Sinkronisasi profil user aktif ke localStorage melalui GET /api/auth/me.
     */
    const refreshSessionProfile = async ({ redirectOn401 = false } = {}) => {
        if (!getToken()) return null;
        try {
            const res = await apiFetch("/auth/me", { method: "GET", auth: true, redirectOn401 });
            if (res?.data) {
                setAuthSession(getToken(), res.data);
                return res.data;
            }
            return getCurrentUser();
        } catch (error) {
            if (error.status === 401) {
                clearAuthSession();
            }
            throw error;
        }
    };

    /**
     * Logout: memanggil POST /api/auth/logout, menghapus token, dan memperbarui tampilan.
     */
    const performLogout = async ({ redirectTo = "./login.html?reason=logged_out" } = {}) => {
        try {
            if (getToken()) {
                await apiFetch("/auth/logout", {
                    method: "POST",
                    auth: true,
                    redirectOn401: false,
                });
            }
        } catch {
            // Tetap bersihkan token lokal meski token sudah kedaluwarsa di server
        } finally {
            clearAuthSession();
            window.dispatchEvent(new CustomEvent("flipplay:auth-changed"));
            if (redirectTo) {
                window.location.href = redirectTo;
            }
        }
    };

    /**
     * Mengatur tampilan navbar berdasarkan status login & role (user vs creator).
     * Menu Creator Studio hanya ditampilkan kepada role 'creator'.
     */
    const syncAuthNavbar = () => {
        const loggedIn = isLoggedIn();
        const creator = isCreator();
        const user = getCurrentUser();

        document.querySelectorAll("[data-auth-guest]").forEach((el) => {
            el.classList.toggle("hidden", loggedIn);
        });

        document.querySelectorAll("[data-auth-user]").forEach((el) => {
            el.classList.toggle("hidden", !loggedIn);
        });

        document.querySelectorAll("[data-auth-creator]").forEach((el) => {
            el.classList.toggle("hidden", !creator);
        });

        document.querySelectorAll("[data-user-name]").forEach((el) => {
            el.textContent = user?.name || "";
        });

        document.querySelectorAll("[data-user-role]").forEach((el) => {
            el.textContent = user?.role ? user.role.toUpperCase() : "";
        });
    };

    const initAuthNavbar = ({ logoutRedirect = "./login.html?reason=logged_out" } = {}) => {
        syncAuthNavbar();

        document.querySelectorAll("[data-logout-btn]").forEach((btn) => {
            if (btn.dataset.boundLogout === "true") return;
            btn.dataset.boundLogout = "true";
            btn.addEventListener("click", async () => {
                setButtonLoading(btn, true, "OUT...");
                await performLogout({ redirectTo: logoutRedirect });
            });
        });

        window.addEventListener("flipplay:auth-changed", syncAuthNavbar);
        window.addEventListener("storage", syncAuthNavbar);
    };

    window.FlipPlayAPI = {
        API_BASE_URL,
        BACKEND_ORIGIN,
        escapeHTML,
        getToken,
        getCurrentUser,
        setAuthSession,
        clearAuthSession,
        isLoggedIn,
        isCreator,
        resolveMediaImage,
        clearFieldErrors,
        applyFieldErrors,
        setButtonLoading,
        apiFetch,
        refreshSessionProfile,
        performLogout,
        syncAuthNavbar,
        initAuthNavbar,
    };
})();
