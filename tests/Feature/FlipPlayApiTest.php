<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FlipPlayApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    private function getTokenFor(string $email, string $password = 'password123'): string
    {
        $response = $this->postJson('/api/auth/login', [
            'email' => $email,
            'password' => $password,
        ]);

        $response->assertStatus(200);

        return $response->json('access_token');
    }

    /**
     * Public Endpoint: GET /api/media (Daftar Media tanpa token)
     */
    public function test_can_list_all_media_publicly(): void
    {
        $response = $this->getJson('/api/media');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'data' => [
                    '*' => ['id', 'title', 'type', 'genre', 'duration_minutes', 'formatted_duration', 'release_year', 'thumbnail_url'],
                ],
            ]);
    }

    /**
     * Public Endpoint: GET /api/media?title=Inception (Pencarian Media berdasarkan judul)
     */
    public function test_can_search_media_by_title(): void
    {
        $response = $this->getJson('/api/media?title=Inception');

        $response->assertStatus(200)
            ->assertJsonFragment(['title' => 'Inception']);
    }

    /**
     * Public Endpoint: GET /api/media/{id} (Detail media beserta pengguna kolektor - whenLoaded)
     */
    public function test_can_show_media_detail_with_users(): void
    {
        $inception = Media::where('title', 'Inception')->firstOrFail();

        $response = $this->getJson('/api/media/' . $inception->id);

        $response->assertStatus(200)
            ->assertJsonPath('data.title', 'Inception')
            ->assertJsonStructure([
                'data' => [
                    'id',
                    'title',
                    'creator' => ['id', 'name', 'email', 'role'],
                    'collected_by_users' => [
                        '*' => ['id', 'name', 'email', 'role'],
                    ],
                ],
            ]);
    }

    /**
     * Protected Endpoint: GET /api/users/{id}/collection (Lihat koleksi pengguna dengan JWT)
     */
    public function test_can_get_user_media_collection(): void
    {
        $user = User::where('email', 'himam@example.com')->firstOrFail();
        $token = $this->getTokenFor('himam@example.com');

        $response = $this->withToken($token)->getJson("/api/users/{$user->id}/collection");

        $response->assertStatus(200)
            ->assertJsonPath('data.name', 'IQODHUL HIMAM')
            ->assertJsonStructure([
                'data' => [
                    'id',
                    'name',
                    'role',
                    'media_collection' => [
                        '*' => ['id', 'title', 'type'],
                    ],
                ],
            ]);
    }

    /**
     * Protected Endpoint: POST /api/users/{id}/collection (Attach media ke koleksi)
     */
    public function test_can_attach_media_to_user_collection(): void
    {
        $user = User::where('email', 'himam@example.com')->firstOrFail();
        $media = Media::where('title', 'Spirited Away')->firstOrFail();
        $token = $this->getTokenFor('himam@example.com');

        $response = $this->withToken($token)->postJson("/api/users/{$user->id}/collection", [
            'media_id' => $media->id,
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('status', 'success');

        $this->assertTrue($user->media()->where('media.id', $media->id)->exists());
    }

    /**
     * Protected Endpoint: Menambahkan media duplikat ke koleksi pengguna (Error 422)
     */
    public function test_attach_duplicate_media_to_user_collection_fails_with_422(): void
    {
        $user = User::where('email', 'himam@example.com')->firstOrFail();
        $inception = Media::where('title', 'Inception')->firstOrFail();
        $token = $this->getTokenFor('himam@example.com');

        $response = $this->withToken($token)->postJson("/api/users/{$user->id}/collection", [
            'media_id' => $inception->id,
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['media_id']);
    }

    /**
     * Protected Endpoint: DELETE /api/users/{id}/collection/{mediaId} (Detach media dari koleksi)
     */
    public function test_can_detach_media_from_user_collection(): void
    {
        $user = User::where('email', 'himam@example.com')->firstOrFail();
        $inception = Media::where('title', 'Inception')->firstOrFail();
        $token = $this->getTokenFor('himam@example.com');

        $response = $this->withToken($token)->deleteJson("/api/users/{$user->id}/collection/{$inception->id}");

        $response->assertStatus(200)
            ->assertJsonPath('status', 'success');

        $this->assertFalse($user->media()->where('media.id', $inception->id)->exists());
    }

    /**
     * Protected Endpoint: Detach media yang tidak ada di koleksi (Error 404)
     */
    public function test_detach_non_existing_media_returns_404(): void
    {
        $user = User::where('email', 'himam@example.com')->firstOrFail();
        $token = $this->getTokenFor('himam@example.com');

        $response = $this->withToken($token)->deleteJson("/api/users/{$user->id}/collection/9999");

        $response->assertStatus(404);
    }
}
