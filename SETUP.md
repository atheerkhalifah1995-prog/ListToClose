# تشغيل ShahiTop على Supabase (مرة واحدة، حوالي 15 دقيقة)

الموقع والتطبيق جاهزان على GitHub Pages. يبقى ربطهما بقاعدة البيانات. **لا ترسل لأحد** كلمة سر قاعدة البيانات ولا مفتاح `service_role` ولا مفتاح Anthropic. المسموح نشره فقط: Project URL و anon public key.

## 1) إنشاء المشروع
1. ادخل https://supabase.com واضغط **New project**.
2. الاسم: `shahitop`، المنطقة: **East US (North Virginia)**، واحفظ كلمة سر قاعدة البيانات عندك.

## 2) إنشاء الجداول والحماية
1. من القائمة: **SQL Editor** ثم **New query**.
2. افتح الملف `supabase/migrations/20261204000000_init.sql` وانسخ محتواه كاملاً، ثم **Run**. بعده شغّل بنفس الطريقة `20261204010000_deal_state.sql` (يضيف ولاية العقد).
3. يجب أن تظهر رسالة Success. (يمكن تشغيله أكثر من مرة بأمان.)

## 3) تسجيل الدخول بالإيميل
1. **Authentication → Sign In / Providers → Email**: تأكد أنه مفعّل.
2. **Authentication → URL Configuration**:
   - Site URL: `https://atheerkhalifah1995-prog.github.io/ListToClose/app/`
   - Redirect URLs: أضف `https://atheerkhalifah1995-prog.github.io/ListToClose/app/**`
3. **Authentication → Emails → Magic Link**: استبدل النص بهذا (حتى يصل الرمز المكوّن من 6 أرقام مع الرابط):

```html
<h2>Your ShahiTop sign-in code</h2>
<p style="font-size:28px;font-weight:700;letter-spacing:6px">{{ .Token }}</p>
<p>Or <a href="{{ .ConfirmationURL }}">click here to sign in</a>. The code expires in 1 hour.</p>
```
   وكرر نفس الشيء في قالب **Confirm signup**.
4. (مستحسن قبل الإطلاق) **Project Settings → Authentication → SMTP**: اربط مزود إيميل (مثل Resend أو Postmark) لأن البريد المجاني في Supabase محدود بعدد قليل من الرسائل في الساعة.

## 4) قراءة العقود بالذكاء الاصطناعي وحذف الحساب (Edge Functions)
تحتاج تثبيت Supabase CLI على جهازك مرة واحدة، ثم من داخل مجلد المشروع:

```bash
npx supabase login
npx supabase link --project-ref <PROJECT_REF>
npx supabase secrets set ANTHROPIC_API_KEY=<مفتاحك من console.anthropic.com>
npx supabase functions deploy read-contract
npx supabase functions deploy delete-account
```
`<PROJECT_REF>` هو الجزء قبل `.supabase.co` في رابط المشروع. أدخل المفتاح بنفسك في الطرفية ولا تلصقه في أي محادثة.
بدون هذه الخطوة يعمل التطبيق، لكن قراءة العقود تتم بالقارئ المدمج في المتصفح (النماذج القياسية لأكبر 10 ولايات).

## 5) ربط الموقع بالقاعدة
1. **Project Settings → API**: انسخ **Project URL** و **anon public key**.
2. افتح `app/config.js` وضعهما:
```js
window.SHAHITOP_CONFIG={SUPABASE_URL:"https://xxxx.supabase.co",SUPABASE_ANON_KEY:"eyJ...",SITE_URL:"https://atheerkhalifah1995-prog.github.io/ListToClose/",SUPPORT_EMAIL:"..."};
```
3. احفظ، ثم Commit و Push من GitHub Desktop. بعد دقيقة افتح `/app/` وسجّل دخولك.

## 6) الترقية لاحقاً لخطة مدفوعة
عند فتح خطة Solo سنربط Stripe ونحدّث جدول `subscriptions` من الخادم فقط. لتجربة الخطة المدفوعة على حسابك الآن: في **Table Editor → subscriptions** غيّر `plan` إلى `solo`.

## ملاحظة عن محركات البحث
الموقع على رابط فرعي (`/ListToClose/`)، والبوتات تقرأ `robots.txt` و `llms.txt` من جذر النطاق فقط. صفحات الموقع وبيانات schema.org وخريطة الموقع تعمل الآن، لكن للاستفادة الكاملة من `robots.txt` و `llms.txt` اربط نطاقاً خاصاً (مثل shahitop.com) من **Settings → Pages → Custom domain** في GitHub.

## 7) لوحة الإدارة (CRM)
- الرابط: `https://atheerkhalifah1995-prog.github.io/ListToClose/admin/` (لا تظهر في محركات البحث).
- شغّل `supabase/migrations/20261204020000_crm.sql` في SQL Editor.
- **Authentication → URL Configuration → Redirect URLs**: أضف `https://atheerkhalifah1995-prog.github.io/ListToClose/admin/**`.
- لجعل إيميل ما مديراً: شغّل الأمرين المكتوبين في آخر ملف الـ CRM بعد وضع الإيميل.

### إرسال الإيميلات (Resend)
1. أنشئ حساباً في resend.com وأضف نطاقك (Domain) وفعّله.
2. ثبّت الدالة: `npx supabase functions deploy send-email --no-verify-jwt`
3. ضع الأسرار بنفسك:
```bash
npx supabase secrets set RESEND_API_KEY=<من Resend> EMAIL_FROM="ShahiTop <hello@نطاقك>" UNSUB_SECRET=<نص عشوائي طويل>
```

### المدفوعات (Stripe) – بعد تجهيز الشركة
1. أنشئ منتجين في Stripe (Solo و Team) وانسخ Price IDs.
2. ثبّت: `npx supabase functions deploy stripe-webhook --no-verify-jwt`
3. في Stripe → Developers → Webhooks أضف رابط الدالة واختر الأحداث: checkout.session.completed, customer.subscription.*, invoice.paid, invoice.payment_failed, charge.refunded
4. ضع الأسرار: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_SOLO`, `STRIPE_PRICE_TEAM`.

## 8) تحديث 19 ديسمبر 2026: مواعيد العقود (بعد دمج هذا التحديث)
يعمل التطبيق قبل هذه الخطوات وبعدها. هذه الخطوات تكمل الإصلاح على الخادم.
1. في Supabase → SQL Editor: افتح الملف `supabase/migrations/20261219000000_terms_email_reads.sql` من المستودع، وانسخ محتواه كما هو، ثم Run. يجعل الشروط غير المعروفة فارغة بدل قيمة افتراضية، ويقفل تعديل الإيميل في الملف الشخصي، ويحسب قراءة العقد قبل استدعاء الذكاء الاصطناعي.
2. أعد نشر الدالتين:
```bash
npx supabase functions deploy read-contract
npx supabase functions deploy stripe-webhook --no-verify-jwt
```
3. عند بناء صفحة الدفع لاحقاً: مرّر `client_reference_id` و `subscription_data.metadata.user_id` بمعرّف المستخدم نفسه. الدفعة لا تُربط بأي حساب عن طريق الإيميل.

## 9) فحص منطق المواعيد قبل أي نشر
```bash
node tests/deadlines.test.mjs
```
يطبع جدولاً: المدخل، المتوقع، الفعلي، نجح أو فشل. يعمل تلقائياً على GitHub مع كل تغيير (ملف `.github/workflows/checks.yml`).
