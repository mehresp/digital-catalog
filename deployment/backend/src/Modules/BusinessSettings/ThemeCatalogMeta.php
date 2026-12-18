<?php
declare(strict_types=1);

namespace DigitalCatalog\Modules\BusinessSettings;

final class ThemeCatalogMeta
{
    public const DEFAULT_THEME_ID = 'corporate';

    /**
     * @return list<array{id: string, name: string, description: string}>
     */
    public static function listThemes(): array
    {
        return [
            [
                'id' => 'corporate',
                'name' => 'رسمی (Corporate)',
                'description' => 'طراحی ساختاریافته، رسمی و دقیق مناسب برندها و شرکت‌های تجاری',
            ],
            [
                'id' => 'friendly',
                'name' => 'صمیمی (Friendly)',
                'description' => 'ظاهری گرم، نرم و خوانا مناسب فروشگاه‌ها، کافه‌ها و کسب‌وکارهای محلی',
            ],
            [
                'id' => 'creative',
                'name' => 'خلاقانه (Creative)',
                'description' => 'چیدمان مدرن و متمایز با کنتراست بالا مناسب برندهای هنری و خاص',
            ],
        ];
    }

    public static function isValidThemeId(string $id): bool
    {
        foreach (self::listThemes() as $theme) {
            if ($theme['id'] === $id) {
                return true;
            }
        }
        return false;
    }
}
