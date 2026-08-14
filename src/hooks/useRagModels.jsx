import { useState, useEffect, useMemo } from 'react';
import { Cpu } from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';
import { listModels } from '../api';
import { MODELS, DEFAULT_MODEL, modelAccent } from '../config/models';

// M11: the picker now shows exactly what the backend deems USABLE for this user —
// local Ollama (allow-listed) + any cloud provider the user/admin has a key for. The
// old logic (Ollama tags + a hardcoded `ilmu-trial`) is gone; cloud models appear only
// when a key is present AND the model is allow-listed, enforced server-side (GET /models).
// `config/models.js` is kept only for nicer labels/descriptions/accent colours.
export function useRagModels() {
  const { t } = useSettings();
  const [usable, setUsable] = useState(null);   // UsableModel[] from GET /models, or null

  useEffect(() => {
    listModels()
      .then((models) => setUsable(models))
      .catch(() => setUsable(null));
  }, []);

  const modelValues = useMemo(() => {
    if (usable && usable.length) return usable.map((m) => m.name);
    // Fallback only if the backend is unreachable: the static local catalogue.
    return MODELS.map((m) => m.value);
  }, [usable]);

  const modelOptions = useMemo(() => {
    const meta = Object.fromEntries(MODELS.map((m) => [m.value, m]));
    const byName = Object.fromEntries((usable || []).map((m) => [m.name, m]));
    return modelValues.map((value) => {
      const m = meta[value];
      const u = byName[value];
      return {
        value,
        // Prefer the curated label; else the backend name. Cloud models with no curated
        // entry fall back to their raw name + provider label as the description.
        label: m?.label || value,
        desc: m ? t(m.descAr, m.descEn) : (u ? u.provider_label : undefined),
        icon: <Cpu size={18} color={modelAccent(value)} />,
      };
    });
  }, [modelValues, usable, t]);

  return { availableModels: usable, modelValues, modelOptions };
}

export { DEFAULT_MODEL };
