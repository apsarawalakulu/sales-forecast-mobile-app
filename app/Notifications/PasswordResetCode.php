<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Emails a short, single-use code for the mobile password-reset flow.
 *
 * The app cannot open a web reset link, so this notification sends a 6-digit
 * code the user types into the reset screen. The code is stored hashed in the
 * password_reset_tokens table.
 */
class PasswordResetCode extends Notification
{
    use Queueable;

    public function __construct(public string $code) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $minutes = (int) config('auth.passwords.users.expire', 60);

        return (new MailMessage)
            ->subject('Your SEDD Sales Forecast password reset code')
            ->greeting('Password reset requested')
            ->line('Use the code below to reset your SEDD Sales Forecast password.')
            ->line("**{$this->code}**")
            ->line("This code expires in {$minutes} minutes and can only be used once.")
            ->line('If you did not request a password reset, you can safely ignore this email.');
    }
}
