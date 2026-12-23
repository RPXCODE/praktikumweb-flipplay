<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class Modul5JwtRbacUploadTest extends TestCase
{
    use RefreshDatabase;

    /**
     * Binary PNG 1x1 pixel valid untuk pengujian upload tanpa ketergantungan ekstensi GD.
     */
    private const VALID_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    private function loginAs(string $email, string $password = 'password123'): string
    {
        $response = $this->postJson('/api/auth/login', [
            'email' => $email,
            'password' => $password,
        ]);

        $response->assertStatus(200);

        return $response->json('access_token');
    }

    private function fakeValidPng(string $name = 'cover.png'): UploadedFile
    {
        return UploadedFile::fake()->createWithContent($name, base64_decode(self::VALID_PNG_BASE64));
    }

    // =========================================================================
    // 1. AUTENTIKASI JWT (register, login, me, logout)
    // =========================================================================

    public function test_register_assigns_default_role_user_and_ignores_role_input(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => 'Pengguna Baru',
            'email' => 'baru@example.com',
            'password' => 'secret123',
            'role' => 'creator', // Sengaja dikirim untuk menguji bahwa role TIDAK bisa ditentukan dari register
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('status', 'success')
            ->assertJsonPath('data.email', 'baru@example.com')
            ->assertJsonPath('data.role', 'user');

        $this->assertDatabaseHas('users', [
            'email' => 'baru@example.com',
            'role' => 'user',
        ]);
    }

    public function test_register_fails_with_validation_errors(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => '',
            'email' => 'himam@example.com', // Duplikat dari seeder
            'password' => '123', // Kurang dari 6 karakter
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'email', 'password']);
    }

    public function test_login_returns_jwt_token_and_me_returns_authenticated_user(): void
    {
        $loginResponse = $this->postJson('/api/auth/login', [
            'email' => 'himam@example.com',
            'password' => 'password123',
        ]);

        $loginResponse->assertStatus(200)
            ->assertJsonStructure([
                'status',
                'message',
                'access_token',
                'token_type',
                'expires_in',
                'user' => ['id', 'name', 'email', 'role'],
            ])
            ->assertJsonPath('token_type', 'bearer')
            ->assertJsonPath('user.role', 'user');

        $token = $loginResponse->json('access_token');

        $meResponse = $this->withToken($token)->getJson('/api/auth/me');

        $meResponse->assertStatus(200)
            ->assertJsonPath('data.email', 'himam@example.com')
            ->assertJsonPath('data.role', 'user');
    }

    public function test_login_fails_with_invalid_credentials(): void
    {
        $response = $this->postJson('/api/auth/login', [
            'email' => 'himam@example.com',
            'password' => 'salahpassword',
        ]);

        $response->assertStatus(401)
            ->assertJsonPath('status', 'error');
    }

    public function test_logout_invalidates_token_so_it_cannot_be_reused(): void
    {
        $token = $this->loginAs('himam@example.com');

        // Sebelum logout, token dapat digunakan di /api/auth/me
        $this->withToken($token)->getJson('/api/auth/me')->assertStatus(200);

        // Logout mem-blacklist token
        $this->withToken($token)->postJson('/api/auth/logout')
            ->assertStatus(200)
            ->assertJsonPath('status', 'success');

        // Reset auth guard cache di proses test agar meniru request HTTP terpisah
        $this->app['auth']->forgetGuards();

        // Menggunakan token yang sama lagi harus DITOLAK (401)
        $this->withToken($token)->getJson('/api/auth/me')
            ->assertStatus(401)
            ->assertJsonPath('status', 'error');
    }

    // =========================================================================
    // 2. MIDDLEWARE & PROTEKSI ROUTE (Public vs Protected)
    // =========================================================================

    public function test_protected_routes_reject_requests_without_token(): void
    {
        $user = User::where('email', 'himam@example.com')->firstOrFail();

        $this->getJson('/api/auth/me')->assertStatus(401);
        $this->postJson('/api/auth/logout')->assertStatus(401);
        $this->getJson('/api/users')->assertStatus(401);
        $this->getJson("/api/users/{$user->id}/collection")->assertStatus(401);
        $this->getJson('/api/creator-studio/media')->assertStatus(401);
        $this->postJson('/api/creator-studio/media', [])->assertStatus(401);
    }

    public function test_protected_route_rejects_invalid_token(): void
    {
        $this->withToken('token.tidak.valid')
            ->getJson('/api/auth/me')
            ->assertStatus(401);
    }

    // =========================================================================
    // 3. OTORISASI BERBASIS ROLE (RBAC) & PROTEKSI CREATOR STUDIO
    // =========================================================================

    public function test_seeded_creator_account_exists(): void
    {
        $this->assertDatabaseHas('users', [
            'email' => 'creator@flipplay.test',
            'role' => 'creator',
        ]);
    }

    public function test_role_user_is_forbidden_from_accessing_all_creator_studio_endpoints(): void
    {
        $userToken = $this->loginAs('himam@example.com');
        $media = Media::firstOrFail();

        $this->withToken($userToken)->getJson('/api/creator-studio/media')
            ->assertStatus(403)
            ->assertJsonPath('your_role', 'user');

        $this->withToken($userToken)->postJson('/api/creator-studio/media', [
            'title' => 'Unauthorized Film',
            'type' => 'movie',
            'genre' => 'Action',
            'duration_minutes' => 120,
            'release_year' => 2025,
            'director' => 'Someone',
        ])->assertStatus(403);

        $this->withToken($userToken)->getJson("/api/creator-studio/media/{$media->id}")
            ->assertStatus(403);

        $this->withToken($userToken)->putJson("/api/creator-studio/media/{$media->id}", [
            'genre' => 'Drama',
        ])->assertStatus(403);

        $this->withToken($userToken)->deleteJson("/api/creator-studio/media/{$media->id}")
            ->assertStatus(403);

        $this->withToken($userToken)->postJson("/api/creator-studio/media/{$media->id}/thumbnail", [
            'thumbnail' => $this->fakeValidPng(),
        ])->assertStatus(403);
    }

    // =========================================================================
    // 4. CREATOR STUDIO CRUD (KHUSUS ROLE CREATOR)
    // =========================================================================

    public function test_creator_can_perform_full_crud_in_creator_studio(): void
    {
        Storage::fake('public');
        $creatorToken = $this->loginAs('creator@flipplay.test');

        // 1. Index
        $this->withToken($creatorToken)
            ->getJson('/api/creator-studio/media')
            ->assertStatus(200)
            ->assertJsonStructure(['data' => [['id', 'title', 'type', 'thumbnail_url']]]);

        // 2. Store (Create dengan thumbnail)
        $createResponse = $this->withToken($creatorToken)->post('/api/creator-studio/media', [
            'title' => 'The Dark Knight',
            'type' => 'movie',
            'genre' => 'Action',
            'duration_minutes' => 152,
            'release_year' => 2008,
            'director' => 'Christopher Nolan',
            'age_rating' => 'PG-13',
            'thumbnail' => $this->fakeValidPng('dark-knight.png'),
        ], ['Accept' => 'application/json']);

        $createResponse->assertStatus(201)
            ->assertJsonPath('data.title', 'The Dark Knight')
            ->assertJsonPath('data.creator.role', 'creator');

        $mediaId = $createResponse->json('data.id');
        $thumbnailPath = $createResponse->json('data.thumbnail_path');
        $this->assertNotNull($thumbnailPath);
        Storage::disk('public')->assertExists($thumbnailPath);
        $this->assertStringContainsString('/storage/thumbnails/', $createResponse->json('data.thumbnail_url'));

        // 3. Show
        $this->withToken($creatorToken)
            ->getJson("/api/creator-studio/media/{$mediaId}")
            ->assertStatus(200)
            ->assertJsonPath('data.title', 'The Dark Knight');

        // 4. Update
        $this->withToken($creatorToken)
            ->putJson("/api/creator-studio/media/{$mediaId}", [
                'genre' => 'Action Crime',
                'duration_minutes' => 155,
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.genre', 'Action Crime')
            ->assertJsonPath('data.duration_minutes', 155);

        // 5. Destroy (juga menghapus file thumbnail di disk public)
        $this->withToken($creatorToken)
            ->deleteJson("/api/creator-studio/media/{$mediaId}")
            ->assertStatus(200)
            ->assertJsonPath('status', 'success');

        $this->assertDatabaseMissing('media', ['id' => $mediaId]);
        Storage::disk('public')->assertMissing($thumbnailPath);
    }

    public function test_creator_studio_store_fails_on_invalid_or_duplicate_input(): void
    {
        $creatorToken = $this->loginAs('creator@flipplay.test');

        // Judul kosong & director kosong untuk movie
        $this->withToken($creatorToken)->postJson('/api/creator-studio/media', [
            'title' => '',
            'type' => 'movie',
            'genre' => 'Action',
            'duration_minutes' => 120,
            'release_year' => 2024,
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['title', 'director']);

        // Judul duplikat (Inception sudah ada dari seeder)
        $this->withToken($creatorToken)->postJson('/api/creator-studio/media', [
            'title' => 'Inception',
            'type' => 'movie',
            'genre' => 'Sci-Fi',
            'duration_minutes' => 148,
            'release_year' => 2010,
            'director' => 'Christopher Nolan',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['title']);
    }

    // =========================================================================
    // 5. FILE UPLOAD (VALIDASI TIPE, UKURAN, DISK PUBLIC, URL PUBLIK)
    // =========================================================================

    public function test_creator_can_upload_and_replace_thumbnail_on_public_disk(): void
    {
        Storage::fake('public');
        $creatorToken = $this->loginAs('creator@flipplay.test');
        $media = Media::where('title', 'Inception')->firstOrFail();

        // Upload pertama
        $firstUpload = $this->withToken($creatorToken)->post(
            "/api/creator-studio/media/{$media->id}/thumbnail",
            ['thumbnail' => $this->fakeValidPng('inception-1.png')],
            ['Accept' => 'application/json']
        );

        $firstUpload->assertStatus(200)
            ->assertJsonPath('status', 'success');

        $firstPath = $firstUpload->json('data.thumbnail_path');
        $firstUrl = $firstUpload->json('data.thumbnail_url');

        $this->assertNotNull($firstPath);
        $this->assertStringContainsString('/storage/thumbnails/', $firstUrl);
        Storage::disk('public')->assertExists($firstPath);

        // Upload kedua menggantikan thumbnail lama dan menghapus file lama
        $secondUpload = $this->withToken($creatorToken)->post(
            "/api/creator-studio/media/{$media->id}/thumbnail",
            ['thumbnail' => $this->fakeValidPng('inception-2.png')],
            ['Accept' => 'application/json']
        );

        $secondUpload->assertStatus(200);
        $secondPath = $secondUpload->json('data.thumbnail_path');

        Storage::disk('public')->assertMissing($firstPath);
        Storage::disk('public')->assertExists($secondPath);
    }

    public function test_thumbnail_upload_rejects_invalid_file_type_and_oversized_file(): void
    {
        Storage::fake('public');
        $creatorToken = $this->loginAs('creator@flipplay.test');
        $media = Media::where('title', 'Inception')->firstOrFail();

        // Gagal: File bukan gambar (PDF)
        $pdfFile = UploadedFile::fake()->create('document.pdf', 100, 'application/pdf');
        $this->withToken($creatorToken)->post(
            "/api/creator-studio/media/{$media->id}/thumbnail",
            ['thumbnail' => $pdfFile],
            ['Accept' => 'application/json']
        )->assertStatus(422)
            ->assertJsonValidationErrors(['thumbnail']);

        // Gagal: Ukuran melebihi batas 2048 KB (2 MB)
        $oversizedPng = UploadedFile::fake()->createWithContent(
            'huge.png',
            base64_decode(self::VALID_PNG_BASE64) . str_repeat('0', 2200 * 1024)
        );
        $this->withToken($creatorToken)->post(
            "/api/creator-studio/media/{$media->id}/thumbnail",
            ['thumbnail' => $oversizedPng],
            ['Accept' => 'application/json']
        )->assertStatus(422)
            ->assertJsonValidationErrors(['thumbnail']);

        // Gagal: Tidak menyertakan file thumbnail
        $this->withToken($creatorToken)->postJson("/api/creator-studio/media/{$media->id}/thumbnail", [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['thumbnail']);
    }
}
