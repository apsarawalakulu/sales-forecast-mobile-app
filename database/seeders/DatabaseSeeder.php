<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     *
     * Order matters: the demo users must exist before the forecast seeder
     * creates Nimal's goal, and the plan seeder only runs on an empty table.
     */
    public function run(): void
    {
        $this->call([
            AdminUserSeeder::class,
            ForecastDemoSeeder::class,
            MarketingPlanDemoSeeder::class,
        ]);
    }
}
