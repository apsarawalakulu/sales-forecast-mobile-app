<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateGoalMonthsRequest extends FormRequest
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
            'targets' => ['required', 'array', 'size:12'],
            'targets.*' => ['required', 'integer', 'min:0'],
            'fixed' => ['nullable', 'array'],
            'fixed.*' => ['nullable', 'boolean'],
            'as_of' => ['nullable', 'date'],
        ];
    }
}
