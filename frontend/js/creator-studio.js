/**
 * Controller Halaman Creator Studio FlipPlay (Modul 5 & Modul 6)
 * - Route Guard RBAC: mengalihkan otomatis ke login.html jika belum login atau role bukan 'creator'
 * - CRUD lengkap ke /api/creator-studio/media (GET, POST, PUT/PATCH, DELETE) via apiFetch()
 * - Upload file thumbnail via FormData (baik saat create/update maupun modal khusus /thumbnail)
 * - Menampilkan loading state, menonaktifkan tombol submit saat request, dan error 422 per field
 */

(() => {
    const {
        apiFetch,
        applyFieldErrors,
        clearFieldErrors,
        escapeHTML,
        getCurrentUser,
        getToken,
        initAuthNavbar,
        refreshSessionProfile,
        resolveMediaImage,
        setButtonLoading,
    } = window.FlipPlayAPI;

    // ==================== 1. ROUTE GUARD RBAC (SEBELUM RENDER KONTEN) ====================
    const token = getToken();
    const cachedUser = getCurrentUser();

    if (!token || !cachedUser) {
        window.location.replace("./login.html?reason=auth_required");
        return;
    }

    if (cachedUser.role !== "creator") {
        window.location.replace("./login.html?reason=forbidden_creator");
        return;
    }

    initAuthNavbar({ logoutRedirect: "./login.html?reason=logged_out" });

    // Mobile menu toggle
    const mobileMenuBtn = document.querySelector("#mobile-menu-btn");
    const mobileMenu = document.querySelector("#mobile-menu");
    if (mobileMenuBtn && mobileMenu) {
        mobileMenuBtn.addEventListener("click", () => {
            const isHidden = mobileMenu.classList.toggle("hidden");
            mobileMenuBtn.setAttribute("aria-expanded", String(!isHidden));
        });
    }

    // ==================== 2. ELEMEN DOM ====================
    const studioToast = document.querySelector("#studio-toast");
    const statTotal = document.querySelector("#stat-total");
    const statMovies = document.querySelector("#stat-movies");
    const statMusic = document.querySelector("#stat-music");

    // Form Create / Edit
    const mediaForm = document.querySelector("#media-form");
    const formEyebrow = document.querySelector("#form-eyebrow");
    const formHeading = document.querySelector("#form-heading");
    const cancelEditBtn = document.querySelector("#cancel-edit-btn");
    const mediaIdInput = document.querySelector("#media-id");
    const mediaTitleInput = document.querySelector("#media-title");
    const mediaTypeSelect = document.querySelector("#media-type");
    const mediaGenreInput = document.querySelector("#media-genre");
    const mediaDurationInput = document.querySelector("#media-duration");
    const mediaYearInput = document.querySelector("#media-year");
    const mediaDirectorInput = document.querySelector("#media-director");
    const mediaAgeRatingInput = document.querySelector("#media-age-rating");
    const mediaArtistInput = document.querySelector("#media-artist");
    const mediaAlbumInput = document.querySelector("#media-album");
    const mediaThumbnailInput = document.querySelector("#media-thumbnail");
    const movieFieldsWrap = document.querySelector("#movie-fields");
    const musicFieldsWrap = document.querySelector("#music-fields");
    const formAlert = document.querySelector("#form-alert");
    const mediaSubmitBtn = document.querySelector("#media-submit-btn");

    // Daftar Konten
    const studioSearch = document.querySelector("#studio-search");
    const studioTypeFilter = document.querySelector("#studio-type-filter");
    const refreshStudioBtn = document.querySelector("#refresh-studio-btn");
    const studioLoading = document.querySelector("#studio-loading");
    const studioError = document.querySelector("#studio-error");
    const studioErrorMsg = document.querySelector("#studio-error-message");
    const studioRetryBtn = document.querySelector("#studio-retry-btn");
    const studioEmpty = document.querySelector("#studio-empty");
    const studioList = document.querySelector("#studio-list");

    // Modal Upload Thumbnail
    const uploadModal = document.querySelector("#upload-modal");
    const closeUploadModalBtn = document.querySelector("#close-upload-modal");
    const uploadTargetTitle = document.querySelector("#upload-target-title");
    const uploadForm = document.querySelector("#upload-thumbnail-form");
    const uploadMediaId = document.querySelector("#upload-media-id");
    const uploadFileInput = document.querySelector("#upload-file-input");
    const uploadPreviewWrap = document.querySelector("#upload-preview-wrap");
    const uploadPreviewImg = document.querySelector("#upload-preview-img");
    const uploadAlert = document.querySelector("#upload-alert");
    const uploadSubmitBtn = document.querySelector("#upload-submit-btn");

    let studioItems = [];

    // ==================== 3. HELPER UI ====================
    const showToast = (message, tone = "success") => {
        const classes = {
            success: "border-ink bg-bone text-ink",
            error: "border-red-300 bg-red-50 text-red-700",
        };
        studioToast.textContent = message;
        studioToast.className = `border px-4 py-3 text-xs font-medium ${classes[tone] || classes.success}`;
    };

    const toggleTypeFields = () => {
        const isMusic = mediaTypeSelect.value === "music";
        movieFieldsWrap.classList.toggle("hidden", isMusic);
        movieFieldsWrap.classList.toggle("grid", !isMusic);
        musicFieldsWrap.classList.toggle("hidden", !isMusic);
        musicFieldsWrap.classList.toggle("grid", isMusic);
    };

    const resetFormToCreate = () => {
        mediaForm.reset();
        mediaIdInput.value = "";
        clearFieldErrors(mediaForm);
        formAlert.classList.add("hidden");
        formEyebrow.textContent = "Create New Media";
        formHeading.textContent = "Tambah Konten Baru";
        mediaSubmitBtn.dataset.originalText = "Simpan Konten ke API";
        mediaSubmitBtn.textContent = "Simpan Konten ke API";
        cancelEditBtn.classList.add("hidden");
        toggleTypeFields();
    };

    const populateFormForEdit = (item) => {
        clearFieldErrors(mediaForm);
        formAlert.classList.add("hidden");
        mediaIdInput.value = String(item.id);
        mediaTitleInput.value = item.title || "";
        mediaTypeSelect.value = item.type || "movie";
        mediaGenreInput.value = item.genre || "";
        mediaDurationInput.value = item.duration_minutes ?? "";
        mediaYearInput.value = item.release_year ?? "";
        mediaDirectorInput.value = item.director || "";
        mediaAgeRatingInput.value = item.age_rating || "";
        mediaArtistInput.value = item.artist || "";
        mediaAlbumInput.value = item.album || "";
        mediaThumbnailInput.value = "";
        toggleTypeFields();

        formEyebrow.textContent = `Edit Media #${item.id}`;
        formHeading.textContent = `Perbarui: ${item.title}`;
        mediaSubmitBtn.dataset.originalText = "Update Konten";
        mediaSubmitBtn.textContent = "Update Konten";
        cancelEditBtn.classList.remove("hidden");
        mediaForm.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    const setListState = (state, message = "") => {
        studioLoading.classList.toggle("hidden", state !== "loading");
        studioError.classList.toggle("hidden", state !== "error");
        studioEmpty.classList.toggle("hidden", state !== "empty");

        if (state === "error") {
            studioErrorMsg.textContent = message;
            studioList.innerHTML = "";
        } else if (state === "loading" || state === "empty") {
            studioList.innerHTML = "";
        }
    };

    // ==================== 4. LOAD DATA CREATOR STUDIO ====================
    const loadStudioMedia = async () => {
        setListState("loading");

        const params = new URLSearchParams({ per_page: "50" });
        const q = studioSearch.value.trim();
        const type = studioTypeFilter.value;
        if (q) params.set("search", q);
        if (type) params.set("type", type);

        try {
            const res = await apiFetch(`/creator-studio/media?${params.toString()}`, {
                method: "GET",
                auth: true,
                redirectOn401: true,
            });

            studioItems = Array.isArray(res?.data) ? res.data : [];

            statTotal.textContent = String(studioItems.length);
            statMovies.textContent = String(studioItems.filter((i) => i.type === "movie").length);
            statMusic.textContent = String(studioItems.filter((i) => i.type === "music").length);

            if (studioItems.length === 0) {
                setListState("empty");
                return;
            }

            setListState("ready");
            renderStudioList();
        } catch (error) {
            if (error.status === 403) {
                window.location.replace("./login.html?reason=forbidden_creator");
                return;
            }
            if (error.status !== 401) {
                setListState("error", error.message);
            }
        }
    };

    const renderStudioList = () => {
        studioList.innerHTML = studioItems
            .map((item) => {
                const imgSrc = resolveMediaImage(item);
                const hasCustomThumb = Boolean(item.thumbnail_url);
                const credit =
                    item.type === "movie"
                        ? `Sutradara: ${item.director || "-"}${item.age_rating ? ` • ${item.age_rating}` : ""}`
                        : `Artis: ${item.artist || "-"}${item.album ? ` • Album: ${item.album}` : ""}`;

                return `
                    <article class="flex flex-col gap-4 border border-black/12 bg-white p-4 transition hover:border-ink sm:flex-row">
                        <div class="relative h-36 w-full shrink-0 overflow-hidden bg-[#dfddd8] sm:h-32 sm:w-24">
                            <img
                                src="${escapeHTML(imgSrc)}"
                                alt="Thumbnail ${escapeHTML(item.title)}"
                                class="h-full w-full object-cover"
                            />
                            <span class="absolute left-1.5 top-1.5 bg-ink px-2 py-0.5 text-[8px] font-semibold uppercase tracking-[0.16em] text-white">
                                ${escapeHTML(item.type)}
                            </span>
                        </div>

                        <div class="flex flex-1 flex-col justify-between gap-3">
                            <div>
                                <div class="flex flex-wrap items-start justify-between gap-2">
                                    <h3 class="font-display text-base font-extrabold text-ink">
                                        ${escapeHTML(item.title)}
                                    </h3>
                                    <span class="text-[10px] font-semibold uppercase tracking-[0.16em] text-neutral-500">
                                        #${item.id} • ${escapeHTML(String(item.release_year || "-"))}
                                    </span>
                                </div>
                                <p class="mt-1 text-xs text-neutral-600">
                                    ${escapeHTML(item.genre || "-")} • ${escapeHTML(item.formatted_duration || `${item.duration_minutes} menit`)}
                                </p>
                                <p class="mt-0.5 text-xs text-neutral-500">${escapeHTML(credit)}</p>
                                ${
                                    hasCustomThumb
                                        ? `<p class="mt-1.5 text-[11px] text-emerald-800">Thumbnail publik: <a href="${escapeHTML(item.thumbnail_url)}" target="_blank" rel="noopener noreferrer" class="underline hover:opacity-75">Buka URL Gambar &rarr;</a></p>`
                                        : `<p class="mt-1.5 text-[11px] text-neutral-400">Belum ada thumbnail unggahan khusus.</p>`
                                }
                            </div>

                            <div class="flex flex-wrap items-center gap-2 border-t border-black/8 pt-3">
                                <button
                                    type="button"
                                    data-action="upload"
                                    data-id="${item.id}"
                                    class="bg-ink px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-neutral-800"
                                >
                                    Upload Thumbnail
                                </button>
                                <button
                                    type="button"
                                    data-action="edit"
                                    data-id="${item.id}"
                                    class="border border-ink px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink transition hover:bg-ink hover:text-white"
                                >
                                    Edit
                                </button>
                                <button
                                    type="button"
                                    data-action="delete"
                                    data-id="${item.id}"
                                    class="border border-red-300 px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-red-700 transition hover:bg-red-700 hover:text-white"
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

    // ==================== 5. SUBMIT CREATE / UPDATE KONTEN ====================
    mediaForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        clearFieldErrors(mediaForm);
        formAlert.classList.add("hidden");

        const editId = mediaIdInput.value.trim();
        const isEdit = Boolean(editId);
        const type = mediaTypeSelect.value;
        const selectedFile = mediaThumbnailInput.files?.[0] || null;

        // Gunakan FormData jika ada file thumbnail (atau saat create), atau JSON saat update tanpa file
        const formData = new FormData();
        formData.append("title", mediaTitleInput.value.trim());
        formData.append("type", type);
        formData.append("genre", mediaGenreInput.value.trim());
        formData.append("duration_minutes", mediaDurationInput.value.trim());
        formData.append("release_year", mediaYearInput.value.trim());

        if (type === "movie") {
            formData.append("director", mediaDirectorInput.value.trim());
            if (mediaAgeRatingInput.value.trim()) {
                formData.append("age_rating", mediaAgeRatingInput.value.trim());
            }
        } else {
            formData.append("artist", mediaArtistInput.value.trim());
            if (mediaAlbumInput.value.trim()) {
                formData.append("album", mediaAlbumInput.value.trim());
            }
        }

        if (selectedFile) {
            formData.append("thumbnail", selectedFile);
        }

        let endpoint = "/creator-studio/media";
        let method = "POST";
        let payload = formData;

        if (isEdit) {
            endpoint = `/creator-studio/media/${editId}`;
            if (selectedFile) {
                // Method spoofing Laravel agar multipart FormData + file terbaca di endpoint PUT
                formData.append("_method", "PUT");
                method = "POST";
                payload = formData;
            } else {
                method = "PUT";
                payload = {
                    title: mediaTitleInput.value.trim(),
                    type,
                    genre: mediaGenreInput.value.trim(),
                    duration_minutes: mediaDurationInput.value.trim() ? Number(mediaDurationInput.value.trim()) : "",
                    release_year: mediaYearInput.value.trim() ? Number(mediaYearInput.value.trim()) : "",
                    director: type === "movie" ? mediaDirectorInput.value.trim() : null,
                    age_rating: type === "movie" ? (mediaAgeRatingInput.value.trim() || null) : null,
                    artist: type === "music" ? mediaArtistInput.value.trim() : null,
                    album: type === "music" ? (mediaAlbumInput.value.trim() || null) : null,
                };
            }
        }

        setButtonLoading(mediaSubmitBtn, true, isEdit ? "MEMPERBARUI..." : "MENYIMPAN...");

        try {
            const res = await apiFetch(endpoint, {
                method,
                body: payload,
                auth: true,
                redirectOn401: true,
            });

            showToast(res?.message || (isEdit ? "Konten berhasil diperbarui." : "Konten baru berhasil dibuat."), "success");
            resetFormToCreate();
            await loadStudioMedia();
        } catch (error) {
            if (error.status === 422 && error.errors) {
                applyFieldErrors(mediaForm, error.errors);
            }
            if (error.status === 403) {
                formAlert.textContent = "Akses ditolak (403): Hanya akun role creator yang dapat mengelola konten.";
            } else {
                formAlert.textContent = error.message || "Gagal menyimpan konten.";
            }
            formAlert.className = "border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-700";
        } finally {
            setButtonLoading(mediaSubmitBtn, false);
        }
    });

    // ==================== 6. MODAL UPLOAD THUMBNAIL KHUSUS (FORMDATA) ====================
    const openUploadModal = (item) => {
        clearFieldErrors(uploadForm);
        uploadForm.reset();
        uploadAlert.classList.add("hidden");
        uploadMediaId.value = String(item.id);
        uploadTargetTitle.textContent = `Target: ${item.title} (#${item.id})`;

        if (item.thumbnail_url) {
            uploadPreviewImg.src = item.thumbnail_url;
            uploadPreviewWrap.classList.remove("hidden");
        } else {
            uploadPreviewWrap.classList.add("hidden");
        }

        uploadModal.classList.remove("hidden");
        uploadModal.classList.add("flex");
        document.body.classList.add("overflow-hidden");
    };

    const closeUploadModal = () => {
        uploadModal.classList.add("hidden");
        uploadModal.classList.remove("flex");
        document.body.classList.remove("overflow-hidden");
    };

    uploadFileInput.addEventListener("change", () => {
        const file = uploadFileInput.files?.[0];
        if (!file) return;
        const previewUrl = URL.createObjectURL(file);
        uploadPreviewImg.src = previewUrl;
        uploadPreviewWrap.classList.remove("hidden");
    });

    uploadForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        clearFieldErrors(uploadForm);
        uploadAlert.classList.add("hidden");

        const targetId = uploadMediaId.value;
        const file = uploadFileInput.files?.[0];

        const fd = new FormData();
        if (file) {
            fd.append("thumbnail", file);
        }

        setButtonLoading(uploadSubmitBtn, true, "MENGUNGGAH...");

        try {
            const res = await apiFetch(`/creator-studio/media/${targetId}/thumbnail`, {
                method: "POST",
                body: fd,
                auth: true,
                redirectOn401: true,
            });

            const uploadedUrl = res?.data?.thumbnail_url;
            showToast(
                uploadedUrl
                    ? `Thumbnail berhasil diunggah dan dapat diakses di ${uploadedUrl}`
                    : "Thumbnail konten berhasil diunggah.",
                "success"
            );
            closeUploadModal();
            await loadStudioMedia();
        } catch (error) {
            if (error.status === 422 && error.errors) {
                applyFieldErrors(uploadForm, error.errors);
            }
            uploadAlert.textContent = error.message || "Gagal mengunggah thumbnail.";
            uploadAlert.className = "border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-700";
        } finally {
            setButtonLoading(uploadSubmitBtn, false);
        }
    });

    closeUploadModalBtn.addEventListener("click", closeUploadModal);
    uploadModal.addEventListener("click", (event) => {
        if (event.target === uploadModal) closeUploadModal();
    });
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !uploadModal.classList.contains("hidden")) {
            closeUploadModal();
        }
    });

    // ==================== 7. EVENT DELEGATION LIST (EDIT, UPLOAD, DELETE) ====================
    studioList.addEventListener("click", async (event) => {
        const btn = event.target.closest("button[data-action]");
        if (!btn) return;

        const action = btn.dataset.action;
        const id = Number(btn.dataset.id);
        const item = studioItems.find((m) => m.id === id);
        if (!item) return;

        if (action === "edit") {
            populateFormForEdit(item);
            return;
        }

        if (action === "upload") {
            openUploadModal(item);
            return;
        }

        if (action === "delete") {
            const confirmed = window.confirm(`Yakin ingin menghapus "${item.title}" dari database FlipPlay?`);
            if (!confirmed) return;

            setButtonLoading(btn, true, "MENGHAPUS...");
            try {
                const res = await apiFetch(`/creator-studio/media/${id}`, {
                    method: "DELETE",
                    auth: true,
                    redirectOn401: true,
                });
                showToast(res?.message || `Konten "${item.title}" berhasil dihapus.`, "success");
                if (Number(mediaIdInput.value) === id) {
                    resetFormToCreate();
                }
                await loadStudioMedia();
            } catch (error) {
                showToast(error.message || "Gagal menghapus konten.", "error");
                setButtonLoading(btn, false);
            }
        }
    });

    mediaTypeSelect.addEventListener("change", toggleTypeFields);
    cancelEditBtn.addEventListener("click", resetFormToCreate);
    studioRetryBtn.addEventListener("click", loadStudioMedia);
    refreshStudioBtn.addEventListener("click", loadStudioMedia);
    studioTypeFilter.addEventListener("change", loadStudioMedia);

    let searchTimer = null;
    studioSearch.addEventListener("input", () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(loadStudioMedia, 300);
    });

    // ==================== 8. INIT & VERIFIKASI SESI SERVER ====================
    toggleTypeFields();
    (async () => {
        try {
            const freshUser = await refreshSessionProfile({ redirectOn401: true });
            if (freshUser && freshUser.role !== "creator") {
                window.location.replace("./login.html?reason=forbidden_creator");
                return;
            }
            await loadStudioMedia();
        } catch (error) {
            if (error.status !== 401) {
                setListState("error", error.message);
            }
        }
    })();
})();
