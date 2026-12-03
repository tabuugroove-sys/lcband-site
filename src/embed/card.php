<?php
// Called by Apache for a short link or a previously shared /embed/?src= URL.
$origin = 'https://luxuryband.ru';
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$cards = json_decode(file_get_contents(__DIR__ . '/cards.json'), true);
$template = file_get_contents(__DIR__ . '/index.html');
if (!is_array($cards) || $template === false) { http_response_code(503); exit; }
$short = preg_match('~^/s/([a-z0-9]{1,7})/?$~D', $path, $matches);
if (isset($_GET['clip'])) {
    $short = true;
    $code = $_GET['clip'];
    if (!is_string($code) || !preg_match('/^[a-z0-9]{1,7}$/D', $code)) { http_response_code(404); exit; }
} elseif ($short) {
    $code = $matches[1];
} else {
    $src = $_GET['src'] ?? '';
    $media = is_string($src) ? parse_url($src) : false;
    if (!$media || (isset($media['host']) && $media['host'] !== 'luxuryband.ru') ||
        !preg_match('~^/assets/video/mp4/([\w-]+)\.mp4$~D', $media['path'] ?? '', $matches)) { echo $template; exit; }
    $slug = preg_replace('/-[0-9a-f]{12}$/', '', preg_replace('/-(480|720|1080|2160)$/', '', $matches[1]));
    $code = base_convert(hash('fnv1a32', $slug), 16, 36);
}
$clip = $cards[$code] ?? null;
if (!$clip) {
    if (!$short) { echo $template; exit; }
    http_response_code(404); exit;
}
$lang = $_GET['lang'] ?? 'ru';
if (!in_array($lang, ['ru','en','ar','pt-BR'], true)) $lang = 'ru';
$title = $lang === 'ru' ? $clip['title'] : $clip['titleEn'];
$poster = $lang === 'ru' ? $clip['poster'] : ($clip['posterEn'] ?? $clip['poster']);
$canonical = $origin . '/s/' . $code . ($lang === 'ru' ? '' : '?lang=' . $lang);
$esc = static function($s) { return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); };
$meta = '';
$description = ['ru'=>'Смотреть видео','en'=>'Watch video','ar'=>'مشاهدة الفيديو','pt-BR'=>'Assistir ao vídeo'][$lang] . ': ' . $title;
foreach (['og:type'=>'video.other', 'og:site_name'=>'Luxury Cover Band', 'og:title'=>$title, 'og:description'=>$description,
          'og:url'=>$canonical, 'og:image'=>$origin.$poster, 'og:image:type'=>'image/jpeg', 'og:image:alt'=>$title] as $key=>$value) {
    $meta .= '<meta property="'.$key.'" content="'.$esc($value).'">';
}
$meta .= '<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="'.$esc($origin.$poster).'"><title>'.$esc($title).' | Luxury Cover Band</title>';
header('Content-Type: text/html; charset=UTF-8');
$template = preg_replace_callback('~<meta property="og:type".*?</title>~s', static function() use ($meta) { return $meta; }, $template, 1);
echo str_replace(['<html lang="ru">','<body>'], ['<html lang="'.$lang.'">','<body data-clip-src="'.$esc($clip['src']).'" data-clip-title="'.$esc($title).'" data-clip-poster="'.$esc($poster).'">'], $template);
