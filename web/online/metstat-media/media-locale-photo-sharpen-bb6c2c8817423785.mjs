/* MetStat media controls: exact UI copy only. Keep input/file state and RTL layout. */
const PAIRS = [
 ["برش عکس", "Crop photo"],
 ["مختصات برش بر اساس تصویر کاملِ چرخیده و حداکثر ضلع ۲۰۴۸ پیکسل است. فقط با اعمال برش تغییر می‌کند؛ اصل فایل دست‌نخورده می‌ماند.", "Crop coordinates refer to the full oriented image, with a maximum side of 2048 pixels. The crop changes only when applied; the original file stays unchanged."],
 ["ابعاد کامل تصویر (پیکسل)", "Full image dimensions (pixels)"],
 ["فاصله از چپ (پیکسل)", "Left offset (pixels)"],
 ["فاصله از بالا (پیکسل)", "Top offset (pixels)"],
 ["عرض برش (پیکسل)", "Crop width (pixels)"],
 ["ارتفاع برش (پیکسل)", "Crop height (pixels)"],
 ["اعمال برش", "Apply crop"],
 ["بازنشانی برش", "Reset crop"],
 ["محدوده برش معتبر نیست؛ مختصات و ابعاد باید داخل تصویر کامل باشند.", "Invalid crop: coordinates and dimensions must stay within the full image."],
 ["چرخش و قرینه عکس", "Photo rotation and flip"],
 ["فقط عکس معمولی؛ فایل اصلی و نقشه بدون تغییر می‌مانند.", "Ordinary photos only; the original and maps stay unchanged."],
 ["چرخش ۹۰ درجه ساعت‌گرد", "Rotate 90° clockwise"],
 ["چرخش ۹۰ درجه پادساعت‌گرد", "Rotate 90° counterclockwise"],
 ["قرینه افقی", "Flip horizontally"],
 ["قرینه عمودی", "Flip vertically"],
 ["بازنشانی جهت عکس", "Reset photo orientation"],
 ["مقایسه با تصویر اصلی (قبل)", "Compare with original (before)"],
 ["برای ذخیره PNG، به نمای ویرایش‌شده برگردید", "Return to the edited view to save PNG"],
 ["منحنی‌های RGB","RGB curves"],
 ["تنظیم رنگ عکس معمولی و منحنی RGB؛ برای نقشه یا فایل نامطمئن، رنگ اصلی حفظ و فایل اصلی قابل دریافت است. خروجی PNG عکس حداکثر ضلع ۲۰۴۸ پیکسل.","Ordinary-photo color and RGB curves. Preserve the original for maps or unknown files. Edited PNG export up to 2048 pixels on the longest side."],
 ["این فایل عکس معمولی است؛ اجازه تغییر رنگ","This file is an ordinary photo; allow color editing"],
 ["تنظیمات رنگ و نور","Color and light adjustments"],
 ["روشنایی","Brightness"],
 ["نوردهی","Exposure"],
 ["کنتراست","Contrast"],
 ["کاهش مه (کنتراست)","Dehaze (contrast)"],
 ["اشباع رنگ","Saturation"],
 ["شادابی رنگ","Vibrance"],
 ["تن گرم و سرد (چرخش رنگ)","Warm/cool tone (hue rotation)"],
 ["ته‌رنگ (چرخش رنگ)","Tint (hue rotation)"],
 ["محوکردن عکس (پیکسل)","Photo blur (pixels)"],
 ["وضوح‌افزایی (عکس معمولی)","Sharpen (ordinary photo)"],
 ["بازنشانی تنظیمات رنگ","Reset color adjustments"],
 ["دریافت اصل فایل بدون تغییر","Download unchanged original file"],
 ["برای حفظ رنگ و ابعاد نقشه، اصل فایل را دریافت کنید","Download the original to preserve map colors and dimensions"],
 ["مرورگر از تنظیمات جدید رنگ پشتیبانی نمی‌کند","This browser does not support the new color adjustments"],
 [
  "جعبه ابزار هواشناسی",
  "Weather toolbox"
 ],
 [
  "ابزارهای رسانه",
  "Media tools"
 ],
 [
  "ویرایش عکس",
  "Photo editing"
 ],
 [
  "ویرایش ویدئو",
  "Video editing"
 ],
 [
  "تحلیل شواهد جوی",
  "Weather evidence"
 ],
 [
  "شناسایی فلاش",
  "Flash detection"
 ],
 [
  "کنترل‌ها",
  "Controls"
 ],
 [
  "پیش‌نمایش",
  "Preview"
 ],
 [
  "نتایج",
  "Results"
 ],
 [
  "پردازش محلی در مرورگر؛ فایل رسانه به سرور ارسال نمی‌شود.",
  "Media is processed locally in the browser and is not uploaded."
 ],
 [
  "منبع LightningLab (GPL-3.0)",
  "LightningLab source (GPL-3.0)"
 ],
 [
  "ویرایشگر عکس",
  "Photo editor"
 ],
 [
  "ویرایشگر ویدئو",
  "Video editor"
 ],
 [
  "تحلیل شواهد تصویری پدیده‌های هواشناسی",
  "Weather image analysis"
 ],
 [
  "تشخیص نامزدهای فلاش رعدوبرق",
  "Lightning flash candidate detection"
 ],
 [
  "ابزار ناشناخته",
  "Unknown tool"
 ],
 [
  "خطا در پردازش",
  "Processing error"
 ],
 [
  "فایل ورودی",
  "Input file"
 ],
 [
  "نوع یا حجم فایل پشتیبانی نمی‌شود.",
  "Unsupported file type or size."
 ],
 [
  "خروجی ایجاد نشد",
  "No output was generated"
 ],
 [
  "ساخت PNG ناموفق بود",
  "Could not create PNG"
 ],
 [
  "خواندن یا پردازش رسانه ناموفق بود",
  "Could not read or process the media"
 ],
 [
  "ابعاد عکس بیش از ۳۲ مگاپیکسل است",
  "Image is larger than 32 megapixels"
 ],
 [
  "منحنی مستقل RGB و تنظیم نور؛ خروجی PNG حداکثر ضلع ۲۰۴۸ پیکسل.",
  "Separate RGB tone curves; PNG export up to 2048 pixels on the longest side."
 ],
 [
  "برآورد پوشش ابر از تصویر روزِ عمدتاً آسمان، همراه کنترل کیفیت RGB؛ بدون مدل طبقه‌بندی پدیده.",
  "Estimate cloud cover in daylight images mainly showing sky, with RGB quality checks. Does not classify weather phenomena."
 ],
 [
  "هیستوگرام روشنایی و کانال‌های قرمز، سبز و آبی پیش‌نمایش",
  "Brightness and RGB histogram for the preview"
 ],
 [
  "تصویر آماده است",
  "Image ready"
 ],
 [
  "بازنشانی منحنی‌ها",
  "Reset curves"
 ],
 [
  "ذخیره PNG",
  "Save PNG"
 ],
 [
  "ابتدا عکس انتخاب کنید",
  "Select an image first"
 ],
 [
  "تحلیل مجدد",
  "Run analysis again"
 ],
 [
  "برش زمانی و خروجی WebM/MP4 در صورت پشتیبانی MediaRecorder؛ برداشت فریم PNG.",
  "Trim by time and export WebM or MP4 where supported by MediaRecorder. Save a frame as PNG."
 ],
 [
  "تشخیص محلی نامزدهای فلاش: تغییر روشنایی سراسری و مسیرهای باریک DayLine. بدون هوش مصنوعی؛ بازبینی انسانی لازم است.",
  "Local flash candidate detection: overall brightness changes and narrow DayLine paths. No AI; human review required."
 ],
 [
  "شروع (ثانیه)",
  "Start (seconds)"
 ],
 [
  "پایان (ثانیه)",
  "End (seconds)"
 ],
 [
  "مدت ویدئو معتبر نیست",
  "Invalid video duration"
 ],
 [
  "ابتدا ویدئو را انتخاب کنید",
  "Select a video first"
 ],
 [
  "ذخیره فریم فعلی PNG",
  "Save current frame as PNG"
 ],
 [
  "ویدئو آماده نیست یا پردازش فعال است",
  "Video is not ready or is still being processed"
 ],
 [
  "ویدئو آماده است",
  "Video ready"
 ],
 [
  "نرخ نمونه‌برداری (فریم بر ثانیه)",
  "Sample rate (frames per second)"
 ],
 [
  "حساسیت",
  "Sensitivity"
 ],
 [
  "بررسی مسیرهای باریک (DayLine محلی)",
  "Check narrow paths (local DayLine)"
 ],
 [
  "اسکن بازه",
  "Scan time range"
 ],
 [
  "نرخ نمونه‌برداری ۵ تا ۳۰",
  "Sample rate must be 5 to 30 fps"
 ],
 [
  "در حال آغاز اسکن محلی…",
  "Starting local scan…"
 ],
 [
  "اسکن متوقف شد",
  "Scan stopped"
 ],
 [
  "اسکن دوگانه پایان یافت؛ بازبینی انسانی لازم است",
  "Both scans finished; human review required"
 ],
 [
  "اسکن سلولی پایان یافت. برای بررسی مسیر باریک، نرخ را دست‌کم روی ۱۰ فریم بر ثانیه بگذارید.",
  "Cell scan finished. Use at least 10 fps to check narrow paths."
 ],
 [
  "برای بررسی مسیر باریک، فریمِ قبل و بعد در دسترس نبود. بازهٔ بلندتری انتخاب کنید.",
  "Narrow-path analysis needs reference frames before and after. Select a longer range."
 ],
 [
  "مسیر باریک در دسترس نبود؛ تحلیل سلولی کامل شد.",
  "Narrow-path detection was unavailable; cell analysis finished."
 ],
 [
  "اسکن سلولی پایان یافت؛ بازبینی انسانی لازم است",
  "Cell scan finished; human review required"
 ],
 [
  "گزارش JSON",
  "JSON report"
 ],
 [
  "توقف اسکن",
  "Stop scan"
 ],
 [
  "حفظ صدا (در صورت پشتیبانی captureStream)",
  "Keep audio (requires captureStream support)"
 ],
 [
  "خروجی برش زمانی",
  "Export trimmed video"
 ],
 [
  "مرورگر از خروجی ویدئو پشتیبانی نمی‌کند",
  "This browser does not support video export"
 ],
 [
  "کدک خروجی پشتیبانی نمی‌شود",
  "Output codec not supported"
 ],
 [
  "حفظ صدا در این مرورگر ممکن نیست؛ برای خروجی بی‌صدا گزینه را خاموش کنید",
  "This browser cannot keep the audio. Turn the option off to export silently."
 ],
 [
  "مسیر صوتی قابل دریافت نیست؛ برای خروجی بی‌صدا گزینه را خاموش کنید",
  "The audio track cannot be read. Turn the option off to export silently."
 ],
 [
  "رندر ویدئو ناموفق بود",
  "Video rendering failed"
 ],
 [
  "رندر در زمان مقرر کامل نشد؛ فایل ناقص ذخیره نشد",
  "Render timed out; the incomplete file was not saved"
 ],
 [
  "فایل برش‌یافته آماده شد؛ دقت برش وابسته به زمان‌بندی مرورگر است",
  "Trimmed video ready; precision depends on browser timing"
 ],
 [
  "مسیر نامعتبر است",
  "Invalid tool route"
 ],
 [
  "ابزار تدوین آماده نشد؛ برش زمانی قبلی در دسترس است.",
  "The editor could not load; basic trimming is still available."
 ],
 [
  "ابزار ساخت کلیپ آماده نشد.",
  "The clip builder could not load."
 ],
 [
  "ساخت کلیپ از عکس و نقشه",
  "Make a clip from photos and maps"
 ],
 [
  "افزودن عکس‌ها یا نقشه‌ها",
  "Add photos or maps"
 ],
 [
  "صدای گوینده",
  "Narration"
 ],
 [
  "افزودن ویدئو به کلیپ",
  "Add video to clip"
 ],
 [
  "زیرنویس SRT",
  "SRT subtitles"
 ],
 [
  "عکس‌ها و صدا در مرورگر می‌مانند.",
  "Photos and audio stay in your browser."
 ],
 [
  "یک عکس یا ویدئو اضافه کنید تا اینجا پیش‌نمایش و زیر آن تایم‌لاین را ببینید.",
  "Add a photo or video to see the preview and timeline."
 ],
 [
  "تایم‌لاین پروژ‌ه",
  "Project timeline"
 ],
 [
  "تایم‌لاین پروژه",
  "Project timeline"
 ],
 [
  "زمان ساخت کلیپ",
  "Clip time"
 ],
 [
  "تایم‌لاین کلیپ",
  "Clip timeline"
 ],
 [
  "کلیدهای جهت: ۰٫۱ ثانیه؛ با Shift: یک ثانیه. Page Down و Page Up: مرز قبلی و بعدی قطعه. Home و End: ابتدا و انتها.",
  "Arrow keys: 0.1 seconds. Shift: 1 second. Page Down and Page Up: previous and next clip boundary. Home and End: start and end."
 ],
 [
  "نوار عکس و ویدئو",
  "Photo and video track"
 ],
 [
  "نوار صدا",
  "Audio track"
 ],
 [
  "مسیر زیرنویس کلیپ",
  "Clip subtitle track"
 ],
 [
  "زیرنویس",
  "Subtitles"
 ],
 [
  "مسیر حرکت دوربین",
  "Camera motion track"
 ],
 [
  "تنظیمات قطعه",
  "Clip settings"
 ],
 [
  "ویرایش قطعهٔ انتخابی",
  "Edit selected segment"
 ],
 [
  "مدت قطعه (ثانیه)",
  "Segment length (seconds)"
 ],
 [
  "شروع از داخل ویدئو (ثانیه)",
  "Start within video (seconds)"
 ],
 [
  "موشن روی عکس یا نقشه",
  "Photo or map motion"
 ],
 [
  "نوع علامت روی نقشه",
  "Map marker type"
 ],
 [
  "فلش",
  "Arrow"
 ],
 [
  "مسیر",
  "Route"
 ],
 [
  "جبههٔ گرم",
  "Warm front"
 ],
 [
  "جبههٔ سرد",
  "Cold front"
 ],
 [
  "ترسیم روی نقشه",
  "Draw on map"
 ],
 [
  "ثبت علامت",
  "Save marker"
 ],
 [
  "برداشتن آخرین علامت",
  "Remove last marker"
 ],
 [
  "قالب آمادهٔ پیش‌بینی",
  "Forecast template"
 ],
 [
  "فعال‌سازی قالب بدون هوش مصنوعی",
  "Enable the non-AI template"
 ],
 [
  "تیتر فارسی کلیپ",
  "Persian clip headline"
 ],
 [
  "تیتر در هدر، حرکت آرام فقط روی عکس‌های بدون حرکت دستی، و ورود نرم زیرنویس. زمان‌بندی SRT و صدا تغییر نمی‌کند.",
  "Headline at the top, gentle motion on photos with no manual movement, and soft subtitle transitions. SRT and audio timing stay unchanged."
 ],
 [
  "مرز جغرافیایی واقعی",
  "Verified geographic boundary"
 ],
 [
  "مرز واقعی نقشه",
  "Verified map boundary"
 ],
 [
  "بدون مرز",
  "No boundary"
 ],
 [
  "مرز ایران",
  "Iran boundary"
 ],
 [
  "مرز استان فارس",
  "Fars Province boundary"
 ],
 [
  "مرز شهرستان شیراز",
  "Shiraz County boundary"
 ],
 [
  "ویرایش مسیر صدا",
  "Edit audio track"
 ],
 [
  "تأخیر شروع صدا (ثانیه)",
  "Audio delay (seconds)"
 ],
 [
  "حذف از ابتدای صدا (ثانیه)",
  "Trim audio start (seconds)"
 ],
 [
  "مدت صدا (ثانیه)",
  "Audio duration (seconds)"
 ],
 [
  "پخش پیش‌نمایش کلیپ",
  "Play clip preview"
 ],
 [
  "توقف پیش‌نمایش کلیپ",
  "Stop clip preview"
 ],
 [
  "خروجی ویدئو",
  "Export video"
 ],
 [
  "توقف خروجی",
  "Stop export"
 ],
 [
  "دریافت کلیپ",
  "Download clip"
 ],
 [
  "رسانه‌های پروژه",
  "Project media"
 ],
 [
  "جزئیات فایل‌های بازنشده",
  "Details for files that could not be opened"
 ],
 [
  "ترتیب عکس‌ها",
  "Photo order"
 ],
 [
  "پیش‌نمایش ساخت کلیپ",
  "Clip preview"
 ],
 [
  "حرکت دوربین روی عکس یا نقشه",
  "Camera motion over photo or map"
 ],
 [
  "نشانگر را روی زمان دلخواه بگذارید. تغییرات فقط با ثبت نقطه وارد کلیپ می‌شوند.",
  "Set the playhead to a time. Save a keyframe to add the changes to the clip."
 ],
 [
  "بزرگ‌نمایی (٪)",
  "Zoom (%)"
 ],
 [
  "افقی (٪)",
  "Horizontal (%)"
 ],
 [
  "عمودی (٪)",
  "Vertical (%)"
 ],
 [
  "چرخش (درجه)",
  "Rotation (degrees)"
 ],
 [
  "الگوی آمادهٔ حرکت",
  "Motion preset"
 ],
 [
  "نزدیک‌شدن",
  "Zoom in"
 ],
 [
  "دورشدن",
  "Zoom out"
 ],
 [
  "حرکت افقی به چپ",
  "Pan left"
 ],
 [
  "حرکت افقی به راست",
  "Pan right"
 ],
 [
  "حرکت عمودی به بالا",
  "Pan up"
 ],
 [
  "حرکت عمودی به پایین",
  "Pan down"
 ],
 [
  "زوم و چرخش آرام",
  "Gentle zoom and rotation"
 ],
 [
  "اعمال الگو به قطعه",
  "Apply preset to segment"
 ],
 [
  "جایگزینی حرکت با الگو",
  "Replace motion with preset"
 ],
 [
  "الگوی آماده روی همین قطعه اعمال شد.",
  "Preset applied to this segment."
 ],
 [
  "پاک کردن حرکت این قطعه",
  "Clear motion for this segment"
 ],
 [
  "حرکت همین قطعه پاک شد؛ قابل واگرد است.",
  "Motion cleared for this segment; you can undo this."
 ],
 [
  "نقطهٔ حرکت قبلی",
  "Previous keyframe"
 ],
 [
  "نقطهٔ حرکت بعدی",
  "Next keyframe"
 ],
 [
  "◇ ثبت نقطهٔ حرکت",
  "◇ Save keyframe"
 ],
 [
  "حذف نقطهٔ این زمان",
  "Delete the keyframe at this time"
 ],
 [
  "↶ واگرد حرکت",
  "↶ Undo motion change"
 ],
 [
  "↷ تکرار حرکت",
  "↷ Redo motion change"
 ],
 [
  "نقاط حرکت در زمان",
  "Motion keyframes"
 ],
 [
  "عدد تنظیمات معتبر نیست یا ظرفیت ۲۴ نقطه کامل شده است.",
  "Invalid settings or the limit of 24 keyframes has been reached."
 ],
 [
  "نقطهٔ حرکت ثبت شد.",
  "Keyframe saved."
 ],
 [
  "لغو ترسیم",
  "Cancel drawing"
 ],
 [
  "مختص همین تصویر؛ مرز جغرافیایی خودکار نیست.",
  "Applies only to this image; the geographic boundary is not automatic."
 ],
 [
  "روی خود عکس بزنید، نه حاشیهٔ آن.",
  "Click inside the image, not its margin."
 ],
 [
  "علامت ثبت شد؛ برای دیدن حرکت، پیش‌نمایش را پخش کنید.",
  "Marker saved. Play the preview to see the motion."
 ],
 [
  "قطعهٔ قبلی",
  "Previous segment"
 ],
 [
  "قطعهٔ بعدی",
  "Next segment"
 ],
 [
  "واگردِ تقسیم ویدئو",
  "Undo video split"
 ],
 [
  "آخرین تقسیم ویدئو برگردانده شد؛ صدا و زیرنویس دست نخورده‌اند.",
  "Last video split undone; audio and subtitles are unchanged."
 ],
 [
  "تقسیم ویدئو در نشانگر",
  "Split video at playhead"
 ],
 [
  "نشانگر باید دست‌کم نیم ثانیه از هر لبهٔ ویدئو فاصله داشته باشد.",
  "The playhead must be at least half a second from either edge."
 ],
 [
  "ویدئو تقسیم شد؛ صدا و زیرنویس روی زمان قبلی باقی ماندند.",
  "Video split. Audio and subtitle timings stayed unchanged."
 ],
 [
  "حذف قطعه",
  "Delete segment"
 ],
 [
  "حذف مسیر صدا",
  "Remove audio track"
 ],
 [
  "صدا",
  "Audio"
 ],
 [
  "این نقشهٔ مت‌استت با مختصات تأییدشده شناخته شد؛ مرز از ابتدای همین عکس رسم می‌شود.",
  "This MetStat map has verified coordinates; the boundary starts with this image."
 ],
 [
  "مختصات این عکس تأیید نشد. برای ترسیم دستی، از ابزار موشن استفاده کنید.",
  "Coordinates are unverified. Use the motion tools to draw manually."
 ],
 [
  "مدت یا نقطهٔ شروع قطعه مجاز نیست.",
  "Invalid segment duration or start time."
 ],
 [
  "بازهٔ صدا معتبر نیست.",
  "Invalid audio range."
 ],
 [
  "مدت (ثانیه)",
  "Duration (seconds)"
 ],
 [
  "جلوتر",
  "Move earlier"
 ],
 [
  "عقب‌تر",
  "Move later"
 ],
 [
  "حذف عکس",
  "Remove photo"
 ],
 [
  "صدا اضافه شد.",
  "Audio added."
 ],
 [
  "مرورگر نتوانست صدا را بخواند.",
  "The browser could not read the audio."
 ],
 [
  "فایل زیرنویس بیش از حد بزرگ است.",
  "The subtitle file is too large."
 ],
 [
  "زیرنویس اضافه شد.",
  "Subtitles added."
 ],
 [
  "اول علامت را ثبت یا لغو کنید.",
  "Save or cancel the marker first."
 ],
 [
  "پخش صوت در این مرورگر ممکن نیست.",
  "Audio playback is not supported in this browser."
 ],
 [
  "در حال ساخت آفلاین کلیپ…",
  "Creating the clip offline…"
 ],
 [
  "ساخت کلیپ متوقف شد.",
  "Clip creation stopped."
 ],
 [
  "تصویر خروجی در دسترس نیست.",
  "Output image unavailable."
 ],
 [
  "ساخت کلیپ ناموفق بود.",
  "Could not create the clip."
 ],
 [
  "فایل خروجی خالی است.",
  "The output file is empty."
 ],
 [
  "ساخت کامل نشد؛ فایل ناقص ذخیره نشد.",
  "Export did not complete; the incomplete file was not saved."
 ],
 [
  "کلیپ آماده است.",
  "Clip ready."
 ],
 [
  "ابزار تدوین",
  "Editing tools"
 ],
 [
  "تدوین ویدئو",
  "Video editing"
 ],
 [
  "ویدئوی محلی",
  "Local video"
 ],
 [
  "زیرنویس محلی SRT",
  "Local SRT subtitles"
 ],
 [
  "پیش‌نمایش تدوین",
  "Editing preview"
 ],
 [
  "ویدئوی تدوین",
  "Video being edited"
 ],
 [
  "زیرنویس ویدئو",
  "Video subtitles"
 ],
 [
  "قطعه‌های تایم‌لاین",
  "Timeline segments"
 ],
 [
  "زمان تایم‌لاین",
  "Timeline time"
 ],
 [
  "نشانگر را داخل یک قطعه بگذارید.",
  "Place the playhead inside a segment."
 ],
 [
  "پخش / مکث",
  "Play / pause"
 ],
 [
  "پخش این فایل در مرورگر ممکن نبود.",
  "The browser could not play this file."
 ],
 [
  "دانلود زیرنویس تدوین‌شده",
  "Download edited subtitles"
 ],
 [
  "حجم فایل زیرنویس بیش از ۲ مگابایت است.",
  "The subtitle file exceeds 2 MB."
 ],
 [
  "زیرنویس محلی بارگذاری شد.",
  "Local subtitles loaded."
 ],
 [
  "کدگذاری زیرنویس باید UTF-8 باشد.",
  "Subtitles must be encoded as UTF-8."
 ],
 [
  "تقسیم در نشانگر",
  "Split at playhead"
 ],
 [
  "حذف قطعهٔ انتخاب‌شده",
  "Delete selected segment"
 ],
 [
  "برگرداندن آخرین تغییر",
  "Undo last change"
 ],
 [
  "تغییر قبلی برگشت.",
  "Last change undone."
 ],
 [
  "فایل آمادهٔ تدوین است. تغییرات روی فایل اصلی ذخیره نمی‌شوند.",
  "File ready to edit. The original is not modified."
 ],
 [
  "خواندن این ویدئو ممکن نیست.",
  "Could not read this video."
 ]
];
const canonical = s => s.trim().normalize('NFC').replace(/\s+/g,' ');
const dictionary = new Map(PAIRS.map(([fa,en])=>[canonical(fa),en]));
const known = new Set(['fa','en']);
const exact = x => known.has(x) ? x : null;
function language() {
  try {
    if (window.parent !== window && window.parent.location.origin === window.location.origin) {
      const p=exact(window.parent.document.documentElement.lang);
      if (p) return p;
    }
  } catch {}
  const q=exact(new URLSearchParams(location.search).get('lang'));
  if(q)return q;
  try {return exact(JSON.parse(localStorage.getItem('mmap.lang'))) || 'fa';}
  catch {return 'fa';}
}
const patterns=[
  [/^(قرمز|سبز|آبی) · نقطه (\d+)$/,(_,c,n)=>`${({قرمز:'Red',سبز:'Green',آبی:'Blue'})[c]} · point ${n}`],
  [/^اسکن: (\d+) \/ (\d+)$/,(_,a,b)=>`Scanning: ${a} / ${b}`],
  [/^بازه زمانی معتبر حداکثر (\d+) ثانیه انتخاب کنید$/,(_,n)=>`Choose a valid time range of up to ${n} seconds`],
  [/^بازبینی (\d+(?:\.\d+)?) ثانیه( · مسیر باریک)?$/,(_,n,k)=>`Review at ${n} s${k?' · narrow path':''}`],
  [/^(عکس|ویدئو) (\d+)$/,(_,k,n)=>`${k==='عکس'?'Photo':'Video'} ${n}`],
  [/^قطعهٔ (\d+) • (\d+(?:\.\d+)?) ثانیه$/,(_,i,n)=>`Segment ${i} • ${n} s`],
  [/^◆ (\d+(?:\.\d+)?) ثانیه$/,(_,n)=>`◆ ${n} s`],
  [/^برو به نقطهٔ حرکت (\d+(?:\.\d+)?) ثانیه$/,(_,n)=>`Go to keyframe at ${n} s`],
  [/^مدت عکس (\d+)$/,(_,n)=>`Photo ${n} duration`],
  [/^حذف عکس (\d+)$/,(_,n)=>`Remove photo ${n}`],
  [/^جلوتر عکس (\d+)$/,(_,n)=>`Move photo ${n} earlier`],
  [/^عقب‌تر عکس (\d+)$/,(_,n)=>`Move photo ${n} later`],
  [/^(\d+(?:\.\d+)?) ثانیه از (\d+(?:\.\d+)?) ثانیه$/,(_,a,b)=>`${a} seconds of ${b} seconds`],
];
function translated(value){
  const normalized=canonical(value);
  let next=dictionary.get(normalized);
  if(!next)for(const [re,fn] of patterns){const m=re.exec(normalized);if(m){next=fn(...m);break;}}
  return next ? value.replace(/\S(?:[\s\S]*\S)?/,()=>next) : null;
}
const textLog = new WeakMap(), attributeLog = new WeakMap();
const ignore = 'script,style,textarea,input,canvas,[contenteditable],.pro-caption,.story-caption-row,.story-text-srt,.story-import-results,.story-media-bin ol span';
const textSurface = 'header a,nav a,footer, #title, #note,#status, #controls :is(h1,h2,h3,h4,p,label,legend,summary,button,option,output,a), #preview :is(h1,h2,h3,h4,p,button,label,summary,legend,option), .story-full-timeline :is(h2,h3,button,p), #results button';
const attrSurface='header,nav,main,#controls,#preview,#results, #controls *, #preview *, .story-full-timeline *';
const keys=['aria-label','aria-valuetext','placeholder'];
const root=document.documentElement;
let selected=language();
function text(n){
  const el=n.parentElement;
  if(!el || el.closest(ignore) || !el.closest(textSurface))return;
  // This paragraph is the literal selected filename, not UI copy.
  if(el.matches('.story-timeline > p.story-selection:not([id])'))return;
  const v=n.nodeValue, previous=textLog.get(n);
  if(selected==='fa'){
    if(previous && v===previous.en)n.nodeValue=previous.fa;
    textLog.delete(n);return;
  }
  if(previous?.en===v)return;
  const en=translated(v);
  if(en!==null && en!==v){textLog.set(n,{fa:v,en});n.nodeValue=en;}
  else textLog.delete(n);
}
function attribute(el,key){
  if(!el.matches(attrSurface) || el.closest('[contenteditable],.pro-caption,.story-caption-row'))return;
  const current=el.getAttribute(key);
  if(current===null)return;
  let storage=attributeLog.get(el);
  let previous=storage?.get(key);
  if(selected==='fa'){
    if(previous && current===previous.en)el.setAttribute(key,previous.fa);
    storage?.delete(key);return;
  }
  if(previous?.en===current)return;
  const en=translated(current);
  if(en!==null && en!==current){
    if(!storage){storage=new Map();attributeLog.set(el,storage);}
    storage.set(key,{fa:current,en});el.setAttribute(key,en);
  } else storage?.delete(key);
}
function scan(node){
  if(node.nodeType===Node.TEXT_NODE){text(node);return;}
  if(node.nodeType!==Node.ELEMENT_NODE)return;
  const visit=el=>{for(const k of keys)attribute(el,k);};
  visit(node);
  const tree=document.createTreeWalker(node,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
  let child;while((child=tree.nextNode()))if(child.nodeType===Node.TEXT_NODE)text(child);else visit(child);
}
function refresh(){
  const next=language();
  selected=next;
  if(root.lang!==next)root.lang=next;
  scan(document.body);
}
const added=new Set(), attrs=new Map();
let pending=false;
const observer=new MutationObserver(records=>{
  for(const rec of records){
    if(rec.type==='characterData')added.add(rec.target);
    else if(rec.type==='childList')for(const item of rec.addedNodes)added.add(item);
    else {
      if(!attrs.has(rec.target))attrs.set(rec.target,new Set());
      attrs.get(rec.target).add(rec.attributeName);
    }
  }
  if(!pending){
    pending=true;
    queueMicrotask(()=>{
      pending=false;
      for(const n of added)if(n.isConnected)scan(n);
      for(const [el,changes] of attrs)if(el.isConnected)for(const k of changes)attribute(el,k);
      attrs.clear();added.clear();
    });
  }
});
refresh();
observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:keys});
try {
  if(window.parent!==window && window.parent.location.origin===location.origin){
    new MutationObserver(refresh).observe(window.parent.document.documentElement,{attributes:true,attributeFilter:['lang']});
  }
} catch {}
addEventListener('storage',event=>{if(event.key==='mmap.lang'||event.key===null)refresh();});
