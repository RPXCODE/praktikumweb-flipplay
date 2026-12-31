/**
 * Integrasi Live Katalog Laravel API pada Halaman Utama FlipPlay (Modul 4, 5, & 6)
 * - Menampilkan konten FlipPlay asli dari GET /api/media (termasuk konten & thumbnail baru dari Creator Studio)
 * - Pencarian judul & filter jenis (Movie / Music)
 * - Detail modal dari GET /api/media/{id} (menampilkan Creator & daftar kolektor)
 * - Tombol Simpan / Hapus Koleksi Pribadi terhubung ke POST & DELETE /api/users/{id}/collection
 */

(() => {
    if (!window.FlipPlayAPI) return;

    const {
        apiFetch,
        clearAuthSession,
        escapeHTML,
        getCurrentUser,
        getToken,
        initAuthNavbar,
        isLoggedIn,
        refreshSessionProfile,
        resolveMediaImage,
        setButtonLoading,
    } = window.FlipPlayAPI;

    initAuthNavbar({ logoutRedirect: "./login.html?reason=logged_out" });

    const gridEl = document.querySelector("#api-catalog-grid");
    if (!gridEl) return;

    const searchInput = document.querySelector("#api-catalog-search");
    const typeSelect = document.querySelector("#api-catalog-type");
    const refreshBtn = document.querySelector("#api-catalog-refresh");
    const loadingEl = document.querySelector("#api-catalog-loading");
    const errorEl = document.querySelector("#api-catalog-error");
    const errorMsgEl = document.querySelector("#api-catalog-error-message");
    const retryBtn = document.querySelector("#api-catalog-retry");
    const emptyEl = document.querySelector("#api-catalog-empty");
    const toastEl = document.querySelector("#api-catalog-toast");
    const navCollectionCount = document.querySelector("#watchlist-count");

    // Modal Detail API
    const modalEl = document.querySelector("#api-detail-modal");
    const modalContentEl = document.querySelector("#api-detail-content");
    const modalCloseBtn = document.querySelector("#api-detail-close");

    // Elemen Recently Viewed
    const rvGridEl = document.querySelector("#recently-viewed-grid");
    const rvGuestEl = document.querySelector("#recently-viewed-guest");
    const rvLoadingEl = document.querySelector("#recently-viewed-loading");
    const rvEmptyEl = document.querySelector("#recently-viewed-empty");
    const rvToastEl = document.querySelector("#recently-viewed-toast");
    const rvRefreshBtn = document.querySelector("#recently-viewed-refresh");

    let catalogItems = [];
    let userCollectionIds = new Set();
    let recentlyViewedItems = [];

    const showToast = (message, tone = "success") => {
        if (!toastEl) return;
        toastEl.textContent = message;
        toastEl.className =
            tone === "error"
                ? "mb-6 border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
                : "mb-6 border border-ink bg-bone px-4 py-3 text-xs font-medium text-ink";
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

    const loadUserCollectionIds = async () => {
        userCollectionIds = new Set();

        // Jika token dihapus manual di DevTools sementara data user masih tersisa di localStorage
        if (!getToken() && getCurrentUser()) {
            clearAuthSession();
            window.location.href = "./login.html?reason=session_expired";
            return;
        }

        if (!isLoggedIn()) return;

        try {
            // Verifikasi sesi ke backend: jika akun dihapus di XAMPP / token kedaluwarsa (401),
            // apiFetch otomatis membersihkan sesi & mengalihkan ke login.html?reason=session_expired
            const freshUser = await refreshSessionProfile({ redirectOn401: true });
            const user = freshUser || getCurrentUser();
            if (!user?.id) return;

            const res = await apiFetch(`/users/${user.id}/collection`, {
                method: "GET",
                auth: true,
                redirectOn401: true,
            });
            const list = Array.isArray(res?.data?.media_collection) ? res.data.media_collection : [];
            userCollectionIds = new Set(list.map((m) => m.id));
            if (navCollectionCount) {
                navCollectionCount.textContent = String(userCollectionIds.size);
            }
        } catch (error) {
            if (error.status === 401) {
                throw error;
            }
            // Abaikan error jaringan/non-401 pada koleksi agar katalog publik tetap tampil
        }
    };

    const renderCatalog = () => {
        if (catalogItems.length === 0) {
            setState("empty");
            return;
        }

        setState("ready");

        gridEl.innerHTML = catalogItems
            .map((item) => {
                const imgSrc = resolveMediaImage(item);
                const isSaved = userCollectionIds.has(item.id);
                const credit = item.type === "movie" ? item.director : item.artist;
                const creatorName = item.creator?.name || "FlipPlay Studio";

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
                            <button
                                type="button"
                                data-col-toggle="${item.id}"
                                aria-pressed="${String(isSaved)}"
                                title="${isSaved ? "Hapus dari Koleksi Pribadi" : "Simpan ke Koleksi Pribadi"}"
                                class="col-toggle-btn absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-ink shadow-sm transition hover:scale-105"
                            >
                                <svg class="h-4 w-4" fill="${isSaved ? "#111111" : "none"}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                                    <path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                                </svg>
                            </button>
                            ${
                                item.thumbnail_url
                                    ? `<span class="absolute bottom-3 left-3 bg-white/95 px-2 py-0.5 text-[8px] font-bold uppercase tracking-[0.16em] text-ink">Uploaded Cover</span>`
                                    : ""
                            }
                        </div>

                        <div class="mt-3.5 flex flex-1 flex-col justify-between">
                            <div>
                                <div class="flex items-start justify-between gap-2">
                                    <h3 class="line-clamp-2 font-display text-sm font-bold text-ink">
                                        ${escapeHTML(item.title)}
                                    </h3>
                                    <span class="shrink-0 text-[11px] font-semibold text-neutral-600">${escapeHTML(String(item.release_year || "-"))}</span>
                                </div>
                                <p class="mt-1 text-xs text-neutral-500">
                                    ${escapeHTML(item.genre || "-")} • ${escapeHTML(item.formatted_duration || `${item.duration_minutes} menit`)}
                                </p>
                                ${credit ? `<p class="mt-0.5 text-[11px] text-neutral-600">${escapeHTML(credit)}</p>` : ""}
                                <p class="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-neutral-400">By ${escapeHTML(creatorName)}</p>
                            </div>

                            <div class="mt-3 flex items-center justify-between border-t border-black/8 pt-2.5">
                                <button
                                    type="button"
                                    data-api-detail="${item.id}"
                                    class="api-detail-btn border-b border-ink pb-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink transition hover:opacity-65"
                                >
                                    Detail &rarr;
                                </button>
                                ${
                                    item.thumbnail_url
                                        ? `<a href="${escapeHTML(item.thumbnail_url)}" target="_blank" rel="noopener noreferrer" class="text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-500 underline hover:text-ink">Cover URL</a>`
                                        : ""
                                }
                            </div>
                        </div>
                    </article>
                `;
            })
            .join("");
    };

    const formatVisitedAt = (isoString) => {
        if (!isoString) return "-";
        const date = new Date(isoString);
        if (Number.isNaN(date.getTime())) return "-";
        return date.toLocaleString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    };

    const showRvToast = (message, tone = "success") => {
        if (!rvToastEl) return;
        rvToastEl.textContent = message;
        rvToastEl.className =
            tone === "error"
                ? "mt-6 border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
                : "mt-6 border border-ink bg-ivory px-4 py-3 text-xs font-medium text-ink";
    };

    const setRvState = (state) => {
        if (!rvGridEl) return;
        rvGuestEl?.classList.toggle("hidden", state !== "guest");
        rvLoadingEl?.classList.toggle("hidden", state !== "loading");
        rvEmptyEl?.classList.toggle("hidden", state !== "empty");
        rvRefreshBtn?.classList.toggle("hidden", state === "guest");
        if (state !== "ready") {
            rvGridEl.innerHTML = "";
        }
    };

    const renderRecentlyViewed = () => {
        if (!rvGridEl) return;
        if (!isLoggedIn()) {
            setRvState("guest");
            return;
        }
        if (recentlyViewedItems.length === 0) {
            setRvState("empty");
            return;
        }

        setRvState("ready");
        rvGridEl.innerHTML = recentlyViewedItems
            .map((entry) => {
                const item = entry.media;
                if (!item) return "";
                const imgSrc = resolveMediaImage(item);
                return `
                    <article class="group flex flex-col border border-black/10 bg-ivory p-3">
                        <div class="relative aspect-[3/4] overflow-hidden bg-[#dfddd8]">
                            <img
                                src="${escapeHTML(imgSrc)}"
                                alt="Poster ${escapeHTML(item.title)}"
                                loading="lazy"
                                class="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                            />
                            <span class="absolute left-2.5 top-2.5 bg-ink px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-white">
                                ${escapeHTML(item.type)}
                            </span>
                        </div>
                        <div class="mt-3 flex flex-1 flex-col justify-between">
                            <div>
                                <h3 class="line-clamp-2 font-display text-sm font-bold text-ink">${escapeHTML(item.title)}</h3>
                                <p class="mt-1 text-xs text-neutral-500">
                                    ${escapeHTML(item.genre || "-")} • ${escapeHTML(item.formatted_duration || `${item.duration_minutes} menit`)}
                                </p>
                                <p class="mt-1.5 text-[10px] font-medium uppercase tracking-[0.12em] text-neutral-600">
                                    Dikunjungi: ${escapeHTML(formatVisitedAt(entry.visited_at))}
                                </p>
                            </div>
                            <div class="mt-3 flex items-center justify-between border-t border-black/10 pt-2.5">
                                <button
                                    type="button"
                                    data-api-detail="${item.id}"
                                    class="api-detail-btn border-b border-ink pb-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink transition hover:opacity-65"
                                >
                                    Detail &rarr;
                                </button>
                                <button
                                    type="button"
                                    data-rv-delete="${item.id}"
                                    data-title="${escapeHTML(item.title)}"
                                    class="rv-delete-btn border border-red-300 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-red-700 transition hover:bg-red-700 hover:text-white"
                                >
                                    Hapus
                                </button>
                            </div>
                        </div>
                    </article>
                `;
            })
            .join("");
    };

    const loadRecentlyViewed = async () => {
        if (!rvGridEl) return;
        if (!isLoggedIn()) {
            recentlyViewedItems = [];
            setRvState("guest");
            return;
        }
        setRvState("loading");
        try {
            const res = await apiFetch("/recently-viewed", {
                method: "GET",
                auth: true,
                redirectOn401: false,
            });
            recentlyViewedItems = Array.isArray(res?.data) ? res.data : [];
            renderRecentlyViewed();
        } catch (error) {
            if (error.status === 401) {
                recentlyViewedItems = [];
                setRvState("guest");
                return;
            }
            setRvState("empty");
            showRvToast(error.message || "Gagal memuat riwayat kunjungan.", "error");
        }
    };

    const loadCatalog = async () => {
        setState("loading");

        const params = new URLSearchParams({ per_page: "50" });
        const q = searchInput?.value.trim() || "";
        const type = typeSelect?.value || "";
        if (q) params.set("search", q);
        if (type) params.set("type", type);

        try {
            const [mediaRes] = await Promise.all([
                apiFetch(`/media?${params.toString()}`, { method: "GET", auth: false, redirectOn401: false }),
                loadUserCollectionIds(),
                loadRecentlyViewed(),
            ]);

            catalogItems = Array.isArray(mediaRes?.data) ? mediaRes.data : [];
            renderCatalog();
        } catch (error) {
            if (error.status === 401) return;
            setState("error", error.message);
        }
    };

    const openDetailModal = async (mediaId) => {
        if (!modalEl || !modalContentEl) return;
        modalEl.classList.remove("hidden");
        modalEl.classList.add("flex");
        document.body.classList.add("overflow-hidden");
        modalContentEl.innerHTML = `<p class="py-8 text-center text-xs font-semibold uppercase tracking-[0.2em] text-ink">Memuat detail media...</p>`;

        try {
            const res = await apiFetch(`/media/${mediaId}`, {
                method: "GET",
                auth: isLoggedIn(),
                redirectOn401: false,
            });
            const item = res?.data;
            if (!item) throw new Error("Data detail tidak ditemukan.");

            if (isLoggedIn()) {
                loadRecentlyViewed();
            }

            const imgSrc = resolveMediaImage(item);
            const collectors = Array.isArray(item.collected_by_users) ? item.collected_by_users : [];
            const collectorsHTML =
                collectors.length > 0
                    ? collectors
                          .map((u) => `<span class="border border-black/20 bg-white px-2.5 py-0.5 text-[11px] text-ink">${escapeHTML(u.name)}</span>`)
                          .join("")
                    : `<span class="text-xs text-neutral-500">Belum disimpan oleh pengguna mana pun.</span>`;

            modalContentEl.innerHTML = `
                <div class="grid grid-cols-1 gap-6 sm:grid-cols-12">
                    <div class="sm:col-span-5">
                        <img src="${escapeHTML(imgSrc)}" alt="Poster ${escapeHTML(item.title)}" class="aspect-[3/4] w-full bg-[#dfddd8] object-cover" />
                    </div>
                    <div class="space-y-4 sm:col-span-7">
                        <span class="inline-block bg-ink px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-white">${escapeHTML(item.type)}</span>
                        <div>
                            <h2 class="font-display text-2xl font-extrabold uppercase tracking-tight text-ink">${escapeHTML(item.title)}</h2>
                            <p class="mt-1 text-xs text-neutral-600">
                                ${escapeHTML(item.genre || "-")} • ${escapeHTML(item.formatted_duration || `${item.duration_minutes} menit`)} • Rilis ${escapeHTML(String(item.release_year || "-"))}
                            </p>
                        </div>

                        <dl class="space-y-2 border-y border-black/10 py-3 text-xs">
                            ${
                                item.type === "movie"
                                    ? `<div><dt class="inline font-semibold uppercase tracking-[0.14em] text-neutral-500">Sutradara: </dt><dd class="inline text-ink">${escapeHTML(item.director || "-")}</dd></div>
                                       <div><dt class="inline font-semibold uppercase tracking-[0.14em] text-neutral-500">Rating Usia: </dt><dd class="inline text-ink">${escapeHTML(item.age_rating || "-")}</dd></div>`
                                    : `<div><dt class="inline font-semibold uppercase tracking-[0.14em] text-neutral-500">Artis: </dt><dd class="inline text-ink">${escapeHTML(item.artist || "-")}</dd></div>
                                       <div><dt class="inline font-semibold uppercase tracking-[0.14em] text-neutral-500">Album: </dt><dd class="inline text-ink">${escapeHTML(item.album || "-")}</dd></div>`
                            }
                            <div>
                                <dt class="inline font-semibold uppercase tracking-[0.14em] text-neutral-500">Creator: </dt>
                                <dd class="inline text-ink">${escapeHTML(item.creator?.name || "FlipPlay Creator")}</dd>
                            </div>
                        </dl>

                        <div>
                            <p class="text-[10px] font-semibold uppercase tracking-[0.18em] text-neutral-500">Disimpan di Koleksi Pengguna (${collectors.length})</p>
                            <div class="mt-2 flex flex-wrap gap-1.5">${collectorsHTML}</div>
                        </div>

                        ${
                            item.thumbnail_url
                                ? `<a href="${escapeHTML(item.thumbnail_url)}" target="_blank" rel="noopener noreferrer" class="inline-block bg-ink px-5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-white transition hover:bg-neutral-800">Buka URL Publik Thumbnail &rarr;</a>`
                                : ""
                        }
                    </div>
                </div>
            `;
        } catch (error) {
            modalContentEl.innerHTML = `<p class="py-8 text-center text-xs text-red-700">${escapeHTML(error.message)}</p>`;
        }
    };

    const closeDetailModal = () => {
        if (!modalEl) return;
        modalEl.classList.add("hidden");
        modalEl.classList.remove("flex");
        document.body.classList.remove("overflow-hidden");
    };

    gridEl.addEventListener("click", async (event) => {
        const detailBtn = event.target.closest(".api-detail-btn");
        if (detailBtn) {
            openDetailModal(Number(detailBtn.dataset.apiDetail));
            return;
        }

        const colBtn = event.target.closest(".col-toggle-btn");
        if (colBtn) {
            if (!getToken() && getCurrentUser()) {
                clearAuthSession();
                window.location.href = "./login.html?reason=session_expired";
                return;
            }

            if (!isLoggedIn()) {
                window.location.href = "./login.html?reason=auth_required";
                return;
            }

            const user = getCurrentUser();
            const mediaId = Number(colBtn.dataset.colToggle);
            const alreadySaved = userCollectionIds.has(mediaId);
            colBtn.disabled = true;

            try {
                if (alreadySaved) {
                    const res = await apiFetch(`/users/${user.id}/collection/${mediaId}`, {
                        method: "DELETE",
                        auth: true,
                        redirectOn401: true,
                    });
                    userCollectionIds.delete(mediaId);
                    showToast(res?.message || "Media dihapus dari Koleksi Pribadi.", "success");
                } else {
                    const res = await apiFetch(`/users/${user.id}/collection`, {
                        method: "POST",
                        body: { media_id: mediaId },
                        auth: true,
                        redirectOn401: true,
                    });
                    userCollectionIds.add(mediaId);
                    showToast(res?.message || "Media ditambahkan ke Koleksi Pribadi.", "success");
                }
                if (navCollectionCount) {
                    navCollectionCount.textContent = String(userCollectionIds.size);
                }
                renderCatalog();
            } catch (error) {
                if (error.status !== 401) {
                    showToast(error.errors?.media_id?.[0] || error.message, "error");
                }
                colBtn.disabled = false;
            }
        }
    });

    if (rvGridEl) {
        rvGridEl.addEventListener("click", async (event) => {
            const detailBtn = event.target.closest(".api-detail-btn");
            if (detailBtn) {
                openDetailModal(Number(detailBtn.dataset.apiDetail));
                return;
            }

            const delBtn = event.target.closest(".rv-delete-btn");
            if (delBtn) {
                const mediaId = Number(delBtn.dataset.rvDelete);
                const title = delBtn.dataset.title || "Media";
                delBtn.disabled = true;

                try {
                    const res = await apiFetch(`/recently-viewed/${mediaId}`, {
                        method: "DELETE",
                        auth: true,
                        redirectOn401: true,
                    });
                    recentlyViewedItems = recentlyViewedItems.filter((entry) => entry.media_id !== mediaId);
                    renderRecentlyViewed();
                    showRvToast(res?.message || `'${title}' dihapus dari riwayat kunjungan.`, "success");
                } catch (error) {
                    if (error.status !== 401) {
                        showRvToast(error.message || "Gagal menghapus riwayat kunjungan.", "error");
                        delBtn.disabled = false;
                    }
                }
            }
        });
    }

    if (rvRefreshBtn) {
        rvRefreshBtn.addEventListener("click", async () => {
            setButtonLoading(rvRefreshBtn, true, "LOADING...");
            await loadRecentlyViewed();
            setButtonLoading(rvRefreshBtn, false);
        });
    }

    if (modalCloseBtn) modalCloseBtn.addEventListener("click", closeDetailModal);
    if (modalEl) {
        modalEl.addEventListener("click", (e) => {
            if (e.target === modalEl) closeDetailModal();
        });
    }
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && modalEl && !modalEl.classList.contains("hidden")) {
            closeDetailModal();
        }
    });

    if (retryBtn) retryBtn.addEventListener("click", loadCatalog);
    if (refreshBtn) {
        refreshBtn.addEventListener("click", async () => {
            setButtonLoading(refreshBtn, true, "LOADING...");
            await loadCatalog();
            setButtonLoading(refreshBtn, false);
        });
    }
    if (typeSelect) typeSelect.addEventListener("change", loadCatalog);
    if (searchInput) {
        let timer = null;
        searchInput.addEventListener("input", () => {
            clearTimeout(timer);
            timer = setTimeout(loadCatalog, 300);
        });
    }

    loadCatalog();
})();
