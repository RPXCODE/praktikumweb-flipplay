<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\RecentlyViewed;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class RecentlyViewedTest extends TestCase
{
    use RefreshDatabase;

    private int $mediaSeq = 1;

    private function createMedia(array $overrides = []): Media
    {
        $n = $this->mediaSeq++;

        return Media::create(array_merge([
            'title' => "Sample Media {$n}",
            'type' => 'movie',
            'genre' => 'Drama',
            'duration_minutes' => 120,
            'release_year' => 2025,
            'director' => 'Director Test',
            'age_rating' => 'PG-13',
        ], $overrides));
    }

    public function test_guest_viewing_media_detail_succeeds_without_recording_history(): void
    {
        $media = $this->createMedia();

        $this->getJson("/api/media/{$media->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.id', $media->id);

        $this->assertDatabaseCount('recently_viewed', 0);
    }

    public function test_recently_viewed_endpoints_require_authentication(): void
    {
        $media = $this->createMedia();

        $this->getJson('/api/recently-viewed')->assertStatus(401);
        $this->deleteJson("/api/recently-viewed/{$media->id}")->assertStatus(401);
    }

    public function test_authenticated_user_viewing_media_automatically_records_and_updates_without_duplicates(): void
    {
        $user = User::factory()->create();
        $mediaA = $this->createMedia(['title' => 'Media Pertama']);
        $mediaB = $this->createMedia(['title' => 'Media Kedua']);

        $token = auth('api')->login($user);
        $headers = ['Authorization' => "Bearer {$token}"];

        // Kunjungan pertama ke Media A pada T1
        Carbon::setTestNow(Carbon::parse('2026-12-31 10:00:00'));
        $this->withHeaders($headers)
            ->getJson("/api/media/{$mediaA->id}")
            ->assertStatus(200);

        // Kunjungan ke Media B pada T2
        Carbon::setTestNow(Carbon::parse('2026-12-31 10:05:00'));
        $this->withHeaders($headers)
            ->getJson("/api/media/{$mediaB->id}")
            ->assertStatus(200);

        // Cek urutan: Media B di atas, lalu Media A
        $res1 = $this->withHeaders($headers)
            ->getJson('/api/recently-viewed')
            ->assertStatus(200);

        $this->assertCount(2, $res1->json('data'));
        $this->assertSame($mediaB->id, $res1->json('data.0.media_id'));
        $this->assertSame($mediaA->id, $res1->json('data.1.media_id'));

        // Kunjungi ulang Media A pada T3 -> harus pindah ke urutan teratas dan tidak duplikat
        Carbon::setTestNow(Carbon::parse('2026-12-31 10:10:00'));
        $this->withHeaders($headers)
            ->getJson("/api/media/{$mediaA->id}")
            ->assertStatus(200);

        $this->assertDatabaseCount('recently_viewed', 2);

        $res2 = $this->withHeaders($headers)
            ->getJson('/api/recently-viewed')
            ->assertStatus(200);

        $this->assertCount(2, $res2->json('data'));
        $this->assertSame($mediaA->id, $res2->json('data.0.media_id'));
        $this->assertSame($mediaB->id, $res2->json('data.1.media_id'));

        Carbon::setTestNow();
    }

    public function test_user_can_only_view_and_delete_their_own_recently_viewed_history(): void
    {
        $userA = User::factory()->create();
        $userB = User::factory()->create();
        $media1 = $this->createMedia();
        $media2 = $this->createMedia();

        RecentlyViewed::create([
            'user_id' => $userA->id,
            'media_id' => $media1->id,
            'visited_at' => now()->subMinutes(10),
        ]);
        RecentlyViewed::create([
            'user_id' => $userB->id,
            'media_id' => $media2->id,
            'visited_at' => now()->subMinutes(5),
        ]);

        $tokenA = auth('api')->login($userA);
        $headersA = ['Authorization' => "Bearer {$tokenA}"];

        // User A hanya melihat miliknya (media1)
        $listA = $this->withHeaders($headersA)
            ->getJson('/api/recently-viewed')
            ->assertStatus(200);
        $this->assertCount(1, $listA->json('data'));
        $this->assertSame($media1->id, $listA->json('data.0.media_id'));

        // User A tidak bisa menghapus riwayat milik User B (media2)
        $this->withHeaders($headersA)
            ->deleteJson("/api/recently-viewed/{$media2->id}")
            ->assertStatus(404);

        $this->assertDatabaseHas('recently_viewed', [
            'user_id' => $userB->id,
            'media_id' => $media2->id,
        ]);

        // User A dapat menghapus riwayat miliknya sendiri (media1)
        $this->withHeaders($headersA)
            ->deleteJson("/api/recently-viewed/{$media1->id}")
            ->assertStatus(200)
            ->assertJsonPath('status', 'success');

        $this->assertDatabaseMissing('recently_viewed', [
            'user_id' => $userA->id,
            'media_id' => $media1->id,
        ]);

        // Menghapus lagi mengembalikan 404
        $this->withHeaders($headersA)
            ->deleteJson("/api/recently-viewed/{$media1->id}")
            ->assertStatus(404);
    }
}
