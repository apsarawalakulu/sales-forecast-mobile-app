<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Product-wise company goal that cascades monthly targets down to reps.
 */
class CompanyCascadeRequest extends FormRequest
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
            'company_title' => ['required', 'string', 'max:150'],
            'year' => ['required', 'integer', 'min:2020', 'max:2100'],
            'marketing_plan_id' => [
                'nullable', 'integer',
                Rule::exists('marketing_plans', 'id')->whereNull('deleted_at'),
            ],
            'rep_ids' => ['nullable', 'array'],
            'rep_ids.*' => ['integer', 'distinct', 'exists:reps,id'],

            'products' => ['required', 'array', 'min:1'],
            'products.*.name' => ['required', 'string', 'max:150'],
            'products.*.annual_target' => ['required', 'numeric', 'min:0'],
            // Optional per-product monthly distribution; months are 1..12.
            'products.*.months' => ['nullable', 'array'],
            'products.*.months.*' => ['nullable', 'numeric', 'min:0'],
        ];
    }
}
