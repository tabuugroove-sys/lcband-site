<?php
declare(strict_types=1);
require dirname(__DIR__) . '/lib/promo-zip.php';

$method = $_SERVER['REQUEST_METHOD'];
if (!in_array($method, ['GET', 'HEAD'], true)) {
    header('Allow: GET, HEAD');
    http_response_code(405);
    exit;
}

$archive = null;
try {
    $entries = json_decode(file_get_contents(__DIR__ . '/promo.json'), true, 512, JSON_THROW_ON_ERROR);
    $archive = lcb_zip_archive($entries, dirname(__DIR__), 1796774400);
    header('Content-Type: application/zip');
    header('Content-Disposition: attachment; filename="pavel-kirsuber-promo.zip"');
    header('Content-Length: ' . $archive['length']);
    header('X-Content-Type-Options: nosniff');

    if ($method === 'GET') {
        ini_set('zlib.output_compression', '0');
        while (ob_get_level() > 0) ob_end_clean();
        lcb_zip_emit($archive, 0, $archive['length'] - 1, static function (string $chunk): void {
            echo $chunk;
        });
    }
} catch (Throwable $error) {
    if (!headers_sent()) {
        http_response_code(503);
        header('Content-Type: text/plain; charset=utf-8');
        if ($method === 'GET') echo 'Промо-материалы временно недоступны. Попробуйте ещё раз позже.';
    }
} finally {
    if ($archive !== null) lcb_zip_close($archive);
}
