<?php
// Both the shared page and its JPEG are derived from the published gallery.
// Never accept an image path, an upload or a remote URL from a visitor.
$origin = 'https://luxuryband.ru';
$root = dirname(__DIR__);
$english = ($_GET['lang'] ?? '') === 'en';
$isImage = isset($_GET['preview']);
$raw = $_GET[$isImage ? 'preview' : 'looks'] ?? '';

function unavailable($status) {
    http_response_code($status);
    header('Cache-Control: no-store');
    exit;
}

if (!is_string($raw) || strlen($raw) > 1024 ||
    !preg_match('/^[a-z0-9-]+(?:,[a-z0-9-]+){0,31}$/D', $raw)) {
    unavailable(404);
}
$requested = array_fill_keys(explode(',', $raw), true);
$html = file_get_contents($root . ($english ? '/en' : '') . '/costumes/index.html');
if (!$html) unavailable(503);

// Retain the gallery order, its original numbers and only the requested tiles.
// The HTML is also the allowlist, including for direct requests to the image.
$photos = [];
$html = preg_replace_callback('~<li data-look="([a-z0-9-]+)"[^>]*>.*?</li>~s',
    static function ($match) use ($requested, &$photos, $root) {
        $slug = $match[1];
        if (!isset($requested[$slug])) return '';
        if (!preg_match('~data-costume-photo\s+data-title="([^"]+)"~', $match[0], $title)) unavailable(503);
        $file = $root . '/assets/costumes/' . $slug . '.jpg';
        $size = getimagesize($file);
        if (!$size || $size[2] !== IMAGETYPE_JPEG || !$size[1]) unavailable(503);
        $photos[$slug] = [
            'file' => $file, 'w' => $size[0], 'h' => $size[1], 'ratio' => $size[0] / $size[1],
            'label' => html_entity_decode($title[1], ENT_QUOTES | ENT_HTML5, 'UTF-8'),
        ];
        return $match[0];
    }, $html);
if (!$html) unavailable(503);
if (!$photos || count($photos) !== count($requested)) unavailable(404);

// Justified rows: vary the tile widths rather than cropping heads or outfits.
function layoutPhotos($photos) {
    $width = 1200;
    $gap = 5;
    $rows = max(1, (int) round(sqrt(array_sum(array_column($photos, 'ratio')) / 1.6)));
    $y = 0;
    $tiles = [];
    for ($left = $rows; $left > 0; --$left) {
        $row = array_splice($photos, 0, (int) ceil(count($photos) / $left));
        $available = $width - (count($row) - 1) * $gap;
        $scale = $available / array_sum(array_column($row, 'ratio'));
        $height = (int) round($scale);
        $x = 0;
        foreach ($row as $i => $photo) {
            $w = $i === count($row) - 1 ? $width - $x : (int) round($scale * $photo['ratio']);
            $tiles[] = [$photo, $x, $y, $w, $height];
            $x += $w + $gap;
        }
        $y += $height + $gap;
    }
    return [$width, $y - $gap, $tiles];
}

$single = count($photos) === 1;
if ($single) {
    $first = reset($photos);
    $width = $first['w'];
    $height = $first['h'];
} else {
    [$width, $height, $tiles] = layoutPhotos(array_values($photos));
}

if ($isImage) {
    header('Content-Type: image/jpeg');
    header('Cache-Control: public, max-age=86400');
    if ($_SERVER['REQUEST_METHOD'] === 'HEAD') exit;
    if ($single) {
        readfile($first['file']);
        exit;
    }
    if (!function_exists('imagecreatefromjpeg') || !function_exists('imagejpeg')) unavailable(503);
    $canvas = imagecreatetruecolor($width, $height);
    imagefill($canvas, 0, 0, imagecolorallocate($canvas, 250, 249, 246));
    foreach ($tiles as [$photo, $x, $y, $w, $h]) {
        $src = imagecreatefromjpeg($photo['file']);
        if (!$src) unavailable(503);
        imagecopyresampled($canvas, $src, $x, $y, 0, 0, $w, $h, $photo['w'], $photo['h']);
        unset($src);
    }
    imagejpeg($canvas, null, 82);
    exit;
}

$key = rawurlencode(implode(',', array_keys($photos)));
$endpoint = $origin . '/costumes/share.php?';
$lang = $english ? '&lang=en' : '';
$url = $endpoint . 'looks=' . $key . $lang;
$image = $single ? $origin . '/assets/costumes/' . key($photos) . '.jpg'
                 : $endpoint . 'preview=' . $key . $lang;
$title = ($english ? 'Costume selection' : 'Подборка костюмов') . ' | Luxury Cover Band';
$description = implode(' · ', array_column($photos, 'label'));

function esc($value) {
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

// Replace the generic card in the initial response, before any JS runs.
$headEnd = strpos($html, '</head>');
if ($headEnd === false) unavailable(503);
$head = substr($html, 0, $headEnd);
$head = preg_replace('~<title>.*?</title>|<link rel="(?:canonical|alternate)"[^>]*>|<meta (?:name="(?:description|twitter:(?:title|description|image))"|property="og:(?:title|description|url|image(?::[^"]+)?)")[^>]*>~s', '', $head);
$card = '<title>' . esc($title) . '</title><link rel="canonical" href="' . esc($url) . '">';
foreach (['og:title' => $title, 'og:description' => $description, 'og:url' => $url,
          'og:image' => $image, 'og:image:type' => 'image/jpeg', 'og:image:width' => $width,
          'og:image:height' => $height, 'og:image:alt' => $description] as $property => $value) {
    $card .= '<meta property="' . $property . '" content="' . esc($value) . '">';
}
foreach (['description' => $description, 'twitter:title' => $title,
          'twitter:description' => $description, 'twitter:image' => $image] as $name => $value) {
    $card .= '<meta name="' . $name . '" content="' . esc($value) . '">';
}
header('Content-Type: text/html; charset=UTF-8');
header('X-Robots-Tag: noindex, follow');
header('Cache-Control: public, max-age=300');
echo str_replace('<head>', '<head><meta charset="UTF-8">' . $card,
    str_replace('<meta charset="UTF-8">', '', $head)), substr($html, $headEnd);
