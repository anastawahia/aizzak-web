import { useSettings } from '../contexts/SettingsContext';
import AppHeader from '../components/AppHeader';
import AppFooter from '../components/AppFooter';

const sections = [
  {
    title: { ar: 'التزامنا بالأمان', en: 'Our Security Commitment' },
    body: {
      ar: 'يُعدّ أمان بياناتك من أولويات AIZZAK القصوى. نعمل باستمرار على تطوير ممارساتنا الأمنية لحماية حسابك ومعلوماتك الشخصية ومحادثاتك مع وكلاء الذكاء الاصطناعي.',
      en: 'The security of your data is a top priority at AIZZAK. We continuously improve our security practices to protect your account, personal information, and conversations with AI agents.',
    },
  },
  {
    title: { ar: 'تشفير البيانات', en: 'Data Encryption' },
    body: {
      ar: 'جميع البيانات المنقولة بين جهازك وخوادمنا مشفرة باستخدام بروتوكول TLS 1.3. كلمات المرور مخزنة بتشفير قوي باستخدام خوارزميات آمنة ولا يمكن لأحد الاطلاع عليها بصيغتها الأصلية بما فيهم فريقنا.',
      en: 'All data transmitted between your device and our servers is encrypted using TLS 1.3. Passwords are stored using strong encryption algorithms and cannot be viewed in their original form — including by our team.',
    },
  },
  {
    title: { ar: 'المصادقة والوصول', en: 'Authentication & Access' },
    body: {
      ar: 'نستخدم Firebase Authentication لتأمين عملية تسجيل الدخول. يتطلب إنشاء حساب التحقق من البريد الإلكتروني. نوفر نظام حماية ضد هجمات تخمين كلمة المرور عبر تحديد عدد محاولات تسجيل الدخول.',
      en: 'We use Firebase Authentication to secure the login process. Account creation requires email verification. We provide protection against password brute-force attacks by limiting login attempts.',
    },
  },
  {
    title: { ar: 'أمان البنية التحتية', en: 'Infrastructure Security' },
    body: {
      ar: 'تعمل خوادمنا في بيئات سحابية مؤمنة مع جدران حماية وأنظمة كشف التسلل. نطبق مبدأ الحد الأدنى من الصلاحيات لجميع الوصول الداخلي إلى البيانات. يتم إجراء نسخ احتياطية منتظمة للبيانات لضمان استمرارية الخدمة.',
      en: 'Our servers operate in secure cloud environments with firewalls and intrusion detection systems. We apply the principle of least privilege for all internal data access. Regular data backups are performed to ensure service continuity.',
    },
  },
  {
    title: { ar: 'مراقبة الأمان', en: 'Security Monitoring' },
    body: {
      ar: 'نراقب أنظمتنا على مدار الساعة للكشف عن أي نشاط مشبوه. يتم تسجيل جميع عمليات الوصول الحساسة ومراجعتها بصفة منتظمة. في حالة اكتشاف أي اختراق، سنخطرك فوراً وفقاً للمتطلبات القانونية المعمول بها.',
      en: 'We monitor our systems around the clock to detect any suspicious activity. All sensitive access operations are logged and reviewed regularly. In the event of a breach, we will notify you immediately in accordance with applicable legal requirements.',
    },
  },
  {
    title: { ar: 'أمان الجلسة', en: 'Session Security' },
    body: {
      ar: 'تنتهي صلاحية جلسات تسجيل الدخول تلقائياً بعد فترة من عدم النشاط. يمكنك تسجيل الخروج من حسابك في أي وقت لإنهاء جلستك بشكل آمن. نوصي بعدم استخدام الخدمة على أجهزة مشتركة أو شبكات Wi-Fi عامة غير مؤمنة.',
      en: 'Login sessions automatically expire after a period of inactivity. You can log out of your account at any time to securely end your session. We recommend avoiding the use of the service on shared devices or unsecured public Wi-Fi networks.',
    },
  },
  {
    title: { ar: 'الإبلاغ عن ثغرات أمنية', en: 'Reporting Security Vulnerabilities' },
    body: {
      ar: 'إذا اكتشفت ثغرة أمنية في منصتنا، نطلب منك الإبلاغ عنها بشكل مسؤول عبر البريد الإلكتروني: security@aizzak.com. نلتزم بالرد خلال 48 ساعة والعمل معك لمعالجة المشكلة بأسرع وقت ممكن.',
      en: 'If you discover a security vulnerability in our platform, we ask that you report it responsibly via email: security@aizzak.com. We commit to responding within 48 hours and working with you to address the issue as quickly as possible.',
    },
  },
  {
    title: { ar: 'مسؤوليتك الأمنية', en: 'Your Security Responsibility' },
    body: {
      ar: 'لحماية حسابك نوصي بـ: استخدام كلمة مرور قوية وفريدة — عدم مشاركة بيانات تسجيل الدخول مع أي شخص — تسجيل الخروج عند استخدام أجهزة مشتركة — إخطارنا فوراً عند الاشتباه في أي وصول غير مصرح به.',
      en: 'To protect your account we recommend: using a strong and unique password — not sharing your login credentials with anyone — logging out when using shared devices — notifying us immediately if you suspect any unauthorized access.',
    },
  },
  {
    title: { ar: 'تحديثات الأمان', en: 'Security Updates' },
    body: {
      ar: 'نحرص على تحديث جميع مكونات المنصة بانتظام لسد الثغرات الأمنية المعروفة. يتم تطبيق التحديثات الأمنية الحرجة فور توفرها دون انتظار دورة الإصدار المعتادة.',
      en: 'We regularly update all platform components to patch known security vulnerabilities. Critical security updates are applied as soon as they are available without waiting for the usual release cycle.',
    },
  },
  {
    title: { ar: 'تواصل معنا', en: 'Contact Us' },
    body: {
      ar: 'لأي استفسارات تتعلق بأمان منصتنا، يُرجى التواصل مع فريق الأمان لدينا على: security@aizzak.com',
      en: 'For any inquiries related to the security of our platform, please contact our security team at: security@aizzak.com',
    },
  },
];

export default function Security() {
  const { t, lang } = useSettings();

  return (
    <div style={{ minHeight: '100vh', padding: '1rem', maxWidth: '780px', margin: '0 auto', width: '100%' }}>

      <AppHeader variant="plain" />

      {/* Title */}
      <div style={{ marginTop: '1.5rem', marginBottom: '0.75rem' }}>
        <h1 style={{ fontSize: '1.8rem', fontWeight: '700' }}>{t('الأمان', 'Security')}</h1>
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
