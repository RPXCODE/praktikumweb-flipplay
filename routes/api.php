<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CreatorStudioController;
use App\Http\Controllers\Api\MediaController;
use App\Http\Controllers\Api\RecentlyViewedController;
use App\Http\Controllers\Api\UserCollectionController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes - FlipPlay REST API (Modul 4 + Modul 5: JWT, RBAC, File Upload)
|--------------------------------------------------------------------------
| Terpisah jelas antara Public Routes dan Protected Routes menggunakan
| Route Group dan Middleware (auth:api & role:creator).
|
*/

// =========================================================================
// 1. PUBLIC ROUTES (Dapat diakses tanpa token JWT)
// =========================================================================
Route::prefix('auth')->group(function () {
    Route::post('register', [AuthController::class, 'register'])->name('auth.register');
    Route::post('login', [AuthController::class, 'login'])->name('auth.login');
});

// Katalog media publik (Read-only)
Route::get('media', [MediaController::class, 'index'])->name('media.index');
Route::get('media/{medium}', [MediaController::class, 'show'])->name('media.show');

// =========================================================================
// 2. PROTECTED ROUTES (Wajib autentikasi JWT melalui middleware auth:api)
// =========================================================================
Route::middleware('auth:api')->group(function () {

    // Autentikasi user aktif
    Route::prefix('auth')->group(function () {
        Route::post('logout', [AuthController::class, 'logout'])->name('auth.logout');
        Route::get('me', [AuthController::class, 'me'])->name('auth.me');
    });

    // Pengguna & Koleksi Pribadi (dapat diakses role user maupun creator)
    Route::get('users', [UserCollectionController::class, 'index'])->name('users.index');
    Route::get('users/{user}', [UserCollectionController::class, 'show'])->name('users.show');
    Route::get('users/{user}/collection', [UserCollectionController::class, 'getCollection'])->name('users.collection.index');
    Route::post('users/{user}/collection', [UserCollectionController::class, 'attachMedia'])->name('users.collection.attach');
    Route::delete('users/{user}/collection/{mediaId}', [UserCollectionController::class, 'detachMedia'])->name('users.collection.detach');

    // Recently Viewed (Riwayat Kunjungan Media Pribadi)
    Route::get('recently-viewed', [RecentlyViewedController::class, 'index'])->name('recently-viewed.index');
    Route::delete('recently-viewed/{mediaId}', [RecentlyViewedController::class, 'destroy'])->name('recently-viewed.destroy');

    // =====================================================================
    // 3. CREATOR STUDIO ROUTES (Wajib JWT + Role 'creator' melalui RBAC)
    // =====================================================================
    Route::middleware('role:creator')
        ->prefix('creator-studio')
        ->name('creator-studio.')
        ->group(function () {
            Route::apiResource('media', CreatorStudioController::class);
            Route::post('media/{medium}/thumbnail', [CreatorStudioController::class, 'uploadThumbnail'])
                ->name('media.thumbnail');
        });
});
