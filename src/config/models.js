// Shared catalogue of available AI models.
// Consumed by the Dashboard (new-agent form) and Settings (default model).
export const MODELS = [
  { value: 'gemma4:e4b',  label: 'Gemma4 E4B',   descAr: 'سريع وخفيف — مناسب للمهام اليومية', descEn: 'Fast & lightweight — great for everyday tasks' },
  { value: 'qwen3.5:9b',  label: 'Qwen3.5 9B',   descAr: 'متوازن — جودة أعلى وفهم أعمق',       descEn: 'Balanced — higher quality & reasoning' },
  { value: 'llama3.2:3b', label: 'Llama 3.2 3B', descAr: 'مدمج وسريع الاستجابة',               descEn: 'Compact & responsive' },
  { value: 'mistral',     label: 'Mistral',      descAr: 'قوي في اللغات المتعددة',            descEn: 'Strong multilingual performance' },
  { value: 'ilmu-trial',  label: 'Ilmu (YTL AI)', descAr: 'نموذج Ilmu من YTL AI Labs — عبر API', descEn: 'Ilmu model by YTL AI Labs — via cloud API' },
];

export const DEFAULT_MODEL = 'qwen3.5:9b';

// Accent colour per model — used for the agent card's top bar, avatar tint
// and hover glow on the Dashboard. Falls back to the primary blue.
const MODEL_ACCENTS = {
  'gemma4:e4b':  '#8b5cf6', // purple
  'qwen3.5:9b':  '#3b82f6', // blue
  'llama3.2:3b': '#10b981', // teal
  'mistral':     '#f59e0b', // amber
  'ilmu-trial':  '#22c55e', // green
};

export function modelAccent(modelName) {
  return MODEL_ACCENTS[modelName] || '#3b82f6';
}
