/**
 * Controller Halaman Autentikasi FlipPlay (Login & Register — Modul 5 & Modul 6)
 * - Menggunakan apiFetch() terpusat
 * - Menampilkan loading state + menonaktifkan tombol submit selama request
 * - Menampilkan error validasi 422 per field (bukan alert generik)
 * - Menangani pesan redirect (session_expired, auth_required, forbidden_creator, logged_out)
 */

(() => {
    const {
        apiFetch,
        applyFieldErrors,
        clearFieldErrors,
        initAuthNavbar,
        setAuthSession,
        setButtonLoading,
    } = window.FlipPlayAPI;

    initAuthNavbar({ logoutRedirect: "./login.html?reason=logged_out" });

    // Mobile navbar toggle (jika ada)
    const mobileMenuBtn = document.querySelector("#mobile-menu-btn");
    const mobileMenu = document.querySelector("#mobile-menu");
    if (mobileMenuBtn && mobileMenu) {
        mobileMenuBtn.addEventListener("click", () => {
            const isHidden = mobileMenu.classList.toggle("hidden");
            mobileMenuBtn.setAttribute("aria-expanded", String(!isHidden));
        });
    }

    // ==================== BANNER STATUS REDIRECT (LOGIN PAGE) ====================
    const noticeBox = document.querySelector("#auth-notice");
    const showNotice = (message, tone = "info") => {
        if (!noticeBox) return;
        const styles = {
            info: "border-ink/30 bg-bone text-ink",
            success: "border-emerald-700 bg-emerald-50 text-emerald-900",
            warning: "border-amber-700 bg-amber-50 text-amber-900",
            error: "border-red-400 bg-red-50 text-red-800",
        };
        noticeBox.textContent = message;
        noticeBox.className = `mb-6 border px-4 py-3 text-xs font-medium leading-relaxed ${styles[tone] || styles.info}`;
    };

    const params = new URLSearchParams(window.location.search);
    const reason = params.get("reason");
    const registered = params.get("registered");

    if (reason === "session_expired") {
        showNotice("Sesi login Anda telah berakhir atau token JWT tidak valid. Silakan login kembali.", "error");
    } else if (reason === "auth_required") {
        showNotice("Halaman yang Anda buka memerlukan autentikasi. Silakan login terlebih dahulu.", "warning");
    } else if (reason === "forbidden_creator") {
        showNotice("Akses Creator Studio ditolak (403). Halaman ini khusus pengguna dengan role CREATOR. Silakan login dengan akun Creator.", "error");
    } else if (reason === "logged_out") {
        showNotice("Anda telah berhasil logout. Token JWT lama sudah diinvalidasi dan tidak dapat digunakan lagi.", "success");
    } else if (registered === "1") {
        showNotice("Registrasi berhasil! Akun baru dibuat dengan role default USER. Silakan login menggunakan akun tersebut.", "success");
    }

    // ==================== QUICK-FILL AKUN DEMO (LOGIN PAGE) ====================
    const loginForm = document.querySelector("#login-form");
    if (loginForm) {
        const emailInput = loginForm.querySelector('[name="email"]');
        const passwordInput = loginForm.querySelector('[name="password"]');
        const submitBtn = loginForm.querySelector('button[type="submit"]');
        const formAlert = document.querySelector("#login-alert");

        document.querySelectorAll("[data-demo-email]").forEach((btn) => {
            btn.addEventListener("click", () => {
                emailInput.value = btn.dataset.demoEmail;
                passwordInput.value = btn.dataset.demoPassword || "password123";
                clearFieldErrors(loginForm);
                if (formAlert) formAlert.classList.add("hidden");
            });
        });

        loginForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            clearFieldErrors(loginForm);
            if (formAlert) formAlert.classList.add("hidden");

            const email = emailInput.value.trim();
            const password = passwordInput.value;

            // Validasi ringan client-side
            const localErrors = {};
            if (!email) localErrors.email = ["Email wajib diisi."];
            if (!password) localErrors.password = ["Password wajib diisi."];
            if (Object.keys(localErrors).length > 0) {
                applyFieldErrors(loginForm, localErrors);
                return;
            }

            setButtonLoading(submitBtn, true, "MEMVERIFIKASI...");

            try {
                const res = await apiFetch("/auth/login", {
                    method: "POST",
                    auth: false,
                    redirectOn401: false,
                    body: { email, password },
                });

                setAuthSession(res.access_token, res.user);
                window.dispatchEvent(new CustomEvent("flipplay:auth-changed"));

                if (formAlert) {
                    formAlert.textContent = `Login berhasil sebagai ${res.user.name} (${res.user.role.toUpperCase()}). Mengalihkan...`;
                    formAlert.className = "border border-ink bg-bone px-4 py-3 text-xs font-medium text-ink";
                }

                setTimeout(() => {
                    if (res.user.role === "creator") {
                        window.location.href = "./creator-studio.html";
                    } else {
                        window.location.href = "./index.html#api-catalog";
                    }
                }, 500);
            } catch (error) {
                if (error.status === 422 && error.errors) {
                    applyFieldErrors(loginForm, error.errors);
                }
                if (formAlert) {
                    formAlert.textContent = error.message || "Login gagal. Periksa email dan password Anda.";
                    formAlert.className = "border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-700";
                }
                setButtonLoading(submitBtn, false);
            }
        });
    }

    // ==================== REGISTER FORM ====================
    const registerForm = document.querySelector("#register-form");
    if (registerForm) {
        const nameInput = registerForm.querySelector('[name="name"]');
        const emailInput = registerForm.querySelector('[name="email"]');
        const passwordInput = registerForm.querySelector('[name="password"]');
        const submitBtn = registerForm.querySelector('button[type="submit"]');
        const formAlert = document.querySelector("#register-alert");

        registerForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            clearFieldErrors(registerForm);
            if (formAlert) formAlert.classList.add("hidden");

            const name = nameInput.value.trim();
            const email = emailInput.value.trim();
            const password = passwordInput.value;

            setButtonLoading(submitBtn, true, "MENDAFTARKAN...");

            try {
                await apiFetch("/auth/register", {
                    method: "POST",
                    auth: false,
                    redirectOn401: false,
                    body: { name, email, password },
                });

                if (formAlert) {
                    formAlert.textContent = "Akun berhasil dibuat dengan role USER. Mengalihkan ke halaman Login...";
                    formAlert.className = "border border-ink bg-bone px-4 py-3 text-xs font-medium text-ink";
                }

                setTimeout(() => {
                    window.location.href = "./login.html?registered=1";
                }, 800);
            } catch (error) {
                if (error.status === 422 && error.errors) {
                    applyFieldErrors(registerForm, error.errors);
                }
                if (formAlert) {
                    formAlert.textContent = error.message || "Registrasi gagal. Periksa data yang Anda masukkan.";
                    formAlert.className = "border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-700";
                }
                setButtonLoading(submitBtn, false);
            }
        });
    }
})();
