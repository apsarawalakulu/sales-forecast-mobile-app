<?php

namespace App\Http\Resources;

use App\Models\Sale;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Sale */
class SaleResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'rep_id' => $this->rep_id,
            'rep' => RepResource::make($this->whenLoaded('rep')),
            'amount' => (int) $this->amount,
            'sold_at' => $this->sold_at?->toIso8601String(),
            'note' => $this->note,
            'product' => $this->product,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
