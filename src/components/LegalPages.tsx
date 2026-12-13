import { ArrowRight, Ban, FileText, Scale, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { PageId } from '../types/kheimtna';

type LegalTab = 'legal-privacy' | 'legal-terms' | 'legal-refund' | 'legal-disclaimer';

const TABS: Array<{ id: LegalTab; label: string; icon: typeof ShieldCheck }> = [
  { id: 'legal-privacy', label: 'سياسة الخصوصية', icon: ShieldCheck },
  { id: 'legal-terms', label: 'شروط الاستخدام', icon: FileText },
  { id: 'legal-refund', label: 'سياسة عدم رد الأموال', icon: Ban },
  { id: 'legal-disclaimer', label: 'إخلاء المسؤولية القانونية', icon: Scale },
];

const LAST_UPDATED = 'ديسمبر 2026';

export function LegalPages({ activeTab }: { activeTab: LegalTab }) {
  const { navigate, openQuickOwnerContact } = useApp();

  const handleTab = (id: PageId) => navigate(id);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-main)]">
            السياسات والأحكام القانونية — خيمتنا
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
            آخر تحديث: {LAST_UPDATED} · استخدامك للمنصة يعني موافقتك الكاملة والملزمة على جميع البنود أدناه.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('hero')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] text-sm font-bold text-[var(--text-main)] hover:border-[#D4AF37]/60 transition"
        >
          <ArrowRight className="w-4 h-4" />
          العودة للرئيسية
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-6">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTab(tab.id)}
              className={`flex items-center justify-center gap-2 px-3 py-3 rounded-xl text-xs sm:text-sm font-bold border transition ${
                isActive
                  ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#B8860B] shadow-sm'
                  : 'bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 sm:p-8 space-y-6 text-sm leading-8 text-[var(--text-main)] shadow-sm">
        {activeTab === 'legal-privacy' && (
          <>
            <header className="border-b border-[var(--border-subtle)] pb-4">
              <h2 className="text-xl font-extrabold flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#D4AF37]" />
                سياسة الخصوصية وحماية البيانات
              </h2>
            </header>
            <section className="space-y-2">
              <h3 className="font-bold text-base">1. البيانات التي نقوم بجمعها</h3>
              <p className="text-[var(--text-muted)]">
                عند إنشاء حساب في منصة خيمتنا نجمع فقط المعلومات الأساسية اللازمة لتشغيل الحساب وتأمينه: اسم المستخدم، الاسم الظاهر، البريد الإلكتروني (المؤكَّد عبر رمز تحقق)، كلمة المرور بصيغة مشفّرة غير قابلة للاسترجاع، وإعدادات الملف الشخصي التي تختارها بنفسك.
              </p>
            </section>
            <section className="space-y-2">
              <h3 className="font-bold text-base">2. كيفية استخدام البيانات</h3>
              <p className="text-[var(--text-muted)]">
                تُستخدم البيانات للتحقق من ملكية الحساب ومنع الحسابات الوهمية، تشغيل غرف الدردشة والرسائل الخاصة والإشعارات، حفظ مشترياتك الرقمية (الإطارات، الباقات، الأفتارات، الأعلام، المعرّفات المميزة)، وتطبيق إجراءات الحماية والإشراف ومراجعة البلاغات.
              </p>
            </section>
            <section className="space-y-2">
              <h3 className="font-bold text-base">3. سرية الرسائل والبيانات</h3>
              <p className="text-[var(--text-muted)]">
                لا نقوم ببيع أو تأجير أو مشاركة بريدك الإلكتروني أو بياناتك الشخصية مع أي طرف ثالث لأغراض تسويقية. تبقى كلمة المرور مشفّرة باستخدام خوارزميات تجزئة آمنة، ولا يحق لأي مشرف الاطلاع على كلمة مرورك أو بيانات الدخول الخاصة بك.
              </p>
            </section>
            <section className="space-y-2">
              <h3 className="font-bold text-base">4. سجلات الحماية والبلاغات</h3>
              <p className="text-[var(--text-muted)]">
                تحتفظ المنصة بسجلات تقنية محدودة للإجراءات الإشرافية (مثل الطرد والكتم والحظر والبلاغات والتنبيهات) لضمان سلامة المجتمع، ويكون عدد البلاغات وسجلات الإشراف مرئياً فقط للمشرفين المخوّلين ومالك الموقع ولا يُعرض لعامة الأعضاء.
              </p>
            </section>
            <section className="space-y-2">
              <h3 className="font-bold text-base">5. حقوق المستخدم وتعديل البيانات</h3>
              <p className="text-[var(--text-muted)]">
                يمكنك تحديث بيانات ملفك وإعدادات الخصوصية (مثل استقبال الرسائل الخاصة أو إخفاء الهدايا وحالة الظهور) في أي وقت من صفحة الإعدادات، كما يمكنك التواصل مع الإدارة لطلب إغلاق حسابك.
              </p>
            </section>
          </>
        )}

        {activeTab === 'legal-terms' && (
          <>
            <header className="border-b border-[var(--border-subtle)] pb-4">
              <h2 className="text-xl font-extrabold flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#D4AF37]" />
                شروط وأحكام الاستخدام
              </h2>
            </header>
            <section className="space-y-2">
              <h3 className="font-bold text-base">1. الأهلية وتفعيل الحساب</h3>
              <p className="text-[var(--text-muted)]">
                يشترط لاستخدام المنصة تقديم بريد إلكتروني صحيح وتفعيله قبل تسجيل الدخول. يتحمل صاحب الحساب المسؤولية الكاملة عن سرية كلمة مروره وعن جميع الأنشطة الصادرة من حسابه.
              </p>
            </section>
            <section className="space-y-2">
              <h3 className="font-bold text-base">2. السلوك المقبول داخل الغرف</h3>
              <p className="text-[var(--text-muted)]">
                يُحظر تماماً نشر أي محتوى مسيء للأديان أو الدول أو الأفراد، أو خطاب الكراهية، أو التحرش، أو التهديد، أو الابتزاز، أو انتحال صفة الإدارة ومالك الموقع، أو نشر الروابط الخبيثة والإعلانات العشوائية أو التكرار المزعج (Spam).
              </p>
            </section>
            <section className="space-y-2">
              <h3 className="font-bold text-base">3. الإشراف والعقوبات</h3>
              <p className="text-[var(--text-muted)]">
                تملك إدارة خيمتنا والمشرفون المخوّلون — ضمن الحدود الزمنية والصلاحيات المعتمدة لكل رتبة — حق توجيه التنبيهات، حذف الرسائل، مسح النص، تفعيل الوضع البطيء، الكتم، الطرد المؤقت، أو الحظر المؤقت والدائم دون إشعار مسبق عند ثبوت المخالفة.
              </p>
            </section>
            <section className="space-y-2">
              <h3 className="font-bold text-base">4. العملات والعناصر الرقمية</h3>
              <p className="text-[var(--text-muted)]">
                تُشترى عملات الموقع حصراً عبر التواصل المباشر مع مالك الموقع الرسمي داخل المنصة. جميع العناصر الرقمية (الهدايا، الإطارات، الباقات، الأفتارات، الأعلام، المعرّفات المميزة) هي عناصر افتراضية للاستخدام داخل خيمتنا فقط ولا تمثل عملة نقدية حقيقية ولا تُحوّل إلى أموال نقدية.
              </p>
            </section>
            <section className="space-y-2">
              <h3 className="font-bold text-base">5. تعديل الشروط</h3>
              <p className="text-[var(--text-muted)]">
                تحتفظ الإدارة بحق تحديث هذه الشروط في أي وقت بما يخدم أمن المنصة واستقرارها، ويعد استمرارك في الاستخدام موافقة صريحة على النسخة المحدّثة.
              </p>
            </section>
          </>
        )}

        {activeTab === 'legal-refund' && (
          <>
            <header className="border-b border-[var(--border-subtle)] pb-4">
              <h2 className="text-xl font-extrabold flex items-center gap-2">
                <Ban className="w-5 h-5 text-red-500" />
                سياسة عدم رد الأموال (المشتريات الرقمية)
              </h2>
            </header>
            <section className="space-y-2">
              <h3 className="font-bold text-base">1. نهائية جميع عمليات الشراء والشحن</h3>
              <p className="text-[var(--text-muted)]">
                نظراً لأن جميع المنتجات والخدمات المقدَّمة في منصة خيمتنا هي سلع وخدمات رقمية افتراضية يتم تسليمها وتفعيلها فوراً (بما يشمل شحن العملات، باقات الترقية، الإطارات، الأفتارات الفخمة، الأعلام، حزم الدخول والرسائل الجاهزة، المعرّفات المميزة IDs، المساحات الإعلانية، والهدايا)، فإن جميع المبالغ المدفوعة تُعد نهائية وغير قابلة للاسترداد أو الإلغاء أو الاستبدال النقدي تحت أي ظرف.
              </p>
            </section>
            <section className="space-y-2">
              <h3 className="font-bold text-base">2. الهدايا المرسلة بين الأعضاء</h3>
              <p className="text-[var(--text-muted)]">
                بمجرد إرسال هدية أو عدة هدايا إلى عضو آخر، يتم خصم قيمتها فوراً من رصيد المرسل وتُضاف نسبة 5% من إجمالي قيمة الهدية لرصيد المستلم، ولا يمكن التراجع عن الهدية أو استعادة قيمتها بعد الإرسال.
              </p>
            </section>
            <section className="space-y-2">
              <h3 className="font-bold text-base">3. الحسابات الموقوفة أو المحظورة</h3>
              <p className="text-[var(--text-muted)]">
                في حال تعرّض حسابك للكتم أو الطرد أو الحظر المؤقت أو النهائي بسبب مخالفتك لشروط الاستخدام، فإنك تفقد حق الوصول إلى الرصيد أو المشتريات الرقمية طوال مدة العقوبة (أو نهائياً عند الحظر الدائم) دون أي التزام على المنصة برد أي مبالغ مدفوعة مسبقاً.
              </p>
            </section>
            <section className="space-y-2">
              <h3 className="font-bold text-base">4. المسؤولية عن دقة التحويل والطلب</h3>
              <p className="text-[var(--text-muted)]">
                يتحمل المستخدم مسؤولية التحقق من صحة المعرّف (ID) واسم المستخدم ونوع الباقة أو الهدية والكمية قبل إتمام الطلب. يتم شراء العملات حصراً عبر القناة الرسمية مع مالك الموقع، والمنصة غير مسؤولة عن أي تحويلات تتم لوسطاء أو أشخاص خارجيين.
              </p>
            </section>
          </>
        )}

        {activeTab === 'legal-disclaimer' && (
          <>
            <header className="border-b border-[var(--border-subtle)] pb-4">
              <h2 className="text-xl font-extrabold flex items-center gap-2">
                <Scale className="w-5 h-5 text-[#D4AF37]" />
                إخلاء المسؤولية وبراءة الموقع من المخالفين
              </h2>
            </header>
            <section className="space-y-2">
              <h3 className="font-bold text-base">1. مسؤولية المحتوى المنشور من المستخدمين</h3>
              <p className="text-[var(--text-muted)]">
                جميع الرسائل العامة والخاصة، الأسماء الظاهرة، النبذ الشخصية، الصور، الروابط، والبثوث الصوتية أو الطلبات داخل خيمتنا تعبّر حصراً عن رأي وسلوك المستخدم الذي نشرها أو أرسلها، ولا تعكس بأي حال من الأحوال رأي إدارة الموقع أو مالكه أو توجهاتهما.
              </p>
            </section>
            <section className="space-y-2">
              <h3 className="font-bold text-base">2. البراءة القانونية الكاملة من المخالفين</h3>
              <p className="text-[var(--text-muted)]">
                تبرئ إدارة منصة خيمتنا ومالكها ومطوروها ذمتهم القانونية والأخلاقية والمالية بشكل كامل من أي فعل مخالف للقانون أو للآداب العامة أو أي إساءة أو تشهير أو احتيال أو ابتزاز أو انتهاك لحقوق الملكية الفكرية أو الخصوصية يرتكبه أي مستخدم أو زائر أو مشرف بشكل فردي. ويتحمل المخالف وحده كامل التبعات القانونية والمدنية والجزائية أمام الجهات المختصة.
              </p>
            </section>
            <section className="space-y-2">
              <h3 className="font-bold text-base">3. التعاملات الخارجية بين الأعضاء</h3>
              <p className="text-[var(--text-muted)]">
                تحذر المنصة الأعضاء من مشاركة معلوماتهم الشخصية أو البنكية أو أرقام هواتفهم أو الدخول في معاملات مالية أو تجارية خاصة مع أعضاء آخرين. ولا تتحمل المنصة أي مسؤولية عن أي خسائر أو نزاعات تنشأ خارج نظام الموقع الرسمي.
              </p>
            </section>
            <section className="space-y-2">
              <h3 className="font-bold text-base">4. الإبلاغ والتعاون مع الجهات المختصة</h3>
              <p className="text-[var(--text-muted)]">
                تلتزم المنصة بمعالجة البلاغات الواردة بجدية وحذف المحتوى المخالف وحظر المخالفين، كما تحتفظ بحق التعاون مع الجهات القضائية أو الأمنية الرسمية عند وجود طلب نظامي ملزم وفقاً للقوانين المعمول بها.
              </p>
            </section>
          </>
        )}

        <footer className="pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[var(--text-muted)]">
            هل لديك استفسار قانوني أو بلاغ رسمي؟ يمكنك مراسلة مالك الموقع مباشرة.
          </span>
          <button
            type="button"
            onClick={() => openQuickOwnerContact('استفسار قانوني / سياسات الموقع', 'مرحباً إدارة خيمتنا، لدي استفسار بخصوص: ')}
            className="px-4 py-2 rounded-xl bg-[#D4AF37] text-[#111827] text-xs font-extrabold hover:brightness-105 transition"
          >
            تواصل مع الإدارة
          </button>
        </footer>
      </article>
    </div>
  );
}
