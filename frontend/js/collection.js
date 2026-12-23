/**
 * Controller Halaman My Collection FlipPlay (Modul 4 Relasi Many-to-Many + Modul 5 JWT + Modul 6)
 * - Route guard: harus login terlebih dahulu
 * - Memuat GET /api/auth/me, GET /api/users/{id}/collection, & GET /api/media
 * - Mendukung Custom Action POST /api/users/{id}/collection (attach) & DELETE /api/users/{id}/collection/{mediaId} (detach)
 */

(() => {
    const {
        apiFetch,
        escapeHTML,
        getCurrentUser,
        getToken,
        initAuthNavbar,
        refreshSessionProfile,
        resolveMediaImage,
        setButtonLoading,
    } = window.FlipPlayAPI;

    if (!getToken() || !getCurrentUser()) {
        window.location.replace("./login.html?reason=auth_required");
        return;
    }

    initAuthNavbar({ logoutRedirect: "./login.html?reason=logged_out" });

    const mobileMenuBtn = document.querySelector("#mobile-menu-btn");
    const mobileMenu = document.querySelector("#mobile-menu");
    if (mobileMenuBtn && mobileMenu) {
        mobileMenuBtn.addEventListener("click", () => {
            const isHidden = mobileMenu.classList.toggle("hidden");
            mobileMenuBtn.setAttribute("aria-expanded", String(!isHidden));
        });
    }

    const profileSubtitle = document.querySelector("#profile-subtitle");
    const attachForm = document.querySelector("#attach-form");
    const attachSelect = document.querySelector("#attach-media-select");
    const attachSubmitBtn = document.querySelector("#attach-submit-btn");
    const toastEl = document.querySelector("#collection-toast");

    const loadingEl = document.querySelector("#collection-loading");
    const errorEl = document.querySelector("#collection-error");
    const errorMsgEl = document.querySelector("#collection-error-message");
    const retryBtn = document.querySelector("#collection-retry-btn");
    const emptyEl = document.querySelector("#collection-empty");
    const gridEl = document.querySelector("#collection-grid");

    let activeUser = getCurrentUser();
    let collectionItems = [];
    let allCatalog = [];

    const showToast = (message, tone = "success") => {
        toastEl.textContent = message;
        toastEl.className =
            tone === "error"
                ? "border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
                : "border border-ink bg-bone px-4 py-3 text-xs font-medium text-ink";
    };

    const setState = (state, msg = "") => {
        loadingEl.classList.toggle("hidden", state !== "loading");
        errorEl.classList.toggle("hidden", state !== "error");
        emptyEl.classList.toggle("hidden", state !== "empty");

        if (state === "error") {
            errorMsgEl.textContent = msg;
            gridEl.innerHTML = "";
        } else if (state === "loading" || state === "empty") {
            gridEl.innerHTML = "";
        }
    };

    const renderSelectOptions = () => {
        if (allCatalog.length === 0) {
            attachSelect.innerHTML = `<option value="">Tidak ada media di katalog</option>`;
            return;
        }
        const savedSet = new Set(collectionItems.map((m) => m.id));
        attachSelect.innerHTML = [
            `<option value="">-- Pilih media untuk ditambahkan --</option>`,
            ...allCatalog.map((m) => {
                const badge = savedSet.has(m.id) ? " (Sudah di koleksi)" : "";
                return `<option value="${m.id}">${escapeHTML(m.title)} [${escapeHTML(m.type.toUpperCase())}]${badge}</option>`;
            }),
        ].join("");
    };

    const renderCollection = () => {
        profileSubtitle.textContent = `Masuk sebagai ${activeUser.name} (${activeUser.email} • Role: ${activeUser.role.toUpperCase()}) — ${collectionItems.length} media tersimpan di koleksi pribadi.`;

        renderSelectOptions();

        if (collectionItems.length === 0) {
            setState("empty");
            return;
        }

        setState("ready");
        gridEl.innerHTML = collectionItems
            .map((item) => {
                const imgSrc = resolveMediaImage(item);
                const credit = item.type === "movie" ? item.director : item.artist;
                return `
                    <article class="group flex flex-col">
                        <div class="relative aspect-[3/4] overflow-hidden bg-[#dfddd8]">
                            <img
                                src="${escapeHTML(imgSrc)}"
                                alt="Poster ${escapeHTML(item.title)}"
                                loading="lazy"
                                class="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                            />
                            <span class="absolute left-3 top-3 bg-ink px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-white">
                                ${escapeHTML(item.type)}
                            </span>
                        </div>
                        <div class="mt-3 flex flex-1 flex-col justify-between">
                            <div>
                                <h3 class="font-display text-sm font-bold text-ink">${escapeHTML(item.title)}</h3>
                                <p class="mt-0.5 text-xs text-neutral-500">
                                    ${escapeHTML(item.genre || "-")} • ${escapeHTML(item.formatted_duration || `${item.duration_minutes} menit`)} • ${escapeHTML(String(item.release_year || "-"))}
                                </p>
                                ${credit ? `<p class="mt-0.5 text-[11px] text-neutral-600">${escapeHTML(credit)}</p>` : ""}
                            </div>

                            <div class="mt-3 pt-2">
                                <button
                                    type="button"
                                    data-detach-id="${item.id}"
                                    data-title="${escapeHTML(item.title)}"
                                    class="detach-btn border border-red-300 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-red-700 transition hover:bg-red-700 hover:text-white"
                                >
                                    Hapus dari Koleksi
                                </button>
                            </div>
                        </div>
                    </article>
                `;
            })
            .join("");
    };

    const loadAllData = async () => {
        setState("loading");
        try {
            activeUser = (await refreshSessionProfile({ redirectOn401: true })) || activeUser;

            const [colRes, catRes] = await Promise.all([
                apiFetch(`/users/${activeUser.id}/collection`, { method: "GET", auth: true, redirectOn401: true }),
                apiFetch("/media?per_page=50", { method: "GET", auth: false, redirectOn401: false }),
            ]);

            collectionItems = Array.isArray(colRes?.data?.media_collection) ? colRes.data.media_collection : [];
            allCatalog = Array.isArray(catRes?.data) ? catRes.data : [];
            renderCollection();
        } catch (error) {
            if (error.status !== 401) {
                setState("error", error.message);
            }
        }
    };

    attachForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const mediaId = Number(attachSelect.value);
        if (!mediaId) {
            showToast("Pilih salah satu media terlebih dahulu.", "error");
            return;
        }

        setButtonLoading(attachSubmitBtn, true, "MENYIMPAN...");
        try {
            const res = await apiFetch(`/users/${activeUser.id}/collection`, {
                method: "POST",
                body: { media_id: mediaId },
                auth: true,
                redirectOn401: true,
            });
            showToast(res?.message || "Media berhasil ditambahkan ke koleksi.", "success");
            await loadAllData();
        } catch (error) {
            const msg = error.errors?.media_id?.[0] || error.message;
            showToast(msg || "Gagal menambahkan media ke koleksi.", "error");
        } finally {
            setButtonLoading(attachSubmitBtn, false);
        }
    });

    gridEl.addEventListener("click", async (event) => {
        const btn = event.target.closest(".detach-btn");
        if (!btn) return;

        const mediaId = Number(btn.dataset.detachId);
        const title = btn.dataset.title || "media ini";
        if (!window.confirm(`Hapus "${title}" dari koleksi pribadi Anda?`)) return;

        setButtonLoading(btn, true, "MENGHAPUS...");
        try {
            const res = await apiFetch(`/users/${activeUser.id}/collection/${mediaId}`, {
                method: "DELETE",
                auth: true,
                redirectOn401: true,
            });
            showToast(res?.message || "Media dihapus dari koleksi.", "success");
            await loadAllData();
        } catch (error) {
            showToast(error.message || "Gagal menghapus media dari koleksi.", "error");
            setButtonLoading(btn, false);
        }
    });

    retryBtn.addEventListener("click", loadAllData);

    loadAllData();
})();
