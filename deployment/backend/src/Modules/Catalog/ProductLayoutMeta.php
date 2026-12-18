<?php
declare(strict_types=1);

namespace DigitalCatalog\Modules\Catalog;

final class ProductLayoutMeta
{
    public const DEFAULT_PRODUCT_LAYOUT = 'grid';

    /**
     * @return list<array{id: string, name: string, englishLabel: string, description: string}>
     */
    public static function listLayouts(): array
    {
        return [
            [
                'id' => 'grid',
                'name' => 'نمایش شبکه‌ای (کارت‌های عمودی)',
                'englishLabel' => 'Grid View (Vertical Cards)',
                'description' => 'تصویر در بالای کارت، توضیحات در وسط و قیمت در پایین کارت',
            ],
            [
                'id' => 'list',
                'name' => 'نمایش لیستی (کارت‌های افقی)',
                'englishLabel' => 'List View (Horizontal Cards)',
                'description' => 'تصویر در سمت راست و اطلاعات و قیمت محصول در سمت چپ با ارتفاع جمع‌وجور',
            ],
        ];
    }

    public static function isValid(string $value): bool
    {
        return $value === 'grid' || $value === 'list';
    }

    public static function normalize(?string $value): string
    {
        return ($value !== null && self::isValid($value)) ? $value : self::DEFAULT_PRODUCT_LAYOUT;
    }
}
