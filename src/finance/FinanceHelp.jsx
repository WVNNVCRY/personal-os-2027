import React, { createContext, useContext, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import FinanceDialog from '../components/FinanceDialog';
import { financeGuide } from './guide';
import './help.css';
const Help = createContext(null);
export function HelpLink({
  topic = 'start',
  children = 'Как пользоваться этим действием',
}) {
  const open = useContext(Help);
  return open ? (
    <button
      className="text-btn finance-help-link"
      type="button"
      onClick={() => open(topic)}
    >
      <Info size={15} />
      {children}
    </button>
  ) : null;
}
export function HelpButton() {
  const open = useContext(Help);
  return (
    <button
      type="button"
      className="text-btn finance-help-icon"
      aria-label="Как пользоваться финансами"
      title="Как пользоваться финансами"
      onClick={() => open('start')}
    >
      <Info size={21} />
    </button>
  );
}
export default function FinanceHelp({ children }) {
  const [topic, setTopic] = useState(null),
    opener = useRef(null);
  const open = (topic) => {
    opener.current = document.activeElement;
    setTopic(topic);
  };
  const section =
    financeGuide.find(
      (s) => s.id === topic || s.items.some((i) => i.id === topic),
    ) || financeGuide[0];
  return (
    <Help.Provider value={open}>
      {children}
      {topic !== null && (
        <FinanceDialog
          title="Как пользоваться финансами"
          onClose={() => setTopic(null)}
          returnFocus={() =>
            opener.current?.isConnected
              ? opener.current
              : document.querySelector('.finance-help-icon')
          }
          viewKey={section.id}
        >
          <div className="finance-guide">
            <nav aria-label="Оглавление справки">
              {financeGuide.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="text-btn"
                  aria-current={section.id === s.id ? 'page' : undefined}
                  onClick={() => setTopic(s.id)}
                >
                  {s.title}
                </button>
              ))}
            </nav>
            <section aria-label={section.title} key={topic}>
              <h3>{section.title}</h3>
              {section.items.map((item, index) => (
                <details
                  key={item.id}
                  open={
                    topic === item.id || (topic === section.id && index === 0)
                  }
                >
                  <summary>{item.title}</summary>
                  <p>{item.text}</p>
                  {item.example && (
                    <p className="hint-box">
                      <strong>Пример. </strong>
                      {item.example}
                    </p>
                  )}
                </details>
              ))}
            </section>
          </div>
        </FinanceDialog>
      )}
    </Help.Provider>
  );
}
