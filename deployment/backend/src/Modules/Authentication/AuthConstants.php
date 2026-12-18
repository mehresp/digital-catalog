<?php
declare(strict_types=1);

namespace DigitalCatalog\Modules\Authentication;

final class AuthConstants
{
    public const SESSION_COOKIE_NAME = 'dc_session';
    public const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
    public const SESSION_TOUCH_INTERVAL_MS = 15 * 60 * 1000;

    public const LOGIN_THROTTLE_WINDOW_MS = 15 * 60 * 1000;
    public const LOGIN_THROTTLE_BLOCK_MS = 15 * 60 * 1000;
    public const LOGIN_IP_USER_MAX_ATTEMPTS = 5;
    public const LOGIN_USER_MAX_ATTEMPTS = 15;

    public const UPLOAD_THROTTLE_WINDOW_MS = 5 * 60 * 1000;
    public const UPLOAD_THROTTLE_BLOCK_MS = 5 * 60 * 1000;
    public const UPLOAD_USER_MAX_ATTEMPTS = 30;
}
