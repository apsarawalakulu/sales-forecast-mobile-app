<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreGoalRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isCompany() ?? false;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'rep_id' => ['required', 'integer', 'exists:reps,id'],
            'title' => ['required', 'string', 'max:120'],
            'year' => [
                'required', 'integer', 'min:2020', 'max:2100',
                // Soft deletes mean the database can hold an old deleted row for
                // the same rep/year, so uniqueness is a validation concern.
                Rule::unique('sales_goals', 'year')
                    ->where(fn ($q) => $q->where('rep_id', $this->input('rep_id'))->whereNull('deleted_at')),
            ],
            'baseline_amount' => ['nullable', 'integer', 'min:0'],
            'target_amount' => ['required', 'integer', 'min:1'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'year.unique' => 'This rep already has a goal for that year.',
        ];
    }
}
