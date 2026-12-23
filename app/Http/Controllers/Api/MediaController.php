<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\MediaResource;
use App\Models\Media;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class MediaController extends Controller
{
    /**
     * Public Endpoint: Menampilkan daftar seluruh media yang tersedia di katalog FlipPlay.
     * Mendukung pencarian berdasarkan judul (?title=... / ?search=...) dan filter genre/type.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Media::query()->with('creator');

        if ($request->filled('title')) {
            $query->where('title', 'like', '%' . $request->query('title') . '%');
        } elseif ($request->filled('search')) {
            $query->where('title', 'like', '%' . $request->query('search') . '%');
        }

        if ($request->filled('type')) {
            $query->where('type', $request->query('type'));
        }

        if ($request->filled('genre')) {
            $query->where('genre', $request->query('genre'));
        }

        $media = $query->latest('id')->paginate($request->integer('per_page', 15));

        return MediaResource::collection($media);
    }

    /**
     * Public Endpoint: Menampilkan detail satu media beserta pembuat dan pengguna kolektornya.
     */
    public function show(Media $medium): JsonResponse
    {
        $medium->load(['creator', 'users']);

        return (new MediaResource($medium))
            ->additional([
                'status' => 'success',
                'message' => 'Detail media berhasil dimuat.',
            ])
            ->response()
            ->setStatusCode(200);
    }
}
