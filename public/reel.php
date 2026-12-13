<?php
/**
 * reel.php — IndoProperty Reel OG Preview (Hostinger / Apache)
 *
 * Routes: .htaccess sends GET /reel/:id here as /reel.php?id=:id
 *
 * Logic:
 *   - Social bots (WhatsApp, Telegram, FB etc.) → serve OG-tag HTML inline
 *   - Real browsers                              → 302 to /?reel=:id (React SPA)
 *   - Both paths fetch reel data from Supabase REST API (PHP curl, no JS)
 */

// ── Load credentials ──────────────────────────────────────────────────────────
if (file_exists(__DIR__ . '/.env.php')) {
    require_once __DIR__ . '/.env.php';
}

$SUPABASE_URL = getenv('VITE_SUPABASE_URL')  ?: '';
$SUPABASE_KEY = getenv('VITE_SUPABASE_PUBLISHABLE_KEY') ?: getenv('VITE_SUPABASE_ANON_KEY') ?: '';

// Hard-coded fallback (replace with your real values if .env.php is missing)
if (!$SUPABASE_URL) $SUPABASE_URL = 'https://jueatkomupnzbwovzsle.supabase.co';
if (!$SUPABASE_KEY) $SUPABASE_KEY = 'sb_publishable_WmjT7P6VS1lyv3sPNhyXWA_Z7RcE1zC';

define('SITE_URL',    'https://indoproperty.in');
define('APP_PKG',     'com.swaraj.realestate');
define('PLAY_STORE',  'https://play.google.com/store/apps/details?id=com.swaraj.realestate');
define('DEFAULT_IMG', SITE_URL . '/logo.png');

// ── Validate reel ID ──────────────────────────────────────────────────────────
$reelId = isset($_GET['id']) ? trim($_GET['id']) : '';
if (!$reelId || !preg_match('/^[a-zA-Z0-9_\-]{8,64}$/', $reelId)) {
    header('Location: /'); exit;
}

// ── Detect social / link-preview bots ────────────────────────────────────────
// IMPORTANT: WhatsApp sends UA like:
//   "WhatsApp/2.x.x A"  — always contains "whatsapp"
// We also catch all other known crawlers.
// When in doubt we serve the OG page (safe — it redirects real browsers anyway).
$ua = strtolower($_SERVER['HTTP_USER_AGENT'] ?? '');
$isBot = (
    strpos($ua, 'whatsapp')           !== false ||
    strpos($ua, 'telegrambot')        !== false ||
    strpos($ua, 'facebookexternalhit')!== false ||
    strpos($ua, 'twitterbot')         !== false ||
    strpos($ua, 'linkedinbot')        !== false ||
    strpos($ua, 'slackbot')           !== false ||
    strpos($ua, 'discordbot')         !== false ||
    strpos($ua, 'applebot')           !== false ||
    strpos($ua, 'googlebot')          !== false ||
    strpos($ua, 'bingbot')            !== false ||
    strpos($ua, 'pinterest')          !== false ||
    strpos($ua, 'preview')            !== false ||
    // Requests with no User-Agent (curl, some bots)
    $ua === ''
);

// ── Detect in-app browsers (WhatsApp, Telegram, Instagram, Facebook) ─────────
// These block Android App Links. We serve them a smart HTML page that:
//   1. Auto-attempts intent:// on load (works in some IABs)
//   2. Shows "Open in Chrome" + "Download App" buttons as fallback
$isInAppBrowser = (
    strpos($ua, 'whatsapp')   !== false ||
    strpos($ua, 'instagram')  !== false ||
    strpos($ua, 'fban')       !== false ||
    strpos($ua, 'fb_iab')     !== false ||
    strpos($ua, 'fbav')       !== false ||
    strpos($ua, 'telegram')   !== false ||
    strpos($ua, 'snapchat')   !== false ||
    strpos($ua, 'twitter')    !== false ||
    // Generic Android WebView (wv) — but NOT bots
    (strpos($ua, 'wv)') !== false && strpos($ua, 'android') !== false && !$isBot)
);

$isAndroid = strpos($ua, 'android') !== false && !$isBot;
$isIos     = (strpos($ua, 'iphone') !== false || strpos($ua, 'ipad') !== false) && !$isBot;

// ── Real Android Chrome (not IAB, not bot) → redirect to intent:// ───────────
// intent:// in Chrome:
//   App installed  → opens app at this reel ✅
//   App not installed → S.browser_fallback_url → Play Store ✅
if ($isAndroid && !$isInAppBrowser && !$isBot) {
    $intentUrl = 'intent://reel/' . urlencode($reelId)
        . '#Intent;scheme=https;package=' . APP_PKG
        . ';S.browser_fallback_url=' . urlencode(PLAY_STORE)
        . ';end';
    header('Location: ' . $intentUrl);
    exit;
}

// ── iOS (not bot) → try universal link, fall back to App Store ───────────────
if ($isIos && !$isBot) {
    // Serve a quick JS redirect page for iOS
    header('Content-Type: text/html; charset=utf-8');
    echo '<!doctype html><html><head><meta charset="UTF-8">'
        . '<meta http-equiv="refresh" content="0;url=https://indoproperty.in/reel/' . urlencode($reelId) . '">'
        . '</head><body></body></html>';
    exit;
}

// ── Desktop browser (not bot, not mobile) → go to SPA ────────────────────────
if (!$isBot && !$isAndroid && !$isIos && !$isInAppBrowser) {
    header('Location: /?reel=' . urlencode($reelId));
    exit;
}

// ── Fetch reel from Supabase REST API (server-side) ──────────────────────────
$reelTitle = 'Property Reel on IndoProperty';
$reelDesc  = 'Watch this property video reel on IndoProperty — India\'s Real Estate & Video Platform.';
$reelImage = DEFAULT_IMG;
$creator   = 'IndoProperty';

$apiUrl = $SUPABASE_URL
    . '/rest/v1/reels?id=eq.' . rawurlencode($reelId)
    . '&select=title,caption,thumbnail_url,creator:profiles(full_name,agency_name)'
    . '&limit=1';

$ch = curl_init($apiUrl);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT        => 6,
    CURLOPT_FOLLOWLOCATION => true,
    CURLOPT_SSL_VERIFYPEER => true,
    CURLOPT_HTTPHEADER     => [
        'apikey: '               . $SUPABASE_KEY,
        'Authorization: Bearer ' . $SUPABASE_KEY,
        'Accept: application/json',
    ],
]);
$body     = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
$curlErr  = curl_error($ch);
curl_close($ch);

if ($httpCode === 200 && $body && !$curlErr) {
    $rows = json_decode($body, true);
    $reel = is_array($rows) && count($rows) > 0 ? $rows[0] : null;
    if ($reel) {
        if (!empty($reel['title']))         $reelTitle = $reel['title'];
        if (!empty($reel['caption']))       $reelDesc  = $reel['caption'];
        if (!empty($reel['thumbnail_url'])) $reelImage = $reel['thumbnail_url'];
        $c = $reel['creator'] ?? null;
        if ($c) $creator = $c['agency_name'] ?: $c['full_name'] ?: $creator;
    }
}

// ── Build OG values ───────────────────────────────────────────────────────────
$reelUrl  = SITE_URL . '/reel/' . $reelId;
$ogTitle  = $reelTitle . ' — ' . $creator . ' on IndoProperty';
$ogDesc   = mb_strlen($reelDesc) > 200 ? mb_substr($reelDesc, 0, 197) . '…' : $reelDesc;

// WhatsApp requires the og:image to be:
//   • Absolute HTTPS URL
//   • At least 300×200 px  (portrait thumbnails are fine)
//   • Served with correct Content-Type (image/jpeg or image/png)
//   • NOT behind CORS restrictions
// Cloudinary URLs are always public HTTPS — they work fine.
$ogImage  = $reelImage; // already absolute HTTPS from Cloudinary/Supabase Storage

function e($s) { return htmlspecialchars($s ?? '', ENT_QUOTES, 'UTF-8'); }

// ── Serve OG preview HTML ─────────────────────────────────────────────────────
header('Content-Type: text/html; charset=utf-8');
// WhatsApp re-fetches after 24 h; short cache so updated thumbnails show quickly
header('Cache-Control: public, max-age=300, stale-while-revalidate=3600');
?>
<!doctype html>
<html lang="en" prefix="og: https://ogp.me/ns#">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">

<title><?= e($ogTitle) ?></title>
<meta name="description" content="<?= e($ogDesc) ?>">

<!-- ═══════════════════════════════════════════════════════════════════════
     Open Graph — used by WhatsApp, iMessage, LinkedIn, Telegram
     WhatsApp picks the FIRST og:image it finds. Put it early.
     ═══════════════════════════════════════════════════════════════════════ -->
<meta property="og:url"          content="<?= e($reelUrl) ?>">
<meta property="og:type"         content="video.other">
<meta property="og:title"        content="<?= e($ogTitle) ?>">
<meta property="og:description"  content="<?= e($ogDesc) ?>">
<meta property="og:image"        content="<?= e($ogImage) ?>">
<meta property="og:image:secure_url" content="<?= e($ogImage) ?>">
<meta property="og:image:width"  content="1080">
<meta property="og:image:height" content="1920">
<meta property="og:image:type"   content="image/jpeg">
<meta property="og:site_name"    content="IndoProperty">
<meta property="og:locale"       content="en_IN">

<!-- Twitter / X Card -->
<meta name="twitter:card"        content="summary_large_image">
<meta name="twitter:title"       content="<?= e($ogTitle) ?>">
<meta name="twitter:description" content="<?= e($ogDesc) ?>">
<meta name="twitter:image"       content="<?= e($ogImage) ?>">
<meta name="twitter:site"        content="@IndoProperty">

<!-- Android App Links deep-link banner -->
<meta property="al:android:url"      content="intent://reel/<?= urlencode($reelId) ?>#Intent;scheme=https;package=<?= APP_PKG ?>;S.browser_fallback_url=<?= urlencode(PLAY_STORE) ?>;end">
<meta property="al:android:app_name" content="IndoProperty">
<meta property="al:android:package"  content="<?= APP_PKG ?>">
<meta property="al:web:url"          content="<?= e($reelUrl) ?>">

<!-- Redirect real browsers that somehow land here (belt-and-suspenders) -->
<meta http-equiv="refresh" content="0;url=/?reel=<?= urlencode($reelId) ?>">

<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:#0f172a;color:#fff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;
       display:flex;flex-direction:column;align-items:center;min-height:100vh;padding:0}

  /* ── Top banner for IAB users ── */
  .iab-banner{width:100%;background:#fbbf24;color:#1e293b;padding:.75rem 1rem;text-align:center}
  .iab-banner p{font-weight:800;font-size:.85rem;margin-bottom:.25rem}
  .iab-banner small{font-size:.75rem;color:#334155}
  .iab-buttons{display:flex;gap:.5rem;margin-top:.6rem;justify-content:center}
  .iab-btn{flex:1;max-width:160px;padding:.55rem .5rem;border-radius:.6rem;
           font-weight:800;font-size:.75rem;text-align:center;text-decoration:none;cursor:pointer;border:none}
  .btn-chrome{background:#0f172a;color:#fff}
  .btn-store{background:#fff;color:#0f172a}

  .card{max-width:360px;width:100%;text-align:center;padding:1.25rem}
  .thumb{width:100%;border-radius:1rem;margin-bottom:1.25rem;display:block}
  h1{font-size:1.1rem;font-weight:800;line-height:1.3;margin-bottom:.5rem}
  p.desc{color:#94a3b8;font-size:.85rem;margin-bottom:1.5rem;line-height:1.5}
  .btn-open{display:flex;align-items:center;justify-content:center;gap:.5rem;padding:.9rem 2rem;
       background:linear-gradient(135deg,#4f46e5,#7c3aed);color:#fff;
       text-decoration:none;border-radius:1rem;font-weight:800;font-size:.9rem;
       width:100%;border:none;cursor:pointer}
  .btn-play{display:flex;align-items:center;justify-content:center;gap:.5rem;padding:.75rem 2rem;
       background:#1e293b;color:#fff;border:1px solid #334155;
       text-decoration:none;border-radius:1rem;font-weight:700;font-size:.85rem;
       width:100%;margin-top:.6rem}
  .sub{margin-top:.75rem;font-size:.75rem;color:#475569}
</style>
</head>
<body>

<?php
// Build intent URL for JS use
$intentUrl  = 'intent://reel/' . rawurlencode($reelId)
    . '#Intent;scheme=https;package=' . APP_PKG
    . ';S.browser_fallback_url=' . rawurlencode(PLAY_STORE) . ';end';
// Intent URL that forces Chrome to open (passes through to App Links)
$chromeIntent = 'intent://' . rawurldecode(str_replace('https://', '', SITE_URL)) . '/reel/' . rawurlencode($reelId)
    . '#Intent;scheme=https;package=com.android.chrome'
    . ';S.browser_fallback_url=' . rawurlencode(SITE_URL . '/reel/' . $reelId) . ';end';
?>

<?php if ($isInAppBrowser): ?>
<!-- ── IAB Banner (WhatsApp / Telegram / Instagram users) ── -->
<div class="iab-banner">
  <p>📲 You're viewing this in an in-app browser</p>
  <small>Open in Chrome to launch IndoProperty app — or download it</small>
  <div class="iab-buttons">
    <a href="<?= htmlspecialchars($chromeIntent) ?>" class="iab-btn btn-chrome">🌐 Open in Chrome</a>
    <a href="<?= PLAY_STORE ?>" class="iab-btn btn-store">⬇️ Download App</a>
  </div>
</div>
<?php endif; ?>

<div class="card">
  <?php if ($ogImage !== DEFAULT_IMG): ?>
  <img class="thumb" src="<?= e($ogImage) ?>" alt="<?= e($reelTitle) ?>" loading="eager">
  <?php else: ?>
  <img class="thumb" src="<?= SITE_URL ?>/logo.png" alt="IndoProperty" loading="eager" style="max-width:120px;margin:0 auto 1.25rem">
  <?php endif; ?>

  <h1><?= e($reelTitle) ?></h1>
  <p class="desc"><?= e(mb_substr($ogDesc, 0, 100)) ?></p>

  <!-- Open in app (intent → app if installed, else Play Store) -->
  <a class="btn-open" href="<?= htmlspecialchars($intentUrl) ?>">
    ▶ Open in IndoProperty App
  </a>

  <!-- Direct Play Store fallback -->
  <a class="btn-play" href="<?= PLAY_STORE ?>">
    ⬇️ Download Free on Google Play
  </a>

  <p class="sub">India's Real Estate Video Platform</p>
</div>

<script>
  // Auto-attempt intent on Android (works in Chrome, may be blocked in IABs)
  (function() {
    var ua = navigator.userAgent;
    var isAndroid = /android/i.test(ua);
    var isIAB = /whatsapp|instagram|FBAN|FBAV|telegram|snapchat/i.test(ua);
    if (isAndroid && !isIAB) {
      // Chrome: intent fires immediately — app opens or Play Store
      window.location.href = <?= json_encode($intentUrl) ?>;
    }
  })();
</script>
</body>
</html>
