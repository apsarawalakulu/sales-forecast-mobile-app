<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CompanyGoal extends Model
{
    use HasFactory;

    /**
     * Explicit allow-list (was `$guarded = []`).
     *
     * @var list<string>
     */
    protected $fillable = [
        'marketing_plan_id',
        'title',
        'year',
        'total_annual_target',
        'products',
        'assigned_rep_ids',
    ];

    protected $casts = [
        'products' => 'array',
        'assigned_rep_ids' => 'array',
    ];

    public function marketingPlan()
    {
        return $this->belongsTo(MarketingPlan::class);
    }
}
