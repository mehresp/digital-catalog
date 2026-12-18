<?php
declare(strict_types=1);

namespace DigitalCatalog\Modules\Products;

use DigitalCatalog\Shared\Errors\ValidationError;

final class ProductPriceValidator
{
    public const PRICE_AMOUNT_REGEX = '/^(0|[1-9]\d{0,17})$/';

    /**
     * @return array{priceAmount: ?string, priceText: ?string}
     */
    public static function validate(string $priceType, mixed $priceAmount, mixed $priceText): array
    {
        if ($priceType === 'FIXED') {
            $rawAmount = is_string($priceAmount) || is_int($priceAmount)
                ? trim((string) $priceAmount)
                : '';

            if ($rawAmount === '' || preg_match(self::PRICE_AMOUNT_REGEX, $rawAmount) !== 1) {
                throw new ValidationError(
                    'برای قیمت ثابت، مبلغ صحیح و مجاز (حداکثر ۱۸ رقم به تومان) الزامی است.',
                    [['field' => 'priceAmount', 'message' => 'مبلغ نامعتبر است.']],
                );
            }

            if ($priceText !== null && trim((string) $priceText) !== '') {
                throw new ValidationError(
                    'در حالت قیمت ثابت، متن قیمت باید خالی باشد.',
                    [['field' => 'priceText', 'message' => 'متن قیمت باید خالی باشد.']],
                );
            }

            return [
                'priceAmount' => $rawAmount,
                'priceText' => null,
            ];
        }

        if ($priceType !== 'CUSTOM') {
            throw new ValidationError(
                'نوع قیمت نامعتبر است.',
                [['field' => 'priceType', 'message' => 'نوع قیمت نامعتبر است.']],
            );
        }

        $trimmedText = is_string($priceText) ? trim($priceText) : '';
        if ($trimmedText === '') {
            throw new ValidationError(
                'برای قیمت متنی، واردکردن متن قیمت الزامی است.',
                [['field' => 'priceText', 'message' => 'متن قیمت الزامی است.']],
            );
        }

        if ($priceAmount !== null && trim((string) $priceAmount) !== '') {
            throw new ValidationError(
                'در حالت قیمت متنی، مبلغ عددی باید خالی باشد.',
                [['field' => 'priceAmount', 'message' => 'مبلغ عددی باید خالی باشد.']],
            );
        }

        return [
            'priceAmount' => null,
            'priceText' => $trimmedText,
        ];
    }
}
