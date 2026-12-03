<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\MarketingPlanController;
use App\Http\Controllers\Api\V1\RepController;
use App\Http\Controllers\Api\V1\SaleController;
use App\Http\Controllers\Api\V1\SalesGoalController;
use Illuminate\Support\Facades\Route;

/*
 * Mobile / third-party API. Versioned from day one because shipped app
 * binaries cannot be updated in lock-step with the server.
 */
Route::prefix('v1')->name('api.v1.')->group(function () {
    // Public, tightly rate limited (5 attempts / minute / email+IP).
    Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:login');
    Route::post('/auth/register', [AuthController::class, 'register'])->middleware('throttle:login');
    Route::post('/auth/forgot-password', [AuthController::class, 'forgotPassword'])
        ->middleware('throttle:login')
        ->name('auth.password.forgot');
    Route::post('/auth/reset-password', [AuthController::class, 'resetPassword'])
        ->middleware('throttle:login')
        ->name('auth.password.reset');

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/auth/me', [AuthController::class, 'me'])->name('auth.me');
        Route::post('/auth/logout', [AuthController::class, 'logout'])->name('auth.logout');
        Route::delete('/auth/account', [AuthController::class, 'destroyAccount'])
            ->name('auth.account.destroy');

        Route::get('/devices', [AuthController::class, 'devices'])->name('devices.index');
        Route::delete('/devices/{tokenId}', [AuthController::class, 'destroyDevice'])
            ->whereNumber('tokenId')
            ->name('devices.destroy');

        /*
         * Marketing plans. /template must be declared before /{plan} so it is
         * not parsed as an ID.
         */
        Route::get('/marketing-plans', [MarketingPlanController::class, 'index'])
            ->name('marketing-plans.index');
        Route::get('/marketing-plans/template', [MarketingPlanController::class, 'template'])
            ->name('marketing-plans.template');
        Route::post('/marketing-plans', [MarketingPlanController::class, 'store'])
            ->name('marketing-plans.store');
        Route::get('/marketing-plans/{plan}', [MarketingPlanController::class, 'show'])
            ->whereNumber('plan')
            ->name('marketing-plans.show');
        Route::match(['put', 'patch'], '/marketing-plans/{plan}', [MarketingPlanController::class, 'update'])
            ->whereNumber('plan')
            ->name('marketing-plans.update');
        Route::post('/marketing-plans/{plan}/review', [MarketingPlanController::class, 'review'])
            ->whereNumber('plan')
            ->name('marketing-plans.review');
        Route::delete('/marketing-plans/{plan}', [MarketingPlanController::class, 'destroy'])
            ->whereNumber('plan')
            ->name('marketing-plans.destroy');

        // Reps + live sales entry. /reps/me/sales before /reps/{rep}/sales.
        Route::get('/reps', [RepController::class, 'index'])->name('reps.index');
        Route::get('/reps/me/sales', [SaleController::class, 'mine'])->name('reps.me.sales.index');
        Route::post('/reps/me/sales', [SaleController::class, 'storeMine'])->name('reps.me.sales.store');
        Route::get('/reps/{rep}/sales', [SaleController::class, 'index'])
            ->whereNumber('rep')
            ->name('reps.sales.index');
        Route::post('/reps/{rep}/sales', [SaleController::class, 'store'])
            ->whereNumber('rep')
            ->name('reps.sales.store');

        // Sales goals, company goals and monthly targets.
        Route::get('/goals', [SalesGoalController::class, 'index'])->name('goals.index');
        Route::post('/goals', [SalesGoalController::class, 'store'])->name('goals.store');
        Route::post('/company-goals', [SalesGoalController::class, 'storeCompany'])
            ->name('company-goals.store');
        Route::get('/goals/{goal}', [SalesGoalController::class, 'show'])
            ->whereNumber('goal')
            ->name('goals.show');
        Route::match(['put', 'patch'], '/goals/{goal}/months', [SalesGoalController::class, 'updateMonths'])
            ->whereNumber('goal')
            ->name('goals.months.update');
        Route::delete('/goals/{goal}', [SalesGoalController::class, 'destroy'])
            ->whereNumber('goal')
            ->name('goals.destroy');
    });
});
