<?php
declare(strict_types=1);
require_once __DIR__ . '/common.php';
attribution_headers();
header('Content-Type: application/json; charset=utf-8');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    http_response_code(405);
    exit;
}
$token = @file_get_contents(ATTRIBUTION_DIR . '/lookup-token');
if ($token === false || strlen(trim($token)) < 32) {
    http_response_code(503);
    exit;
}
$auth = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
if ($auth === '' && function_exists('getallheaders')) $auth = array_change_key_case(getallheaders())['authorization'] ?? '';
if (!hash_equals('Bearer ' . trim($token), $auth)) {
    http_response_code(401);
    exit;
}
$input = json_decode(file_get_contents('php://input', false, null, 0, 256), true);
$ref = $input['ref'] ?? null;
if (!is_string($ref) || !preg_match('/^LCB-[a-f0-9]{24}$/D', $ref)) {
    http_response_code(400);
    exit;
}
try {
    $db = attribution_db();
    $row = $db->prepare('SELECT ref,channel,clicked_at,landing_path,yclid,ym_client_id,utm_source,
        utm_medium,utm_campaign,utm_content,utm_term FROM clicks WHERE ref = ? AND clicked_at >= ?');
    $row->execute([$ref, gmdate('Y-m-d\TH:i:s\Z', time() - 90 * 86400)]);
    $click = $row->fetch(PDO::FETCH_ASSOC);
    if (!$click) {
        http_response_code(404);
        exit;
    }
    echo json_encode($click, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
} catch (Throwable $error) {
    http_response_code(503);
}
