import { CHECKBOX_GROUPS, LISTENING_OPTIONS, AI_ENGINE_OPTIONS, type SectionProps } from './fields';

export default function ListeningSection({ value, set, toggle }: Pick<SectionProps, 'value' | 'set' | 'toggle'>) {
  return (
    <section className="intake-section">
      <h3 className="intake-section-title">3 · Real-Time Web &amp; Social Listening Streams</h3>
      {CHECKBOX_GROUPS.map((g) => (
        <div key={g.key} className="checkbox-group">
          <div className="checkbox-title">{g.title}</div>
          <div className="checkbox-list">
            {g.options.map((o) => (
              <label key={o.v} className="checkbox-item">
                <input type="checkbox" checked={value[g.key].includes(o.v)} onChange={() => toggle(g.key, o.v)} />
                <span>{o.l}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
      <div className="checkbox-group">
        <div className="checkbox-title">Transcript-first listening streams (Whisper-vector monitor inputs)</div>
        <div className="checkbox-list">
          {LISTENING_OPTIONS.map((o) => (
            <label key={o.v} className="checkbox-item">
              <input type="checkbox" checked={value.listeningStreams.includes(o.v)} onChange={() => {
                const arr = value.listeningStreams;
                set('listeningStreams', arr.includes(o.v) ? arr.filter((x) => x !== o.v) : [...arr, o.v]);
              }} />
              <span>{o.l}</span>
            </label>
          ))}
        </div>
      </div>
      <div className="checkbox-group">
        <div className="checkbox-title">AI search engines to monitor (RAG pipeline on engine outputs)</div>
        <div className="checkbox-list">
          {AI_ENGINE_OPTIONS.map((o) => (
            <label key={o.v} className="checkbox-item">
              <input type="checkbox" checked={value.aiEngines.includes(o.v)} onChange={() => {
                const arr = value.aiEngines;
                set('aiEngines', arr.includes(o.v) ? arr.filter((x) => x !== o.v) : [...arr, o.v]);
              }} />
              <span>{o.l}</span>
            </label>
          ))}
        </div>
      </div>
    </section>
  );
}
