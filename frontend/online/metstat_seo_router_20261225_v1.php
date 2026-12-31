<?php
declare(strict_types=1);
// Deliberately scoped route identity. Legacy routes are served byte-for-byte
// with the original PHP renderer and original sync JavaScript.
function metstat_seo_scoped_identity(string $shell, string $path, array $route, array $routes): ?string {
    $scope = ['/monitoring-forecast/weather-models/online-maps','/climate-analytics/climate-atlas','/climate-analytics/gpcc'];
    if (!in_array($path,$scope,true)) return null;
    $brand = '<h1>نقشه‌های آماری هواشناسی <small class="en" lang="en" dir="ltr">Meteorological Statistical Maps</small></h1>';
    if (substr_count($shell,$brand)!==1 || preg_match_all('~<h1\\b~i',$shell)!==1 ||
        substr_count($shell,'</body>')!==1 || str_contains($shell,'id="ms-seo-route-summary"') ||
        str_contains($shell,'data-ms-seo-brand-owned')) return null;
    // Keep every legacy CSS selector valid; duplicate only the equivalent
    // branded-div selectors in their original cascade positions.
    $pairs=[
        '.top h1{font:700 28px/1.3 "Titr",var(--body);margin:0;letter-spacing:0}' => '.top h1,.top .ms-seo-brand-title{font:700 28px/1.3 "Titr",var(--body);margin:0;letter-spacing:0}',
        '.top h1 .en{font:13px/1 "Lalezar",var(--body);color:var(--muted);margin-inline-start:10px;vertical-align:middle}' => '.top h1 .en,.top .ms-seo-brand-title .en{font:13px/1 "Lalezar",var(--body);color:var(--muted);margin-inline-start:10px;vertical-align:middle}',
        'html[lang=en] .top h1 .en{display:none}' => 'html[lang=en] .top h1 .en,html[lang=en] .top .ms-seo-brand-title .en{display:none}',
        'html.ms9-active .top .ttl h1{font-size:14px!important;font-weight:900!important;line-height:1.35!important;color:#fff!important;margin:0!important;white-space:normal!important;text-shadow:0 1px 1px #0c5e8a}' => 'html.ms9-active .top .ttl h1,html.ms9-active .top .ttl .ms-seo-brand-title{font-size:14px!important;font-weight:900!important;line-height:1.35!important;color:#fff!important;margin:0!important;white-space:normal!important;text-shadow:0 1px 1px #0c5e8a}',
        'html.ms9-active .top .ttl h1 .en,html.ms9-active .top .ttl>p,html.ms9-active .top .pgname{display:none!important}' => 'html.ms9-active .top .ttl h1 .en,html.ms9-active .top .ttl>p,html.ms9-active .top .pgname,html.ms9-active .top .ttl .ms-seo-brand-title .en{display:none!important}',
        'html.ms9-active .top .ttl h1{display:none}' => 'html.ms9-active .top .ttl h1,html.ms9-active .top .ttl .ms-seo-brand-title{display:none}',
    ];
    foreach($pairs as $from=>$to) if(substr_count($shell,$from)!==1) return null;
    $esc=static fn(string $v): string=>htmlspecialchars($v,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');
    $heading=preg_replace('~\\s+\\|\\s+MetStat$~u','',$route['title']) ?? $route['title'];
    $links='';
    foreach($scope as $key){
        $row=$routes[$key]??null;
        if(!is_array($row)||!isset($row['label'])||!is_string($row['label'])||$row['label']==='') return null;
        $links.='<li><a href="'.$esc($key).'" data-ms-seo-route-link'.($key===$path?' aria-current="page"':'').'>'.$esc($row['label']).'</a></li>';
    }
    $section='<section id="ms-seo-route-summary" data-ms-seo-route-owned="scope3" lang="fa" dir="rtl" data-noi18n aria-labelledby="ms-seo-route-h1">'.
      '<h1 id="ms-seo-route-h1">'.$esc($heading).'</h1>'.
      '<p id="ms-seo-route-description">'.$esc($route['description']).'</p>'.
      '<details id="ms-seo-route-links"><summary>بخش‌های مرتبط هواشناسی و اقلیم مت‌استت</summary><nav aria-label="پیوند بخش‌های مرتبط"><ul>'.$links.'</ul></nav></details></section>';
    $shell=str_replace($brand,str_replace(['<h1>','</h1>'],['<div class="ms-seo-brand-title" data-ms-seo-brand-owned="scope3">','</div>'],$brand),$shell);
    $shell=str_replace(array_keys($pairs),array_values($pairs),$shell);
    return str_replace('</body>',$section."\n".'</body>',$shell);
}

// CANDIDATE PURE FUNCTION: no route activation, no filesystem writes, no arbitrary file reads.
// The existing host router must first identify a permitted public SPA request and preserve HEAD/route headers.
function metstat_seo_render(string $shell, string $uri, array $config, string $syncJs, ?string $scopeSyncJs=null): ?string {
    $base = 'https://wtafkik.ir';
    if (!str_starts_with($uri, '/') || str_starts_with($uri, '//')) return null;
    $path = parse_url($uri, PHP_URL_PATH);
    if (!is_string($path) || $path === '') return null;
    $path = rtrim($path, '/') ?: '/';
    $routes = $config['routes'] ?? [];
    $aliases = $config['aliases'] ?? [];
    $path = $aliases[$path] ?? $path;
    if ($path === '/climate-analytics/drought-workshop') {
        $query = parse_url($uri, PHP_URL_QUERY);
        if (is_string($query)) {
            $gpCount = 0; $reserved = 0;
            foreach (explode('&', $query) as $part) {
                $kv = explode('=', $part, 2);
                if (urldecode($kv[0]) === 'ms_menu') {
                    ++$reserved;
                    if (isset($kv[1]) && urldecode($kv[1]) === 'gp') ++$gpCount;
                }
            }
            if ($reserved === 1 && $gpCount === 1) $path = '/climate-analytics/gpcc';
        }
    }
    if (!isset($routes[$path])) return null;
    $route = $routes[$path];
    if (!isset($route['title'],$route['description']) || !is_string($route['title']) || !is_string($route['description'])) return null;
    if (preg_match_all('/<title>[^<]*<\/title>/i', $shell) !== 1 || preg_match_all('/<meta\s+name="description"\s+content="[^"]*">/i', $shell) !== 1 || substr_count($shell, '</head>') !== 1 || preg_match("~<link\\b[^>]*\\brel=[\"']canonical~i", $shell) || str_contains($shell, 'id="ms-seo-routes"') || stripos($syncJs, '</script') !== false) return null;
    $esc = static fn(string $s): string => htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $title = $esc($route['title']); $desc = $esc($route['description']);
    $url = $base . $path;
    $shell = preg_replace_callback('/<title>[^<]*<\/title>/i', static fn() => '<title>'.$title.'</title>', $shell);
    if (!is_string($shell)) return null;
    $shell = preg_replace_callback('/<meta\s+name="description"\s+content="[^"]*">/i', static fn() => '<meta name="description" content="'.$desc.'" data-ms-seo-owned>', $shell);
    if (!is_string($shell)) return null;
    $graph = ['@context'=>'https://schema.org','@graph'=>[
      ['@type'=>'Organization','@id'=>$base.'/#organization','name'=>'MetStat','url'=>$base.'/'],
      ['@type'=>'WebSite','@id'=>$base.'/#website','name'=>'MetStat','url'=>$base.'/','inLanguage'=>'fa','publisher'=>['@id'=>$base.'/#organization']],
      ['@type'=>'WebPage','@id'=>$url.'#webpage','url'=>$url,'name'=>$route['title'],'description'=>$route['description'],'inLanguage'=>'fa','isPartOf'=>['@id'=>$base.'/#website']]]];
    if (isset($route['dataset']) && is_array($route['dataset'])) {
        $graph['@graph'][2]['mainEntity'] = ['@id'=>$route['dataset']['@id']];
        $graph['@graph'][] = $route['dataset'];
    }
    $flags=JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT|JSON_THROW_ON_ERROR;
    try{$json=json_encode($graph,$flags);$manifest=json_encode($config,$flags);}catch(JsonException){return null;}
    $scopeActive=false;
    if(is_string($scopeSyncJs)&&stripos($scopeSyncJs,'</script')===false){
        $scoped=metstat_seo_scoped_identity($shell,$path,$route,$routes);
        if(is_string($scoped)){$shell=$scoped;$syncJs=$scopeSyncJs;$scopeActive=true;}
    }
    $block = '<link rel="canonical" href="'.$esc($url).'" data-ms-seo-owned>'."\n".
        '<meta property="og:type" content="website" data-ms-seo-owned>'."\n".
        '<meta property="og:site_name" content="MetStat" data-ms-seo-owned>'."\n".
        '<meta property="og:locale" content="fa_IR" data-ms-seo-owned>'."\n".
        '<meta property="og:url" content="'.$esc($url).'" data-ms-seo-owned>'."\n".
        '<meta property="og:title" content="'.$title.'" data-ms-seo-owned>'."\n".
        '<meta property="og:description" content="'.$desc.'" data-ms-seo-owned>'."\n".
        '<script type="application/ld+json" id="ms-seo-schema" data-ms-seo-owned>'.$json.'</script>'."\n".
        '<script type="application/json" id="ms-seo-routes">'.$manifest.'</script>'."\n".
        '<script id="ms-seo-route-sync">'.$syncJs.'</script>'."\n";
    $guides = ['/climate-analytics/climate-atlas'=>'atlas','/climate-analytics/gpcc'=>'gpcc','/climate-analytics/era5-rain-history'=>'era5','/climate-analytics/anahita-rain-history'=>'anahita'];
    if (isset($guides[$path])) {
        $marker = 'data-ms-climate-route="'.$path.'" hidden';
        if (substr_count($shell, $marker) === 1) {
            $shell = str_replace($marker, 'data-ms-climate-route="'.$path.'"', $shell);
        }
    }
    if($scopeActive){$block.='<style id="ms-seo-route-summary-style">#ms-seo-route-summary{box-sizing:border-box;margin:12px 18px 18px;padding:12px 16px;border:1px solid #cbdde9;border-radius:8px;background:#fff;color:#26475b;font:14px/1.7 Tahoma,Arial,sans-serif;text-align:start}#ms-seo-route-summary h1{font:700 16px/1.55 Tahoma,Arial,sans-serif;margin:0 0 4px;color:#22597c}#ms-seo-route-summary p{margin:0 0 5px}#ms-seo-route-summary summary{cursor:pointer;font-weight:700;color:#22597c}#ms-seo-route-summary ul{margin:5px 0 0;padding:0 19px;display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:2px 15px}#ms-seo-route-summary a{color:#176d9d;text-decoration:underline}#ms-seo-route-summary a[aria-current=page]{font-weight:bold}#ms-seo-route-summary[hidden]{display:none!important}</style>'."\n";}
    return str_replace('</head>', $block.'</head>', $shell);
}

// Entry point for a narrow explicit Apache whitelist only.
$uri = $_SERVER['REQUEST_URI'] ?? '';
$method = strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET'));
$allowed = ["/applied-meteorology","/applied-meteorology/72-hour-alerts","/applied-meteorology/air-quality","/applied-meteorology/era5-rain-history","/climate-analytics/era5-rain-history","/climate-analytics/anahita-rain-history","/applied-meteorology/earthquakes","/applied-meteorology/mountain-weather","/ava-studio/photo","/ava-studio/video","/ava-studio/voice","/climate-analytics/climate-atlas","/climate-analytics/drought-workshop","/climate-analytics/drought-workshop/station-analysis","/climate-analytics/gpcc","/monitoring-forecast/climate-indices","/monitoring-forecast/flash-flood","/monitoring-forecast/live-observations","/monitoring-forecast/meteogram","/monitoring-forecast/seasonal-forecast","/monitoring-forecast/weather-models","/monitoring-forecast/weather-models/online-maps","/offline-online-maps/auto-composite","/offline-online-maps/multi-model","/online-maps","/satellite-radar","/synoptic-analysis/synergy"];
$path = is_string($uri) && str_starts_with($uri, '/') && !str_starts_with($uri, '//') ? parse_url($uri, PHP_URL_PATH) : null;
$path = is_string($path) ? (rtrim($path,'/') ?: '/') : null;
if ($path === null || !in_array($path,$allowed,true)) {
    http_response_code(404);header('Content-Type: text/plain; charset=utf-8');header('Cache-Control: no-store');if ($method !== 'HEAD') echo 'Not found';return;
}
if ($method !== 'GET' && $method !== 'HEAD') {
    http_response_code(405);header('Allow: GET, HEAD');header('Cache-Control: no-store');header('Content-Type: text/plain; charset=utf-8');echo 'Method not allowed';return;
}
$source = dirname(__DIR__).'/index.html';
$shell = @file_get_contents($source);
if (!is_string($shell) || $shell === '') {
    http_response_code(503);header('Cache-Control: no-store');header('Content-Type: text/plain; charset=utf-8');if ($method !== 'HEAD') echo 'Service unavailable';return;
}
$configJson = <<<'MS_SEO_CONFIG'
{"routes":{"/monitoring-forecast/weather-models/online-maps":{"title":"نقشه مدل‌های هواشناسی ایران و جهان | MetStat","description":"نقشه‌های مدل‌های جهانی هواشناسی، بارش، برف، دما، باد و فشار را برای محدوده و زمان موردنظر مشاهده کنید و زمان اجرای مدل را بررسی کنید.","label":"مدل‌های هواشناسی"},"/monitoring-forecast/meteogram":{"title":"متئوگرام و تحلیل نقطه‌ای پیش‌بینی هوا | MetStat","description":"متئوگرام و داده‌های نقطه‌ای پیش‌بینی هوا را برای موقعیت جغرافیایی موردنظر بررسی کنید و تغییرات پارامترها را در افق زمانی مشاهده کنید.","label":"متئوگرام"},"/monitoring-forecast/climate-indices":{"title":"شاخص‌های اقلیمی و دورپیوندی هواشناسی | MetStat","description":"شاخص‌های اقلیمی و دورپیوندی را در یک محیط تحلیلی مشاهده کنید و نقش وضعیت جوی و تغییرات زمانی شاخص‌ها را در تحلیل الگوهای هوا بررسی کنید.","label":"شاخص‌های اقلیمی"},"/climate-analytics/climate-atlas":{"title":"اطلس اقلیمی ایستگاه‌های ایران | نقشه و آمار | MetStat","description":"اطلس اقلیم ایستگاه‌های ایران؛ آمار بارش و دما با پوشش زمانی هر ایستگاه، منشأ داده، تفاوت نقطه و درون‌یابی و راهنمای ارزیابی عدم قطعیت.","label":"اطلس اقلیمی ایران"},"/climate-analytics/drought-workshop":{"title":"پایش خشکسالی و تحلیل اقلیمی ایران | MetStat","description":"ابزارهای تحلیل اقلیمی و پایش خشکسالی ایران را بررسی کنید، داده‌های مرتبط را در کنار اطلاعات ایستگاه‌های هواشناسی و توزیع مکانی ببینید.","label":"پایش خشکسالی"},"/offline-online-maps/auto-composite":{"title":"ترکیب خودکار نقشه‌های هواشناسی | MetStat","description":"نقشه‌های هواشناسی را در محیط ترکیب خودکار بررسی کنید؛ مقایسه محصولات و لایه‌ها به تحلیل یکپارچه وضعیت جوی در محدوده موردنظر کمک می‌کند.","label":"ترکیب خودکار نقشه‌ها"},"/synoptic-analysis/synergy":{"title":"تحلیل همدیدی و سینرژی نقشه‌های جوی | MetStat","description":"برای تحلیل همدیدی، نقشه‌ها و پارامترهای جوی را در محیط سینرژی بررسی کنید و ارتباط الگوهای فشار، گردش جو و سامانه‌های هواشناسی را تحلیل کنید.","label":"تحلیل همدیدی و سینرژی"},"/offline-online-maps/multi-model":{"title":"مقایسه و ترکیب چند مدل هواشناسی | MetStat","description":"محصولات چندمدلی هواشناسی را برای مقایسه پیش‌بینی‌ها و درک تفاوت مدل‌ها بررسی کنید؛ انتخاب پارامتر و بازه زمانی از محیط نقشه انجام می‌شود.","label":"مولتی‌مدل هواشناسی"},"/applied-meteorology":{"title":"هواشناسی کاربردی و ابزارهای پایش | MetStat","description":"محصولات کاربردی هواشناسی از جمله ابزارهای پایش خطرات جوی و هواشناسی کوهستان را در MetStat ببینید و به بخش تخصصی موردنظر خود بروید.","label":"هواشناسی کاربردی"},"/applied-meteorology/mountain-weather":{"title":"هواشناسی کوهستان و شرایط جوی ارتفاعات | MetStat","description":"اطلاعات هواشناسی کوهستان و شرایط جوی ارتفاعات را بررسی کنید و برای برنامه‌ریزی، پارامترهای جوی و محدودیت‌های پیش‌بینی را در نظر بگیرید.","label":"هواشناسی کوهستان"},"/monitoring-forecast/seasonal-forecast":{"title":"پیش‌بینی ماهانه و فصلی هواشناسی | MetStat","description":"محصولات پیش‌بینی ماهانه و فصلی هواشناسی را بررسی کنید؛ روندهای احتمالی در مقیاس زمانی بلندتر از پیش‌بینی روزانه و منابع هر محصول را ببینید.","label":"پیش‌بینی ماهانه و فصلی"},"/monitoring-forecast/flash-flood":{"title":"پایش خطر سیلاب ناگهانی و بارش | MetStat","description":"نقشه‌ها و محصولات مرتبط با پایش خطر سیلاب ناگهانی و بارش را بررسی کنید. این اطلاعات جایگزین هشدارهای رسمی و تصمیمات مدیریت بحران نیستند.","label":"پایش سیلاب ناگهانی"},"/monitoring-forecast/live-observations":{"title":"رصد لحظه‌ای ایستگاه‌های هواشناسی | MetStat","description":"مشاهدات ایستگاه‌های هواشناسی را در محیط رصد لحظه‌ای MetStat بررسی کنید؛ زمان ثبت مشاهدات و پارامترهای موجود هر ایستگاه را در نظر بگیرید.","label":"رصد لحظه‌ای ایستگاه‌ها"},"/applied-meteorology/72-hour-alerts":{"title":"پایش خطرات جوی و محصولات ۷۲ ساعته | MetStat","description":"محصولات پایش شرایط و خطرات جوی با افق ۷۲ ساعته را مشاهده کنید. برای اقدامات ایمنی همواره هشدارهای رسمی مراجع مسئول را ملاک قرار دهید.","label":"پایش خطرات جوی ۷۲ ساعته"},"/applied-meteorology/air-quality":{"title":"پایش وضعیت و کیفیت هوا | MetStat","description":"بخش کیفیت هوا و محصولات مرتبط با شرایط جوی مؤثر بر آلودگی را بررسی کنید؛ شاخص، زمان اعتبار و محدودیت علمی هر محصول را در نظر بگیرید.","label":"پایش کیفیت هوا"},"/applied-meteorology/earthquakes":{"title":"پایش زمین‌لرزه و اطلاعات رخدادها | MetStat","description":"اطلاعات و محصولات مرتبط با رصد زمین‌لرزه‌ها را بررسی کنید. داده‌های این بخش برای مشاهده رخدادها هستند و پیش‌بینی قطعی زمین‌لرزه نیستند.","label":"پایش زمین‌لرزه"},"/climate-analytics/drought-workshop/station-analysis":{"title":"تحلیل داده‌های اقلیمی ایستگاه‌ها | MetStat","description":"داده‌های اقلیمی ایستگاه‌های هواشناسی را بررسی و مقایسه کنید؛ در تحلیل آماری به دوره، نوع پارامتر، پوشش و کامل بودن مشاهدات توجه کنید.","label":"تحلیل ایستگاه‌ها"},"/ava-studio/voice":{"title":"استودیو آوا؛ ابزار صوت و گویندگی فارسی | MetStat","description":"از بخش صوت استودیو آوا برای آماده‌سازی متن و کار با ابزارهای صوتی استفاده کنید. امکانات و موتورهای قابل دسترس بر اساس وضعیت حساب تعیین می‌شوند.","label":"استودیو آوا؛ صدا"},"/ava-studio/video":{"title":"استودیو آوا؛ ویرایش ویدئو هواشناسی | MetStat","description":"ویرایشگر ویدئوی استودیو آوا برای آماده‌سازی محتوای هواشناسی، ترکیب فایل‌های رسانه‌ای و ساخت گزارش تصویری در فضای یکپارچه MetStat.","label":"استودیو آوا؛ ویدئو"},"/ava-studio/photo":{"title":"استودیو آوا؛ ویرایش تصاویر هواشناسی | MetStat","description":"در بخش تصویر استودیو آوا، فایل‌های تصویری موردنیاز گزارش‌ها و محتوای هواشناسی را آماده و ویرایش کنید و از امکانات موجود بهره بگیرید.","label":"استودیو آوا؛ تصویر"},"/satellite-radar":{"title":"تصاویر ماهواره و رادار هواشناسی | MetStat","description":"محصولات تصویری ماهواره و رادار هواشناسی را در MetStat مشاهده کنید؛ زمان ثبت یا اعتبار تصویر، محدوده و نوع محصول را هنگام تفسیر در نظر بگیرید.","label":"تصاویر ماهواره و رادار"},"/climate-analytics/gpcc":{"title":"نقشه بارش شبکه‌ای GPCC ایران | MetStat","description":"بارش ماهانه GPCC V2025 ایران، از ۱۸۹۱ روی شبکه اسمی ۰٫۲۵ درجه؛ مقایسه اقلیمی، منشأ باران‌سنجی، روش و محدودیت‌های دقت.","label":"بارش شبکه‌ای GPCC"},"/climate-analytics/era5-rain-history":{"title":"تاریخچه بارش ایران ۱۹۴۰ تا ۲۰۲۵ (ERA5) | MetStat","description":"تاریخچه بارش ایران ۱۹۴۰–۲۰۲۵ با بازتحلیل ERA5 و شبکه اسمی ۰٫۲۵ درجه؛ مقایسه نرمال ۱۹۹۱–۲۰۲۰، منشأ، روش و محدودیت‌های دقت.","label":"تاریخچه بارش ایران (ERA5)","dataset":{"@type":"Dataset","@id":"https://wtafkik.ir/climate-analytics/era5-rain-history#dataset","name":"تاریخچه بارش شبکه‌ای ERA5 ایران ۱۹۴۰–۲۰۲۵","description":"مجموع بارش سالانه و ماهانه و نرمال اقلیمی ۱۹۹۱–۲۰۲۰ در شبکه اصلی ۰٫۲۵ درجه، همراه با آمار مساحتی ایران و استان‌ها. بازتحلیل است و رکورد ایستگاه نیست.","url":"https://wtafkik.ir/climate-analytics/era5-rain-history","inLanguage":"fa","temporalCoverage":"1940-01/2025-12","spatialCoverage":{"@type":"Place","name":"ایران"},"creator":{"@id":"https://wtafkik.ir/#organization"},"license":"https://creativecommons.org/licenses/by/4.0/","isBasedOn":{"@type":"Dataset","name":"ERA5 monthly averaged data on single levels","url":"https://doi.org/10.24381/cds.f17050d7"},"measurementTechnique":"Monthly mean daily total precipitation multiplied by actual days and 1000; area-weighted statistics over grid-cell/land intersect."}},"/climate-analytics/anahita-rain-history":{"title":"اطلس بارش ایران با ANAHITA-Obs؛ ۱۹۸۵ تا ۲۰۲۰ | MetStat","description":"اطلس بارش مشاهده‌مبنای ANAHITA-Obs ایران ۱۹۸۵–۲۰۲۰، شبکه اسمی ۰٫۰۴ درجه، نرمال ۱۹۹۱–۲۰۲۰، روش، منشأ و محدودیت‌های دقت.","label":"تاریخچهٔ بارش ایران (ANAHITA-Obs)","dataset":{"@type":"Dataset","@id":"https://wtafkik.ir/climate-analytics/anahita-rain-history#dataset","name":"اطلس بارش شبکه‌ای ANAHITA-Obs ایران (۱۹۸۵–۲۰۲۰)","description":"مجموع ماهانه و سالانه از داده روزانه، نرمال ۱۹۹۱–۲۰۲۰ و آمار مساحتی سلول‌های اصلی ۰٫۰۴ درجه؛ مشتق شبکه‌ای سنجه‌ها نه داده خام ایستگاه.","url":"https://wtafkik.ir/climate-analytics/anahita-rain-history","inLanguage":"fa","temporalCoverage":"1985-01-01/2020-12-31","spatialCoverage":{"@type":"Place","name":"ایران"},"creator":[{"@type":"Person","name":"Salehi, Hossein"},{"@type":"Person","name":"Pourinezhad, Mohammad Sadegh"},{"@type":"Person","name":"Soheili, Mohadeseh"},{"@type":"Person","name":"Razeghi Haghighi, Alireza"},{"@type":"Person","name":"Fakour, Poya"},{"@type":"Person","name":"Ghazi, Babak"},{"@type":"Person","name":"Pirasteh, Saied"},{"@type":"Person","name":"Tabari, Hossein"}],"publisher":{"@id":"https://wtafkik.ir/#organization"},"license":"https://creativecommons.org/licenses/by/4.0/","isBasedOn":{"@type":"Dataset","name":"ANAHITA-Obs: A Gridded Daily Precipitation and Temperature Dataset for Iran (1985–2020)","url":"https://doi.org/10.5281/zenodo.24401198","license":"https://creativecommons.org/licenses/by/4.0/"},"measurementTechnique":"Sum of daily source packed 0.01 mm on native grid; geometric fractional land area for regional stats."}}},"aliases":{"/":"/monitoring-forecast/weather-models/online-maps","/index.html":"/monitoring-forecast/weather-models/online-maps","/monitoring-forecast/weather-models":"/monitoring-forecast/weather-models/online-maps","/online-maps":"/monitoring-forecast/weather-models/online-maps","/meteogram":"/monitoring-forecast/meteogram","/climate-indices":"/monitoring-forecast/climate-indices","/climate-atlas":"/climate-analytics/climate-atlas","/drought-workshop":"/climate-analytics/drought-workshop","/auto-composite":"/offline-online-maps/auto-composite","/synergy":"/synoptic-analysis/synergy","/multi-model":"/offline-online-maps/multi-model","/mountain-weather":"/applied-meteorology/mountain-weather","/seasonal-forecast":"/monitoring-forecast/seasonal-forecast","/flash-flood":"/monitoring-forecast/flash-flood","/live-observations":"/monitoring-forecast/live-observations","/meteorological-toolbox/video-editor":"/ava-studio/video","/meteorological-toolbox/photo-editor":"/ava-studio/photo","/applied-meteorology/era5-rain-history":"/climate-analytics/era5-rain-history"},"fallbackDescription":"MetStat؛ نقشه‌های آماری هواشناسی ایران، پیش‌بینی مدل‌های جهانی، پایش بارش و شاخص‌های اقلیمی، اطلس اقلیمی و ابزارهای تحلیل هواشناسی."}
MS_SEO_CONFIG;
$syncJs = <<<'MS_SEO_JS'
/* Candidate only: opt-in to route metadata after the server inserts an owned head.
   No History monkey-patching, no route changes, no network, no auth or application data. */
(function(){'use strict';
 const manifestNode=document.getElementById('ms-seo-routes');
 if(!manifestNode||!document.head.querySelector('link[rel=canonical][data-ms-seo-owned]'))return;
 let config;try{config=JSON.parse(manifestNode.textContent)}catch(_){return}
 const base='https://wtafkik.ir',own=(obj,k)=>Object.prototype.hasOwnProperty.call(obj,k),routes=config.routes||{},aliases=config.aliases||{},fallback=config.fallbackDescription||'';
 const norm=path=>typeof path==='string'&&path.startsWith('/')&&!path.startsWith('//')?('/'+path.replace(/^\/+|\/+$/g,'')):'';
 const known=path=>{const p=norm(path),c=own(aliases,p)?aliases[p]:p;return own(routes,c)?c:'';};
 function route(){
   const hash=location.hash||'';
   // The engine treats recognized hashes as routes even if the pathname is /index.html.
   if(hash.startsWith('#/'))return known(hash.slice(1));
   const resolved=window.MS_R5_CUSTOM_ROUTE?.resolve?.(location);
   if(resolved?.path){
     const menu=new URLSearchParams(location.search).getAll('ms_menu');
     if(resolved.path==='/climate-analytics/drought-workshop'&&menu.length===1&&menu[0]==='gp')return known('/climate-analytics/gpcc');
     return known(resolved.path);
   }
   return known(location.pathname);
 }
 function owned(selector,tag,attr){let el=document.head.querySelector(selector+'[data-ms-seo-owned]');if(el)return el;
   // Do not create duplicate tags if something outside this module already owns them.
   if(document.head.querySelector(selector))return null;
   el=document.createElement(tag);el.setAttribute('data-ms-seo-owned','');for(const [k,v] of Object.entries(attr))el.setAttribute(k,v);document.head.append(el);return el;}
 function setMeta(property,content){const el=owned('meta[property="'+property+'"]','meta',{property});if(el)el.content=content;}
 function graph(url,row){const g={'@context':'https://schema.org','@graph':[{'@type':'Organization','@id':base+'/#organization',name:'MetStat',url:base+'/'},{'@type':'WebSite','@id':base+'/#website',name:'MetStat',url:base+'/',inLanguage:'fa',publisher:{'@id':base+'/#organization'}},{'@type':'WebPage','@id':url+'#webpage',url,name:row.title,description:row.description,inLanguage:'fa',isPartOf:{'@id':base+'/#website'}}]};if(row.dataset){g['@graph'][2].mainEntity={'@id':row.dataset['@id']};g['@graph'].push(row.dataset);}return g;}
 let last=document.head.querySelector('link[rel=canonical][data-ms-seo-owned]')?.getAttribute('href')?.replace(base,'')||'',pending=false;
 function sync(){pending=false;const path=route();if(path===last)return;last=path;
   const desc=document.head.querySelector('meta[name=description][data-ms-seo-owned]');
   if(!path){document.head.querySelectorAll('link[rel=canonical][data-ms-seo-owned],meta[property^="og:"][data-ms-seo-owned],#ms-seo-schema[data-ms-seo-owned]').forEach(x=>x.remove());if(desc)desc.content=fallback;return;}
   const row=routes[path],url=base+path,canonical=owned('link[rel=canonical]','link',{rel:'canonical'});
   if(canonical)canonical.href=url;if(desc)desc.content=row.description;
   setMeta('og:type','website');setMeta('og:site_name','MetStat');setMeta('og:locale','fa_IR');setMeta('og:url',url);setMeta('og:title',row.title);setMeta('og:description',row.description);
   const schema=owned('#ms-seo-schema','script',{type:'application/ld+json',id:'ms-seo-schema'});if(schema)schema.textContent=JSON.stringify(graph(url,row));
 }
 function schedule(){if(!pending){pending=true;queueMicrotask(sync);}}
 // Existing title mutation is the navigation signal; don't override localized title/UI.
 const title=document.head.querySelector('title');if(title)new MutationObserver(schedule).observe(title,{childList:true,characterData:true,subtree:true});
 window.addEventListener('popstate',schedule);window.addEventListener('hashchange',schedule);window.addEventListener('metstat:route-restored',schedule);window.addEventListener('metstat:shell-ready',schedule);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',schedule,{once:true});else schedule();
})();
MS_SEO_JS;
$scopeSyncJs=<<<'MS_SEO_SCOPE_JS'
/* Candidate only: opt-in to route metadata after the server inserts an owned head.
   No History monkey-patching, no route changes, no network, no auth or application data. */
(function(){'use strict';
 const manifestNode=document.getElementById('ms-seo-routes');
 if(!manifestNode||!document.head.querySelector('link[rel=canonical][data-ms-seo-owned]'))return;
 let config;try{config=JSON.parse(manifestNode.textContent)}catch(_){return}
 const base='https://wtafkik.ir',own=(obj,k)=>Object.prototype.hasOwnProperty.call(obj,k),routes=config.routes||{},aliases=config.aliases||{},fallback=config.fallbackDescription||'';
 const norm=path=>typeof path==='string'&&path.startsWith('/')&&!path.startsWith('//')?('/'+path.replace(/^\/+|\/+$/g,'')):'';
 const known=path=>{const p=norm(path),c=own(aliases,p)?aliases[p]:p;return own(routes,c)?c:'';};
 function route(){
   const hash=location.hash||'';
   // The engine treats recognized hashes as routes even if the pathname is /index.html.
   if(hash.startsWith('#/'))return known(hash.slice(1));
   const resolved=window.MS_R5_CUSTOM_ROUTE?.resolve?.(location);
   if(resolved?.path){
     const menu=new URLSearchParams(location.search).getAll('ms_menu');
     if(resolved.path==='/climate-analytics/drought-workshop'&&menu.length===1&&menu[0]==='gp')return known('/climate-analytics/gpcc');
     return known(resolved.path);
   }
   return known(location.pathname);
 }
 function owned(selector,tag,attr){let el=document.head.querySelector(selector+'[data-ms-seo-owned]');if(el)return el;
   // Do not create duplicate tags if something outside this module already owns them.
   if(document.head.querySelector(selector))return null;
   el=document.createElement(tag);el.setAttribute('data-ms-seo-owned','');for(const [k,v] of Object.entries(attr))el.setAttribute(k,v);document.head.append(el);return el;}
 function setMeta(property,content){const el=owned('meta[property="'+property+'"]','meta',{property});if(el)el.content=content;}
 function graph(url,row){const g={'@context':'https://schema.org','@graph':[{'@type':'Organization','@id':base+'/#organization',name:'MetStat',url:base+'/'},{'@type':'WebSite','@id':base+'/#website',name:'MetStat',url:base+'/',inLanguage:'fa',publisher:{'@id':base+'/#organization'}},{'@type':'WebPage','@id':url+'#webpage',url,name:row.title,description:row.description,inLanguage:'fa',isPartOf:{'@id':base+'/#website'}}]};if(row.dataset){g['@graph'][2].mainEntity={'@id':row.dataset['@id']};g['@graph'].push(row.dataset);}return g;}
 let last=document.head.querySelector('link[rel=canonical][data-ms-seo-owned]')?.getAttribute('href')?.replace(base,'')||'',pending=false;
 function writeMeta(path){
   const desc=document.head.querySelector('meta[name=description][data-ms-seo-owned]');
   if(!path){document.head.querySelectorAll('link[rel=canonical][data-ms-seo-owned],meta[property^="og:"][data-ms-seo-owned],#ms-seo-schema[data-ms-seo-owned]').forEach(x=>x.remove());if(desc)desc.content=fallback;return;}
   const row=routes[path],url=base+path,canonical=owned('link[rel=canonical]','link',{rel:'canonical'});
   if(canonical)canonical.href=url;if(desc)desc.content=row.description;
   setMeta('og:type','website');setMeta('og:site_name','MetStat');setMeta('og:locale','fa_IR');setMeta('og:url',url);setMeta('og:title',row.title);setMeta('og:description',row.description);
   const schema=owned('#ms-seo-schema','script',{type:'application/ld+json',id:'ms-seo-schema'});if(schema)schema.textContent=JSON.stringify(graph(url,row));
 }
 // The scope module follows three witnessed canonical routes only.
 const scope=new Set(['/monitoring-forecast/weather-models/online-maps','/climate-analytics/climate-atlas','/climate-analytics/gpcc']);
 function scopedRoute(){
   const hash=location.hash||'';
   if(hash.startsWith('#/'))return known(hash.slice(1));
   const resolved=window.MS_R5_CUSTOM_ROUTE?.resolve?.(location);
   const canonical=known(resolved?.path||location.pathname),menu=new URLSearchParams(location.search).getAll('ms_menu');
   if(canonical==='/climate-analytics/drought-workshop'&&menu.length===1&&menu[0]==='gp')return known('/climate-analytics/gpcc');
   return canonical;
 }
 let brand=null,panel=null,panelParent=null,panelAfter=null,style=null,styleParent=null,styleAfter=null,active=false,initialized=false;
 function capture(){
   if(initialized)return true;
   brand=document.querySelector('.top .ttl .ms-seo-brand-title[data-ms-seo-brand-owned="scope3"]');
   panel=document.querySelector('#ms-seo-route-summary[data-ms-seo-route-owned="scope3"]');
   style=document.getElementById('ms-seo-route-summary-style');
   if(!brand||!panel||!style)return false;
   panelParent=panel.parentNode;panelAfter=panel.nextSibling;styleParent=style.parentNode;styleAfter=style.nextSibling;
   active=true;initialized=true;return true;
 }
 function brandMode(on){
   if(!brand||!brand.isConnected)return false;
   if(on&&brand.tagName==='DIV'&&brand.dataset.msSeoBrandOwned==='scope3')return true;
   if(!on&&brand.tagName==='H1'&&!brand.hasAttribute('data-ms-seo-brand-owned'))return true;
   if(on&&brand.tagName!=='H1'||!on&&(brand.tagName!=='DIV'||brand.dataset.msSeoBrandOwned!=='scope3'))return false;
   const next=document.createElement(on?'div':'h1');
   for(const attr of Array.from(brand.attributes))if(attr.name!=='data-ms-seo-brand-owned')next.setAttribute(attr.name,attr.value);
   if(on){next.classList.add('ms-seo-brand-title');next.dataset.msSeoBrandOwned='scope3';}
   else{next.classList.remove('ms-seo-brand-title');if(next.getAttribute('class')==='')next.removeAttribute('class');}
   while(brand.firstChild)next.append(brand.firstChild);
   brand.replaceWith(next);brand=next;return true;
 }
 function place(node,parent,after){
   if(!node.isConnected&&parent?.isConnected)parent.insertBefore(node,after?.parentNode===parent?after:null);
 }
 function activate(path){
   if(!brandMode(true))return false;
   place(panel,panelParent,panelAfter);place(style,styleParent,styleAfter);
   if(!panel.isConnected)return false;
   const row=routes[path],h=panel.querySelector('#ms-seo-route-h1'),d=panel.querySelector('#ms-seo-route-description');
   if(!h||!d)return false;
   const text=row.title.replace(/\s+\|\s+MetStat$/u,'');
   if(h.textContent!==text)h.textContent=text;if(d.textContent!==row.description)d.textContent=row.description;
   for(const a of panel.querySelectorAll('a[data-ms-seo-route-link]')){
     if(a.getAttribute('href')===path){if(a.getAttribute('aria-current')!=='page')a.setAttribute('aria-current','page');}
     else if(a.hasAttribute('aria-current'))a.removeAttribute('aria-current');
   }
   active=true;return true;
 }
 function deactivate(){
   // A scope-origin document leaving scope returns to the legacy brand and
   // removes its owned section and style instead of leaving hidden SEO content.
   brandMode(false);panel.remove();style.remove();active=false;
   // Restore exactly the V1 shadow state, including its existing timing
   // semantics. Do not resolve or invent outside-path metadata here.
   writeMeta(last);
 }
 function reconcileScope(){
   if(!capture())return;
   const path=scopedRoute();
   if(!scope.has(path)){if(active)deactivate();return;}
   if(!activate(path)){if(active)deactivate();return;}
   const canonical=document.head.querySelector('link[rel=canonical][data-ms-seo-owned]');
   if(canonical?.getAttribute('href')!==base+path)writeMeta(path);
 }
 function sync(){
   pending=false;const path=route();
   // Exactly the original V1 signal semantics, tracked independently from
   // the enhanced scoped commit events.
   if(path!==last){last=path;writeMeta(path);}
   reconcileScope();
 }
 function schedule(){if(!pending){pending=true;queueMicrotask(sync);}}
 let scopedPending=false;
 function scheduleScope(){if(!scopedPending){scopedPending=true;queueMicrotask(()=>{scopedPending=false;reconcileScope();});}}
 const commitEvents=typeof window.navigation?.addEventListener==='function';
 if(commitEvents)window.navigation.addEventListener('currententrychange',scheduleScope);
 let retry=0,epoch=0;
 function afterLegacySignal(){
   schedule();if(commitEvents)return;
   // Scoped commit retries are bounded and never advance the legacy shadow
   // or write outside metadata. They only reconcile the scope activation.
   const id=++epoch;clearTimeout(retry);const delays=[0,100,300,700,1500];let i=0;
   function step(){if(id!==epoch)return;scheduleScope();if(i<delays.length)retry=setTimeout(step,delays[i++]);}
   retry=setTimeout(step,delays[i++]);
 }
 const title=document.head.querySelector('title');if(title)new MutationObserver(afterLegacySignal).observe(title,{childList:true,characterData:true,subtree:true});
 window.addEventListener('popstate',afterLegacySignal);window.addEventListener('hashchange',afterLegacySignal);window.addEventListener('metstat:route-restored',afterLegacySignal);window.addEventListener('metstat:shell-ready',afterLegacySignal);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',afterLegacySignal,{once:true});else afterLegacySignal();
})();
MS_SEO_SCOPE_JS;
try { $config = json_decode($configJson,true,512,JSON_THROW_ON_ERROR); $output = metstat_seo_render($shell,$uri,$config,$syncJs,$scopeSyncJs); }
catch (Throwable) { $output = null; }
// Fail safely: do not break the existing application if its head format changes.
if ($output === null) { $output = $shell; }
http_response_code(200);
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: public, max-age=0, must-revalidate');
// X-MetStat-Routes remains controlled by the existing Apache Header always directive.
// Do not send Content-Length; Apache may compress the response. No session or cookie changes.
if ($method !== 'HEAD') echo $output;
