<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\CompanyCascadeRequest;
use App\Http\Requests\StoreGoalRequest;
use App\Http\Requests\UpdateGoalMonthsRequest;
use App\Http\Resources\CompanyGoalResource;
use App\Http\Resources\SalesGoalResource;
use App\Models\CompanyGoal;
use App\Models\SalesGoal;
use App\Services\ForecastService;
use App\Services\GoalService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

class SalesGoalController extends Controller
{
    public function __construct(
        private ForecastService $forecast,
        private GoalService $goals,
    ) {}

    /**
     * Company goals + rep goals with progress. A rep account only sees its own
     * rep goal and the company goals it is assigned to.
     */
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', SalesGoal::class);

        $user = $request->user();
        $repId = $user->isRep() ? $user->rep?->id : null;

        $goalsQuery = SalesGoal::with('rep')
            ->orderByDesc('year')
            ->orderByDesc('id');

        if ($user->isRep()) {
            $goalsQuery->where('rep_id', $repId ?? 0);
        }

        $goals = $goalsQuery->get()->each(function (SalesGoal $goal) {
            $goal->achieved = $this->forecast->yearAchieved($goal);
        });

        $companyGoals = CompanyGoal::orderByDesc('year')
            ->orderByDesc('id')
            ->get();

        if ($user->isRep()) {
            $companyGoals = $companyGoals->filter(
                fn (CompanyGoal $goal) => in_array(
                    (int) $repId,
                    array_map('intval', $goal->assigned_rep_ids ?? []),
                    true
                )
            )->values();
        }

        $companyGoals->each(function (CompanyGoal $goal) use ($user, $repId) {
            // A rep sees only their own slice of the company target, not the
            // whole company's sales.
            $repIds = $user->isRep()
                ? [(int) $repId]
                : array_map('intval', $goal->assigned_rep_ids ?? []);

            $goal->achieved = $this->forecast->yearAchievedForReps($repIds, (int) $goal->year);
        });

        return response()->json([
            'data' => [
                'company_goals' => CompanyGoalResource::collection($companyGoals)->resolve(),
                'goals' => SalesGoalResource::collection($goals)->resolve(),
            ],
        ]);
    }

    /** The 12-month grid, capped at ?as_of=YYYY-MM-DD. */
    public function show(Request $request, SalesGoal $goal): JsonResponse
    {
        $this->authorize('view', $goal);

        $data = $request->validate(['as_of' => ['nullable', 'date']]);

        $asOf = ! empty($data['as_of'])
            ? Carbon::parse($data['as_of'])->startOfDay()
            : Carbon::today();

        $goal->load('rep', 'months');

        return $this->gridResponse($goal, $asOf, $this->forecast->grid($goal, $asOf));
    }

    /** Create a single-rep annual goal with 12 equal monthly targets. */
    public function store(StoreGoalRequest $request): JsonResponse
    {
        $this->authorize('create', SalesGoal::class);

        $goal = $this->goals->createSingle($request->validated());
        $goal->load('rep', 'months');

        return (new SalesGoalResource($goal))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Product-wise company goal that cascades monthly targets to every
     * selected rep.
     */
    public function storeCompany(CompanyCascadeRequest $request): JsonResponse
    {
        $this->authorize('create', SalesGoal::class);

        $result = $this->goals->createCompanyCascade($request->validated());

        foreach ($result['goals'] as $goal) {
            $goal->load('rep', 'months');
        }

        return response()->json([
            'data' => [
                'company_goal' => (new CompanyGoalResource($result['company_goal']))->resolve(),
                'goals' => SalesGoalResource::collection($result['goals'])->resolve(),
            ],
        ], 201);
    }

    /**
     * Save month targets and rebalance the non-fixed months. Returns 422 when
     * the fixed months alone exceed the annual goal.
     */
    public function updateMonths(UpdateGoalMonthsRequest $request, SalesGoal $goal): JsonResponse
    {
        $this->authorize('update', $goal);

        $rawTargets = $request->input('targets');
        $targets = [];

        // Accept either a month-keyed object (web) or a plain 12-element list
        // (natural for mobile clients): index 0 => month 1.
        if (array_is_list($rawTargets) && count($rawTargets) === 12) {
            foreach ($rawTargets as $index => $amount) {
                $targets[$index + 1] = (int) $amount;
            }
        } else {
            foreach ($rawTargets as $month => $amount) {
                $targets[(int) $month] = (int) $amount;
            }
        }
        ksort($targets);

        if (array_keys($targets) !== range(1, 12)) {
            throw ValidationException::withMessages([
                'targets' => ['Targets must cover months 1 through 12.'],
            ]);
        }

        $rawFixed = $request->input('fixed', []);
        $fixed = [];

        if (array_is_list($rawFixed) && count($rawFixed) === 12) {
            foreach ($rawFixed as $index => $value) {
                $fixed[$index + 1] = (bool) $value;
            }
        } else {
            foreach ($rawFixed as $month => $value) {
                $fixed[(int) $month] = (bool) $value;
            }
        }

        $result = $this->goals->updateMonths($goal, $targets, $fixed);

        if (! $result['ok']) {
            return response()->json([
                'message' => $result['message'],
                'errors' => ['rebalance' => [$result['message']]],
            ], 422);
        }

        $asOf = $request->filled('as_of')
            ? Carbon::parse($request->input('as_of'))->startOfDay()
            : Carbon::today();

        $goal->load('rep', 'months');

        return $this->gridResponse(
            $goal,
            $asOf,
            $this->forecast->grid($goal, $asOf),
            'Monthly targets saved.'
        );
    }

    public function destroy(SalesGoal $goal): Response
    {
        $this->authorize('delete', $goal);

        $goal->delete();

        return response()->noContent();
    }

    /**
     * @param  array<string, mixed>  $grid
     */
    private function gridResponse(
        SalesGoal $goal,
        Carbon $asOf,
        array $grid,
        ?string $message = null,
    ): JsonResponse {
        $summary = $grid;
        unset($summary['cells']);

        $payload = [
            'data' => [
                'goal' => (new SalesGoalResource($goal))->resolve(),
                'as_of' => $asOf->toDateString(),
                'summary' => $summary,
                'cells' => $grid['cells'],
            ],
        ];

        if ($message !== null) {
            $payload['message'] = $message;
        }

        return response()->json($payload);
    }
}
