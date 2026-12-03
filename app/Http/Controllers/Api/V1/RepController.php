<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\RepResource;
use App\Models\Rep;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class RepController extends Controller
{
    /** Rep picker for goal allocation. Company management / SEDD officers. */
    public function index(Request $request): AnonymousResourceCollection
    {
        $this->authorize('viewAny', Rep::class);

        return RepResource::collection(
            Rep::with('user')->orderBy('name')->get()
        );
    }
}
