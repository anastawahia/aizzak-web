import { useEffect, useState } from 'react';
import { Cpu } from 'lucide-react';
import { useSettings } from '../../../contexts/SettingsContext';
import { listRagModels, pinRagConversationModel } from '../api';

/**
 * BE-RAG-003. Pins which CONFIGURED route answers the open thread.
 *
 * The options are the operator's routing table, not free-text model names:
 * `D-16` keeps the provider/model pair in server configuration, so what a user
 * chooses is a route, and choosing one moves provider and model together.
 * The empty value unpins and returns the thread to its agent's own route.
 *
 * Routes with no resolvable key stay SELECTABLE and are labelled instead of
 * hidden — the backend accepts them for the same reason: availability is a
 * property of the caller and the moment, so a user may pin now and add the key
 * afterwards. Hiding them would make that impossible and look like the route
 * does not exist.
 */
export default function RagModelPicker({ conversation, onChanged }) {
  const { t } = useSettings();
  const [models, setModels] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    listRagModels()
      .then((entries) => { if (!cancelled) setModels(entries); })
      .catch(() => { if (!cancelled) setModels([]); });
    return () => { cancelled = true; };
  }, []);

  if (!conversation || models.length === 0) return null;

  const change = async (event) => {
    // The empty option is the UNPIN, so it must reach the API as null rather
    // than as an empty string the backend would reject as a blank route.
    const route = event.target.value || null;
    setSaving(true);
    setError('');
    try {
      const updated = await pinRagConversationModel(conversation.id, route);
      onChanged?.(updated);
    } catch (err) {
      setError(err?.response?.data?.detail || err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rag-model-picker">
      <label className="input-label rag-label-sm" htmlFor="rag-model-route">
        <Cpu size={13} /> {t('نموذج هذه المحادثة', "This conversation's model")}
      </label>
      <select
        id="rag-model-route"
        className="input-field rag-model-select"
        value={conversation.model_route || ''}
        onChange={change}
        disabled={saving}
      >
        <option value="">{t('افتراضي الوكيل', "The agent's default")}</option>
        {models.map((entry) => (
          <option key={entry.capability} value={entry.capability}>
            {entry.model} · {entry.provider}
            {entry.available ? '' : t(' (بلا مفتاح)', ' (no key)')}
          </option>
        ))}
      </select>
      {error && <p className="rag-inline-error">{error}</p>}
    </div>
  );
}
