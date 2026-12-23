// Owner: Member 5 — Screen 5: Ask SpendSense (AI chat)
import { useEffect, useRef, useState } from 'react';
import ChatMessage from '../components/ChatMessage.jsx';
import { ask } from '../api/askApi.js';
import './Ask.css';

const EXAMPLES = [
  'Which department spent the most on meals in October?',
  'Who are the top 3 spenders in Engineering?',
  'How much did we spend on hotels each month?',
  'How many flagged claims are still pending?',
  'What is our total spend in November?',
  'How much did Sales spend in each category?',
];

const STORAGE_KEY = 'spendsense-chat';

export default function Ask() {
  // chat history is kept in the browser so it survives a refresh
  const [messages, setMessages] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; } catch { return []; }
  });
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30)));
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function send(question) {
    const q = question.trim();
    if (!q || loading) return;
    setInput('');
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setLoading(true);
    try {
      const r = await ask(q);
      setMessages((m) => [...m, { role: 'ai', text: r.answer, plan: r.plan, result: r.result, warning: r.warning }]);
    } catch (e) {
      // LLM timeout / rate limit / bad output arrive here as a readable message
      setMessages((m) => [...m, { role: 'ai', text: e.message, error: true }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="ask">
      <div className="page-head">
        <div>
          <h1>Ask SpendSense</h1>
          <p className="muted">
            Ask about spending in plain English. SpendSense calculates the numbers with the same code as the dashboard; the AI only picks the calculation and explains the result.
          </p>
        </div>
        {messages.length > 0 && (
          <button className="btn btn-ghost" onClick={() => setMessages([])}>Clear chat</button>
        )}
      </div>

      <div className="chat card">
        {messages.length === 0 && (
          <div className="examples">
            <p className="muted">Try one of these:</p>
            {EXAMPLES.map((e) => (
              <button key={e} className="chip" onClick={() => send(e)}>{e}</button>
            ))}
          </div>
        )}
        {messages.map((m, i) => <ChatMessage key={i} msg={m} />)}
        {loading && <div className="bubble bubble-ai typing">Thinking…</div>}
        <div ref={endRef} />
      </div>

      <form className="chat-input" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="e.g. Which department spent the most on meals in October?"
          maxLength={500}
          disabled={loading}
        />
        <button className="btn btn-primary" disabled={loading || !input.trim()}>Ask</button>
      </form>
    </section>
  );
}
