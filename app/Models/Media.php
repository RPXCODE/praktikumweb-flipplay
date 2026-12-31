<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;

class Media extends Model
{
    use HasFactory;

    protected $table = 'media';

    protected $fillable = [
        'creator_id',
        'title',
        'type',
        'genre',
        'duration_minutes',
        'release_year',
        'director',
        'age_rating',
        'artist',
        'album',
        'thumbnail',
    ];

    protected $casts = [
        'creator_id' => 'integer',
        'duration_minutes' => 'integer',
        'release_year' => 'integer',
    ];

    /**
     * Relasi BelongsTo: Media dimiliki/dikelola oleh seorang Creator.
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'creator_id');
    }

    /**
     * Relasi Many-to-Many: Media dapat dimasukkan ke koleksi banyak pengguna.
     */
    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'media_user')
            ->withTimestamps();
    }

    /**
     * Relasi One-to-Many: Riwayat kunjungan pengguna terhadap media ini.
     */
    public function recentlyViewed(): HasMany
    {
        return $this->hasMany(RecentlyViewed::class);
    }

    /**
     * Accessor untuk format durasi (jam & menit).
     */
    public function getFormattedDurationAttribute(): string
    {
        $hours = intdiv((int) $this->duration_minutes, 60);
        $minutes = (int) $this->duration_minutes % 60;

        if ($hours > 0) {
            return "{$hours} jam {$minutes} menit";
        }

        return "{$minutes} menit";
    }

    /**
     * Accessor URL publik untuk file thumbnail yang tersimpan di disk 'public'.
     */
    public function getThumbnailUrlAttribute(): ?string
    {
        if (!$this->thumbnail) {
            return null;
        }

        return Storage::disk('public')->url($this->thumbnail);
    }
}
