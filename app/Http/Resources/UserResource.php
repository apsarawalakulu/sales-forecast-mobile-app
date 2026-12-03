<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\User */
class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role,
            'role_label' => $this->roleLabel(),
            'organization_name' => $this->organization_name,
            'is_officer' => $this->isOfficer(),
            'is_company' => $this->isCompany(),
            'is_rep' => $this->isRep(),
            'rep' => $this->whenLoaded('rep', fn () => $this->rep ? [
                'id' => $this->rep->id,
                'name' => $this->rep->name,
            ] : null),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
