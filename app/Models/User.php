<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * `role` is intentionally listed but is never taken from public input:
     * registration always creates a `company` user (see AuthController).
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'role', // 'officer' | 'company' | 'rep'
        'organization_name',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function isOfficer(): bool
    {
        return $this->role === 'officer';
    }

    public function isCompany(): bool
    {
        return $this->role === 'company';
    }

    public function isRep(): bool
    {
        return $this->role === 'rep';
    }

    /** The sales-rep profile linked to this login, when role = 'rep'. */
    public function rep(): HasOne
    {
        return $this->hasOne(Rep::class);
    }

    public function roleLabel(): string
    {
        return match ($this->role) {
            'officer' => 'SEDD Division Officer',
            'company' => 'Company Management',
            'rep' => 'Sales Representative',
            default => 'User',
        };
    }
}
