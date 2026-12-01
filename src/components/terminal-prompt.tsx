import { useEffect, useRef, useState } from 'react';

export const TYPE_MS = 22;

function Prompt({ path, children }: { path: string; children: React.ReactNode }) {
  return <><span className="crt-user">pato@portfolio</span>:<span className="crt-path">{path}</span>$ {children}</>;
}

/** Shell prompt above a section heading; mountCrtScroll types its command on scroll. */
export function SectionPrompt({ command, last }: { command: string; last?: boolean }) {
  return (
    <p className="crt-cmd" data-command={command} data-last={last || undefined} aria-hidden="true">
      <Prompt path="~"><span className="crt-typed" /><span className="crt-caret" /></Prompt>
    </p>
  );
}

/** Re-types `command` whenever it changes (not on first render), then shows `result`. */
export function TypedCommand({ command, result }: { command: string; result?: string }) {
  const [typed, setTyped] = useState(command);
  const first = useRef(true);

  useEffect(() => {
    if (first.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      first.current = false;
      setTyped(command);
      return;
    }
    let length = 0;
    setTyped('');
    const timer = window.setInterval(() => {
      length += 1;
      setTyped(command.slice(0, length));
      if (length >= command.length) window.clearInterval(timer);
    }, TYPE_MS);
    return () => window.clearInterval(timer);
  }, [command]);

  return (
    <p className="grep-line" aria-hidden="true">
      <Prompt path="~/projects">
        <span className="crt-typed">{typed}</span>
        {typed === command && result && <span className="crt-result"># {result}</span>}
        <span className="crt-caret" />
      </Prompt>
    </p>
  );
}
