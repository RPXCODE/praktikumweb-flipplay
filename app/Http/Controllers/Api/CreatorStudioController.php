<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreMediaRequest;
use App\Http\Requests\UpdateMediaRequest;
use App\Http\Requests\UploadThumbnailRequest;
use App\Http\Resources\MediaResource;
use App\Models\Media;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Storage;

class CreatorStudioController extends Controller
{
    /**
     * Menampilkan daftar konten pada Creator Studio (khusus role creator).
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
     * Menambahkan konten baru melalui Creator Studio (mendukung upload thumbnail opsional).
     */
    public function store(StoreMediaRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['creator_id'] = auth('api')->id();

        if ($request->hasFile('thumbnail')) {
            $data['thumbnail'] = $request->file('thumbnail')->store('thumbnails', 'public');
        }

        $media = Media::create($data);
        $media->load('creator');

        return (new MediaResource($media))
            ->additional([
                'status' => 'success',
                'message' => 'Konten media baru berhasil dibuat di Creator Studio.',
            ])
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Menampilkan detail satu konten pada Creator Studio beserta relasi creator dan kolektor.
     */
    public function show(Media $medium): JsonResponse
    {
        $medium->load(['creator', 'users']);

        return (new MediaResource($medium))
            ->additional([
                'status' => 'success',
                'message' => 'Detail konten Creator Studio berhasil dimuat.',
            ])
            ->response()
            ->setStatusCode(200);
    }

    /**
     * Memperbarui konten melalui Creator Studio (mendukung penggantian thumbnail opsional).
     */
    public function update(UpdateMediaRequest $request, Media $medium): JsonResponse
    {
        $data = $request->validated();

        if ($request->hasFile('thumbnail')) {
            if ($medium->thumbnail && Storage::disk('public')->exists($medium->thumbnail)) {
                Storage::disk('public')->delete($medium->thumbnail);
            }

            $data['thumbnail'] = $request->file('thumbnail')->store('thumbnails', 'public');
        }

        $medium->update($data);

        return (new MediaResource($medium->fresh(['creator'])))
            ->additional([
                'status' => 'success',
                'message' => 'Konten media di Creator Studio berhasil diperbarui.',
            ])
            ->response()
            ->setStatusCode(200);
    }

    /**
     * Menghapus konten (dan file thumbnail-nya jika ada) dari Creator Studio.
     */
    public function destroy(Media $medium): JsonResponse
    {
        if ($medium->thumbnail && Storage::disk('public')->exists($medium->thumbnail)) {
            Storage::disk('public')->delete($medium->thumbnail);
        }

        $medium->delete();

        return response()->json([
            'status' => 'success',
            'message' => 'Konten media berhasil dihapus dari Creator Studio.',
        ], 200);
    }

    /**
     * Mengunggah atau memperbarui thumbnail gambar konten dan mengembalikan URL publiknya.
     */
    public function uploadThumbnail(UploadThumbnailRequest $request, Media $medium): JsonResponse
    {
        if ($medium->thumbnail && Storage::disk('public')->exists($medium->thumbnail)) {
            Storage::disk('public')->delete($medium->thumbnail);
        }

        $path = $request->file('thumbnail')->store('thumbnails', 'public');

        $medium->update([
            'thumbnail' => $path,
        ]);

        return (new MediaResource($medium->fresh(['creator'])))
            ->additional([
                'status' => 'success',
                'message' => 'Thumbnail konten berhasil diunggah.',
            ])
            ->response()
            ->setStatusCode(200);
    }
}
