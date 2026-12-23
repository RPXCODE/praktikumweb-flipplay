/**
 * Utility Helper untuk FlipPlay - The Vibe Grid (Modul 2)
 * Menerapkan: arrow function, destructuring, array methods, & sanitasi XSS.
 * Berjalan lancar baik via Live Server (HTTP) maupun buka file langsung (file://).
 */

(() => {
    const CATEGORY_META = {
        "all": { label: "ALL MEDIA" },
        "anime": { label: "ANIME" },
        "drama": { label: "DRAMA" },
        "manga": { label: "MANGA" },
        "light-novel": { label: "LIGHT NOVEL" },
    };

    const AURA_META = {
        "all": {
            label: "ALL VIBES",
            badgeClass: "bg-ink text-white",
        },
        "high-energy": {
            label: "HIGH ENERGY",
            badgeClass: "bg-ink text-white",
        },
        "melancholy": {
            label: "MELANCHOLY",
            badgeClass: "bg-neutral-700 text-white",
        },
        "binge-mode": {
            label: "BINGE MODE",
            badgeClass: "bg-neutral-900 text-white",
        },
        "cozy-chill": {
            label: "COZY & FANTASY",
            badgeClass: "bg-stone-600 text-white",
        },
    };

    const HIGH_ENERGY_KEYWORDS = [
        "action", "adventure", "sci-fi", "science fiction", "science-fiction",
        "sports", "martial arts", "super power", "superhero", "shounen",
        "military", "thriller", "crime", "war", "espionage",
    ];

    const MELANCHOLY_KEYWORDS = [
        "drama", "romance", "mystery", "psychological", "suspense",
        "supernatural", "horror", "angst", "tragedy", "seinen", "medical", "legal",
    ];

    const COZY_KEYWORDS = [
        "comedy", "fantasy", "slice of life", "school life", "high school",
        "family", "music", "magic", "isekai", "gourmet", "romance",
    ];

    /**
     * Sanitasi teks sebelum dimasukkan ke innerHTML untuk mencegah XSS (Modul 2 hal. 30).
     */
    const escapeHTML = (value) =>
        String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");

    /**
     * Menghapus tag HTML (mis. <p>, <b> dari ringkasan TVMaze) menjadi teks polos.
     */
    const stripHTML = (html) =>
        String(html ?? "")
            .replace(/<[^>]*>/g, " ")
            .replace(/\s+/g, " ")
            .trim();

    /**
     * Menentukan daftar Aura yang cocok berdasarkan genre, panjang seri, & skor.
     */
    const detectAuras = ({ genreNames = [], count = 0, score = null, status = "" }) => {
        const lowerGenres = genreNames.map((g) => String(g).toLowerCase());
        const auras = [];

        if (lowerGenres.some((g) => HIGH_ENERGY_KEYWORDS.some((kw) => g.includes(kw)))) {
            auras.push("high-energy");
        }

        if (lowerGenres.some((g) => MELANCHOLY_KEYWORDS.some((kw) => g.includes(kw)))) {
            auras.push("melancholy");
        }

        if (
            (typeof count === "number" && count >= 12) ||
            String(status).toLowerCase().includes("current") ||
            String(status).toLowerCase().includes("running") ||
            (typeof score === "number" && score >= 8.0)
        ) {
            auras.push("binge-mode");
        }

        if (lowerGenres.some((g) => COZY_KEYWORDS.some((kw) => g.includes(kw)))) {
            auras.push("cozy-chill");
        }

        if (auras.length === 0) {
            auras.push("binge-mode");
        }

        return auras;
    };

    /**
     * Mengambil label Aura utama untuk badge kartu.
     */
    const getPrimaryAura = (auras) => {
        const key = auras[0] || "binge-mode";
        return AURA_META[key] || AURA_META["binge-mode"];
    };

    /**
     * Menghitung rata-rata skor dari array media yang sedang tampil menggunakan reduce().
     */
    const calculateAverageScore = (items) => {
        const scoredItems = items.filter((item) => typeof item.score === "number" && !Number.isNaN(item.score));
        if (scoredItems.length === 0) return "-";

        const total = scoredItems.reduce((sum, item) => sum + item.score, 0);
        return (total / scoredItems.length).toFixed(2);
    };

    /**
     * Format durasi/jumlah episode, chapter, atau volume sesuai kategori media.
     */
    const formatMediaLength = (item) => {
        const { category, count, unit } = item;
        if (count && unit) return `${count} ${unit}`;
        if (category === "drama") return "Drama Series";
        if (category === "manga") return "Ongoing Manga";
        if (category === "light-novel") return "Light Novel";
        return "Ongoing / TBA";
    };

    window.FlipPlayUtils = {
        CATEGORY_META,
        AURA_META,
        escapeHTML,
        stripHTML,
        detectAuras,
        getPrimaryAura,
        calculateAverageScore,
        formatMediaLength,
    };
})();
