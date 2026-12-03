<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Web + API login: 5 attempts per minute per email/IP pair.
        RateLimiter::for('login', function (Request $request) {
            return Limit::perMinute(5)->by(
                strtolower((string) $request->input('email')).'|'.$request->ip()
            );
        });

        // API traffic: per device token when present, per IP for guests.
        // Keyed by the bearer token (hashed) because the api middleware group
        // runs before auth:sanctum, so $request->user() is still null here.
        RateLimiter::for('api', function (Request $request) {
            $token = $request->bearerToken();

            if ($token) {
                return Limit::perMinute(120)->by('token:'.hash('sha256', $token));
            }

            return Limit::perMinute(30)->by('ip:'.$request->ip());
        });
    }
}
