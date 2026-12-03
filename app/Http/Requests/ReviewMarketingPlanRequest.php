<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * EDO recommendation / approval action on a marketing plan.
 * Only the terminal review statuses are accepted here; "draft" and
 * "submitted" are set by the ordinary create/update flow.
 */
class ReviewMarketingPlanRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isOfficer() ?? false;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'approval_status' => ['required', Rule::in(['recommended', 'approved', 'rejected'])],
            'recommendation_notes' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'recommended_by' => ['sometimes', 'nullable', 'string', 'max:255'],
            'approved_at' => ['sometimes', 'nullable', 'date'],
        ];
    }
}
