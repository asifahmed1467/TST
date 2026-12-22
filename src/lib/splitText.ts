// Small split-text utilities (no paid GSAP plugins).

/** Back-compat simple split into strings. */
export function splitText(text: string, by: 'chars' | 'words' = 'chars'): string[] {
  return by === 'words' ? text.split(/\s+/).filter(Boolean) : Array.from(text);
}

export interface SplitWord {
  word: string;
  chars: string[];
}

/** word -> chars tree so renderers can wrap words (no mid-word breaks) around chars. */
export function splitTree(text: string): SplitWord[] {
  return splitText(text, 'words').map((word) => ({ word, chars: Array.from(word) }));
}

export interface SplitResult {
  words: HTMLElement[];
  chars: HTMLElement[];
  revert: () => void;
}

/**
 * Imperatively split an element's text into word / char spans (for timelines such as the
 * manifesto word-by-word light-up). Original text is kept in aria-label; spans are
 * aria-hidden. Call `revert()` to restore.
 */
export function splitElement(el: HTMLElement, by: 'chars' | 'words' = 'words'): SplitResult {
  const original = el.innerHTML;
  const text = el.textContent ?? '';
  const prevLabel = el.getAttribute('aria-label');
  el.setAttribute('aria-label', text);
  el.textContent = '';
  const words: HTMLElement[] = [];
  const chars: HTMLElement[] = [];
  splitTree(text).forEach((w, i, arr) => {
    const ws = document.createElement('span');
    ws.setAttribute('aria-hidden', 'true');
    ws.style.display = 'inline-block';
    ws.style.whiteSpace = 'nowrap';
    ws.dataset.word = String(i);
    if (by === 'chars') {
      w.chars.forEach((ch) => {
        const cs = document.createElement('span');
        cs.style.display = 'inline-block';
        cs.textContent = ch;
        ws.appendChild(cs);
        chars.push(cs);
      });
    } else ws.textContent = w.word;
    el.appendChild(ws);
    words.push(ws);
    if (i < arr.length - 1) el.appendChild(document.createTextNode(' '));
  });
  return {
    words,
    chars,
    revert() {
      el.innerHTML = original;
      if (prevLabel === null) el.removeAttribute('aria-label');
      else el.setAttribute('aria-label', prevLabel);
    },
  };
}
