import { useSyncExternalStore } from 'react';

let message = '';
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(text: string) {
  message = text;
  listeners.forEach((listener) => listener());
}

export function toast(text: string) {
  clearTimeout(timer);
  set(text);
  timer = setTimeout(() => set(''), Math.max(2200, text.length * 60));
}

export const useToast = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => message,
  );

export async function copyText(text: string, done = 'Copiado') {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    toast('Não deu para copiar. Segure o texto e copie manualmente.');
  }
}
