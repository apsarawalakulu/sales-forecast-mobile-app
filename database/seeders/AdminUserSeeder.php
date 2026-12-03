<?php

namespace Database\Seeders;

use App\Models\Rep;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AdminUserSeeder extends Seeder
{
    /**
     * Run the database seeds.
     *
     * The *.gov.lk accounts are the ones the mobile app's Quick Demo Login
     * card uses. The older @sedd.lk / @agrofoods.lk accounts are kept so
     * existing demos and bookmarks keep working.
     */
    public function run(): void
    {
        // 1. Division Officer (SEDD Official)
        User::updateOrCreate(
            ['email' => 'officer@sedd.lk'],
            [
                'name' => 'K. Wickramasinghe (SEDD Officer)',
                'role' => 'officer',
                'organization_name' => 'Small Enterprise Development Division',
                'password' => Hash::make('officer123'),
            ]
        );

        // Mobile demo: EDO Officer
        User::updateOrCreate(
            ['email' => 'officer@sedd.gov.lk'],
            [
                'name' => 'K. Wickramasinghe (SEDD Officer)',
                'role' => 'officer',
                'organization_name' => 'Small Enterprise Development Division',
                'password' => Hash::make('officer123'),
            ]
        );

        // Also keep/update admin@sedd.lk as officer
        User::updateOrCreate(
            ['email' => 'admin@sedd.lk'],
            [
                'name' => 'SEDD Enterprise Officer',
                'role' => 'officer',
                'organization_name' => 'Small Enterprise Development Division',
                'password' => Hash::make('password123'),
            ]
        );

        // 2. Company Management Team (Entrepreneur / Sales Team Manager)
        User::updateOrCreate(
            ['email' => 'company@agrofoods.lk'],
            [
                'name' => 'Sunimal Perera (Company Manager)',
                'role' => 'company',
                'organization_name' => 'Ceylon Pure Agro Foods',
                'password' => Hash::make('company123'),
            ]
        );

        // Mobile demo: Company
        User::updateOrCreate(
            ['email' => 'company@sedd.gov.lk'],
            [
                'name' => 'Sunimal Perera (Company Manager)',
                'role' => 'company',
                'organization_name' => 'Ceylon Pure Agro Foods',
                'password' => Hash::make('company123'),
            ]
        );

        // 3. Sales Rep login, linked to the Nimal Perera rep profile.
        $repUser = User::updateOrCreate(
            ['email' => 'rep@sedd.gov.lk'],
            [
                'name' => 'Nimal Perera (Sales Rep)',
                'role' => 'rep',
                'organization_name' => 'Ceylon Pure Agro Foods',
                'password' => Hash::make('rep123'),
            ]
        );

        $nimal = Rep::firstOrCreate(['name' => 'Nimal Perera']);
        $nimal->update(['user_id' => $repUser->id]);
    }
}
