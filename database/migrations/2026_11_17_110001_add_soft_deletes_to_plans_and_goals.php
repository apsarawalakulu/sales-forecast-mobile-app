<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('marketing_plans', function (Blueprint $table) {
            $table->softDeletes();
        });

        // Soft deletes make a plain UNIQUE(rep_id, year) index wrong: a deleted
        // goal would block re-creating one for the same rep/year. MySQL has no
        // partial indexes, so uniqueness is enforced in StoreGoalRequest and
        // CompanyGoalController instead of the database.
        Schema::table('sales_goals', function (Blueprint $table) {
            $table->softDeletes();
            $table->dropUnique(['rep_id', 'year']);
        });
    }

    public function down(): void
    {
        Schema::table('sales_goals', function (Blueprint $table) {
            $table->dropSoftDeletes();
            $table->unique(['rep_id', 'year']);
        });

        Schema::table('marketing_plans', function (Blueprint $table) {
            $table->dropSoftDeletes();
        });
    }
};
