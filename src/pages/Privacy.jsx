import { useSettings } from '../contexts/SettingsContext';
import AppHeader from '../components/AppHeader';
import AppFooter from '../components/AppFooter';

const sections = [
  {
    title: { ar: 'المعلومات التي نجمعها', en: 'Information We Collect' },
    body: {
      ar: 'نجمع المعلومات التالية عند استخدامك للخدمة: معلومات الحساب كالاسم وعنوان البريد الإلكتروني — محتوى المحادثات مع وكلاء الذكاء الاصطناعي — بيانات الاستخدام كعدد الوكلاء والجلسات — معلومات الجهاز والمتصفح لأغراض أمنية.',
      en: 'We collect the following information when you use the Service: account information such as your name and email address — conversation content with AI agents — usage data such as number of agents and sessions — device and browser information for security purposes.',
    },
  },
  {
    title: { ar: 'كيف نستخدم معلوماتك', en: 'How We Use Your Information' },
    body: {
      ar: 'نستخدم المعلومات التي نجمعها لـ: تشغيل الخدمة وتحسينها — التحقق من هويتك وتأمين حسابك — تقديم الدعم الفني عند الحاجة — إرسال إشعارات مهمة تتعلق بحسابك — تحسين تجربة المستخدم وأداء النظام.',
      en: 'We use the information we collect to: operate and improve the Service — verify your identity and secure your account — provide technical support when needed — send important notifications related to your account — improve user experience and system performance.',
    },
  },
  {
    title: { ar: 'مشاركة المعلومات', en: 'Sharing of Information' },
    body: {
      ar: 'لا نبيع بياناتك الشخصية لأي طرف ثالث. قد نشارك معلوماتك فقط في الحالات التالية: عند الامتثال لمتطلبات قانونية أو أوامر قضائية — مع مزودي خدمات موثوقين يساعدون في تشغيل المنصة تحت اتفاقيات سرية صارمة — في حالة دمج الشركة أو الاستحواذ عليها مع إشعارك المسبق.',
      en: 'We do not sell your personal data to any third party. We may share your information only in the following cases: to comply with legal requirements or court orders — with trusted service providers who help operate the platform under strict confidentiality agreements — in the event of a company merger or acquisition with prior notice to you.',
    },
  },
  {
    title: { ar: 'تخزين البيانات وأمانها', en: 'Data Storage & Security' },
    body: {
      ar: 'نحرص على حماية بياناتك باستخدام تشفير SSL/TLS لجميع الاتصالات. يتم تخزين البيانات على خوادم آمنة مع تطبيق ضوابط وصول صارمة. نجري مراجعات أمنية دورية للحفاظ على سلامة بياناتك.',
      en: 'We protect your data using SSL/TLS encryption for all communications. Data is stored on secure servers with strict access controls. We conduct regular security audits to maintain the integrity of your data.',
    },
  },
  {
    title: { ar: 'ملفات تعريف الارتباط', en: 'Cookies' },
    body: {
      ar: 'نستخدم ملفات تعريف الارتباط الضرورية للحفاظ على جلسات المستخدم وضمان الأمان. لا نستخدم ملفات تعريف الارتباط لأغراض تتبع إعلانية. يمكنك ضبط متصفحك لرفض ملفات تعريف الارتباط، لكن ذلك قد يؤثر على بعض وظائف الخدمة.',
      en: 'We use cookies necessary to maintain user sessions and ensure security. We do not use cookies for advertising tracking purposes. You can configure your browser to reject cookies, but this may affect some service functionality.',
    },
  },
  {
    title: { ar: 'بيانات وكلاء الذكاء الاصطناعي', en: 'AI Agent Data' },
    body: {
      ar: 'محادثاتك مع الوكلاء مخزنة لتمكينك من مراجعتها لاحقاً. لا تُستخدم هذه المحادثات لتدريب نماذج الذكاء الاصطناعي دون موافقتك الصريحة. يمكنك حذف وكيل وجميع محادثاته في أي وقت من لوحة التحكم.',
      en: 'Your conversations with agents are stored to allow you to review them later. These conversations are not used to train AI models without your explicit consent. You can delete an agent and all its conversations at any time from the dashboard.',
    },
  },
  {
    title: { ar: 'حقوقك', en: 'Your Rights' },
    body: {
      ar: 'لديك الحق في: الوصول إلى بياناتك الشخصية التي نحتفظ بها — تصحيح أي معلومات غير دقيقة — طلب حذف حسابك وجميع بياناتك — الاعتراض على معالجة بياناتك في حالات معينة — طلب نسخة من بياناتك بصيغة قابلة للنقل.',
      en: 'You have the right to: access your personal data we hold — correct any inaccurate information — request deletion of your account and all your data — object to processing of your data in certain cases — request a copy of your data in a portable format.',
    },
  },
  {
    title: { ar: 'خدمات الطرف الثالث', en: 'Third-Party Services' },
    body: {
      ar: 'قد يتكامل AIZZAK مع خدمات خارجية كـ Gmail. عند ربط هذه الخدمات، تسري سياسة الخصوصية الخاصة بكل منها على البيانات التي تتشاركها معها. يمكنك فصل أي خدمة مرتبطة في أي وقت من إعدادات حسابك.',
      en: 'AIZZAK may integrate with third-party services such as Gmail. When connecting these services, their respective privacy policies apply to the data you share with them. You can disconnect any linked service at any time from your account settings.',
    },
  },
  {
    title: { ar: 'خصوصية الأطفال', en: "Children's Privacy" },
    body: {
      ar: 'خدمتنا غير موجهة للأطفال دون سن 13 عاماً. لا نجمع عن قصد معلومات شخصية من الأطفال. إذا علمنا بأن طفلاً دون السن المحددة قد أنشأ حساباً، سنحذف معلوماته فوراً.',
      en: 'Our Service is not directed at children under the age of 13. We do not knowingly collect personal information from children. If we become aware that a child under the specified age has created an account, we will delete their information immediately.',
    },
  },
  {
    title: { ar: 'التغييرات على سياسة الخصوصية', en: 'Changes to This Policy' },
    body: {
      ar: 'قد نقوم بتحديث سياسة الخصوصية هذه من وقت لآخر. سنخطرك بأي تغييرات جوهرية عبر البريد الإلكتروني أو إشعار داخل التطبيق. يُعدّ استمرارك في استخدام الخدمة بعد التغييرات قبولاً للسياسة المحدثة.',
      en: 'We may update this Privacy Policy from time to time. We will notify you of any material changes via email or an in-app notification. Your continued use of the Service after changes constitutes acceptance of the updated policy.',
    },
  },
  {
    title: { ar: 'تواصل معنا', en: 'Contact Us' },
    body: {
      ar: 'إذا كان لديك أي أسئلة أو مخاوف بشأن سياسة الخصوصية هذه، يُرجى التواصل معنا على: privacy@aizzak.com',
      en: 'If you have any questions or concerns about this Privacy Policy, please contact us at: privacy@aizzak.com',
    },
  },
];

export default function Privacy() {
  const { t, lang } = useSettings();

  return (
    <div style={{ minHeight: '100vh', padding: '1rem', maxWidth: '780px', margin: '0 auto', width: '100%' }}>

      <AppHeader variant="plain" />

      {/* Title */}
      <div style={{ marginTop: '1.5rem', marginBottom: '0.75rem' }}>
        <h1 style={{ fontSize: '1.8rem', fontWeight: '700' }}>{t('سياسة الخصوصية', 'Privacy Policy')}</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '0.2rem' }}>
          {t('آخر تحديث: يونيو 2026', 'Effective Date: June 14, 2026')}
        </p>
      </div>

      <div style={{ height: '1px', backgroundColor: 'var(--border-color)', margin: '2rem 0' }} />

      {/* Sections */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        {sections.map((section, i) => (
          <div key={i}>
            <h2 style={{ fontSize: '1.05rem', fontWeight: '600', marginBottom: '0.5rem', color: 'var(--primary-color)' }}>
              {i + 1}. {lang === 'ar' ? section.title.ar : section.title.en}
            </h2>
            <p style={{ color: 'var(--text-secondary)', lineHeight: '1.75', fontSize: '0.95rem' }}>
              {lang === 'ar' ? section.body.ar : section.body.en}
            </p>
          </div>
        ))}
      </div>

      {/* Footer */}
      <AppFooter variant="page" />
    </div>
  );
}
