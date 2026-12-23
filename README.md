# FlipPlay — Full-Stack Web Platform (Modul 1–6)

**FlipPlay** adalah platform hiburan digital terpadu yang menggabungkan pengalaman **streaming video (Anime & Drama / Movie)**, **digital reading (Manga & Light Novel)**, **musik**, **koleksi pribadi pengguna**, serta **Creator Studio** berbasis **Laravel 12 REST API + JWT Auth + RBAC + Vanilla JavaScript & Tailwind CSS v4**.

---

## Ringkasan Fitur per Modul

- **Modul 1 (Landing Page — `frontend/index.html`):** HTML5 semantik (`<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<form>`, `<footer>`), Tailwind CSS v4 responsif bergaya editorial monokrom, menampilkan 4 kategori utama (**Anime, Drama, Manga, Light Novel**) dan formulir kontak.
- **Modul 2 (*The Vibe Grid* — `frontend/vibe-grid.html`):** Fetch Public REST GET API (Kitsu & TVMaze dengan pengecekan `response.ok`), filter 4 kategori, **Unified Search** real-time, **Aura-Based Discovery** (*High Energy, Melancholy, Binge Mode, Cozy & Fantasy*), loading/error/empty state, sanitasi XSS, dan array methods (`map`, `filter`, `find`, `some`, `reduce`, `join`).
- **Modul 3 (PHP OOP CLI — `modul-3/index.php`):** Simulasi OOP PHP dengan 5 class (`Media`, `Movie`, `Music`, `User`, `Library`), namespace, constructor, inheritance, encapsulation, type hinting, dan return type.
- **Modul 4 (Laravel 12 REST API CRUD & Relasi):** Eloquent `Media` & `User` dengan relasi Many-to-Many (`media_user`), Migration, Form Request Validation, API Resource (`whenLoaded`), pencarian judul, dan custom action *attach/detach* koleksi pengguna.
- **Modul 5 (JWT, RBAC, Creator Studio, File Upload):** Autentikasi JWT (`php-open-source-saver/jwt-auth`) dengan blacklist logout, pemisahan public/protected route, middleware `role:creator`, CRUD Creator Studio, dan unggah file thumbnail ke disk `public` (`storage:link`).
- **Modul 6 (Integrasi Frontend ↔ Backend API):** Konfigurasi CORS (`config/cors.php`), base URL & `apiFetch()` terpusat (`frontend/js/config.js`, `frontend/js/api.js`), halaman Register/Login/Logout, route guard RBAC Creator Studio, CRUD konten + upload thumbnail via `FormData`, integrasi katalog utama (`GET /api/media`), dan manajemen Koleksi Pribadi (`frontend/collection.html`).

---

## Struktur Folder Utama

```text
├── app/Http/
│   ├── Controllers/Api/     # AuthController, MediaController, CreatorStudioController, UserCollectionController
│   ├── Middleware/          # RoleMiddleware (RBAC user / creator)
│   ├── Requests/            # FormRequest validasi (Register, Login, StoreMedia, UpdateMedia, UploadThumbnail)
│   └── Resources/           # API Resources (MediaResource, UserResource)
├── config/
│   ├── auth.php             # Guard JWT (api)
│   ├── cors.php             # Konfigurasi CORS untuk frontend
│   └── jwt.php              # Konfigurasi JWT Auth
├── database/
│   ├── migrations/          # Tabel users (+role), media (+creator_id, +thumbnail), media_user
│   └── seeders/             # UserSeeder (creator & user demo) dan MediaSeeder
├── frontend/                # Frontend HTML5, Tailwind CSS v4, & Vanilla JS (Modul 1, 2, & 6)
│   ├── index.html           # Landing Page + Live Catalog Laravel API
│   ├── vibe-grid.html       # The Vibe Grid (Public API + Unified Search + Aura Discovery)
│   ├── login.html           # Halaman Login JWT
│   ├── register.html        # Halaman Register (role default user)
│   ├── collection.html      # Halaman My Collection (Relasi Many-to-Many)
│   ├── creator-studio.html  # Halaman Creator Studio (RBAC creator, CRUD & Upload FormData)
│   └── js/                  # config.js, api.js, auth.js, catalog-api.js, collection.js, creator-studio.js, vibe-grid.js
├── modul-3/                 # Arsip simulasi PHP OOP CLI (Modul 3)
├── routes/api.php           # Public routes, Protected JWT routes, & Creator Studio RBAC routes
├── tests/Feature/           # Automated PHPUnit tests (Modul 4 & Modul 5)
└── FlipPlay_API_Modul5.postman_collection.json
```

---

## Prasyarat

- PHP `>= 8.2`
- Composer `>= 2.x`
- MySQL / MariaDB (mis. XAMPP) dengan database `flipplay` (atau SQLite)
- Browser modern (Chrome / Edge / Firefox)

---

## Cara Menjalankan Backend (Laravel 12)

1. **Salin file konfigurasi environment:**
   ```bash
   cp .env.example .env
   ```
   *(Di Windows PowerShell: `Copy-Item .env.example .env`)*

2. **Install dependensi PHP:**
   ```bash
   composer install
   ```

3. **Generate Application Key & JWT Secret:**
   ```bash
   php artisan key:generate
   php artisan jwt:secret
   ```

4. **Jalankan MySQL (XAMPP), buat database `flipplay` (sesuai `.env`), lalu jalankan Migration & Seeder:**
   ```bash
   php artisan migrate --seed
   ```

5. **Buat symbolic link storage publik untuk file upload thumbnail:**
   ```bash
   php artisan storage:link
   ```

6. **Jalankan server Backend Laravel:**
   ```bash
   php artisan serve
   ```
   Backend aktif di: `http://127.0.0.1:8000` (API Base URL: `http://127.0.0.1:8000/api`).

7. **Menjalankan Automated Test (Opsional):**
   ```bash
   php artisan test
   ```

---

## Cara Menjalankan Frontend

Base URL API dikonfigurasi terpusat pada `frontend/js/config.js` (`DEFAULT_API_BASE_URL = "http://127.0.0.1:8000/api"`). CORS di `config/cors.php` sudah mengizinkan `http://127.0.0.1:5500`, `http://localhost:5500`, serta port lokal lainnya.

**Opsi 1 — PHP Built-in Server (Direkomendasikan):**
Buka terminal baru lalu jalankan:
```bash
php -S 127.0.0.1:5500 -t frontend
```
Lalu buka browser ke:
- Landing Page & Live Catalog API: `http://127.0.0.1:5500/index.html`
- The Vibe Grid (Modul 2): `http://127.0.0.1:5500/vibe-grid.html`
- Login: `http://127.0.0.1:5500/login.html`
- Register: `http://127.0.0.1:5500/register.html`
- My Collection (Protected): `http://127.0.0.1:5500/collection.html`
- Creator Studio (RBAC `creator`): `http://127.0.0.1:5500/creator-studio.html`

**Opsi 2 — VS Code Live Server:**
Klik kanan `frontend/index.html` → **Open with Live Server**.

---

## Akun Demo (Hasil `DatabaseSeeder`)

| Role | Nama | Email | Password | Akses |
| :--- | :--- | :--- | :--- | :--- |
| **`creator`** | FlipPlay Creator | `creator@flipplay.test` | `password123` | Katalog, My Collection, **Creator Studio (CRUD & Upload Thumbnail)** |
| **`user`** | IQODHUL HIMAM | `himam@example.com` | `password123` | Katalog & My Collection (**Creator Studio disembunyikan & ditolak 403**) |
| **`user`** | Demo User | `demo@example.com` | `password123` | Katalog & My Collection |

> Akun baru yang didaftarkan melalui `/register.html` (`POST /api/auth/register`) selalu mendapatkan role default `user`.

---

## Dokumentasi Endpoint API

Base URL lokal: `http://127.0.0.1:8000/api`

| Method | Endpoint | Auth | Role | Deskripsi |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | - | Registrasi akun baru (otomatis role `user`). |
| `POST` | `/api/auth/login` | Public | - | Login dan menghasilkan JWT `access_token` + data `user`. |
| `GET` | `/api/auth/me` | JWT (`auth:api`) | `user`, `creator` | Mengambil profil pengguna yang sedang login. |
| `POST` | `/api/auth/logout` | JWT (`auth:api`) | `user`, `creator` | Logout dan mem-blacklist token JWT agar tidak bisa dipakai lagi. |
| `GET` | `/api/media` | Public | - | Daftar seluruh katalog media (mendukung `?search=`, `?type=`, `?genre=`). |
| `GET` | `/api/media/{medium}` | Public | - | Detail satu media beserta creator dan daftar kolektornya. |
| `GET` | `/api/users` | JWT (`auth:api`) | `user`, `creator` | Daftar seluruh pengguna beserta jumlah koleksi media. |
| `GET` | `/api/users/{user}` | JWT (`auth:api`) | `user`, `creator` | Detail profil satu pengguna. |
| `GET` | `/api/users/{user}/collection` | JWT (`auth:api`) | `user`, `creator` | Mengambil koleksi media pribadi milik pengguna (`belongsToMany`). |
| `POST` | `/api/users/{user}/collection` | JWT (`auth:api`) | `user`, `creator` | Menambahkan media (`media_id`) ke koleksi pribadi pengguna (422 jika duplikat). |
| `DELETE` | `/api/users/{user}/collection/{mediaId}` | JWT (`auth:api`) | `user`, `creator` | Menghapus media dari koleksi pribadi pengguna. |
| `GET` | `/api/creator-studio/media` | JWT (`auth:api`) | **`creator`** | Daftar konten di Creator Studio. |
| `POST` | `/api/creator-studio/media` | JWT (`auth:api`) | **`creator`** | Membuat konten baru (`movie`/`music`, mendukung upload `thumbnail` opsional). |
| `GET` | `/api/creator-studio/media/{medium}` | JWT (`auth:api`) | **`creator`** | Detail konten di Creator Studio. |
| `PUT/PATCH` | `/api/creator-studio/media/{medium}` | JWT (`auth:api`) | **`creator`** | Memperbarui konten di Creator Studio (mendukung `POST` + `_method=PUT` untuk `FormData`). |
| `DELETE` | `/api/creator-studio/media/{medium}` | JWT (`auth:api`) | **`creator`** | Menghapus konten beserta file thumbnail-nya dari storage. |
| `POST` | `/api/creator-studio/media/{medium}/thumbnail` | JWT (`auth:api`) | **`creator`** | Upload/ganti thumbnail gambar (`FormData` field `thumbnail`, maks 2 MB) dan mengembalikan `thumbnail_url` publik. |

---

## Postman Collection

Repository ini menyertakan file Postman Collection siap import untuk pengujian seluruh skenario berhasil & gagal:
- `FlipPlay_API_Modul5.postman_collection.json` — Pengujian lengkap JWT Auth, Proteksi Route, RBAC, Creator Studio CRUD, dan Upload Thumbnail.
- `FlipPlay_API_Modul4.postman_collection.json` — Pengujian CRUD & Relasi Koleksi Pengguna Modul 4.
