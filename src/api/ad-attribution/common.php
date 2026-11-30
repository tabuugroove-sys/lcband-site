<?php
declare(strict_types=1);

const ATTRIBUTION_DIR = __DIR__ . '/../../../.ad-attribution';
const CAMPAIGN_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

function attribution_headers(): void {
    header('Cache-Control: private, no-store, max-age=0');
    header('Referrer-Policy: no-referrer');
    header('X-Robots-Tag: noindex, nofollow');
}

function attribution_db(): PDO {
    umask(0077);
    $db = new PDO('sqlite:' . ATTRIBUTION_DIR . '/clicks.sqlite', null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_TIMEOUT => 2,
    ]);
    $db->exec('CREATE TABLE IF NOT EXISTS clicks (
        ref TEXT PRIMARY KEY, channel TEXT NOT NULL, clicked_at TEXT NOT NULL,
        landing_path TEXT NOT NULL, yclid TEXT NOT NULL, ym_client_id TEXT NOT NULL,
        utm_source TEXT NOT NULL, utm_medium TEXT NOT NULL, utm_campaign TEXT NOT NULL,
        utm_content TEXT NOT NULL, utm_term TEXT NOT NULL
    )');
    $db->exec('CREATE INDEX IF NOT EXISTS clicks_by_time ON clicks(clicked_at)');
    return $db;
}

function attribution_text($value, int $limit): string {
    if (!is_string($value) || strlen($value) > $limit || !preg_match('//u', $value)
        || preg_match('/[\x00-\x1f\x7f]/', $value)) return '';
    return trim($value);
}
