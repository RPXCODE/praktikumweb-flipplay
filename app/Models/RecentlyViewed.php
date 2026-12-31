<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RecentlyViewed extends Model
{
    use HasFactory;

    protected $table = 'recently_viewed';

    protected $fillable = [
        'user_id',
        'media_id',
        'visited_at',
    ];

    protected function casts(): array
    {
        return [
            'user_id' => 'integer',
            'media_id' => 'integer',
            'visited_at' => 'datetime',
        ];
    }

    /**
     * Relasi BelongsTo: Riwayat kunjungan dimiliki oleh seorang pengguna.
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Relasi BelongsTo: Riwayat kunjungan merujuk pada satu media.
     */
    public function media(): BelongsTo
    {
        return $this->belongsTo(Media::class);
    }
}
