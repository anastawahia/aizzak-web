export type AdminCapability = {
  id: string;
  descriptionAr: string;
  descriptionEn: string;
};

export const ADMIN_CAPABILITIES: Record<string, AdminCapability> = {
  'BE-ADM-001': { id: 'BE-ADM-001', descriptionAr: 'تحديد المستخدم ومساحة العمل والأدوار والصلاحيات من الخادم.', descriptionEn: 'Backend identity, workspace, roles, and permissions context.' },
  'BE-ADM-002': { id: 'BE-ADM-002', descriptionAr: 'قائمة مستخدمين إدارية مع إحصاءات وترقيم صفحات.', descriptionEn: 'Paginated administrative user list and statistics.' },
  'BE-ADM-003': { id: 'BE-ADM-003', descriptionAr: 'حالة اتصال وآخر ظهور موثوقان.', descriptionEn: 'Reliable presence and last-seen data.' },
  'BE-ADM-004': { id: 'BE-ADM-004', descriptionAr: 'تعطيل وتفعيل الحساب بإجراء مدقق.', descriptionEn: 'Audited account disable and enable action.' },
  'BE-ADM-005': { id: 'BE-ADM-005', descriptionAr: 'إدارة الأدوار مع حماية آخر مالك.', descriptionEn: 'Role management with last-owner protection.' },
  'BE-ADM-006': { id: 'BE-ADM-006', descriptionAr: 'حذف المستخدم مع سياسة الاحتفاظ والتدقيق.', descriptionEn: 'User deletion with retention and audit policy.' },
  'BE-ADM-007': { id: 'BE-ADM-007', descriptionAr: 'قياسات CPU وRAM وGPU بصلاحية إدارية.', descriptionEn: 'Admin-authorized CPU, RAM, and GPU metrics.' },
  'BE-ADM-008': { id: 'BE-ADM-008', descriptionAr: 'قراءة وتحديث إعدادات الاسترجاع.', descriptionEn: 'Read and update retrieval settings.' },
  'BE-ADM-009': { id: 'BE-ADM-009', descriptionAr: 'استعادة إعدادات الاسترجاع الافتراضية.', descriptionEn: 'Reset retrieval settings to documented defaults.' },
  'BE-ADM-010': { id: 'BE-ADM-010', descriptionAr: 'إدارة مزودي الخدمة على مستوى المنصة.', descriptionEn: 'Platform-level service-provider management.' },
  'BE-ADM-011': { id: 'BE-ADM-011', descriptionAr: 'إدارة المفتاح العام دون إعادة السر.', descriptionEn: 'Platform credential management without returning the secret.' },
  'BE-ADM-012': { id: 'BE-ADM-012', descriptionAr: 'اختبار مفتاح آمن ومحدد المعدل.', descriptionEn: 'Safe, rate-limited credential probe.' },
  'BE-ADM-013': { id: 'BE-ADM-013', descriptionAr: 'سجل تدقيق للعمليات الإدارية الحساسة.', descriptionEn: 'Audit log for sensitive administrative operations.' },
};
