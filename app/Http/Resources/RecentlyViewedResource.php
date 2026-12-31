<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class RecentlyViewedResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'media_id' => $this->media_id,
            'visited_at' => $this->visited_at?->toIso8601String(),
            'media' => new MediaResource($this->whenLoaded('media')),
        ];
    }
}
