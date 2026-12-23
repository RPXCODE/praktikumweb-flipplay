/**
 * FlipPlay - The Vibe Grid (Demo Modul 2 — Gaya Editorial GAZU)
 * - Fetch Public REST GET API (Kitsu API untuk Anime/Manga/Light Novel + TVMaze API untuk Drama)
 *   menggunakan async/await + pengecekan response.ok (Modul 2 Bab 9.3)
 * - Filter 4 Kategori FlipPlay (Anime, Drama, Manga, Light Novel)
 * - Unified Search real-time (event 'input' + dukungan ?q=, ?category=, ?aura= dari Landing Page)
 * - Aura-Based Discovery filter (event 'click')
 * - Sort dropdown (event 'change'), Watchlist heart toggle, & Detail Modal (event 'click' + 'keydown')
 * - Template literal + escapeHTML anti-XSS + Array methods (map, filter, find, some, reduce, join)
 */

const {
    CATEGORY_META,
    AURA_META,
    calculateAverageScore,
    detectAuras,
    escapeHTML,
    formatMediaLength,
    getPrimaryAura,
    stripHTML,
} = window.FlipPlayUtils;

// Endpoint Public REST GET API (CORS *, cepat, tanpa API key, mencakup 4 kategori FlipPlay)
const API_ENDPOINTS = {
    anime: "https://kitsu.io/api/edge/anime?page%5Blimit%5D=8&sort=popularityRank&include=categories",
    drama: "https://api.tvmaze.com/shows?page=0",
    manga: "https://kitsu.io/api/edge/manga?page%5Blimit%5D=6&filter%5Bsubtype%5D=manga&sort=popularityRank&include=categories",
    lightNovel: "https://kitsu.io/api/edge/manga?page%5Blimit%5D=6&filter%5Bsubtype%5D=novel&sort=popularityRank&include=categories",
};

// Elemen DOM utama
const vibeGridEl = document.querySelector("#vibe-grid");
const searchInputEl = document.querySelector("#search-input");
const clearSearchBtn = document.querySelector("#clear-search-btn");
const categoryButtons = document.querySelectorAll(".category-btn");
const auraButtons = document.querySelectorAll(".aura-btn");
const sortSelectEl = document.querySelector("#sort-select");

const loadingStateEl = document.querySelector("#loading-state");
const errorStateEl = document.querySelector("#error-state");
const errorMessageEl = document.querySelector("#error-message");
const retryBtn = document.querySelector("#retry-btn");
const emptyStateEl = document.querySelector("#empty-state");
const resetFilterBtn = document.querySelector("#reset-filter-btn");

const resultCountEl = document.querySelector("#result-count");
const avgScoreEl = document.querySelector("#avg-score");
const activeAuraLabelEl = document.querySelector("#active-aura-label");
const watchlistCountEl = document.querySelector("#watchlist-count");

// Elemen Modal Detail
const detailModalEl = document.querySelector("#detail-modal");
const detailContentEl = document.querySelector("#detail-content");
const closeModalBtn = document.querySelector("#close-modal-btn");

// Elemen Mobile Navbar
const mobileMenuBtn = document.querySelector("#mobile-menu-btn");
const mobileMenu = document.querySelector("#mobile-menu");

// State aplikasi
let mediaList = [];
let activeCategory = "all";
let activeAura = "all";
let searchKeyword = "";
let activeSort = "default";
const watchlistIds = new Set();

/**
 * Helper Fetch GET dengan timeout dan pengecekan response.ok (Modul 2 Bab 9.3).
 */
const fetchJSON = async (url, timeoutMs = 12000) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const response = await fetch(url, { signal: controller.signal });
        clearTimeout(timer);

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        return await response.json();
    } catch (error) {
        clearTimeout(timer);
        throw error;
    }
};

/**
 * Mengubah payload JSON:API Kitsu (Anime, Manga, atau Light Novel) menjadi model seragam FlipPlay.
 */
const mapKitsuPayload = (payload, categoryKey, categoryLabel, resourcePath) => {
    const items = Array.isArray(payload?.data) ? payload.data : [];
    const included = Array.isArray(payload?.included) ? payload.included : [];

    // Peta id kategori -> nama genre dari array included
    const categoryMap = new Map();
    included.forEach((inc) => {
        if (inc.type === "categories" && inc.attributes?.title) {
            categoryMap.set(String(inc.id), inc.attributes.title);
        }
    });

    return items.map((entry) => {
        const attrs = entry.attributes || {};
        const relCats = entry.relationships?.categories?.data || [];
        const genreNames = relCats
            .map((ref) => categoryMap.get(String(ref.id)))
            .filter(Boolean)
            .slice(0, 5);

        const rawRating = parseFloat(attrs.averageRating);
        const score = Number.isFinite(rawRating) ? Number((rawRating / 10).toFixed(2)) : null;

        let count = null;
        let unit = "";
        if (categoryKey === "anime") {
            count = attrs.episodeCount || null;
            unit = "Eps";
        } else if (categoryKey === "manga") {
            count = attrs.chapterCount || attrs.volumeCount || null;
            unit = attrs.chapterCount ? "Ch" : "Vol";
        } else {
            count = attrs.volumeCount || attrs.chapterCount || null;
            unit = attrs.volumeCount ? "Vol" : "Ch";
        }

        const year = attrs.startDate ? String(attrs.startDate).slice(0, 4) : "";
        const slug = attrs.slug || entry.id;

        const normalized = {
            id: `${categoryKey}-${entry.id}`,
            title: attrs.canonicalTitle || attrs.titles?.en || attrs.titles?.en_jp || "Untitled",
            altTitle: attrs.titles?.en || attrs.titles?.en_jp || "",
            category: categoryKey,
            categoryLabel,
            imageUrl: attrs.posterImage?.large || attrs.posterImage?.medium || attrs.posterImage?.original || "",
            score,
            count,
            unit,
            status: attrs.status || "",
            year,
            genreNames: genreNames.length > 0 ? genreNames : [categoryLabel],
            synopsis: attrs.synopsis || attrs.description || "Sinopsis belum tersedia untuk media ini.",
            url: `https://kitsu.app/${resourcePath}/${slug}`,
            sourceLabel: "Kitsu API",
        };

        normalized.auras = detectAuras(normalized);
        return normalized;
    });
};

/**
 * Mengubah payload TVMaze REST API menjadi katalog kategori DRAMA FlipPlay.
 */
const mapTVMazeDramaPayload = (shows) => {
    const list = Array.isArray(shows) ? shows : [];

    // Ambil 8 serial Drama/Scripted dengan rating & poster terbaik
    return list
        .filter(
            (show) =>
                show.image?.medium &&
                Array.isArray(show.genres) &&
                show.genres.includes("Drama") &&
                show.rating?.average
        )
        .sort((a, b) => (b.rating?.average ?? 0) - (a.rating?.average ?? 0))
        .slice(0, 8)
        .map((show) => {
            const normalized = {
                id: `drama-${show.id}`,
                title: show.name || "Untitled Drama",
                altTitle: "",
                category: "drama",
                categoryLabel: "Drama",
                imageUrl: show.image?.original || show.image?.medium || "",
                score: typeof show.rating?.average === "number" ? Number(show.rating.average.toFixed(2)) : null,
                count: show.runtime || null,
                unit: show.runtime ? "Min/Ep" : "",
                status: show.status || "",
                year: show.premiered ? String(show.premiered).slice(0, 4) : "",
                genreNames: show.genres.length > 0 ? show.genres : ["Drama"],
                synopsis: stripHTML(show.summary) || "Sinopsis belum tersedia untuk serial drama ini.",
                url: show.url || "",
                sourceLabel: "TVMaze API",
            };

            normalized.auras = detectAuras(normalized);
            return normalized;
        });
};

/**
 * Menyusun daftar secara bergantian (Anime, Drama, Manga, Light Novel) agar tampilan awal beragam.
 */
const interleaveLists = (lists) => {
    const result = [];
    const maxLen = Math.max(0, ...lists.map((arr) => arr.length));
    for (let i = 0; i < maxLen; i += 1) {
        lists.forEach((arr) => {
            if (arr[i]) result.push(arr[i]);
        });
    }
    return result;
};

/**
 * Membaca parameter ?q=..., ?category=..., dan ?aura=... dari URL.
 */
const initFiltersFromURL = () => {
    const params = new URLSearchParams(window.location.search);
    const initialQuery = params.get("q");
    const initialCategory = params.get("category");
    const initialAura = params.get("aura");

    if (initialQuery) {
        searchKeyword = initialQuery;
        searchInputEl.value = initialQuery;
        clearSearchBtn.classList.remove("hidden");
    }

    if (initialCategory && CATEGORY_META[initialCategory]) {
        activeCategory = initialCategory;
    }

    if (initialAura && AURA_META[initialAura]) {
        activeAura = initialAura;
    }
};

const setUIState = (state, message = "") => {
    loadingStateEl.classList.toggle("hidden", state !== "loading");
    errorStateEl.classList.toggle("hidden", state !== "error");

    if (state === "error") {
        errorMessageEl.textContent = message;
        vibeGridEl.innerHTML = "";
        emptyStateEl.classList.add("hidden");
    }

    if (state === "loading") {
        vibeGridEl.innerHTML = "";
        emptyStateEl.classList.add("hidden");
    }
};

const updateCategoryButtonStyles = () => {
    categoryButtons.forEach((button) => {
        const isSelected = button.dataset.category === activeCategory;
        button.setAttribute("aria-pressed", String(isSelected));

        if (isSelected) {
            button.className =
                "category-btn border border-ink bg-ink px-4 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-white transition";
        } else {
            button.className =
                "category-btn border border-ink/25 bg-white px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-ink transition hover:border-ink";
        }
    });
};

const updateAuraButtonStyles = () => {
    auraButtons.forEach((button) => {
        const isSelected = button.dataset.aura === activeAura;
        button.setAttribute("aria-pressed", String(isSelected));

        if (isSelected) {
            button.className =
                "aura-btn border border-white bg-white px-4 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-ink transition";
        } else {
            button.className =
                "aura-btn border border-white/30 bg-transparent px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/85 transition hover:border-white hover:text-white";
        }
    });

    activeAuraLabelEl.textContent = AURA_META[activeAura]?.label || "ALL VIBES";
};

const getFilteredMedia = () => {
    const keyword = searchKeyword.trim().toLowerCase();

    const filtered = mediaList.filter((item) => {
        const matchesCategory = activeCategory === "all" || item.category === activeCategory;
        const matchesAura = activeAura === "all" || item.auras.includes(activeAura);
        const matchesQuery =
            keyword === "" ||
            item.title.toLowerCase().includes(keyword) ||
            (item.altTitle && item.altTitle.toLowerCase().includes(keyword)) ||
            item.categoryLabel.toLowerCase().includes(keyword) ||
            item.genreNames.some((genre) => genre.toLowerCase().includes(keyword));

        return matchesCategory && matchesAura && matchesQuery;
    });

    const sorted = [...filtered];
    if (activeSort === "score-desc") {
        sorted.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
    } else if (activeSort === "title-asc") {
        sorted.sort((a, b) => a.title.localeCompare(b.title));
    }

    return sorted;
};

/**
 * Merender katalog ke #vibe-grid bergaya kartu editorial GAZU menggunakan template literal + map().join("").
 */
const renderMediaGrid = () => {
    const items = getFilteredMedia();

    resultCountEl.textContent = `${items.length} / ${mediaList.length}`;
    avgScoreEl.textContent = calculateAverageScore(items);
    if (watchlistCountEl) {
        watchlistCountEl.textContent = String(watchlistIds.size);
    }

    if (items.length === 0) {
        vibeGridEl.innerHTML = "";
        emptyStateEl.classList.remove("hidden");
        return;
    }

    emptyStateEl.classList.add("hidden");

    const cardsHTML = items
        .map((item) => {
            const { id, title, imageUrl, score, categoryLabel, year, genreNames, auras } = item;
            const primaryAura = getPrimaryAura(auras);
            const isSaved = watchlistIds.has(id);
            const genreLabel = genreNames.slice(0, 2).join(" • ") || categoryLabel;

            return `
                <article class="group flex flex-col">
                    <div class="relative aspect-[3/4] overflow-hidden bg-[#dfddd8]">
                        <img
                            src="${escapeHTML(imageUrl)}"
                            alt="Poster ${escapeHTML(title)}"
                            loading="lazy"
                            class="h-full w-full object-cover grayscale-[20%] transition duration-500 group-hover:scale-105 group-hover:grayscale-0"
                        />

                        <!-- Top-Left Category Badge (4 Kategori FlipPlay: Anime / Drama / Manga / Light Novel) -->
                        <span class="absolute left-3 top-3 bg-white/95 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.18em] text-ink shadow-sm">
                            ${escapeHTML(categoryLabel)}
                        </span>

                        <!-- Top-Right Circular White Wishlist Heart (Identik GAZU Best-of Cards) -->
                        <button
                            type="button"
                            data-wish-id="${escapeHTML(id)}"
                            aria-pressed="${String(isSaved)}"
                            aria-label="Simpan ${escapeHTML(title)} ke watchlist"
                            class="wish-btn absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-ink shadow-sm transition hover:scale-105"
                        >
                            <svg class="h-4 w-4" fill="${isSaved ? "#111111" : "none"}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                            </svg>
                        </button>

                        <!-- Bottom-Left Sharp Editorial Aura Tag -->
                        <span class="absolute bottom-3 left-3 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.18em] ${primaryAura.badgeClass}">
                            ${escapeHTML(primaryAura.label)}
                        </span>
                    </div>

                    <div class="mt-3.5 flex flex-1 flex-col justify-between">
                        <div>
                            <div class="flex items-start justify-between gap-2">
                                <h3 class="line-clamp-2 text-sm font-semibold leading-snug text-ink">
                                    ${escapeHTML(title)}
                                </h3>
                                <span class="shrink-0 text-xs font-bold text-ink">★ ${score ? escapeHTML(String(score)) : "N/A"}</span>
                            </div>

                            <p class="mt-1 text-xs text-neutral-500">
                                ${escapeHTML(categoryLabel)} • ${escapeHTML(formatMediaLength(item))}${year ? ` • ${escapeHTML(String(year))}` : ""}
                            </p>
                            <p class="mt-0.5 text-[11px] text-neutral-600">
                                ${escapeHTML(genreLabel)}
                            </p>
                        </div>

                        <div class="mt-3 pt-2">
                            <button
                                type="button"
                                data-detail-id="${escapeHTML(id)}"
                                class="detail-btn border-b border-ink pb-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-ink transition hover:opacity-65"
                            >
                                View Detail &rarr;
                            </button>
                        </div>
                    </div>
                </article>
            `;
        })
        .join("");

    vibeGridEl.innerHTML = cardsHTML;
};

/**
 * Membuka modal detail media menggunakan array method find().
 */
const openDetailModal = (mediaId) => {
    const selected = mediaList.find((item) => item.id === String(mediaId));
    if (!selected) return;

    const auraTagsHTML = selected.auras
        .map((key) => {
            const meta = AURA_META[key];
            if (!meta) return "";
            return `<span class="px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.18em] ${meta.badgeClass}">${escapeHTML(meta.label)}</span>`;
        })
        .join("");

    const genresHTML = selected.genreNames
        .map(
            (genre) =>
                `<span class="border border-black/20 bg-white px-2.5 py-0.5 text-[11px] text-neutral-700">${escapeHTML(genre)}</span>`
        )
        .join("");

    detailContentEl.innerHTML = `
        <div class="grid grid-cols-1 gap-6 sm:grid-cols-12">
            <div class="sm:col-span-4">
                <img
                    src="${escapeHTML(selected.imageUrl)}"
                    alt="Poster ${escapeHTML(selected.title)}"
                    class="aspect-[3/4] w-full bg-[#dfddd8] object-cover"
                />
            </div>
            <div class="space-y-4 sm:col-span-8">
                <div class="flex flex-wrap items-center gap-2">
                    <span class="border border-ink bg-white px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.18em] text-ink">${escapeHTML(selected.categoryLabel)}</span>
                    ${auraTagsHTML}
                </div>

                <div>
                    <p class="text-[10px] font-semibold uppercase tracking-[0.2em] text-neutral-500">
                        ${escapeHTML(formatMediaLength(selected))} • SKOR ★ ${selected.score ? escapeHTML(String(selected.score)) : "N/A"}${selected.year ? ` • ${escapeHTML(String(selected.year))}` : ""} • ${escapeHTML(selected.sourceLabel)}
                    </p>
                    <h2 class="mt-1 font-display text-2xl font-extrabold uppercase tracking-tight text-ink">
                        ${escapeHTML(selected.title)}
                    </h2>
                </div>

                <div class="flex flex-wrap gap-1.5">${genresHTML}</div>

                <p class="max-h-48 overflow-y-auto pr-1 text-xs leading-relaxed text-neutral-700 sm:text-sm">
                    ${escapeHTML(selected.synopsis)}
                </p>

                ${
                    selected.url
                        ? `<a href="${escapeHTML(selected.url)}" target="_blank" rel="noopener noreferrer" class="inline-block bg-ink px-6 py-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-white transition hover:bg-neutral-800">Lihat Sumber Resmi &rarr;</a>`
                        : ""
                }
            </div>
        </div>
    `;

    detailModalEl.classList.remove("hidden");
    detailModalEl.classList.add("flex");
    document.body.classList.add("overflow-hidden");
};

const closeDetailModal = () => {
    detailModalEl.classList.add("hidden");
    detailModalEl.classList.remove("flex");
    document.body.classList.remove("overflow-hidden");
};

/**
 * Mengambil katalog lengkap 4 kategori FlipPlay dari Public API (Kitsu & TVMaze) secara paralel.
 */
const fetchMediaFromAPI = async () => {
    setUIState("loading");

    try {
        const [animeRes, dramaRes, mangaRes, novelRes] = await Promise.allSettled([
            fetchJSON(API_ENDPOINTS.anime),
            fetchJSON(API_ENDPOINTS.drama),
            fetchJSON(API_ENDPOINTS.manga),
            fetchJSON(API_ENDPOINTS.lightNovel),
        ]);

        const animeItems =
            animeRes.status === "fulfilled"
                ? mapKitsuPayload(animeRes.value, "anime", "Anime", "anime")
                : [];
        const dramaItems =
            dramaRes.status === "fulfilled" ? mapTVMazeDramaPayload(dramaRes.value) : [];
        const mangaItems =
            mangaRes.status === "fulfilled"
                ? mapKitsuPayload(mangaRes.value, "manga", "Manga", "manga")
                : [];
        const novelItems =
            novelRes.status === "fulfilled"
                ? mapKitsuPayload(novelRes.value, "light-novel", "Light Novel", "manga")
                : [];

        mediaList = interleaveLists([animeItems, dramaItems, mangaItems, novelItems]);

        if (mediaList.length === 0) {
            const firstError = [animeRes, dramaRes, mangaRes, novelRes].find((r) => r.status === "rejected");
            throw new Error(firstError?.reason?.message || "Seluruh server API publik tidak merespons.");
        }

        setUIState("ready");
        renderMediaGrid();
    } catch (error) {
        const detail =
            error.name === "AbortError"
                ? "Permintaan ke API publik melewati batas waktu."
                : error.message;
        setUIState(
            "error",
            `Gagal memuat katalog media dari Public API (${detail}). Pastikan perangkat terhubung ke internet lalu klik Coba Muat Ulang.`
        );
    }
};

// ==================== EVENT HANDLING ====================

// 1. Unified Search real-time (input event)
searchInputEl.addEventListener("input", (event) => {
    searchKeyword = event.target.value;
    clearSearchBtn.classList.toggle("hidden", searchKeyword.trim() === "");
    renderMediaGrid();
});

clearSearchBtn.addEventListener("click", () => {
    searchInputEl.value = "";
    searchKeyword = "";
    clearSearchBtn.classList.add("hidden");
    searchInputEl.focus();
    renderMediaGrid();
});

// 2. Category Filter buttons (click event — 4 Kategori Modul 1)
categoryButtons.forEach((button) => {
    button.addEventListener("click", () => {
        activeCategory = button.dataset.category;
        updateCategoryButtonStyles();
        renderMediaGrid();
    });
});

// 3. Aura-Based Discovery buttons (click event)
auraButtons.forEach((button) => {
    button.addEventListener("click", () => {
        activeAura = button.dataset.aura;
        updateAuraButtonStyles();
        renderMediaGrid();
    });
});

// 4. Sort dropdown (change event)
sortSelectEl.addEventListener("change", (event) => {
    activeSort = event.target.value;
    renderMediaGrid();
});

// 5. Retry button pada Error State (click event)
retryBtn.addEventListener("click", () => {
    fetchMediaFromAPI();
});

// 6. Reset Filter pada Empty State (click event)
resetFilterBtn.addEventListener("click", () => {
    activeCategory = "all";
    activeAura = "all";
    searchKeyword = "";
    activeSort = "default";
    searchInputEl.value = "";
    sortSelectEl.value = "default";
    clearSearchBtn.classList.add("hidden");
    updateCategoryButtonStyles();
    updateAuraButtonStyles();
    renderMediaGrid();
});

// 7. Event delegation pada grid (View Detail + Toggle Watchlist)
vibeGridEl.addEventListener("click", (event) => {
    const detailBtn = event.target.closest(".detail-btn");
    if (detailBtn) {
        openDetailModal(detailBtn.dataset.detailId);
        return;
    }

    const wishBtn = event.target.closest(".wish-btn");
    if (wishBtn) {
        const id = String(wishBtn.dataset.wishId);
        if (watchlistIds.has(id)) {
            watchlistIds.delete(id);
        } else {
            watchlistIds.add(id);
        }
        renderMediaGrid();
    }
});

// Tutup modal (click tombol, backdrop, atau tombol Escape)
closeModalBtn.addEventListener("click", closeDetailModal);
detailModalEl.addEventListener("click", (event) => {
    if (event.target === detailModalEl) closeDetailModal();
});
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !detailModalEl.classList.contains("hidden")) {
        closeDetailModal();
    }
});

// Mobile menu toggle
if (mobileMenuBtn && mobileMenu) {
    mobileMenuBtn.addEventListener("click", () => {
        const isHidden = mobileMenu.classList.toggle("hidden");
        mobileMenuBtn.setAttribute("aria-expanded", String(!isHidden));
    });
}

// Inisialisasi halaman
window.FlipPlayAPI?.initAuthNavbar({ logoutRedirect: "./login.html?reason=logged_out" });
initFiltersFromURL();
updateCategoryButtonStyles();
updateAuraButtonStyles();
fetchMediaFromAPI();
