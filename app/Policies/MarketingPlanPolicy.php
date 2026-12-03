<?php

namespace App\Policies;

use App\Models\MarketingPlan;
use App\Models\User;

class MarketingPlanPolicy
{
    /** Any signed-in user may browse and read plans. */
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, MarketingPlan $plan): bool
    {
        return true;
    }

    /** Only SEDD division officers may create or change plan documents. */
    public function create(User $user): bool
    {
        return $user->isOfficer();
    }

    public function update(User $user, MarketingPlan $plan): bool
    {
        return $user->isOfficer();
    }

    public function delete(User $user, MarketingPlan $plan): bool
    {
        return $user->isOfficer();
    }

    /**
     * EDO recommendation / approval. Same population as editing today:
     * SEDD division officers.
     */
    public function review(User $user, MarketingPlan $plan): bool
    {
        return $user->isOfficer();
    }

    public function restore(User $user, MarketingPlan $plan): bool
    {
        return $user->isOfficer();
    }

    public function forceDelete(User $user, MarketingPlan $plan): bool
    {
        return $user->isOfficer();
    }
}
