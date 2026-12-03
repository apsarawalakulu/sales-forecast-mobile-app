<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreSaleRequest;
use App\Http\Resources\SaleResource;
use App\Models\Rep;
use App\Models\Sale;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class SaleController extends Controller
{
    /** Sales recorded by the signed-in rep. */
    public function mine(Request $request): AnonymousResourceCollection
    {
        return $this->listFor($request, $this->repFor($request));
    }

    /** Sales for a rep; company management or the owning rep. */
    public function index(Request $request, Rep $rep): AnonymousResourceCollection
    {
        $this->authorize('viewSales', $rep);

        return $this->listFor($request, $rep);
    }

    /** Record a sale for the signed-in rep. */
    public function storeMine(StoreSaleRequest $request): JsonResponse
    {
        return $this->createFor($request, $this->repFor($request));
    }

    /** Record a sale on behalf of a rep (company management). */
    public function store(StoreSaleRequest $request, Rep $rep): JsonResponse
    {
        $this->authorize('recordSale', $rep);

        return $this->createFor($request, $rep);
    }

    private function repFor(Request $request): Rep
    {
        $rep = $request->user()->rep;

        abort_unless(
            $rep instanceof Rep,
            403,
            'No sales rep profile is linked to this account.'
        );

        return $rep;
    }

    private function listFor(Request $request, Rep $rep): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = Sale::with('rep')
            ->where('rep_id', $rep->id)
            ->orderByDesc('sold_at')
            ->orderByDesc('id');

        if (! empty($filters['from'])) {
            $query->where('sold_at', '>=', Carbon::parse($filters['from'])->startOfDay());
        }

        if (! empty($filters['to'])) {
            $query->where('sold_at', '<=', Carbon::parse($filters['to'])->endOfDay());
        }

        return SaleResource::collection(
            $query->paginate((int) ($filters['per_page'] ?? 20))->withQueryString()
        );
    }

    private function createFor(StoreSaleRequest $request, Rep $rep): JsonResponse
    {
        $data = $request->validated();
        $data['rep_id'] = $rep->id;
        $data['sold_at'] = $data['sold_at'] ?? Carbon::now();

        $sale = Sale::create($data);
        $sale->load('rep');

        return (new SaleResource($sale))
            ->response()
            ->setStatusCode(201);
    }
}
