// Sunucu "açık rıza gerekli" (CONSENT_REQUIRED) dediğinde kök ekrana haber verir;
// kök ekran (app/_layout.tsx) onay ekranını yeniden gösterir. Bağımlılığı yoktur
// (supabase.ts ile döngüsel içe aktarma olmasın diye ayrı dosyada).

type Listener = () => void;
const listeners = new Set<Listener>();

export function onConsentRequired(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function requireConsentAgain(): void {
  for (const listener of listeners) listener();
}
