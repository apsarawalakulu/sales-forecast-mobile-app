<?php

namespace App\Policies;

use App\Models\SalesGoal;
use App\Models\User;

class SalesGoalPolicy
{
    /** Every signed-in user may see the goal list (web behaves this way today). */
    public function viewAny(User $user): bool
    {
        return true;
    }

    /**
     * Read access. Company managers and SEDD officers may read any goal;
     * a rep may only read the goal attached to their own rep profile.
     */
    public function view(User $user, SalesGoal $goal): bool
    {
        if ($user->isRep()) {
            return $user->rep !== null && (int) $goal->rep_id === (int) $user->rep->id;
        }

        return true;
    }

    /** Only the company management team assigns targets. */
    public function create(User $user): bool
    {
        return $user->isCompany();
    }

    public function update(User $user, SalesGoal $goal): bool
    {
        return $user->isCompany();
    }

    public function delete(User $user, SalesGoal $goal): bool
    {
        return $user->isCompany();
    }
}
