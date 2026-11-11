import React from 'react';
import { Badge, Card, Form } from 'react-bootstrap';
import DiffView from './DiffView';
import { OUTCOME_LABELS, formatDate, formatSeconds } from '../utils/format';

const DECISION = {
  accepted: { bg: 'success', label: 'AI accepted' },
  rejected: { bg: 'danger', label: 'AI sent back' },
};

/** Centre pane: every submitted version, with the AI's decision and feedback between them. */
export default function TimelinePane({ unit }) {
  const r = unit.record || {};
  const history = Array.isArray(r.history) ? r.history : [];
  const [showDiff, setShowDiff] = React.useState(true);
  const focusRef = React.useRef(null);

  React.useEffect(() => {
    focusRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [unit.id]);

  // The answer before each step, to diff against.
  let previous = null;
  const steps = history.map((step, index) => {
    const before = previous;
    if (step.answer_changed) previous = step;
    return { step, index, before };
  });

  return (
    <Card className="h-100 pane">
      <Card.Header className="d-flex align-items-center gap-2 flex-wrap">
        <span className="fw-semibold">History</span>
        <span className="small text-muted">
          {history.length} step{history.length === 1 ? '' : 's'} · {OUTCOME_LABELS[r.outcome] || r.outcome || ''}
        </span>
        <Form.Check
          className="ms-auto small"
          type="switch"
          id="show-diff"
          label="Show changes"
          checked={showDiff}
          onChange={(e) => setShowDiff(e.target.checked)}
        />
      </Card.Header>
      <Card.Body className="pane-scroll">
        {steps.map(({ step, index, before }) => {
          const focused = unit.focusStep === index + 1;
          const decision = DECISION[step.ai_decision];
          const diffable = showDiff && step.answer_changed && before;
          return (
            <div key={index} ref={focused ? focusRef : null} className={`timeline-step ${focused ? 'focused' : ''}`}>
              <div className="d-flex flex-wrap align-items-center gap-2 small text-muted mb-1">
                <span className="fw-semibold text-body">Step {index + 1}</span>
                {step.version ? <span>version {step.version}</span> : null}
                {step.submitted_by ? <span>by {step.submitted_by}</span> : null}
                {step.seconds_since_previous != null ? <span>+{formatSeconds(step.seconds_since_previous)}</span> : null}
                <span>{formatDate(step.at)}</span>
                {focused ? <Badge bg="warning" text="dark">Coding this step</Badge> : null}
              </div>

              {!step.answer_changed && index > 0 ? (
                <div className="small fst-italic text-muted mb-1">Resubmitted without changing the answer</div>
              ) : null}

              {step.answer_text != null && step.answer_text !== '' ? (
                diffable ? <DiffView before={before.answer_text} after={step.answer_text} />
                  : <div className="answer-text">{step.answer_text}</div>
              ) : null}
              {step.answer_code ? (
                diffable ? <DiffView code before={before.answer_code} after={step.answer_code} />
                  : <pre className="code-block"><code>{step.answer_code}</code></pre>
              ) : null}
              {step.program_output ? (
                <>
                  <div className="small text-muted">Output</div>
                  <pre className="code-block output"><code>{step.program_output}</code></pre>
                </>
              ) : null}

              {decision ? (
                <div className={`decision decision-${step.ai_decision}`}>
                  <Badge bg={decision.bg}>{decision.label}</Badge>
                  {step.ai_feedback ? <div className="feedback mt-1">{step.ai_feedback}</div> : null}
                </div>
              ) : null}
            </div>
          );
        })}
        {!steps.length ? <div className="text-muted">No history in this record.</div> : null}
      </Card.Body>
    </Card>
  );
}
