<?php
declare(strict_types=1);

namespace DigitalCatalog\Modules\QrCode;

use RuntimeException;

/**
 * Pure-PHP ISO/IEC 18004 QR Code encoder (Byte mode, ECL M, versions 1-40)
 * matching Kazuhiko Arase / node-qrcode matrix layout, SVG path output,
 * and 8-bit grayscale PNG rendering without external dependencies.
 */
final class QrEncoder
{
    private const CODEWORDS_COUNT = [
        0,
        26, 44, 70, 100, 134, 172, 196, 242, 292, 346,
        404, 466, 532, 581, 655, 733, 815, 901, 991, 1085,
        1156, 1258, 1364, 1474, 1588, 1706, 1828, 1921, 2051, 2185,
        2323, 2465, 2611, 2761, 2876, 3034, 3196, 3362, 3532, 3706,
    ];

    // EC blocks count for Error Correction Level M (versions 1..40)
    private const EC_BLOCKS_M = [
        1, 1, 1, 2, 2, 4, 4, 4, 5, 5,
        5, 8, 9, 9, 10, 10, 11, 13, 14, 16,
        17, 17, 18, 20, 21, 23, 25, 26, 28, 29,
        31, 33, 35, 37, 38, 40, 43, 45, 47, 49,
    ];

    // EC total codewords for Error Correction Level M (versions 1..40)
    private const EC_CODEWORDS_M = [
        10, 16, 26, 36, 48, 64, 72, 88, 110, 130,
        150, 176, 198, 216, 240, 280, 308, 338, 364, 416,
        442, 476, 504, 560, 588, 644, 700, 728, 784, 812,
        868, 924, 980, 1036, 1064, 1120, 1204, 1260, 1316, 1372,
    ];

    private const G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | 1;
    private const G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);
    private const G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | 1;

    /** @var array<int, int>|null */
    private static ?array $expTable = null;
    /** @var array<int, int>|null */
    private static ?array $logTable = null;

    /**
     * Builds the QR matrix (Level M, Byte mode) returning ['size' => int, 'data' => list<int> (0|1)].
     *
     * @return array{size: int, data: list<int>}
     */
    public static function encodeMatrix(string $text): array
    {
        if ($text === '') {
            throw new RuntimeException('محتوای QR Code نمی‌تواند خالی باشد.');
        }

        $bytes = array_values(unpack('C*', $text) ?: []);
        $byteLen = count($bytes);
        $version = self::selectMinVersion($byteLen);
        $codewords = self::createCodewords($bytes, $version);

        $size = $version * 4 + 17;
        $data = array_fill(0, $size * $size, 0);
        $reserved = array_fill(0, $size * $size, 0);

        self::setupFinderPattern($data, $reserved, $size, $version);
        self::setupTimingPattern($data, $reserved, $size);
        self::setupAlignmentPattern($data, $reserved, $size, $version);
        self::setupFormatInfo($data, $reserved, $size, 0);
        if ($version >= 7) {
            self::setupVersionInfo($data, $reserved, $size, $version);
        }
        self::setupData($data, $reserved, $size, $codewords);

        $bestMask = self::getBestMask($data, $reserved, $size);
        self::applyMask($bestMask, $data, $reserved, $size);
        self::setupFormatInfo($data, $reserved, $size, $bestMask);

        return ['size' => $size, 'data' => $data];
    }

    /**
     * @param array{size: int, data: list<int>} $matrix
     */
    public static function renderSvg(array $matrix, int $margin = 2): string
    {
        $size = $matrix['size'];
        $data = $matrix['data'];
        $qrCodeSize = $size + ($margin * 2);

        $path = '';
        $moveBy = 0;
        $newRow = false;
        $lineLength = 0;
        $total = count($data);

        for ($i = 0; $i < $total; $i++) {
            $col = $i % $size;
            $row = intdiv($i, $size);

            if ($col === 0 && !$newRow) {
                $newRow = true;
            }

            if ($data[$i] === 1) {
                $lineLength++;

                if (!($i > 0 && $col > 0 && $data[$i - 1] === 1)) {
                    if ($newRow) {
                        $x = $col + $margin;
                        $y = 0.5 + $row + $margin;
                        $path .= 'M' . $x . ' ' . $y;
                    } else {
                        $path .= 'm' . $moveBy . ' 0';
                    }
                    $moveBy = 0;
                    $newRow = false;
                }

                if (!($col + 1 < $size && $data[$i + 1] === 1)) {
                    $path .= 'h' . $lineLength;
                    $lineLength = 0;
                }
            } else {
                $moveBy++;
            }
        }

        $bg = '<path fill="#ffffff" d="M0 0h' . $qrCodeSize . 'v' . $qrCodeSize . 'H0z"/>';
        $fg = '<path stroke="#000000" d="' . $path . '"/>';
        $viewBox = 'viewBox="0 0 ' . $qrCodeSize . ' ' . $qrCodeSize . '"';

        return '<svg xmlns="http://www.w3.org/2000/svg" ' . $viewBox . ' shape-rendering="crispEdges">' . $bg . $fg . "</svg>\n";
    }

    /**
     * Renders an exact $width x $width 8-bit grayscale PNG without requiring GD.
     *
     * @param array{size: int, data: list<int>} $matrix
     */
    public static function renderPng(array $matrix, int $width, int $margin = 2): string
    {
        $size = $matrix['size'];
        $data = $matrix['data'];
        $totalModules = $size + ($margin * 2);
        $scale = $width / $totalModules;
        $scaledMargin = $margin * $scale;
        $limit = $width - $scaledMargin;

        $scanlines = '';
        for ($i = 0; $i < $width; $i++) {
            $rowBytes = "\x00"; // PNG filter type 0 (None)
            $inVerticalBounds = ($i >= $scaledMargin && $i < $limit);
            $iSrc = $inVerticalBounds ? min($size - 1, (int) floor(($i - $scaledMargin) / $scale)) : -1;
            $rowOffset = $iSrc >= 0 ? ($iSrc * $size) : 0;

            for ($j = 0; $j < $width; $j++) {
                $dark = false;
                if ($inVerticalBounds && $j >= $scaledMargin && $j < $limit) {
                    $jSrc = min($size - 1, (int) floor(($j - $scaledMargin) / $scale));
                    $dark = ($data[$rowOffset + $jSrc] ?? 0) === 1;
                }
                $rowBytes .= $dark ? "\x00" : "\xFF";
            }
            $scanlines .= $rowBytes;
        }

        $compressed = function_exists('gzcompress')
            ? gzcompress($scanlines, 6)
            : self::zlibUncompressed($scanlines);
        if (!is_string($compressed)) {
            throw new RuntimeException('خطا در فشرده‌سازی تصویر PNG.');
        }

        $ihdr = pack('N2CCCCC', $width, $width, 8, 0, 0, 0, 0);

        return "\x89PNG\r\n\x1A\n"
            . self::pngChunk('IHDR', $ihdr)
            . self::pngChunk('IDAT', $compressed)
            . self::pngChunk('IEND', '');
    }

    private static function pngChunk(string $type, string $data): string
    {
        return pack('N', strlen($data)) . $type . $data . pack('N', crc32($type . $data) & 0xffffffff);
    }

    private static function zlibUncompressed(string $raw): string
    {
        $len = strlen($raw);
        $out = "\x78\x01"; // zlib CMF/FLG (no compression)
        $offset = 0;
        while ($offset < $len || $len === 0) {
            $chunkSize = min(65535, $len - $offset);
            $isFinal = ($offset + $chunkSize >= $len) ? 1 : 0;
            $nlen = $chunkSize ^ 0xFFFF;
            $out .= chr($isFinal) . pack('vv', $chunkSize, $nlen) . substr($raw, $offset, $chunkSize);
            $offset += $chunkSize;
            if ($len === 0) {
                break;
            }
        }

        // Adler-32 checksum
        $s1 = 1;
        $s2 = 0;
        for ($i = 0; $i < $len; $i++) {
            $s1 = ($s1 + ord($raw[$i])) % 65521;
            $s2 = ($s2 + $s1) % 65521;
        }
        $adler = (($s2 << 16) | $s1) & 0xffffffff;
        return $out . pack('N', $adler);
    }

    private static function selectMinVersion(int $byteLength): int
    {
        for ($v = 1; $v <= 40; $v++) {
            $totalCodewords = self::CODEWORDS_COUNT[$v];
            $ecTotal = self::EC_CODEWORDS_M[$v - 1];
            $dataBits = ($totalCodewords - $ecTotal) * 8;
            $ccBits = $v < 10 ? 8 : 16;
            $usableBits = $dataBits - (4 + $ccBits);
            if ($byteLength <= intdiv($usableBits, 8)) {
                return $v;
            }
        }
        throw new RuntimeException('حجم داده برای تولید QR Code بیش از حد مجاز است.');
    }

    /**
     * @param list<int> $bytes
     * @return list<int>
     */
    private static function createCodewords(array $bytes, int $version): array
    {
        $buffer = [];
        $bitLen = 0;
        $put = static function (int $num, int $length) use (&$buffer, &$bitLen): void {
            for ($i = 0; $i < $length; $i++) {
                $bit = (($num >> ($length - $i - 1)) & 1) === 1;
                $byteIndex = intdiv($bitLen, 8);
                if (!isset($buffer[$byteIndex])) {
                    $buffer[$byteIndex] = 0;
                }
                if ($bit) {
                    $buffer[$byteIndex] |= (0x80 >> ($bitLen % 8));
                }
                $bitLen++;
            }
        };

        $ccBits = $version < 10 ? 8 : 16;
        $put(4, 4); // Mode.BYTE
        $put(count($bytes), $ccBits);
        foreach ($bytes as $b) {
            $put($b, 8);
        }

        $totalCodewords = self::CODEWORDS_COUNT[$version];
        $ecTotalCodewords = self::EC_CODEWORDS_M[$version - 1];
        $dataTotalCodewords = $totalCodewords - $ecTotalCodewords;
        $dataTotalBits = $dataTotalCodewords * 8;

        if ($bitLen + 4 <= $dataTotalBits) {
            $put(0, 4);
        }
        while (($bitLen % 8) !== 0) {
            $put(0, 1);
        }
        $remainingBytes = intdiv($dataTotalBits - $bitLen, 8);
        for ($i = 0; $i < $remainingBytes; $i++) {
            $put(($i % 2) === 1 ? 0x11 : 0xEC, 8);
        }

        $ecTotalBlocks = self::EC_BLOCKS_M[$version - 1];
        $blocksInGroup2 = $totalCodewords % $ecTotalBlocks;
        $blocksInGroup1 = $ecTotalBlocks - $blocksInGroup2;
        $totalCodewordsInGroup1 = intdiv($totalCodewords, $ecTotalBlocks);
        $dataCodewordsInGroup1 = intdiv($dataTotalCodewords, $ecTotalBlocks);
        $dataCodewordsInGroup2 = $dataCodewordsInGroup1 + 1;
        $ecCount = $totalCodewordsInGroup1 - $dataCodewordsInGroup1;

        $ecPoly = self::generateECPolynomial($ecCount);
        $offset = 0;
        $dcData = [];
        $ecData = [];
        $maxDataSize = 0;

        for ($b = 0; $b < $ecTotalBlocks; $b++) {
            $dataSize = $b < $blocksInGroup1 ? $dataCodewordsInGroup1 : $dataCodewordsInGroup2;
            $slice = array_slice($buffer, $offset, $dataSize);
            $dcData[] = $slice;
            $ecData[] = self::rsEncode($slice, $ecPoly, $ecCount);
            $offset += $dataSize;
            if ($dataSize > $maxDataSize) {
                $maxDataSize = $dataSize;
            }
        }

        $final = [];
        for ($i = 0; $i < $maxDataSize; $i++) {
            for ($r = 0; $r < $ecTotalBlocks; $r++) {
                if ($i < count($dcData[$r])) {
                    $final[] = $dcData[$r][$i];
                }
            }
        }
        for ($i = 0; $i < $ecCount; $i++) {
            for ($r = 0; $r < $ecTotalBlocks; $r++) {
                $final[] = $ecData[$r][$i];
            }
        }

        return $final;
    }

    private static function initGfTables(): void
    {
        if (self::$expTable !== null) {
            return;
        }
        $exp = array_fill(0, 512, 0);
        $log = array_fill(0, 256, 0);
        $x = 1;
        for ($i = 0; $i < 255; $i++) {
            $exp[$i] = $x;
            $log[$x] = $i;
            $x <<= 1;
            if (($x & 0x100) !== 0) {
                $x ^= 0x11D;
            }
        }
        for ($i = 255; $i < 512; $i++) {
            $exp[$i] = $exp[$i - 255];
        }
        self::$expTable = $exp;
        self::$logTable = $log;
    }

    private static function gfMul(int $x, int $y): int
    {
        if ($x === 0 || $y === 0) {
            return 0;
        }
        self::initGfTables();
        return self::$expTable[self::$logTable[$x] + self::$logTable[$y]];
    }

    /**
     * @param list<int> $p1
     * @param list<int> $p2
     * @return list<int>
     */
    private static function polyMul(array $p1, array $p2): array
    {
        $n1 = count($p1);
        $n2 = count($p2);
        $coeff = array_fill(0, $n1 + $n2 - 1, 0);
        for ($i = 0; $i < $n1; $i++) {
            for ($j = 0; $j < $n2; $j++) {
                $coeff[$i + $j] ^= self::gfMul($p1[$i], $p2[$j]);
            }
        }
        return $coeff;
    }

    /**
     * @return list<int>
     */
    private static function generateECPolynomial(int $degree): array
    {
        self::initGfTables();
        $poly = [1];
        for ($i = 0; $i < $degree; $i++) {
            $poly = self::polyMul($poly, [1, self::$expTable[$i]]);
        }
        return $poly;
    }

    /**
     * @param list<int> $data
     * @param list<int> $ecPoly
     * @return list<int>
     */
    private static function rsEncode(array $data, array $ecPoly, int $degree): array
    {
        $result = array_merge($data, array_fill(0, $degree, 0));
        $divLen = count($ecPoly);
        while (count($result) >= $divLen) {
            $coeff = $result[0];
            for ($i = 0; $i < $divLen; $i++) {
                $result[$i] ^= self::gfMul($ecPoly[$i], $coeff);
            }
            $offset = 0;
            $resLen = count($result);
            while ($offset < $resLen && $result[$offset] === 0) {
                $offset++;
            }
            $result = array_slice($result, $offset);
        }

        $start = $degree - count($result);
        if ($start > 0) {
            return array_merge(array_fill(0, $start, 0), $result);
        }
        return $result;
    }

    /**
     * @param list<int> $data
     * @param list<int> $reserved
     */
    private static function setBit(array &$data, array &$reserved, int $size, int $row, int $col, int $val, bool $isReserved): void
    {
        $idx = $row * $size + $col;
        $data[$idx] = $val;
        if ($isReserved) {
            $reserved[$idx] = 1;
        }
    }

    /**
     * @param list<int> $data
     * @param list<int> $reserved
     */
    private static function setupFinderPattern(array &$data, array &$reserved, int $size, int $version): void
    {
        $positions = [[0, 0], [$size - 7, 0], [0, $size - 7]];
        foreach ($positions as [$row, $col]) {
            for ($r = -1; $r <= 7; $r++) {
                if ($row + $r < 0 || $row + $r >= $size) {
                    continue;
                }
                for ($c = -1; $c <= 7; $c++) {
                    if ($col + $c < 0 || $col + $c >= $size) {
                        continue;
                    }
                    $dark = (
                        ($r >= 0 && $r <= 6 && ($c === 0 || $c === 6)) ||
                        ($c >= 0 && $c <= 6 && ($r === 0 || $r === 6)) ||
                        ($r >= 2 && $r <= 4 && $c >= 2 && $c <= 4)
                    ) ? 1 : 0;
                    self::setBit($data, $reserved, $size, $row + $r, $col + $c, $dark, true);
                }
            }
        }
    }

    /**
     * @param list<int> $data
     * @param list<int> $reserved
     */
    private static function setupTimingPattern(array &$data, array &$reserved, int $size): void
    {
        for ($r = 8; $r < $size - 8; $r++) {
            $val = ($r % 2 === 0) ? 1 : 0;
            self::setBit($data, $reserved, $size, $r, 6, $val, true);
            self::setBit($data, $reserved, $size, 6, $r, $val, true);
        }
    }

    /**
     * @param list<int> $data
     * @param list<int> $reserved
     */
    private static function setupAlignmentPattern(array &$data, array &$reserved, int $size, int $version): void
    {
        if ($version === 1) {
            return;
        }

        $posCount = intdiv($version, 7) + 2;
        $intervals = ($size === 145) ? 26 : ((int) ceil(($size - 13) / (2 * $posCount - 2)) * 2);
        $coords = [$size - 7];
        for ($i = 1; $i < $posCount - 1; $i++) {
            $coords[$i] = $coords[$i - 1] - $intervals;
        }
        $coords[] = 6;
        $coords = array_reverse($coords);
        $len = count($coords);

        for ($i = 0; $i < $len; $i++) {
            for ($j = 0; $j < $len; $j++) {
                if (($i === 0 && $j === 0) || ($i === 0 && $j === $len - 1) || ($i === $len - 1 && $j === 0)) {
                    continue;
                }
                $row = $coords[$i];
                $col = $coords[$j];
                for ($r = -2; $r <= 2; $r++) {
                    for ($c = -2; $c <= 2; $c++) {
                        $dark = ($r === -2 || $r === 2 || $c === -2 || $c === 2 || ($r === 0 && $c === 0)) ? 1 : 0;
                        self::setBit($data, $reserved, $size, $row + $r, $col + $c, $dark, true);
                    }
                }
            }
        }
    }

    private static function getBchDigit(int $data): int
    {
        $digit = 0;
        while ($data !== 0) {
            $digit++;
            $data >>= 1;
        }
        return $digit;
    }

    /**
     * @param list<int> $data
     * @param list<int> $reserved
     */
    private static function setupVersionInfo(array &$data, array &$reserved, int $size, int $version): void
    {
        $g18Bch = self::getBchDigit(self::G18);
        $d = $version << 12;
        while (self::getBchDigit($d) - $g18Bch >= 0) {
            $d ^= (self::G18 << (self::getBchDigit($d) - $g18Bch));
        }
        $bits = ($version << 12) | $d;

        for ($i = 0; $i < 18; $i++) {
            $row = intdiv($i, 3);
            $col = ($i % 3) + $size - 8 - 3;
            $mod = (($bits >> $i) & 1) === 1 ? 1 : 0;
            self::setBit($data, $reserved, $size, $row, $col, $mod, true);
            self::setBit($data, $reserved, $size, $col, $row, $mod, true);
        }
    }

    /**
     * @param list<int> $data
     * @param list<int> $reserved
     */
    private static function setupFormatInfo(array &$data, array &$reserved, int $size, int $maskPattern): void
    {
        // ECLevel M => bit 0
        $raw = (0 << 3) | $maskPattern;
        $g15Bch = self::getBchDigit(self::G15);
        $d = $raw << 10;
        while (self::getBchDigit($d) - $g15Bch >= 0) {
            $d ^= (self::G15 << (self::getBchDigit($d) - $g15Bch));
        }
        $bits = (($raw << 10) | $d) ^ self::G15_MASK;

        for ($i = 0; $i < 15; $i++) {
            $mod = (($bits >> $i) & 1) === 1 ? 1 : 0;

            if ($i < 6) {
                self::setBit($data, $reserved, $size, $i, 8, $mod, true);
            } elseif ($i < 8) {
                self::setBit($data, $reserved, $size, $i + 1, 8, $mod, true);
            } else {
                self::setBit($data, $reserved, $size, $size - 15 + $i, 8, $mod, true);
            }

            if ($i < 8) {
                self::setBit($data, $reserved, $size, 8, $size - $i - 1, $mod, true);
            } elseif ($i < 9) {
                self::setBit($data, $reserved, $size, 8, 15 - $i - 1 + 1, $mod, true);
            } else {
                self::setBit($data, $reserved, $size, 8, 15 - $i - 1, $mod, true);
            }
        }

        self::setBit($data, $reserved, $size, $size - 8, 8, 1, true);
    }

    /**
     * @param list<int> $data
     * @param list<int> $reserved
     * @param list<int> $codewords
     */
    private static function setupData(array &$data, array $reserved, int $size, array $codewords): void
    {
        $inc = -1;
        $row = $size - 1;
        $bitIndex = 7;
        $byteIndex = 0;
        $cwLen = count($codewords);

        for ($col = $size - 1; $col > 0; $col -= 2) {
            if ($col === 6) {
                $col--;
            }

            while (true) {
                for ($c = 0; $c < 2; $c++) {
                    $idx = $row * $size + ($col - $c);
                    if ($reserved[$idx] === 0) {
                        $dark = 0;
                        if ($byteIndex < $cwLen) {
                            $dark = (($codewords[$byteIndex] >> $bitIndex) & 1) === 1 ? 1 : 0;
                        }
                        $data[$idx] = $dark;
                        $bitIndex--;
                        if ($bitIndex === -1) {
                            $byteIndex++;
                            $bitIndex = 7;
                        }
                    }
                }

                $row += $inc;
                if ($row < 0 || $row >= $size) {
                    $row -= $inc;
                    $inc = -$inc;
                    break;
                }
            }
        }
    }

    private static function maskBit(int $pattern, int $i, int $j): int
    {
        return match ($pattern) {
            0 => (($i + $j) % 2 === 0) ? 1 : 0,
            1 => ($i % 2 === 0) ? 1 : 0,
            2 => ($j % 3 === 0) ? 1 : 0,
            3 => (($i + $j) % 3 === 0) ? 1 : 0,
            4 => ((intdiv($i, 2) + intdiv($j, 3)) % 2 === 0) ? 1 : 0,
            5 => ((($i * $j) % 2 + ($i * $j) % 3) === 0) ? 1 : 0,
            6 => (((($i * $j) % 2 + ($i * $j) % 3) % 2) === 0) ? 1 : 0,
            7 => (((($i * $j) % 3 + ($i + $j) % 2) % 2) === 0) ? 1 : 0,
            default => 0,
        };
    }

    /**
     * @param list<int> $data
     * @param list<int> $reserved
     */
    private static function applyMask(int $pattern, array &$data, array $reserved, int $size): void
    {
        for ($col = 0; $col < $size; $col++) {
            for ($row = 0; $row < $size; $row++) {
                $idx = $row * $size + $col;
                if ($reserved[$idx] === 1) {
                    continue;
                }
                $data[$idx] ^= self::maskBit($pattern, $row, $col);
            }
        }
    }

    /**
     * @param list<int> $data
     * @param list<int> $reserved
     */
    private static function getBestMask(array &$data, array &$reserved, int $size): int
    {
        $bestPattern = 0;
        $lowestPenalty = PHP_INT_MAX;

        for ($p = 0; $p < 8; $p++) {
            self::setupFormatInfo($data, $reserved, $size, $p);
            self::applyMask($p, $data, $reserved, $size);

            $penalty =
                self::penaltyN1($data, $size)
                + self::penaltyN2($data, $size)
                + self::penaltyN3($data, $size)
                + self::penaltyN4($data);

            self::applyMask($p, $data, $reserved, $size);

            if ($penalty < $lowestPenalty) {
                $lowestPenalty = $penalty;
                $bestPattern = $p;
            }
        }

        return $bestPattern;
    }

    /**
     * @param list<int> $data
     */
    private static function penaltyN1(array $data, int $size): int
    {
        $points = 0;
        for ($row = 0; $row < $size; $row++) {
            $sameCol = 0;
            $sameRow = 0;
            $lastCol = null;
            $lastRow = null;

            for ($col = 0; $col < $size; $col++) {
                $m = $data[$row * $size + $col];
                if ($m === $lastCol) {
                    $sameCol++;
                } else {
                    if ($sameCol >= 5) {
                        $points += 3 + ($sameCol - 5);
                    }
                    $lastCol = $m;
                    $sameCol = 1;
                }

                $m2 = $data[$col * $size + $row];
                if ($m2 === $lastRow) {
                    $sameRow++;
                } else {
                    if ($sameRow >= 5) {
                        $points += 3 + ($sameRow - 5);
                    }
                    $lastRow = $m2;
                    $sameRow = 1;
                }
            }

            if ($sameCol >= 5) {
                $points += 3 + ($sameCol - 5);
            }
            if ($sameRow >= 5) {
                $points += 3 + ($sameRow - 5);
            }
        }
        return $points;
    }

    /**
     * @param list<int> $data
     */
    private static function penaltyN2(array $data, int $size): int
    {
        $points = 0;
        for ($row = 0; $row < $size - 1; $row++) {
            for ($col = 0; $col < $size - 1; $col++) {
                $sum =
                    $data[$row * $size + $col]
                    + $data[$row * $size + $col + 1]
                    + $data[($row + 1) * $size + $col]
                    + $data[($row + 1) * $size + $col + 1];
                if ($sum === 4 || $sum === 0) {
                    $points++;
                }
            }
        }
        return $points * 3;
    }

    /**
     * @param list<int> $data
     */
    private static function penaltyN3(array $data, int $size): int
    {
        $points = 0;
        for ($row = 0; $row < $size; $row++) {
            $bitsCol = 0;
            $bitsRow = 0;
            for ($col = 0; $col < $size; $col++) {
                $bitsCol = (($bitsCol << 1) & 0x7FF) | $data[$row * $size + $col];
                if ($col >= 10 && ($bitsCol === 0x5D0 || $bitsCol === 0x05D)) {
                    $points++;
                }

                $bitsRow = (($bitsRow << 1) & 0x7FF) | $data[$col * $size + $row];
                if ($col >= 10 && ($bitsRow === 0x5D0 || $bitsRow === 0x05D)) {
                    $points++;
                }
            }
        }
        return $points * 40;
    }

    /**
     * @param list<int> $data
     */
    private static function penaltyN4(array $data): int
    {
        $modulesCount = count($data);
        $darkCount = array_sum($data);
        $k = (int) abs((int) ceil((($darkCount * 100) / $modulesCount) / 5) - 10);
        return $k * 10;
    }
}
