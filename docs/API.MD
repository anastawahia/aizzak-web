# توثيق نقاط النهاية (API Endpoints)

> **المصدر:** مُستخرَج من `openapi.json` (Student AI Assistant API — الإصدار `0.1.0`)
> ودالة الاستدعاء الموحّدة في [`src/api/index.ts`](../src/api/index.ts).

## معلومات عامة

| البند | القيمة |
|------|--------|
| **العنوان الأساسي (Base URL)** | `import.meta.env.VITE_API_BASE_URL` ← الافتراضي محليًّا `http://localhost:8000` |
| **المصادقة** | يُرفَق توكِن Firebase تلقائيًّا في كل طلب عبر الترويسة `Authorization: Bearer <ID_TOKEN>` ([`src/api/http.ts`](../src/api/http.ts)) |
| **الهوية** | الخادم يستنتج هوية المستخدم من التوكِن المُتحقَّق منه فقط، لا من جسم الطلب أو من معاملات المسار |
| **صيغة التبادل** | JSON (ما عدا رفع الملفات: `multipart/form-data`، وتنزيل الملفات/التصدير: ملف خام) |
| **أخطاء التحقق** | كل نقطة تُرجع `422` عند فشل التحقق من المدخلات |

---

## 1) المصادقة والمستخدمون (Users)

| الطريقة | المسار | الوظيفة | دالة الواجهة |
|--------|--------|---------|--------------|
| `POST` | `/users/` | إنشاء أو جلب سجل المستخدم المحلي للمستخدم المُسجَّل عبر Firebase (الهوية من التوكِن، يُقبل فقط `username` من الجسم) | `syncUser` |
| `POST` | `/users/{firebase_uid}/heartbeat` | نبضة دوريّة لتحديد حالة المستخدم كـ"متصل" (لِلوحة الإدارة) | `sendHeartbeat` |
| `DELETE` | `/users/{firebase_uid}` | حذف المستخدم لحسابه بنفسه — يزيل كل البيانات وسجل Firebase Auth | `deleteUser` |
| `PATCH` | `/users/{firebase_uid}/username` | تغيير اسم العرض (username) | `updateUsername` |
| `PATCH` | `/users/{firebase_uid}/photo` | تحديث (أو مسح بقيمة `''`) صورة الملف الشخصي (Base64 data URL) | `updatePhoto` |
| `GET` | `/users/{user_id}/sync` | مزامنة تدريجيّة — يُرجع فقط التغييرات منذ تاريخ `since` (ISO datetime) | — |

---

## 2) الإدارة (Admin)

| الطريقة | المسار | الوظيفة | دالة الواجهة |
|--------|--------|---------|--------------|
| `GET` | `/admin/users` | سرد كل المستخدمين مع إحصائيات الاستخدام (للمسؤول فقط) | `listUsers` |
| `PATCH` | `/admin/users/{user_id}/disable` | تعطيل حساب مستخدم | `adminUserAction('disable')` |
| `PATCH` | `/admin/users/{user_id}/enable` | تفعيل حساب مستخدم | `adminUserAction('enable')` |
| `PATCH` | `/admin/users/{user_id}/make-admin` | منح صلاحيات المسؤول لمستخدم | `adminUserAction('make-admin')` |
| `PATCH` | `/admin/users/{user_id}/remove-admin` | سحب صلاحيات المسؤول من مستخدم | `adminUserAction('remove-admin')` |
| `DELETE` | `/admin/users/{user_id}` | حذف مستخدم نهائيًّا (للمسؤول فقط) | `deleteUserAdmin` |

---

## 3) المحادثات (Agents — محادثات الدردشة العادية)

| الطريقة | المسار | الوظيفة | دالة الواجهة |
|--------|--------|---------|--------------|
| `POST` | `/agents/` | إنشاء محادثة دردشة جديدة (الـ`kind` يُضبط من الخادم: `chat`) | `createAgent` |
| `GET` | `/users/{user_id}/agents` | سرد محادثات الدردشة الخاصة بمستخدم | `listAgents` |
| `GET` | `/agents/{agent_id}` | جلب تفاصيل محادثة واحدة | `getAgent` |
| `DELETE` | `/agents/{agent_id}` | حذف محادثة (ولمحادثات RAG: حذف ملفاتها وفهرسها أيضًا) | `deleteAgent` / `deleteRagAgent` |
| `GET` | `/agents/{agent_id}/messages` | تحميل سجل رسائل المحادثة | `getAgentMessages` |
| `POST` | `/agents/{agent_id}/chat` | إرسال رسالة المستخدم للمحادثة وإرجاع ردّ الذكاء الاصطناعي المحفوظ | `sendAgentMessage` |
| `PATCH` | `/agents/{agent_id}/name` | إعادة تسمية المحادثة | `renameAgent` |
| `PUT` | `/agents/{agent_id}/model` | تغيير نموذج الـ LLM المستخدَم في المحادثة (`?model_name=`) | `updateAgentModel` |
| `DELETE` | `/messages/{message_id}` | حذف رسالة واحدة بالمعرّف | `deleteMessage` |

---

## 4) محادثات RAG ("تحدّث إلى بياناتك")

### إدارة المحادثة والملفات

| الطريقة | المسار | الوظيفة | دالة الواجهة |
|--------|--------|---------|--------------|
| `GET` | `/users/{user_id}/rag-agents` | سرد محادثات RAG للمستخدم (الأحدث أولًا) | `listRagAgents` |
| `POST` | `/users/{user_id}/rag-agents` | بدء محادثة RAG جديدة بمجلدات بيانات وفهرس خاصة بها (اختياري `model_name`) | `createRagAgent` |
| `GET` | `/agents/{agent_id}/rag/files` | سرد الملفات المرفوعة للمحادثة + حالة الفهرسة | `listSummaryFiles` (data-files) / — |
| `POST` | `/agents/{agent_id}/rag/files` | رفع ملف إلى مجلد بيانات المحادثة (بدون فهرسة تلقائية) | `uploadConvFile` |
| `DELETE` | `/agents/{agent_id}/rag/files` | حذف ملف مرفوع واحد (`?file_name=`) — أعد الفهرسة لتطبيق التغيير | `deleteConvFile` |
| `PATCH` | `/agents/{agent_id}/rag/files` | إعادة تسمية ملف مرفوع (مع حفظ الامتداد) | `renameConvFile` |
| `POST` | `/agents/{agent_id}/rag/reindex` | جدولة إعادة بناء فهرس المحادثة وإرجاع `job_id` فورًا (يُتابَع عبر `/jobs/{job_id}`) | `reindexConv` |
| `GET` | `/agents/{agent_id}/rag/data-files` | سرد ملفات المحادثة مع تعليق `doc_id` وحالة الملخّص | `listSummaryFiles` |

### تلخيص المستندات (لكل محادثة)

| الطريقة | المسار | الوظيفة | دالة الواجهة |
|--------|--------|---------|--------------|
| `POST` | `/agents/{agent_id}/rag/documents/{doc_id}/summary/jobs` | بدء مهمّة تلخيص/نظرة عامة (قابلة للإلغاء، بالخلفية) لملف | `startSummaryJob` |
| `GET` | `/agents/{agent_id}/rag/documents/{doc_id}/summary/jobs/{job_id}` | استطلاع حالة/تقدّم/نتيجة مهمّة التلخيص | `getSummaryJob` |
| `POST` | `/agents/{agent_id}/rag/documents/{doc_id}/summary/jobs/{job_id}/cancel` | طلب إلغاء مهمّة تلخيص قيد التشغيل | `cancelSummaryJob` |
| `GET` | `/agents/{agent_id}/rag/documents/{doc_id}/summary/cached` | إرجاع ملخّص مخزَّن دون بنائه (فوري) — `?kind=&lang=` | `getCachedSummary` |
| `DELETE` | `/agents/{agent_id}/rag/documents/{doc_id}/summary` | حذف ملخّص مخزَّن ليبدأ البناء التالي من جديد | `deleteSummary` |
| `GET` | `/agents/{agent_id}/rag/documents/{doc_id}/summary/export` | تصدير الملخّص كـ PDF/DOCX مباشرةً (مسار متزامن، للملخّصات الصغيرة) | `exportSummary` |
| `POST` | `/agents/{agent_id}/rag/documents/{doc_id}/summary/export/jobs` | جدولة مهمّة تصدير PDF/DOCX وإرجاع `job_id` (للملخّصات الكبيرة) | — |
| `GET` | `/agents/{agent_id}/rag/documents/{doc_id}/summary/export/jobs/{job_id}/download` | تنزيل الملف الناتج عن مهمّة تصدير منتهية (`409` أثناء التشغيل) | — |

---

## 5) محرّك RAG العام (إدارة/تشخيص)

| الطريقة | المسار | الوظيفة |
|--------|--------|---------|
| `GET` | `/rag/health` | فحص صحّة أساسي (يعكس النماذج الحيّة، حتى بعد التبديل الساخن) |
| `GET` | `/rag/v1/health` | فحص صحّة V1 مع حالة الفهرس |
| `POST` | `/rag/v1/query` | تنفيذ استعلام RAG وإرجاع الإجابة |
| `POST` | `/rag/v1/reindex` | بدء إعادة بناء الفهرس بالخلفية والرجوع فورًا |
| `GET` | `/rag/v1/reindex/status` | تقدّم بناء الفهرس الحالي (مرحلة، نسبة المسح، عدد العُقد، الوقت، الأخطاء) |
| `GET` | `/rag/gpu/memory` | استخدام ذاكرة GPU |
| `GET` | `/rag/gpu/stats` | إحصاءات GPU الشاملة |
| `GET` | `/rag/ram/stats` | إحصاءات استخدام RAM |
| `GET` | `/rag/system/stats` | إحصاءات GPU + RAM + CPU |
| `GET` | `/rag/v1/config/retrieval` | إرجاع إعدادات الاسترجاع/الفلترة العامة الحالية (+ بيانات وصفية للواجهة) |
| `POST` | `/rag/v1/config/retrieval` | تحديث إعدادات الاسترجاع/الفلترة (الحقول المُرسَلة فقط تتغيّر) |
| `POST` | `/rag/v1/config/retrieval/reset` | إعادة إعدادات الاسترجاع إلى قيم البيئة الافتراضية |
| `GET` | `/rag/v1/models` | الإبلاغ عن نموذج الـ LLM ونموذج التضمين النشِطَين |
| `GET` | `/rag/v1/models/ollama` | أسماء النماذج المتاحة حاليًّا في خادم Ollama المحلي (`listOllamaModels`) |
| `POST` | `/rag/v1/models/llm` | تبديل ساخن لنموذج الـ LLM الرئيسي (يسري فورًا) |
| `POST` | `/rag/v1/models/embedding` | تبديل نموذج التضمين (يعيد بناء الفهرس عند `reindex=True`) |
| `GET` | `/rag/v1/documents` | سرد المستندات |
| `GET` | `/rag/v1/documents/{doc_id}/summary` | ملخّص مستند |
| `POST` | `/rag/v1/documents/upload` | رفع مستند (`multipart/form-data`) |

---

## 6) تكامل Gmail

| الطريقة | المسار | الوظيفة | دالة الواجهة |
|--------|--------|---------|--------------|
| `GET` | `/users/{user_id}/gmail/status` | حالة اتصال Gmail للمستخدم + العنوان المتصل | `getGmailStatus` |
| `GET` | `/users/{user_id}/gmail/auth-url` | بدء تدفّق OAuth وإرجاع رابط الموافقة لإعادة التوجيه | `getGmailAuthUrl` |
| `GET` | `/gmail/callback` | نقطة رجوع OAuth من Google (`?code=&state=`) | — |
| `DELETE` | `/users/{user_id}/gmail/disconnect` | فصل Gmail (حذف التوكِن المخزَّن) | `disconnectGmail` |

---

## 7) المهام الخلفيّة (Jobs)

| الطريقة | المسار | الوظيفة | دالة الواجهة |
|--------|--------|---------|--------------|
| `GET` | `/jobs/{job_id}` | استطلاع حالة/تقدّم/نتيجة مهمّة خلفيّة (Redis، مشترك بين العمّال) | `getJob` |
| `POST` | `/jobs/{job_id}/cancel` | طلب إلغاء مهمّة في الطابور/قيد التشغيل (أفضل جهد) | — |

---

## 8) متفرّقات

| الطريقة | المسار | الوظيفة | دالة الواجهة |
|--------|--------|---------|--------------|
| `POST` | `/contact` | إرسال نموذج "اتصل بنا" العام | `submitContact` |
| `GET` | `/health` | فحص صحّة عام للخدمة |  — |

---

> **ملاحظة:** الأنواع (request/response) مُولَّدة آليًّا من `openapi.json` إلى `src/api/schema.d.ts` عبر الأمر `npm run gen:api`. أي تغيير في عقد الخادم يكسر `npm run typecheck` بدلًا من أن ينحرف بصمت.
