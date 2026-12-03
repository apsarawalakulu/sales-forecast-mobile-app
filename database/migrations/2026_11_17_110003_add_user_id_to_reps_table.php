<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Links a login (users.role = 'rep') to its sales-rep profile.
        // The FK is not declared on SQLite (ALTER TABLE cannot add one), so the
        // relationship is enforced by the application on every driver.
        Schema::table('reps', function (Blueprint $table) {
            $table->foreignId('user_id')->nullable()->unique();
        });
    }

    public function down(): void
    {
        Schema::table('reps', function (Blueprint $table) {
            $table->dropUnique(['user_id']);
            $table->dropColumn('user_id');
        });
    }
};
