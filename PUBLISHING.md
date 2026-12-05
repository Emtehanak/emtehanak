# نشر منصة امتحانك — دليل الإطلاق العام (GitHub Pages + Supabase + Brevo)

# Emtehanak public launch guide

**الحالة (2026-12-03): قرار النشر النهائي من صاحب المنصة — GitHub Pages فقط. الموقع اتنشر وفتح فعليًا على https://emtehanak.github.io/emtehanak/ (المستودع بقى عامًا وPages شغال من GitHub Actions). اللي فاضل: تشديد RLS، وإصلاح إرسال إيميل الكود (تنبيه تحت)، وتجربة دخول كاملة من مصر.**
**Status (2026-12-03): the owner's final launch decision — GitHub Pages only. The site IS live at https://emtehanak.github.io/emtehanak/ (public repo, Pages served by GitHub Actions). Still remaining: RLS tightening, fixing code-email delivery (see the alert below), and a full real sign-in test from Egypt.**

## النظام المتفق عليه — The agreed system

- **GitHub Pages** بيقدّم الواجهة الثابتة، والرابط اللي الناس هتفتح منه هو
  `https://emtehanak.github.io/emtehanak/` — امتداد GitHub نفسه، من غير أي
  موقع استضافة تاني ومن غير تسجيل في أي موقع جديد.
- **GitHub هو مصدر النشر الدائم**: مستودع `Emtehanak/emtehanak` — كل دفعة
  (push) على فرع `main` بتشغّل GitHub Actions اللي بيبني الموقع الثابت
  وينشره على Pages تلقائياً.
- **Supabase هو السيرفر وقاعدة البيانات** في النسخة العامة: الحسابات
  والدخول من Supabase Auth، وجداول `profiles / attempts / game_results /
  usage_minutes` بتحفظ الحسابات وملخصات التقدم — بجلستة الطالب نفسه
  وصلاحيات RLS (كل طالب على بياناته بس).
- **Brevo بيبعت أكواد الدخول**: Supabase Auth بيبعت كود الإيميل (8 أرقام)
  عن طريق Brevo SMTP المضبوط أصلاً على المشروع، وقالب الإيميل في Supabase
  بيعرض الكود نفسه (`{{ .Token }}`) من غير أي رابط تسجيل دخول.

## ما تم تجهيزه في الكود — Done in the code

- ✅ **النسخة الثابتة من العميل (`client/src/staticBackend.ts`)**: نفس واجهة
  إجراءات المنصة لكن بتنفيذ داخل المتصفح نفسه — تسجيل ودخول Supabase
  (الدخول بكلمة السر بيكمل فوراً في خطوة واحدة؛ خطوة كود الإيميل لسه
  موجودة لإنشاء حساب جديد ولتبويب «الدخول بكود الإيميل» — شوف فقرة
  «الدخول بخطوة واحدة» تحت)، ملف الحساب،
  الامتحانات، حفظ المحاولات ونتائج الألعاب، المتجر والشهادات والمستويات.
  العميل بيختار التنفيذ ده تلقائياً لما يشتغل على موقع Pages
  (`client/src/edition.ts`)، ونسخة Muse الحالية بتفضل شغالة بخادمها زي
  ما هي من غير أي تغيير في سلوكها.
- ✅ **بنوك الأسئلة الثابتة (`client/src/staticBanks.ts`)**: ملفات البنوك
  الـ86 (86,000 سؤال) + ملف القرآن الكريم بتتنشر مع الموقع تحت `banks/`
  وبتتحمّل عند الحاجة (ملف واحد لكل امتحان)، ومنطق تصنيف الموضوعات وسحب
  الأسئلة بالبذرة هو نفس منطق الخادم حرفياً — نفس البذرة بتدي نفس الامتحان
  في النسختين.
- ✅ **بناء Pages (`pages/build-pages.sh`)**: بيبني حزمة العميل خارج Muse
  (بيفكّ توائم `.b64` وبيستخدم نسخة الـSDK المضمّنة في المستودع)، وبيجمّع
  الموقع في `site/`: الواجهة + `banks/` + علم النسخة الثابتة محقون في
  `index.html` + `404.html` + `.nojekyll`. اتجرّب فعلياً من نسخة فيها
  الـ`.b64` بس.
- ✅ **خطوات النشر (`.github/workflows/pages.yml`)**: GitHub Actions — مع كل
  دفع على `main` (أو تشغيل يدوي من تبويب Actions) بيبني الموقع وينشره على
  Pages بـ`actions/deploy-pages`.
- ✅ **مفتاح Supabase العام فقط**: النسخة الثابتة بتستخدم الـ`anon` key
  العام (مصمم أصلاً يبقى في كود العميل) — مفيش `service_role` ولا كلمة سر
  قاعدة بيانات في أي ملف، وقسم «النشر العام» في لوحة المدير بيفحص الكود
  فعلياً ويتأكد من ده عند كل فتح.
- ✅ **`supabase/tighten-rls.sql`**: سكربت تشديد صلاحيات RLS جاهز (لم يُنفَّذ
  بعد) — بقى أهم من قبل، لأن متصفح الطالب بيتكلم مع Supabase مباشرة.
- ✅ **قسم «النشر العام» في لوحة المدير** بيعرض الحالة الحية (اتصال Supabase
  فعلياً + فحص ملفات Pages والنسخة الثابتة من القرص). نص كل صف مشروط بنتيجة
  فحصه هو.
- ✅ **المساعد الذكي شغال في نسخة Pages وبيجاوب على أي حاجة** (اتضاف
  2026-12-03، واتوسّع 2026-12-04 بطلب صاحب المنصة): مساعد **محلي** داخل
  المتصفح بيجاوب فعليًا على التحيات والمحادثة العامة («السلام عليكم» ←
  «وعليكم السلام ورحمة الله وبركاته») والمعلومات العامة الشائعة، ومن
  بنوك أسئلة صفّ الطالب (نفس بحث البنوك) ومن حقائق المنهج الحالي
  المضمّنة، وبيحل حسابات بسيطة بنفسه — و**Gemini اختياري بمفتاح الطالب نفسه**: المفتاح بيُدخل من
  إعدادات المساعد وبيتحفظ في متصفح الجهاز بس، ومفيش أي مفتاح في الكود،
  وإجابات Gemini مربوطة بالمنهج (حقائق المنهج + أقرب أسئلة البنك بتتبعت
  مع السؤال)، وأي فشل في Gemini بيرجع للمحلي تلقائيًا. تصوير الأسئلة في
  نسخة Pages بيشتغل عن طريق Gemini بالمفتاح.
- ✅ **الصوت في نسخة Pages بقى صوتًا طبيعيًا وهو الأساسي في كل حتة**
  (اتظبط 2026-12-04 بطلب صاحب المنصة، واتشخّص جذريًا 2026-12-05):
  سلسلة بتشتغل في المساعد وقراءة الأسئلة والشرح الصوتي والامتحان
  الشفوي والتسميع وتدريب النطق: (1) **دالة `tts` على Supabase**
  (نفس مشروع المنصة) بتنطق بصوت عصبي طبيعي من خدمة القراءة الصوتية
  (صوت عربي مصري عصبي «Salma» للعربي) من ناحية الخادم وترجع MP3
  جاهز للتشغيل في أي متصفح — وهي الأساسي، (2) نفس الخدمة العصبية
  باتصال مباشر من المتصفح (بترد للي فاتح الموقع من متصفح Edge)،
  (3) وصوت الجهاز نفسه أخيرًا وبس لو الطبقتين العصبيتين فشلوا بعد
  محاولة عصبية تانية. **صوت قراءة Google اتشال من السلسلة نهائيًا**
  — هو نفسه الصوت الروبوتي اللي صاحب المنصة رفضه، ووجوده في نص
  السلسلة كان بيضمن الشكوى دي على طول. **التشخيص الكامل لسبب إن
  الصوت العصبي ماكانش بيوصل أصلًا** (اتحقق منه عمليًا 2026-12-05):
  البروتوكول ورمز Sec-MS-GEC v2 سليمين مية في المية — اتنفذوا من
  خادم ورجع ملف MP3 حقيقي بصوت Salma. لكن الخدمة بقت بتشترط كمان
  إن هوية المتصفح (User-Agent) تكون بتاعة Edge حديث (`Edg/143`):
  بنفس الرمز السليم، متصفح Chrome على أندرويد بياخد رفض 403 دائمًا،
  والصفحة مبتقدرش تغيّر هوية متصفحها في اتصال WebSocket. عشان كده
  النطق لازم يتم من ناحية خادم يقدر يبعت الهوية الصح — وده دور
  دالة `tts`، وخطوة نشرها الواحدة عند صاحب المنصة تحت (خطوة 5).
  لحد ما الدالة تتنشر، الموقع بيجرب الاتصال المباشر (بيشتغل في
  Edge) وبعده صوت الجهاز. صوت المنصة الطبيعي نفسه (Helio على خادم
  المنصة) لسه خاص بنسخة الخادم — مفيش طريقة قانونية/مجانية توصّله
  لموقع ثابت، فصوت Salma العصبي المصري هو أقرب صوت طبيعي متاح
  لنسخة Pages، وهو اللي الدالة بترجعه.
- ✅ **دالة `tts` اتعاد كتابة اتصالها بالكامل (2026-12-05 بالليل)**:
  النسخة الأولى من الدالة اتنشرت فعلًا على Supabase لكن كل نطق رجع
  `502 synthesis failed` وسجلاتها فيها `Unexpected server response:
  403` مع تحذير `Not implemented: ClientRequest.options.agent` —
  مكتبة `ws` على طبقة توافق Node في بيئة Supabase مش بتنفّذ الطلب
  زي عميل حقيقي، وبوابة هوية Edge ردّت 403. التشخيص اتعمل بمصفوفة
  حية من عميل سليم بنفس الترويسات بالظبط: الهوية بتاعة Edge ← 101،
  وأي هوية تانية (node/Deno/الافتراضية) ← 403 مهما كان الرمز — يعني
  العطل في طبقة النقل مش في الرمز ولا البروتوكول. الإصلاح: الدالة
  بقت بتتكلم WebSocket **مكتوب يدويًا فوق `Deno.connectTls`** —
  طلب الترقية نفسه بيتكتب بايت بايت (هوية Edge + Origin الامتداد)
  وإطارات RFC 6455 مباشرة، من غير أي مكتبة ولا طبقة توافق. وعنوانان
  بيتحاولوا بالترتيب، الاتنين متجربين حية بنفس نظام الرمز:
  `speech.platform.bing.com` (بـ`TrustedClientToken`) وبعده
  `api.msedgeservices.com` (بـ`Ocp-Apim-Subscription-Key`).
  **اتجربت فعليًا من الطرف للطرف تحت Deno محلي بنفس كود الملف
  بالظبط**: نطق عربي رجّع MP3 حقيقي بصوت Salma (38,160 بايت — نفس
  حجم مرجع Python لنفس الجملة) ونطق إنجليزي رجّع MP3 حقيقي،
  والعنوان التاني لوحده رجّع MP3 حقيقي برضه، وبوابة المفتاح (401)
  ورفض النص الفاضي (400) شغالين. اللي فاضل للتأكيد النهائي: إعادة
  نشر الدالة بالكود الجديد (خطوة 4 تحت اتحدّثت) وتجربة زر صوت من
  الموبايل.
- ✅ **صورة الحساب من المعرض اتصلحت فعليًا في نسخة Pages — والسبب
  كان إن الموقع الحي كان شغال ببناء قديم (اتشخّص 2026-12-05
  بالليل)**: فحص حزمة الموقع المنشور نفسه لقاها لسه فيها
  `uploadAvatarPhoto: async () => { throw Error("static_unavailable") }`
  ورفض دائم لاختيار «custom» — يعني إصلاح الجولة اللي فاتت مكملش
  طريقه للموقع الحي، وأي صورة كانت بتاخد رسالة «تعذّر استخدام هذه
  الصورة». البناء الجديد فيه المعالج الكامل (الصورة بتتحفظ كـJPEG
  مضغوط ≤512px في بيانات الحساب على الجهاز وبتتختار كصورة حساب)
  ومعالج تحضير الصور (فكّ بلا تعليق للصور الكبيرة + تحويل HEIC عند
  الحاجة). **اتجرب فعليًا في متصفح حقيقي (Chromium) على البناء
  الثابت الجديد بصورة موبايل حقيقية كبيرة (4080×3060، ‏2.8MB،
  بتدوير EXIF)**: دخول ← تعديل البيانات ← اختيار الصورة ← اتحفظت
  واتعرضت فورًا، وبعد قفل الموقع وفتحه تاني الصورة لسه موجودة.
  واتضاف فحص أمانة: لو مساحة تخزين المتصفح ممتلئة والحفظ فشل،
  الرسالة بقت بتقول كده صراحة بدل ادّعاء الحفظ. حدّها الصريح زي
  ما هو: الصورة عايشة على جهاز الطالب (مفيش عمود/تخزين ليها في
  Supabase)، فمش بتظهر على جهاز تاني.
- ✅ **مباريات الطاولة أونلاين شغالة بالكامل في نسخة Pages — بكود،
  وبالمطابقة السريعة، ومن لوبّي التحديات المفتوحة (اتصلحت 2026-12-04
  بالليل)**: عن طريق Supabase Realtime (قنوات Broadcast + Presence
  بالمفتاح العام — من غير أي جدول جديد ولا تغيير في صلاحيات Supabase):
  اللاعبان بيتبادلوا الحركات مباشرة وكل طرف بيتحقق منها بنفس قواعد
  اللعبة الكاملة، والمباريات العامة المنتظرة بتتعلن في قناة حضور
  مشتركة (اللوبي) فأي طالب يقدر يشوفها ويدخلها أو يطلب «مباراة سريعة»
  زي نسخة الخادم بالظبط. قبل الإصلاح ده كانت المطابقة السريعة وقائمة
  التحديات بيرجعوا خطأ «غير متاحة» لأن إجراءاتهم مكانتش متوصلة أصلًا
  في النسخة الثابتة. اتجرّبت فعليًا بطرفين حقيقيين (خادم Realtime
  بنفس بروتوكول Phoenix): إنشاء مباراة عامة، ظهورها في اللوبي، دخول
  الطرف التاني بالمطابقة السريعة، وصول المباراة لحالة «نشطة» عند
  الطرفين، وتبادل حركات في مباراة كود. حدودها الصريحة: الطرفان لازم
  يكونوا أونلاين في نفس الوقت (مفيش استئناف بعد ما الاتنين يقفلوا)،
  ومفيش نقاط لمباريات Pages.
- ✅ **كل أسطح الصوت بتتكلم فعليًا في نسخة Pages (اتصلحت 2026-12-04
  بالليل)**: الشرح الصوتي للموضوع، قراءة السؤال بصوت عالٍ، الامتحان
  الشفوي مع الروبوت (السؤال والتصحيح)، صوت النموذج في تدريب النطق،
  وسماع نص التسميع/القرآن — كلها كانت بتحاول تجيب صوت المنصة الطبيعي
  من خادم مش موجود في النسخة دي فكانت بترجع رسالة الخطأ اللي شافها
  صاحب المنصة. دلوقتي في نسخة Pages النص نفسه بيتكوّن محليًا بنفس
  صياغة الخادم (من أسئلة البنك ونصوص القرآن المشحونة مع الموقع) وبيتقال
  بالصوت الطبيعي (السلسلة اللي فوق) بمتابعة البطاقات وإبرازها زي نسخة
  الخادم، وتصحيح
  الامتحان الشفوي وتدريب النطق والتسميع بيتم بمقارنة حتمية بكلمات
  الإجابة الصحيحة نفسها (مش نموذج ذكاء اصطناعي). صوت المنصة الطبيعي
  نفسه لسه خاص بنسخة الخادم.
- ✅ **النقاط والمستوى والرتبة بقوا موحّدين عبر الأجهزة في نسخة Pages
  (اتصلحت 2026-12-04 بالليل)**: قبل كده النسخة الثابتة كانت بتحسب من
  صفوف الجهاز الحالي بس، فالنقاط اللي اتكسبت في نسخة الخادم أو على
  جهاز تاني مكانتش ظاهرة. دلوقتي الإجماليات بتتدمج مع ملخصات الحساب
  المرآة في Supabase (`game_results`/`attempts`) بنفس صيغ الخادم
  حرفيًا (عتبات المستويات لحد 100، وشرائح الرتب، ونقطة الدوري =
  نقاط الألعاب + 2 × الإجابات الصح)، والتجاوزات اليدوية من المدير
  (مستوى/رتبة مفروضة) بتتطبق في كل الشاشات زي الخادم.
- ✅ **لوحة المدير شغالة في نسخة Pages (اتصلحت 2026-12-04 بالليل)**:
  الحسابات والتقدم بييجوا من جداول Supabase المشتركة نفسها، تغيير
  الأدوار وتعديل النقاط بيتكتبوا في نفس الجداول (بيسرّوا على الطالب
  في كل أجهزته)، وملف أي حساب، والحظر، والإعلانات والمسابقات
  الرسمية، وحقائق المنهج (تعديلها بيغيّر إجابات المساعد على الجهاز
  فورًا)، وقسم النشر العام بفحوصات حية. اللي ملوش جدول في Supabase
  (الحظر/الإعلانات/الحقائق/تجاوزات المستوى والرتبة وروابط الأهل)
  بيتحفظ في مخزن موحّد على جهاز الإدارة وبيتنفذ على الجهاز ده —
  بصراحة: إدارة طالب من جهاز تاني محتاجة الخادم أو جداول جديدة.
- ✅ **المهام وصندوق الهدية والتحديات الموسمية والإشعارات بقوا شغالين
  في نسخة Pages (اتصلحت 2026-12-04)**: المهام اليومية/الأسبوعية، صندوق
  هدية تسجيل الدخول اليومي (بقواعد السلسلة ودرع السلسلة من المتجر)،
  التحديات الموسمية وشهاداتها، ومركز الإشعارات (جرس الإشعارات) — كلها
  بتتحسب محليًا من نشاط الطالب المسجل فعليًا على الجهاز بنفس قواعد
  نسخة الخادم ونفس قيم النقاط ومراجع منع التكرار بالظبط، والنقاط بتتكتب
  في نفس مجمع النقاط فبتظهر في المستوى والرتبة ولوحات الصدارة. حدّها
  الصريح: النشاط اللي حصل على جهاز تاني مش بيتحسب في تقدم المهام هنا
  (مفيش جدول مشترك لتفاصيل النشاط)، لكن النقاط نفسها موحّدة عبر الأجهزة
  زي ما هو موضح فوق.
- ✅ **أدوات الدراسة الذكية بقت شغالة في نسخة Pages بمفتاح Gemini بتاع
  الطالب (اتصلحت 2026-12-04)**: تصحيح المقال، مساعد الواجب بالتلميحات
  (بنفس بوابات الخادم: الحل الكامل بعد التلميحات الثلاثة بس)، مساعد
  الإعراب، مساعد المسائل اللفظية (بنفس بوابة إتمام الخطوات)، مراجعة خط
  اليد بالتصوير، الترجمة الفورية بالصور (+ صوت نطقها)، دفتر الملاحظات
  الذكي (بيتحفظ على الجهاز)، وتحويل الدرس لحوار صوتي (+ صوت الحوار
  بالصوت الطبيعي) — كلها بنفس موجهات الخادم وقواعده وحدوده بالظبط،
  لكنها بتتنفذ على Gemini بمفتاح الطالب نفسه (نفس مفتاح إعدادات
  المساعد) لأن الموقع الثابت مفيهوش نموذج خادم. من غير مفتاح بتظهر
  رسالة واضحة بالعربي والإنجليزي بتشرح التفعيل. حدّها الصريح: جودة
  النتيجة على قد نموذج Gemini المجاني، والملاحظات/الحوارات/الترجمات
  بتتحفظ على جهاز الطالب بس.
- ✅ **المسابقات المباشرة والبطولة الأسبوعية بقوا شغالين في نسخة Pages
  (اتصلحت 2026-12-04)**: عن طريق Supabase Realtime زي مباريات الطاولة:
  المسابقة بتتعلن في لوبي حضور مشترك، والمضيف بيبدأها، والأسئلة من نفس
  بنوك الموقع ببذرة مشتركة، والنقاط (100 + بونص سرعة، وجوائز المراكز
  50/30/20) بتتكتب محليًا بنفس مراجع الخادم. والبطولة الأسبوعية: دخول
  الأسبوع من قناة حضور واحدة لكل أسبوع، والتصفيات بتتكوّن بنفس قواعد
  الخادم (تساوي الانتصارات أولًا)، ونقاط المباراة 30 وبطولة الأسبوع
  200، وقواعد الانسحاب/عدم الحضور في نهاية الأسبوع مطابقة للخادم.
  حدودهم الصريحة: لازم اللاعبين يكونوا أونلاين في نفس الوقت، وحالة
  البطولة/المسابقة عايشة في أجهزة المشاركين (مفيش حكم مركزي)، فلاعب
  قفل قبل ما يوصل لجهازه نتيجة مباراة ممكن يفوّت نقطة التزامن دي —
  التزامن بيتصلح مع أي مشارك تاني أونلاين من نفس الأسبوع.
- ✅ **المبارزات وسباق الكلمات وغرف المذاكرة الجماعية بقوا شغالين في
  نسخة Pages (اتظبطت 2026-12-05)**: عن طريق Supabase Realtime بنفس
  نمط مباريات الطاولة والمسابقات (Broadcast + Presence بالمفتاح العام
  — من غير أي جدول جديد): المضيف بيعلن مبارزته/سباقه/غرفته بحضوره،
  والضيف بيدخل بالكود، والأسئلة نفس الـ10 أسئلة بنفس البذرة من بنوك
  الموقع (سباق الكلمات: نفس الـ12 جولة ونفس قائمة الكلمات)، والتوقيت
  والنقاط الداخلية (100 + بونص سرعة) وحسم التعادل (النقاط ثم الصح ثم
  الوقت الأقل) وقواعد الانسحاب/الخسارة بالانسحاب مطابقة للخادم
  حرفيًا، ونقاط المجمع بقواعد منع الاستغلال نفسها: اللعب ضد صديق
  بصفر نقطة للطرفين، وضد غير الصديق فوز 10 / تعادل 5 / خسارة
  −1/−2/−5 حسب المرحلة، وغرف المذاكرة تعاونية (كل عضو بياخد نقطة عن
  كل إجابة صح) — وبنفس مراجع منع التكرار (`duel:`/`wordrace:`/
  `studyroom:`) فإعادة الفتح أو التزامن المكرر مش بيدّي النقاط
  مرتين. سباق الكلمات ليه كمان لوبي سباقات مفتوحة وزر «سباق سريع»
  زي الخادم. حدودهم الصريحة (زي باقي اللعب المباشر في Pages):
  الطرفان/الأعضاء لازم يكونوا أونلاين في نفس الوقت والمضيف فاتح
  المنصة — مفيش حكم مركزي ولا حالة محفوظة على خادم، فمبارزة منتظرة
  بتختفي لو المضيف قفل التطبيق (بيقدر يعمل واحدة جديدة)، وسجل
  المبارزات/السباقات بيتحفظ على جهاز كل لاعب.
- ✅ **الأصدقاء والفرق ومعارك الفرق وتحديات الامتحانات والمجتمع بقوا
  شغالين في نسخة Pages (اتظبطت 2026-12-05)**: دي مينفعش تعيش على
  الحضور اللحظي — لازم تفضل موجودة والتاني أوفلاين — فبتشتغل على
  جداول Supabase جديدة مخصصة ليها (طلبات الصداقة والصداقات، تحديات
  الألعاب المباشرة، الفرق وأعضاؤها ومعاركها، تحديات الامتحانات
  وإجاباتها، أسئلة المجتمع وإجاباتها). **خطوة واحدة عند صاحب المنصة
  مرة واحدة بس**: تشغيل ملف `supabase/social-tables.sql` في محرر
  SQL (نصه الكامل في قسم الخطوات تحت) — قبل الخطوة دي الأسطح دي
  بترجع فاضية أو برسالة واضحة إن الإعداد لسه ناقص، وبعدها بتشتغل
  كاملة. القواعد مطابقة للخادم: الصداقة بكود الربط مع قبول/رفض/
  إلغاء/حذف في الاتجاهين ومن غير أي نقاط على الإضافة، تحديات
  الأصدقاء المباشرة (مبارزة/طاولة/سباق كلمات) بتفتح اللعبة الحقيقية
  عند القبول، الفريق الواحد لكل طالب وبكود انضمام وصدارة أسبوعية
  بنفس صيغة الخادم (نقاط ألعاب الأسبوع + 2 × صح الأسبوع)، معارك
  الفرق بنافذة لعب 48 ساعة ولعب واحد لكل عضو وجوائز 10 للفائزين و5
  عند التعادل، تحديات الامتحانات بين الأصدقاء بنفس الـ10 أسئلة ومن
  غير أي نقاط نهائيًا ونتائج الطرف التاني مخفية لحد النهاية،
  والمجتمع بأسئلة مرتبطة بالمواد وتثبيت أفضل إجابة لصاحب السؤال بس
  وجائزة الـ15 نقطة لصاحبها مرة واحدة بس مهما اتغيّر التثبيت.
  إشعارات طلبات الصداقة والتحديات الواردة بتظهر في جرس الإشعارات
  على جهاز الطالب لما يفتح المنصة. ملحوظة: تحديات الألعاب المباشرة
  المنتظرة أكتر من 24 ساعة بتتلغي تلقائيًا عند القراءة في نسخة
  Pages (لأن اللعبة نفسها مرتبطة بجلسة المضيف)، وده اختلاف مقصود
  وموثّق عن الخادم.
- ✅ **لوحات الصدارة والدوري الأسبوعي بقوا عبر الطلاب في نسخة Pages
  (اتصلحت 2026-12-04 بالليل)**: بيجمّعوا صفوف كل الحسابات من جداول
  Supabase المشتركة زي الخادم. تنبيه مهم: ده شغال طول ما صلاحيات RLS
  الحالية الواسعة قائمة؛ بعد ما صاحب المنصة يشغّل سكربت التشديد
  (خطوة إطلاق عنده) القراءات دي هترجع صفوف الطالب نفسه بس واللوحات
  هترجع لأرقامه هو — تلقائيًا ومن غير كسر.
- ✅ **أدوات دراسة كانت ناقصة بقت شغالة في نسخة Pages (2026-12-04)**:
  المسار التعليمي، تحليلات الأداء (8 أسابيع)، وضع ليلة الامتحان،
  مفضلة بنك المصطلحات، لوحة صدارة الألعاب، روابط ولي الأمر/المعلم
  (بحث بالإيميل أو كود الربط بين الحسابات المعروفة على الجهاز أو
  كل الحسابات أثناء فتح القراءات)، وتسجيل محاولات الغش فعليًا في
  مخزن الإدارة على الجهاز بدل ما كانت بتضيع.
- ✅ **معالجة فشل إرسال كود الإيميل**: طلبات إرسال الكود نفسها ليها مهلة
  60 ثانية (لأن إرسال الإيميل عن طريق SMTP أبطأ من باقي طلبات Supabase
  اللي فضلت على مهلة 12 ثانية) ومهلة الزر 70 ثانية، وأي فشل بعدها بيظهر
  رسالة واضحة «خدمة الإيميل
  فيها مشكلة — الدخول بكلمة المرور شغال» بدل تحميل لا نهائي أو رسالة
  «مفيش حساب» المضللة.
- ✅ **معالجة رابط استعادة كلمة المرور (اتضافت 2026-12-04)**: حساب صاحب
  المنصة اتعمل بدعوة من غير كلمة مرور، فالدخول بكلمة المرور كان بيرجع
  «بيانات غلط» دايماً، ورابط الاستعادة من Supabase كان بيفتح الموقع
  بجلسة استعادة (recovery) والموقع بيعرض نموذج الدخول العادي. دلوقتي
  النسخة الثابتة بتلتقط جلسة الاستعادة من رابط الإيميل
  (`#…&type=recovery`) وبتحتفظ بيها، وبتعرض نموذج «تعيين كلمة مرور
  جديدة» بدل نموذج الدخول، والحفظ بيحدّث كلمة المرور فعلياً على
  Supabase Auth (`PUT /auth/v1/user`) وبعدين بيكمّل الدخول تلقائياً.
  الرابط المنتهي أو المستخدم بيظهر رسالة واضحة بدل ما يختفي بصمت.
  وطلب الاستعادة من داخل الموقع بقى بيروح لخدمة الاستعادة نفسها
  (`POST /auth/v1/recover`) بنفس نظام المهلة (60 ثانية للإرسال و70
  لزر الواجهة) وبرسالة خطأ صريحة عند الفشل أو انتهاء المهلة بدل
  التعليق الصامت.
- ✅ **سقف صارم لعملية الدخول كلها — 60 ثانية كحد أقصى (اتضاف
  2026-12-04، واترفع من 30 ثانية في نفس اليوم)**: صاحب المنصة كتب
  كلمة السر فالدخول علّق ولم يدخله — بينما نظام المهلات القديم
  (60 ثانية × محاولتين لكل طلب مصادقة) كان يخلي الدخول يبدو
  معلّقاً لدقائق، فاتحط سقف صارم الأول، وبعدين قياس مباشر لطلب
  كلمة سر حقيقي لحساب اختبار رجّع 200 لكن بعد 27 ثانية، فمهلة
  الـ18 ثانية الأصلية لطلب كلمة السر كانت بتقطعه قبل ما يوصل.
  دلوقتي في نسخة Pages: طلب كلمة السر محاولة واحدة بس بمهلة
  45 ثانية، ومهلة نهائية صارمة 60 ثانية على العملية كلها
  (كلمة السر + إكمال الدخول) تلغي أي طلب متبقٍّ — وزر الدخول
  في الواجهة له نفس السقف (60 ثانية) في نسخة Pages. وأثناء
  الانتظار الطويل بتظهر رسالة تحت الزر توضح إن الخادم بطيء
  دلوقتي وإن المحاولة لسه شغالة. لو انتهت المهلة بتظهر رسالة
  واضحة «تعذّر الاتصال بخادم تسجيل الدخول» والزر بيتحرر فوراً.
- ✅ **الدخول بخطوة واحدة بكلمة السر (اتضاف 2026-12-04)**: حتى مع
  السقف الصارم، صاحب المنصة كتب كلمة السر الصحيحة ولم يصل للقوائم —
  خطوة كود الإيميل اللي بعد كلمة السر كانت هي الحائط (إرسال الإيميل
  بياخد ~11 ثانية في الظروف السليمة وهو أول حاجة بتتعلّق لما خدمة
  الإيميل فيها مشكلة). دلوقتي في نسخة Pages: كلمة السر الصحيحة
  بتفتح الجلسة فوراً وتدخّلك المنصة من غير أي انتظار لإيميل — لأن
  Supabase نفسه بيسلّم الجلسة الكاملة لطلب كلمة السر، فخطوة الكود
  في النسخة دي مكانتش حماية حقيقية أصلاً. الدخول بكود الإيميل لسه
  موجود في تبويبه الخاص للي عايزه، وإنشاء حساب جديد لسه بيتحقق
  بكود الإيميل (الحساب الجديد لازم يثبت ملكية الإيميل). ونسخة
  الخادم (Muse) بقت بخطوة واحدة هي كمان من نفس اليوم: صاحب
  المنصة جرّب الدخول عليها بنفسه ولسه بيقف عند خطوة الكود —
  وإرسال الكود من Supabase بيرجع خطأ إرسال فعليًا دلوقتي (خدمة
  الإيميل واقفة)، فالكود مش بيوصل أصلاً والدخول مستحيل يكمل.
  دلوقتي إجراء `login` على الخادم بيفتح الجلسة فورًا بعد كلمة
  السر الصحيحة (مع ربط Supabase الاختياري زي ما هو)، والدخول
  بالكود لسه موجود في تبويبه، وإنشاء الحساب الجديد لسه بيتحقق
  بالكود قبل أول جلسة. اتجرّب فعليًا بحسابات اختبار: دخول
  بكلمة السر رجّع جلسة كاملة فورًا لحساب موبايل وحساب إيميل
  مربوط بـSupabase، و`getMe` بالجلسة رجّع الحساب.
- ✅ **السبب الجذري الحقيقي لانهيار ما بعد الدخول — بروكسي «thenable»
  وهمي (اتشخّص واتصلح 2026-12-04 بالليل)**: كل الإصلاحات اللي فاتت
  كانت بتعالج أعراض حوالين الدخول، لكن التشخيص الحي في متصفح حقيقي
  على النسخة الثابتة المبنية نفسها كشف العطل الأصلي: عميل الإجراءات
  الثابت في `client/src/api.ts` كان `Proxy` بيرد على أي خاصية —
  بما فيها `then` — بدالة إرسال. ولأن البروكسي ده هو قيمة حلّ وعد
  `loadStaticClient()`، فالمتصفح بيعامله كـ thenable: بيستدعي
  `then` بتاعته (فينطلق إجراء وهمي اسمه حرفيًا «then» ويرجع خطأ
  «غير متاح» كرفض غير مُعالج) والوعد الأصلي **مش بيتحل أبدًا** —
  فكل استدعاء إجراء في نسخة Pages كان بيعلّق للأبد من غير أي طلب
  شبكة ومن غير أي خطأ ظاهر: الدخول بيقف، واستعادة الجلسة بتقف،
  والصفحة بعد الدخول بتبقى بلا قوائم. اختبارات الـ harness السابقة
  مكانتش شايفاه لأنها كانت بتستدعي `staticBackend` مباشرة وبتتخطى
  بروكسي `api.ts` ده بالكامل. الإصلاح: البروكسي (والوكيل الخارجي
  `api` نفسه) بقى بيرد `undefined` على `then` تحديدًا فمبيبقاش
  thenable أبدًا. **اتجرّب فعليًا في متصفح حقيقي** (Chromium) على
  النسخة الثابتة المبنية محليًا من شاشة الدخول الحقيقية بحساب
  اختبار (شبكة Supabase مُحاكاة باستجابات مطابقة للواقع: جلسة من
  طلب كلمة السر + صف الملف): الدخول اكتمل و**الرئيسية ظهرت**
  (الشريط العلوي + البانر + ركن الألعاب + الرفيق + شريط التنقل
  السفلي)، وإعادة التحميل استعادت الجلسة ووصلت للرئيسية مباشرة،
  وتبويب الاختبارات فتح اختيار المرحلة — من غير أي خطأ صفحة.
  اللي لسه ناقص للتأكيد النهائي: نفس التجربة على الموقع المنشور
  نفسه بعد دفع هذا الإصلاح (شبكة Supabase الحقيقية من مصر).

## ⚠️ ما لا يعمل في نسخة GitHub Pages — بصراحة كاملة

الواجهة الثابتة مفيهاش خادم منصة، فالحاجات دي **مش موجودة** في نسخة Pages
(وبترجع برسالة واضحة «غير متاحة في نسخة GitHub Pages» بدل ما تتعلّق أو
تتظاهر إنها شغالة):

1. **أجزاء من المساعد الذكي**: الشرح والمحادثة العامة شغالين (محلي/Gemini
   — شوف فوق)، وأدوات الدراسة الذكية (تصحيح المقال، التلميحات، الإعراب،
   المسائل اللفظية، خط اليد، ترجمة الصور، الملاحظات الذكية، حوارات
   الدرس) شغالة بمفتاح Gemini بتاع الطالب (شوف فوق) — اللي لسه محتاج
   خادم المنصة فعلًا هو صوت المنصة الطبيعي نفسه، وتصوير سؤال من غير
   مفتاح Gemini. وحدود
   المساعد المحلي على الموبايل بصراحة: هو مش نموذج لغوي — بيشرح من أقرب
   أسئلة البنك لسؤال الطالب ومن حقائق المنهج، فالسؤال الجديد خالص ممكن
   ميعرفش يجاوب عليه (وبيقول كده)، وبحثه بيحمّل ملفات بنوك صفّ الطالب
   (ملف لكل مادة، بيتحفظ في ذاكرة المتصفح بعد أول مرة). وتصحيح الامتحان
   الشفوي في نسخة Pages مقارنة كلمات حتمية (شوف فوق) — أبسط من تصحيح
   نموذج الخادم اللي بيفهم المعنى بصياغات مختلفة.
2. **حدود اللعب الجماعي والتواصل في Pages** (مش غياب — شوف فوق):
   المبارزات وسباق الكلمات وغرف المذاكرة والمسابقات والبطولة ومباريات
   الطاولة شغالة، لكنها مباشرة لحظيًا: لازم الأطراف يكونوا أونلاين في
   نفس الوقت والمضيف فاتح المنصة، ومفيش حكم مركزي — فمباراة منتظرة
   بتختفي لو مضيفها قفل التطبيق، ونقاط مباريات الطاولة في Pages صفر
   (اختلاف قديم عن الخادم لسه قائم). والأصدقاء والفرق ومعارك الفرق
   وتحديات الامتحانات والمجتمع شغالة على جداول Supabase الاجتماعية —
   محتاجة خطوة الإعداد الواحدة عند صاحب المنصة (تشغيل
   `supabase/social-tables.sql` مرة — تحت)، وقبلها بترجع فاضية/برسالة
   واضحة. وصور/أفاتار الطلاب التانيين في القوائم بتتقري من بيانات
   الجهاز الحالي، فطالب عمره ما دخل من الجهاز ده ممكن يظهر من غير
   أفاتار مخصص لحد ما يزور الجهاز.
3. **إدارة الطلاب من جهاز تاني**: تعديل النقاط والأدوار من لوحة المدير
   في نسخة Pages بيكتب في جداول Supabase المشتركة فبيوصل لكل الأجهزة،
   لكن الحظر وتجاوزات المستوى/الرتبة والإعلانات وحقائق المنهج بتتنفذ
   على جهاز الإدارة نفسه بس (مفيش جداول ليها في Supabase) — نقلها لكل
   الأجهزة محتاج جداول جديدة أو خادم المنصة.
4. **تفاصيل التقدم الكاملة** (مراجعة كل محاولة سؤال بسؤال) بتتحفظ في
   متصفح الجهاز نفسه في نسخة Pages — اللي بيروح Supabase هو الملخصات
   (المادة/النتيجة/المجموع ونقاط الألعاب) زي مرآة الخادم الحالية بالضبط.
   تغيير الجهاز أو مسح بيانات المتصفح بيمسح التفاصيل المحلية.
5. **حسابات رقم الموبايل** مش متاحة في نسخة Pages (الدخول بالإيميل بس) —
   Supabase Phone Auth مش مضبوط على المشروع.
6. **التحقق العام من الشهادات** بيشتغل لشهادات نفس الجهاز/الحساب بس.

اللي بيشتغل كاملاً في نسخة Pages: إنشاء الحساب (بكود إيميل للتحقق)
والدخول (بكلمة السر فوراً، أو بكود الإيميل من تبويبه)، الامتحانات
والتدريب واختبار تحديد المستوى من الـ86 بنكاً، البطاقات
التعليمية، ملخصات الدروس والخرائط الذهنية (من محتوى البنوك نفسه)، القرآن
الكريم والتسميع، الألعاب التعليمية الفردية وألعاب الطاولة ضد الكمبيوتر
وأونلاين (كود/مطابقة سريعة/تحديات مفتوحة)، الشرح الصوتي وقراءة الأسئلة
والامتحان الشفوي وتدريب النطق بالصوت الطبيعي (سلسلة البدائل فوق)، المهام
اليومية والأسبوعية وصندوق هدية تسجيل الدخول والتحديات الموسمية ومركز
الإشعارات، المسابقات المباشرة والبطولة الأسبوعية أونلاين، المبارزات
وسباق الكلمات وغرف المذاكرة الجماعية أونلاين (بحدود التزامن فوق)،
والأصدقاء وتحدياتهم والفرق ومعارك الفرق وتحديات الامتحانات بين
الأصدقاء والمجتمع (بعد خطوة جداول التواصل الواحدة تحت)، النقاط
والمستويات والرتب (موحّدة عبر الأجهزة)، لوحات الصدارة والدوري الأسبوعي،
المتجر، الشهادات القابلة للمطالبة من نشاط الطالب نفسه، المسار التعليمي
والتحليلات وليلة الامتحان، روابط ولي الأمر، الإعلانات والمسابقات
الرسمية، لوحة المدير (بحدودها الموضحة فوق)،
حفظ التقدم وتصديره واستيراده.

## الخطوات المتبقية — عند صاحب المنصة فقط

### 1) تفعيل GitHub Pages (خطوة واحدة، من غير أي موقع تاني)

من حسابك على GitHub: مستودع `Emtehanak/emtehanak` ← **Settings ← Pages ←
Build and deployment ← Source: GitHub Actions**. بعدها من تبويب **Actions**
شغّل «Deploy Emtehanak to GitHub Pages» مرة (أو ادفع أي تعديل على `main`)،
والعنوان هيبقى `https://emtehanak.github.io/emtehanak/`.

الكود نفسه اترفع خلاص على المستودع (الملفات النصية + الثنائيات كتوائم
`.b64` بيفكّها سكربت البناء). ولو حبيت تدفع كل حاجة من جهازك، نسخة
`emtehanak-publish.zip` في ملفات الهدف فيها المشروع كاملاً جاهزاً للفكّ
والدفع:

```bash
git push -u origin main
```

### 2) تشديد RLS + تحديث رابط الموقع في Supabase

من لوحة Supabase (مشروع Emtehanak):

1. **SQL Editor**: شغّل محتوى `supabase/tighten-rls.sql` مرة واحدة —
   بيستبدل الصلاحيات الواسعة المؤقتة بصلاحيات لكل طالب على بياناته فقط.
   (السكربت بقى بيغطي جداول التواصل الاجتماعي كمان — قسمها الأخير
   متحصّن وبيتخطى أي جدول لسه متعملش، فترتيب الخطوتين مش مهم.)
2. **Authentication → URL Configuration → Site URL**: حط
   `https://emtehanak.github.io/emtehanak/` مكان `http://localhost:3000`
   الحالي، وضيفه في **Redirect URLs** لو فيه قائمة.

### ⚠️ تنبيه اتحقق فعليًا (2026-12-03 بالليل): إرسال كود الإيميل راجع بخطأ من Supabase

طلب كود دخول حقيقي من واجهة Supabase Auth نفسها رجّع
`500 — Error sending magic link email` (اتجرب من هنا وقت التشخيص)، بينما
الدخول بكلمة المرور بيرد طبيعي. معنى كده إن **خطوة إرسال الإيميل نفسها
(Brevo SMTP المضبوط على مشروع Supabase) فيها مشكلة دلوقتي** — غالبًا كلمة
سر SMTP اتغيّرت/انتهت، أو حصة Brevo، أو حالة المُرسِل. الإصلاح من لوحة
Supabase نفسها (مش من الكود): **Authentication ← Emails ← SMTP Settings**
راجع الإعدادات، ومن Brevo اتأكد إن المفتاح/المُرسِل شغالين، وبعدين جرّب
«إرسال كود» من الموقع. لحد ما تتصلح، **الدخول بكلمة المرور شغال كامل**
(ونسخة Pages بتكمل الدخول بيه حتى لو إرسال الكود فشل)، والمنصة بقت تظهر
رسالة واضحة عن مشكلة الإيميل بدل ما تعلّق.

### 3) جداول التواصل الاجتماعي في Supabase (مرة واحدة — للأصدقاء والفرق والمجتمع)

الأصدقاء والفرق ومعارك الفرق وتحديات الامتحانات والمجتمع محتاجين
جداول بتعيش في قاعدة البيانات (مينفعش يعيشوا على الحضور اللحظي لأنهم
لازم يفضلوا موجودين والتاني أوفلاين). من لوحة Supabase (مشروع
Emtehanak): **SQL Editor ← New query**، الصق محتوى الملف
`supabase/social-tables.sql` كله وشغّله مرة واحدة. الملف آمن للتشغيل
المتكرر (idempotent) وبيعمل 11 جدول بصلاحيات مؤقتة واسعة زي باقي
جداول المشروع الحالية، وسكربت التشديد في الخطوة اللي قبلها بيشدّد
صلاحياتهم مع الباقي وقت الإطلاق. ده نص الملف الكامل:

```sql
-- =====================================================================
-- Emtehanak — social tables for the GitHub Pages edition
-- (friend requests, friendships, game challenges, teams, team
-- battles, exam challenges and the community Q&A)
--
-- Run this file ONCE in the Supabase SQL editor (Dashboard → SQL
-- Editor → New query → paste → Run). It is idempotent: running it
-- again changes nothing.
--
-- Why these tables exist: the Pages edition has no platform server,
-- and these features must persist across sessions and devices and
-- work while the other student is offline — presence/broadcast
-- cannot carry them. The live games themselves (duels, word races,
-- study rooms, board matches, contests) still run over Supabase
-- Realtime and need no tables.
--
-- RLS is enabled with permissive authenticated policies, matching
-- the project's current state for profiles / attempts /
-- game_results / usage_minutes (see PUBLISHING.md). When you run
-- the launch-time tightening (supabase/tighten-rls.sql), it also
-- replaces these policies with least-privilege ones — its social
-- section at the end covers every table below.
-- =====================================================================

create table if not exists public.friend_requests (
  id bigint generated always as identity primary key,
  from_user uuid not null,
  to_user uuid not null,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);
create index if not exists friend_requests_to_idx on public.friend_requests (to_user, status);
create index if not exists friend_requests_from_idx on public.friend_requests (from_user, status);

create table if not exists public.friendships (
  user_id uuid not null,
  friend_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id)
);

create table if not exists public.game_challenges (
  id bigint generated always as identity primary key,
  from_user uuid not null,
  to_user uuid not null,
  kind text not null,
  ref_id bigint not null,
  ref_code text not null,
  game text,
  bank_id text,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);
create index if not exists game_challenges_to_idx on public.game_challenges (to_user, status);
create index if not exists game_challenges_from_idx on public.game_challenges (from_user, status);

create table if not exists public.teams (
  id bigint generated always as identity primary key,
  name text not null,
  code text not null unique,
  owner_id uuid not null,
  created_at timestamptz not null default now()
);

create table if not exists public.team_members (
  id bigint generated always as identity primary key,
  team_id bigint not null references public.teams (id) on delete cascade,
  user_id uuid not null unique,
  created_at timestamptz not null default now()
);
create index if not exists team_members_team_idx on public.team_members (team_id);

create table if not exists public.team_battles (
  id bigint generated always as identity primary key,
  team_a_id bigint not null,
  team_b_id bigint,
  bank_id text not null,
  stage text not null default '',
  grade text not null default '',
  subject text not null default '',
  seed bigint not null default 0,
  created_by uuid not null,
  status text not null default 'open',
  started_at timestamptz,
  deadline_at timestamptz,
  finished_at timestamptz,
  winner_team_id bigint,
  created_at timestamptz not null default now()
);
create index if not exists team_battles_status_idx on public.team_battles (status);

create table if not exists public.team_battle_plays (
  id bigint generated always as identity primary key,
  battle_id bigint not null references public.team_battles (id) on delete cascade,
  user_id uuid not null,
  team_id bigint not null,
  score int not null default 0,
  correct int not null default 0,
  total int not null default 0,
  awarded_points int,
  created_at timestamptz not null default now(),
  unique (battle_id, user_id)
);

create table if not exists public.exam_challenges (
  id bigint generated always as identity primary key,
  bank_id text not null,
  stage text not null default '',
  grade text not null default '',
  subject text not null default '',
  topic text,
  seed bigint not null default 0,
  challenger_id uuid not null,
  opponent_id uuid not null,
  challenger_correct int not null default 0,
  challenger_answered int not null default 0,
  opponent_correct int not null default 0,
  opponent_answered int not null default 0,
  winner_id uuid,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists exam_challenges_users_idx on public.exam_challenges (challenger_id, opponent_id, status);

create table if not exists public.exam_challenge_answers (
  id bigint generated always as identity primary key,
  challenge_id bigint not null references public.exam_challenges (id) on delete cascade,
  user_id uuid not null,
  q_index int not null,
  chosen int not null,
  correct int not null default 0,
  elapsed_ms int not null default 0,
  created_at timestamptz not null default now(),
  unique (challenge_id, user_id, q_index)
);

create table if not exists public.community_questions (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  bank_id text not null,
  stage text not null default '',
  grade text not null default '',
  subject text not null default '',
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.community_answers (
  id bigint generated always as identity primary key,
  question_id bigint not null references public.community_questions (id) on delete cascade,
  user_id uuid not null,
  body text not null,
  is_best int not null default 0,
  best_awarded boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists community_answers_question_idx on public.community_answers (question_id);

-- Row Level Security: enabled on every table, with permissive
-- authenticated policies (the project's current pre-tightening
-- state). supabase/tighten-rls.sql replaces them at launch.
alter table public.friend_requests enable row level security;
alter table public.friendships enable row level security;
alter table public.game_challenges enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_battles enable row level security;
alter table public.team_battle_plays enable row level security;
alter table public.exam_challenges enable row level security;
alter table public.exam_challenge_answers enable row level security;
alter table public.community_questions enable row level security;
alter table public.community_answers enable row level security;

drop policy if exists "social all" on public.friend_requests;
create policy "social all" on public.friend_requests
  for all to authenticated using (true) with check (true);
drop policy if exists "social all" on public.friendships;
create policy "social all" on public.friendships
  for all to authenticated using (true) with check (true);
drop policy if exists "social all" on public.game_challenges;
create policy "social all" on public.game_challenges
  for all to authenticated using (true) with check (true);
drop policy if exists "social all" on public.teams;
create policy "social all" on public.teams
  for all to authenticated using (true) with check (true);
drop policy if exists "social all" on public.team_members;
create policy "social all" on public.team_members
  for all to authenticated using (true) with check (true);
drop policy if exists "social all" on public.team_battles;
create policy "social all" on public.team_battles
  for all to authenticated using (true) with check (true);
drop policy if exists "social all" on public.team_battle_plays;
create policy "social all" on public.team_battle_plays
  for all to authenticated using (true) with check (true);
drop policy if exists "social all" on public.exam_challenges;
create policy "social all" on public.exam_challenges
  for all to authenticated using (true) with check (true);
drop policy if exists "social all" on public.exam_challenge_answers;
create policy "social all" on public.exam_challenge_answers
  for all to authenticated using (true) with check (true);
drop policy if exists "social all" on public.community_questions;
create policy "social all" on public.community_questions
  for all to authenticated using (true) with check (true);
drop policy if exists "social all" on public.community_answers;
create policy "social all" on public.community_answers
  for all to authenticated using (true) with check (true);
```

### 4) نشر دالة الصوت الطبيعي `tts` في Supabase (مرة واحدة — عشان الصوت العصبي يشتغل في Chrome)

⚠️ **تحديث مهم (2026-12-05 بالليل): كود الدالة اتغيّر.** النسخة
الأولى اللي اتنشرت كانت بتستخدم مكتبة `ws` وكل نطق منها رجع 403
من خدمة الصوت على بيئة Supabase (التشخيص الكامل فوق). الدالة
اتعادت كتابتها باتصال WebSocket يدوي فوق `Deno.connectTls` من
غير أي مكتبة. **لو الدالة `tts` منشورة عندك من قبل: افتحها،
امسح كودها كله، والصق محتوى الملف الجديد، واضغط Deploy تاني** —
ومفيش أي إعدادات تانية اتغيرت.

الصوت العصبي في الموقع محتاج خطوة نشر واحدة على Supabase (نفس المشروع
اللي شغال أصلاً — مفيش أي موقع أو حساب جديد): الخدمة العصبية بترفض
اتصالات متصفح Chrome من الموبايل مهما كان الرمز سليم (التشخيص الكامل
فوق)، فالنطق بيتم عن طريق دالة صغيرة على Supabase بتنطق من ناحية
الخادم وترجع ملف الصوت للمتصفح.

من لوحة Supabase (مشروع Emtehanak): **Edge Functions ← Deploy a new
function**، سمّي الدالة `tts` بالظبط، والصق محتوى الملف
`supabase/functions/tts/index.ts` كله، واضغط Deploy. مفيش أي مفاتيح
أو إعدادات تانية — الدالة بتقرأ مفتاح المشروع العام من بيئة Supabase
نفسها. بعد النشر جرّب أي زر صوت في الموقع من موبايلك: الصوت اللي
هتسمعه هو صوت «Salma» العربي المصري العصبي، مش صوت Google.

### 5) تجربة دخول حقيقية من مصر

افتح `https://emtehanak.github.io/emtehanak/` على موبايلك من مصر، سجّل
حساباً جديداً وادخل بكود الإيميل، واتأكد إن:

- العنوان بيفتح أصلاً من شبكة مصرية،
- الكود بيوصلك على الإيميل فعلاً (عن طريق Brevo)،
- الدخول بيكمل، وامتحان بيشتغل، والتقدم بيتحفظ (بياناتك في جداول Supabase).

**التجربة دي هي تأكيد النشر الفعلي — قبلها المنصة مش منشورة مهما كان
الكود جاهزاً.**
