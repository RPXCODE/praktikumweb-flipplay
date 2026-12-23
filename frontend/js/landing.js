/**
 * Interaksi Landing Page FlipPlay — Gaya Editorial GAZU (Modul 1 & Codelab Modul 2)
 * - Mobile navbar toggle
 * - Expandable Search drawer -> langsung menuju The Vibe Grid (?q=...)
 * - Interaksi Watchlist / Wishlist heart counter pada kartu "Best of FlipPlay"
 * - Validasi Contact Form dengan pesan error per field
 */

// 1. Mobile Navbar Toggle
const mobileMenuBtn = document.querySelector("#mobile-menu-btn");
const mobileMenu = document.querySelector("#mobile-menu");
const iconOpen = document.querySelector("#icon-open");
const iconClose = document.querySelector("#icon-close");
const mobileNavLinks = document.querySelectorAll(".mobile-nav-link");

if (mobileMenuBtn && mobileMenu) {
    const toggleMobileMenu = () => {
        const isHidden = mobileMenu.classList.toggle("hidden");
        mobileMenuBtn.setAttribute("aria-expanded", String(!isHidden));
        iconOpen?.classList.toggle("hidden", !isHidden);
        iconClose?.classList.toggle("hidden", isHidden);
    };

    mobileMenuBtn.addEventListener("click", toggleMobileMenu);

    mobileNavLinks.forEach((link) => {
        link.addEventListener("click", () => {
            mobileMenu.classList.add("hidden");
            mobileMenuBtn.setAttribute("aria-expanded", "false");
            iconOpen?.classList.remove("hidden");
            iconClose?.classList.add("hidden");
        });
    });
}

// 2. Search Drawer -> redirect ke The Vibe Grid dengan query ?q=...
const navSearchToggle = document.querySelector("#nav-search-toggle");
const navSearchBar = document.querySelector("#nav-search-bar");
const navSearchForm = document.querySelector("#nav-search-form");
const navSearchInput = document.querySelector("#nav-search-input");

if (navSearchToggle && navSearchBar && navSearchForm && navSearchInput) {
    navSearchToggle.addEventListener("click", () => {
        const isHidden = navSearchBar.classList.toggle("hidden");
        if (!isHidden) navSearchInput.focus();
    });

    navSearchForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const query = navSearchInput.value.trim();
        const target = query ? `./vibe-grid.html?q=${encodeURIComponent(query)}` : "./vibe-grid.html";
        window.location.href = target;
    });
}

// 3. Watchlist / Wishlist Heart Toggle di "Best of FlipPlay"
const watchlistCountEl = document.querySelector("#watchlist-count");
const wishButtons = document.querySelectorAll(".wish-btn");
const savedWatchlist = new Set();

wishButtons.forEach((button) => {
    button.addEventListener("click", () => {
        const id = button.dataset.wishId;
        const svg = button.querySelector("svg");

        if (savedWatchlist.has(id)) {
            savedWatchlist.delete(id);
            button.setAttribute("aria-pressed", "false");
            svg?.setAttribute("fill", "none");
        } else {
            savedWatchlist.add(id);
            button.setAttribute("aria-pressed", "true");
            svg?.setAttribute("fill", "#111111");
        }

        if (watchlistCountEl) {
            watchlistCountEl.textContent = String(savedWatchlist.size);
        }
    });
});

// 4. Validasi Contact Form per field (Wajib Modul 1 & Codelab Modul 2)
const contactForm = document.querySelector("#contact-form");

if (contactForm) {
    const nameInput = document.querySelector("#contact-name");
    const emailInput = document.querySelector("#contact-email");
    const messageInput = document.querySelector("#contact-message");

    const nameError = document.querySelector("#error-contact-name");
    const emailError = document.querySelector("#error-contact-email");
    const messageError = document.querySelector("#error-contact-message");
    const statusBox = document.querySelector("#contact-status");

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const clearErrors = () => {
        nameError.textContent = "";
        emailError.textContent = "";
        messageError.textContent = "";
        statusBox.classList.add("hidden");
    };

    contactForm.addEventListener("submit", (event) => {
        event.preventDefault();
        clearErrors();

        let isValid = true;
        const nameValue = nameInput.value.trim();
        const emailValue = emailInput.value.trim();
        const messageValue = messageInput.value.trim();

        if (nameValue.length < 2) {
            nameError.textContent = "Nama lengkap minimal 2 karakter.";
            isValid = false;
        }

        if (!emailValue) {
            emailError.textContent = "Alamat email wajib diisi.";
            isValid = false;
        } else if (!emailPattern.test(emailValue)) {
            emailError.textContent = "Format email tidak valid (contoh: nama@email.com).";
            isValid = false;
        }

        if (messageValue.length < 10) {
            messageError.textContent = "Pesan wajib diisi minimal 10 karakter.";
            isValid = false;
        }

        if (!isValid) {
            statusBox.textContent = "Periksa kembali data yang belum sesuai pada formulir di atas.";
            statusBox.className = "border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-700";
            return;
        }

        statusBox.textContent = `Terima kasih, ${nameValue}! Pesan Anda telah diterima oleh tim FlipPlay.`;
        statusBox.className = "border border-ink bg-bone px-4 py-3 text-xs font-medium text-ink";
        contactForm.reset();
    });
}
