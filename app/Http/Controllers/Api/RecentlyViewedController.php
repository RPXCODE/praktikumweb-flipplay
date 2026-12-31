<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\RecentlyViewedResource;
use App\Models\RecentlyViewed;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class RecentlyViewedController extends Controller
{
    /**
     * Menampilkan daftar riwayat kunjungan media milik pengguna yang sedang terautentikasi.
     * Diurutkan dari kunjungan terbaru ke terlama dan bebas duplikasi di sisi backend.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $user = $request->user();

        $query = RecentlyViewed::query()
            ->where('user_id', $user->id)
            ->whereHas('media')
            ->with(['media.creator'])
            ->orderByDesc('visited_at')
            ->orderByDesc('id');

        if ($request->filled('limit')) {
            $limit = min(max($request->integer('limit', 20), 1), 100);
            $query->limit($limit);
        }

        $histories = $query->get()->unique('media_id')->values();

        return RecentlyViewedResource::collection($histories)->additional([
            'status' => 'success',
            'message' => 'Daftar riwayat kunjungan media berhasil dimuat.',
        ]);
    }

    /**
     * Menghapus media tertentu dari daftar riwayat kunjungan milik pengguna yang terautentikasi.
     */
    public function destroy(Request $request, int $mediaId): JsonResponse
    {
        $user = $request->user();

        $history = RecentlyViewed::query()
            ->where('user_id', $user->id)
            ->where('media_id', $mediaId)
            ->first();

        if (!$history) {
            return response()->json([
                'status' => 'error',
                'message' => 'Media tidak ditemukan di dalam riwayat kunjungan Anda.',
            ], 404);
        }

        $history->delete();

        return response()->json([
            'status' => 'success',
            'message' => 'Media berhasil dihapus dari riwayat kunjungan.',
        ], 200);
    }
}
