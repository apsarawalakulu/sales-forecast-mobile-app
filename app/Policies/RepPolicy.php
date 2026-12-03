<?php

namespace App\Policies;

use App\Models\Rep;
use App\Models\User;

class RepPolicy
{
    /** The rep picker is used by company management and SEDD officers. */
    public function viewAny(User $user): bool
    {
        return $user->isCompany() || $user->isOfficer();
    }

    /** A company user or the rep who owns this profile. */
    public function viewSales(User $user, Rep $rep): bool
    {
        return $this->ownsOrManages($user, $rep);
    }

    /** Record a sale on this rep's behalf. */
    public function recordSale(User $user, Rep $rep): bool
    {
        return $this->ownsOrManages($user, $rep);
    }

    private function ownsOrManages(User $user, Rep $rep): bool
    {
        if ($user->isCompany()) {
            return true;
        }

        return $user->isRep()
            && $user->rep !== null
            && (int) $user->rep->id === (int) $rep->id;
    }
}
