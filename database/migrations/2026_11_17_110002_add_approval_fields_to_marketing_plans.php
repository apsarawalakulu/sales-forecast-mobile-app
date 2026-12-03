<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('marketing_plans', function (Blueprint $table) {
            $table->string('approval_status')->default('draft')->index();
            $table->string('recommended_by')->nullable();
            $table->text('recommendation_notes')->nullable();
            $table->timestamp('approved_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('marketing_plans', function (Blueprint $table) {
            $table->dropColumn(['approval_status', 'recommended_by', 'recommendation_notes', 'approved_at']);
        });
    }
};
