// Renders a part's problem statement, formulae, task and hints from a plain
// data definition (title/body/formulae/task/answer/hints/credit — see e.g.
// data/pendulumGuide.js) rather than owning any experiment's actual content
// itself. Deliberately thin: no method beyond what `def` supplies, since
// deciding how to measure and what to tabulate is the skill each experiment
// is teaching, not something this shell should encode. A `task` says what to
// produce, never how; `answer` (on the part, or on a single task item) adds
// a commit-once answer box, and `startOver` a confirmed reset of the whole
// part below that. `equipment`, a sentence, lists what the part puts on
// the bench, under its own heading before the task. `stuckHint` is a single hint under the task, collapsed
// in a native <details> (as GuideQ does) so reading it is a deliberate act
// — see docs/conventions.md on the three tiers. A task item's `answer` may be one
// spec or an array (B3's α and β). `footer` closes the pane at body-text
// size (the guide links). A formula's `expr`, a task item's `text` and the
// `stuckHint` may be strings or JSX (the pendulum's are server-rendered
// KaTeX); they're rendered as children either way. The `answer` and
// `onStartOver` props come from
// ExperimentWorkspace, which owns the part's state. CSS classes keep the
// "pendulum-" prefix — see the matching note on DataTable.
//
// Two optional pieces shape the top of the pane: `experiment` is the main
// experiment title (Pendulum, Microwave Optics, ...), rendered prominently
// and the same across every part; `title` is the part's own focus, a smaller
// line beneath it. The introduction is the part's `body`, plus an optional
// `context` block (a paragraph, and optionally one external link) for
// background that sits above it under the INTRODUCTION heading.
import AnswerBox from './AnswerBox';
import StartOver from './StartOver';
import { answerFor } from '@/lib/experiment/useCommittedAnswer';

function TaskList({ items, stored, commit }) {
  return (
    <ol className="pendulum-task">
      {items.map((t) => (
        <li key={t.id}>
          <span>{t.id}</span>
          <div>
            <p>{t.text}</p>
            {t.items && t.items.length > 0 && <TaskList items={t.items} stored={stored} commit={commit} />}
            {t.answer &&
              [].concat(t.answer).map((spec) => (
                <AnswerBox
                  key={spec.symbol}
                  spec={spec}
                  answer={answerFor(stored, spec.symbol)}
                  commit={(record) => commit(spec.symbol, record)}
                />
              ))}
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function ExperimentGuide({ def, answer, onStartOver }) {
  if (!def) return null;
  const hasFormulae = def.formulae && def.formulae.length > 0;
  const hasTask = def.task && def.task.length > 0;
  const hasHints = def.hints && def.hints.length > 0;
  const hasIntroduction = def.context || def.body;
  const stored = answer.answer;
  const commit = answer.commit;

  return (
    <div className="pendulum-guide">
      {def.tag && <span className="tag">{def.tag}</span>}
      <h3>{def.experiment ?? def.title}</h3>
      {def.experiment && def.title && def.title !== def.experiment && (
        <p className="guide-part-title">{def.title}</p>
      )}
      {hasIntroduction && (
        <>
          <h4>INTRODUCTION</h4>
          {def.context && (
            <div className="guide-context">
              {def.context.body}
              {def.context.link && (
                <p className="guide-context-link">
                  <a href={def.context.link.href} target="_blank" rel="noreferrer">
                    {def.context.link.label}
                  </a>
                </p>
              )}
            </div>
          )}
          {def.body}
        </>
      )}
      {def.credit && <p className="pendulum-guide-credit">{def.credit}</p>}

      {hasFormulae && (
        <>
          <h4>Formulae</h4>
          <ul className="pendulum-formulae">
            {def.formulae.map((f, i) => (
              <li key={i}>
                <span>{f.expr}</span>
                <small>{f.note}</small>
              </li>
            ))}
          </ul>
        </>
      )}

      {def.equipment && (
        <>
          <h4>Equipment</h4>
          <p className="pendulum-equipment">{def.equipment}</p>
        </>
      )}

      {hasTask && (
        <>
          <h4>Task</h4>
          <TaskList items={def.task} stored={stored} commit={commit} />
        </>
      )}
      {def.stuckHint && (
        <details className="pendulum-stuck">
          <summary>Stuck? Show a hint</summary>
          <p>{def.stuckHint}</p>
        </details>
      )}
      {def.answer && (
        <AnswerBox
          spec={def.answer}
          answer={answerFor(stored, def.answer.symbol)}
          commit={(record) => commit(def.answer.symbol, record)}
        />
      )}
      {def.startOver && <StartOver {...def.startOver} onConfirm={onStartOver} />}

      {hasHints && (
        <>
          <h4>Before you start, consider</h4>
          <ul className="pendulum-hints">
            {def.hints.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ul>
        </>
      )}

      {def.footer && <div className="pendulum-guide-footer">{def.footer}</div>}
    </div>
  );
}
