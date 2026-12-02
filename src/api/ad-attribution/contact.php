<?php
declare(strict_types=1);
require_once __DIR__ . '/common.php';
attribution_headers();
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    http_response_code(405);
    exit;
}
// Михаил, 02.12: с русских страниц ведём в русский Telegram и на российский WhatsApp, с остальных языков — на номер в ОАЭ.
$lang = substr(attribution_text($_POST['language'] ?? '', 16), 0, 2);
$destinations = in_array($lang, ['', 'ru'], true)
    ? ['tg' => 'https://t.me/Luxurycover_ru', 'wa' => 'https://wa.me/79167111444']
    : ['tg' => 'https://t.me/+971502776169', 'wa' => 'https://wa.me/971502776169'];
$channel = attribution_text($_POST['channel'] ?? '', 2);
if (!isset($destinations[$channel])) {
    http_response_code(400);
    exit;
}
$draft = $_POST['draft'] ?? '';
if (!is_string($draft) || strlen($draft) > 3000 || !preg_match('//u', $draft)) $draft = '';
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$sameSite = in_array($origin, ['https://luxuryband.ru', 'https://www.luxuryband.ru'], true);
if ($sameSite && (int)($_SERVER['CONTENT_LENGTH'] ?? 0) <= 16384) {
    $tags = [];
    foreach (CAMPAIGN_FIELDS as $key) $tags[$key] = attribution_text($_POST[$key] ?? '', 1024);
    $yclid = attribution_text($_POST['yclid'] ?? '', 128);
    if (!preg_match('/^[a-zA-Z0-9_-]{1,128}$/D', $yclid)) $yclid = '';
    $paid = $yclid !== '' || (preg_match('/^(ya|yandex([_-]?direct)?)$/iD', $tags['utm_source'])
        && preg_match('/^(cpc|ppc|paidsearch)$/iD', $tags['utm_medium']));
    $path = attribution_text($_POST['landing_path'] ?? '', 1024);
    if (!preg_match('~^/(?!/)[^?#]*$~uD', $path)) $path = '/';
    $client = attribution_text($_POST['ym_client_id'] ?? '', 32);
    if (!preg_match('/^\d{1,32}$/D', $client)) $client = '';
    if ($paid) {
        try {
            $db = attribution_db();
            $db->beginTransaction();
            $db->prepare('DELETE FROM clicks WHERE clicked_at < ?')->execute([gmdate('Y-m-d\TH:i:s\Z', time() - 90 * 86400)]);
            $ref = 'LCB-' . bin2hex(random_bytes(12));
            $values = ['ref' => $ref, 'channel' => $channel, 'clicked_at' => gmdate('Y-m-d\TH:i:s\Z'),
                'landing_path' => $path, 'ym_client_id' => $client, 'yclid' => $yclid] + $tags;
            $columns = array_keys($values);
            $db->prepare('INSERT INTO clicks (' . implode(',', $columns) . ') VALUES (:'
                . implode(',:', $columns) . ')')->execute($values);
            $db->commit();
            $greetings = ['ru' => 'Здравствуйте! Интересует выступление группы.',
                'en' => "Hello! I’d like to book the band.", 'pt' => 'Olá! Gostaria de contratar a banda.',
                'ar' => 'مرحباً! أود الاستفسار عن حجز الفرقة.'];
            if ($draft === '') $draft = $greetings[$lang] ?? $greetings['ru'];
            $draft .= "\n" . $ref;
        } catch (Throwable $error) {
            error_log('LuxuryBand ad attribution storage unavailable');
        }
    }
}
header('Location: ' . $destinations[$channel] . ($draft === '' ? '' : '?text=' . rawurlencode($draft)), true, 303);
