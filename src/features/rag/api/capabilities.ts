export type BackendCapability = {
  id: string;
  status: 'available' | 'backend_pending';
  descriptionAr: string;
  descriptionEn: string;
};

export const RAG_CAPABILITIES: Record<string, BackendCapability> = {
  // Delivered: PATCH /api/v1/conversations/{id} — the pending badge is gone
  // and the rename control is live. `scripts/verify-rag-contract.mjs` fails
  // the build if that route ever leaves the contract again.
  'BE-RAG-001': { id: 'BE-RAG-001', status: 'available', descriptionAr: 'إعادة تسمية المحادثة متاحة عبر الخادم.', descriptionEn: 'Conversation renaming is served by the backend.' },
  // Delivered: GET /api/v1/models — the configured routing table, with a
  // per-caller `available` flag. The badge is gone; the create form now names
  // the model that will actually answer instead of promising a picker.
  'BE-RAG-002': { id: 'BE-RAG-002', status: 'available', descriptionAr: 'قائمة النماذج المُعَدّة متاحة عبر الخادم.', descriptionEn: 'The configured model catalogue is served by the backend.' },
  // Delivered: PUT /api/v1/conversations/{id}/model. The choice is among the
  // operator's CONFIGURED routes, not free-text model names — D-16 keeps the
  // provider/model pair in server configuration.
  'BE-RAG-003': { id: 'BE-RAG-003', status: 'available', descriptionAr: 'اختيار نموذج لكل محادثة متاح ضمن المسارات المُعَدّة.', descriptionEn: 'Per-conversation model selection is available among the configured routes.' },
  // Delivered: DELETE /api/v1/conversations/{id}/messages/{message_id}. The
  // delete is SOFT — the turn leaves the transcript and its `seq` stays
  // reserved, so the history is never renumbered behind the user.
  'BE-RAG-004': { id: 'BE-RAG-004', status: 'available', descriptionAr: 'حذف رسالة منفردة متاح عبر الخادم.', descriptionEn: 'Deleting one message is served by the backend.' },
  // Delivered: GET/POST /api/v1/conversations/{id}/files + DELETE .../{file_id}.
  // Deliberately a retrieval SCOPE rather than ownership: the file stays
  // workspace-level and indexed once, and a conversation pins a subset of it.
  // No pins means the whole corpus — so an un-pinned conversation behaves
  // exactly as it always did, and the count on its card is a real number
  // rather than the workspace total repeated on every card.
  'BE-RAG-005': { id: 'BE-RAG-005', status: 'available', descriptionAr: 'تثبيت ملفات لكل محادثة متاح؛ بلا تثبيت يبحث الوكيل في كامل مساحة العمل.', descriptionEn: 'Per-conversation file pinning is available; with no pins the agent searches the whole workspace.' },
  // Delivered: PATCH /api/v1/files/{id}. The name is the only mutable field a
  // file has, and its EXTENSION is immutable — a matching one is kept, a
  // missing one is inherited, a different one is a 422 — because the bytes and
  // the content type never change, so the extension is a claim that has to
  // stay true. Nothing is re-indexed: knowledge keys on file_id, not on names.
  'BE-RAG-006': { id: 'BE-RAG-006', status: 'available', descriptionAr: 'إعادة تسمية الملف متاحة؛ الامتداد ثابت لأن البايتات لا تتغيّر.', descriptionEn: 'File renaming is available; the extension is fixed because the bytes never change.' },
  // Delivered: POST /api/v1/knowledge/documents (first indexing) and POST
  // /api/v1/knowledge/reindex (the rebuild behind a failed document's retry).
  // Indexing is REQUESTED, never automatic: completing an upload registers
  // nothing, so a file is bytes in storage until someone presses the button.
  // A rebuild never resets a document — it registers a NEW one over the same
  // file and DESTROYS the old one first, because Qdrant point ids derive from
  // the document id and two live documents would answer every search twice.
  'BE-RAG-007': { id: 'BE-RAG-007', status: 'available', descriptionAr: 'الفهرسة يدوية بالكامل: الرفع لا يفهرس، وزر الفهرسة بجانب الملف هو ما يبدأها.', descriptionEn: 'Indexing is fully manual: uploading indexes nothing, and the index button beside a file is what starts it.' },
  // Delivered: GET + POST .../reindex/{id}[/cancel]. Reachable from the panel
  // only through a failed document's retry, since the re-index button went
  // away with automatic indexing. No progress is stored anywhere — every
  // number is derived from the documents themselves, so it cannot drift from
  // the corpus. Cancelling claims only the documents a worker has not
  // started; one already indexing keeps its outcome.
  'BE-RAG-008': { id: 'BE-RAG-008', status: 'available', descriptionAr: 'تقدّم المهمة وإلغاؤها متاحان؛ التقدّم مقروءٌ من حالات المستندات لا من عدّاد مخزَّن.', descriptionEn: 'Job progress and cancellation are available; progress is read from the documents, not from a stored counter.' },
  // Delivered: POST /api/v1/knowledge/documents/{id}/summary. There is no
  // `force` flag — reading the stored summary is the GET on the same path, so
  // "summarise" and "rebuild" are one verb. A build already running for the
  // same (document · kind · language) is a 409 rather than a second one that
  // would pay for the document twice and race the first to one row.
  'BE-RAG-009': { id: 'BE-RAG-009', status: 'available', descriptionAr: 'بناء الملخص متاح؛ الطلب يبني دائمًا، وقراءة المحفوظ مسار آخر.', descriptionEn: 'Summary building is available; POST always builds, and reading the stored one is a separate call.' },
  // Delivered: GET /api/v1/knowledge/documents/{id}/summary. Keyed on the
  // DOCUMENT, not the file: re-indexing destroys the document, and its
  // summaries with it, because a summary describes text that just changed.
  // 404 rather than `{has_summary:false}` — absence is a status code's job.
  'BE-RAG-010': { id: 'BE-RAG-010', status: 'available', descriptionAr: 'قراءة الملخص المخزن متاحة؛ المفتاح (مستند · نوع · لغة) بلا تراجع بين المفاتيح.', descriptionEn: 'Reading the stored summary is available; the key is (document · kind · language) with no fallback between keys.' },
  // Delivered: POST .../summary-jobs/{id}/cancel + DELETE .../summary.
  // Cancellation is COOPERATIVE here, unlike a re-index's: the row is stamped
  // and the worker re-reads it between map steps, so a queued build stops for
  // free and a running one stops at the next boundary. Deleting removes only
  // the artefact under that one key and never the job that recorded the cost.
  'BE-RAG-011': { id: 'BE-RAG-011', status: 'available', descriptionAr: 'إيقاف المهمة وحذف الملخص متاحان؛ الإيقاف يُحترَم بين المقاطع لا داخل النداء الجاري.', descriptionEn: 'Cancelling a build and deleting a summary are available; stopping is honoured between chunks, not mid-call.' },
  // Delivered: GET .../summary/export?format=pdf|docx. A plain GET returning
  // bytes rather than an export job — every summary is small by contract, so
  // the render finishes inside the request and there is nothing to poll.
  'BE-RAG-012': { id: 'BE-RAG-012', status: 'available', descriptionAr: 'تصدير PDF وDOCX متاح مباشرة بلا مهمة؛ العربية تُشكَّل صحيحًا في الملفين.', descriptionEn: 'PDF and DOCX export is available directly with no job; Arabic shapes correctly in both.' },
};
