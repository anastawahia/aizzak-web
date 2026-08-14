import { useEffect, useState } from 'react';
import { Cpu, TriangleAlert } from 'lucide-react';
import { useSettings } from '../../../contexts/SettingsContext';
import { listRagModels, ragModelFor } from '../api';

/**
 * BE-RAG-002. Names the model that will actually answer, read from the
 * backend's configured routing table.
 *
 * Deliberately NOT a picker: the server chooses the provider/model from
 * configuration, so a dropdown here would offer choices the backend would
 * ignore. Choosing per conversation is BE-RAG-003 and needs a route to pin
 * against — it is a separate contract, not a rendering decision.
 *
 * Renders nothing while loading and nothing on failure: this is a caption on
 * a form, and a broken caption must not become an error the user has to clear
 * before creating a conversation.
 */
export default function RagModelNotice() {
  const { t } = useSettings();
  const [model, setModel] = useState(null);

  useEffect(() => {
    let cancelled = false;
    listRagModels()
      .then((models) => { if (!cancelled) setModel(ragModelFor(models)); })
      .catch(() => { if (!cancelled) setModel(null); });
    return () => { cancelled = true; };
  }, []);

  if (!model) return null;

  return (
    <span
      className={`rag-model-notice${model.available ? '' : ' unavailable'}`}
      title={`${model.capability} → ${model.provider}`}
    >
      {model.available ? <Cpu size={13} /> : <TriangleAlert size={13} />}
      <span>{t('النموذج', 'Model')}:</span>
      <code>{model.model}</code>
      <span className="rag-model-notice-provider">{model.provider}</span>
      {/* `available: false` means the route exists but no credential resolves
          for THIS user — a fixable state, so it is worth saying out loud
          rather than hiding the whole line. */}
      {!model.available && (
        <span>{t('— لا يوجد مفتاح صالح لهذا المزوّد', '— no valid key for this provider')}</span>
      )}
    </span>
  );
}
