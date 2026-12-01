import React from 'react';
import { Alert, Badge, Button, ButtonGroup, Card, Collapse, Container, Form, Spinner } from 'react-bootstrap';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getUnit } from '../api/units';
import { getVersion } from '../api/codebooks';
import { getAiStatus, getMyCoding, saveMyCoding, suggestCoding } from '../api/codings';
import MarkupView from '../components/MarkupView';
import AnswerView from '../components/AnswerView';
import DiffView from '../components/DiffView';
import CodeForm from '../components/CodeForm';
import HotkeyBar from '../components/HotkeyBar';
import ErrorAlert from '../components/ErrorAlert';
import { OUTCOME_LABELS, formatDate, formatSeconds } from '../utils/format';

const STEPS_KEY = '_steps';
const DECISION = {
  accepted: { bg: 'success', label: 'AI accepted' },
  rejected: { bg: 'danger', label: 'AI sent back' },
};

const isTyping = (el) => el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && el.type === 'text') || el.isContentEditable);
const isEmpty = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);
const prefixOf = (step) => (step ? `s${step}-` : 'q-');
const sameTarget = (a, b) => !!a && !!b && a.step === b.step && a.key === b.key;

/** Group members as letters, with roles when the export has them. */
function Roster({ roster }) {
  if (!roster.length) return null;
  return (
    <Card className="mb-3">
      <Card.Body className="py-2 d-flex flex-wrap gap-3 align-items-center">
        <span className="small text-muted">Group</span>
        {roster.map((m) => (
          <span key={m.studentId} className="roster-member">
            <span className="student-letter">{m.letter}</span>
            <code className="small">{m.studentId}</code>
            {m.roleLabel ? <Badge bg="light" text="dark">{m.roleLabel}</Badge> : null}
            <span className="small text-muted">{m.submits} submit{m.submits === 1 ? '' : 's'}</span>
          </span>
        ))}
      </Card.Body>
    </Card>
  );
}

/** The question as students saw it; the answer key, group text, and activity are folded away. */
function QuestionCard({ unit, context }) {
  const r = unit.record || {};
  const [showKey, setShowKey] = React.useState(false);
  const [showGroup, setShowGroup] = React.useState(false);
  const [showActivity, setShowActivity] = React.useState(false);
  return (
    <Card className="mb-3">
      <Card.Header className="d-flex flex-wrap align-items-center gap-2">
        <span className="fw-semibold">Question {unit.questionId}</span>
        {r.question_type && r.question_type !== 'unknown' ? <Badge bg="secondary">{r.question_type}</Badge> : null}
        <span className="small text-muted">{unit.activityTitle}</span>
        <Form.Check className="ms-auto small" type="switch" id="show-key" label="Show answer key"
          checked={showKey} onChange={(e) => setShowKey(e.target.checked)} />
      </Card.Header>
      <Card.Body>
        <MarkupView source={r.question_markup} showKey={showKey} />
        <div className="d-flex flex-wrap gap-3 mt-2">
          {r.question_group_context ? (
            <Button variant="link" size="sm" className="p-0" onClick={() => setShowGroup((v) => !v)}>
              {showGroup ? 'Hide' : 'Show'} the text before this question
            </Button>
          ) : null}
          {context?.markup ? (
            <Button variant="link" size="sm" className="p-0" onClick={() => setShowActivity((v) => !v)}>
              {showActivity ? 'Hide' : 'Show'} the whole activity
            </Button>
          ) : null}
        </div>
        <Collapse in={showGroup}>
          <div><div className="context-box mt-2"><MarkupView source={r.question_group_context} /></div></div>
        </Collapse>
        <Collapse in={showActivity}>
          <div><div className="context-box mt-2"><MarkupView source={context?.markup} showKey={showKey} /></div></div>
        </Collapse>
      </Card.Body>
    </Card>
  );
}

function Feedback({ step }) {
  const decision = DECISION[step.ai_decision];
  if (!decision) return null;
  return (
    <div className={`decision decision-${step.ai_decision}`}>
      <Badge bg={decision.bg}>{decision.label}</Badge>
      {step.ai_feedback ? <div className="feedback mt-1">{step.ai_feedback}</div> : null}
    </div>
  );
}

function StudentTag({ member, fallback }) {
  if (!member) return <span className="small text-muted">{fallback || 'unknown'}</span>;
  return (
    <span className="d-inline-flex align-items-center gap-1">
      <span className="student-letter">{member.letter}</span>
      {member.roleLabel ? <span className="small text-muted">{member.roleLabel}</span> : null}
    </span>
  );
}

export default function CodingPage() {
  const { unitId } = useParams();
  const [params] = useSearchParams();
  const versionId = Number(params.get('version')) || 0;
  const navigate = useNavigate();

  const [data, setData] = React.useState(null); // { unit, context, navigation }
  const [version, setVersion] = React.useState(null); // { version, codes }
  const [values, setValues] = React.useState({});
  const [memo, setMemo] = React.useState('');
  const [flagged, setFlagged] = React.useState(false);
  const [savedAt, setSavedAt] = React.useState(null);
  const [dirty, setDirty] = React.useState(false);
  const [active, setActive] = React.useState(null); // { step, key } picked by the coder
  const [showDiff, setShowDiff] = React.useState(true);
  const [error, setError] = React.useState(null);
  const [saving, setSaving] = React.useState(false);
  const [ai, setAi] = React.useState({ enabled: false }); // can this server ask the AI?
  const [suggestion, setSuggestion] = React.useState(null); // { values, reasons, model, at }
  const [newSuggestion, setNewSuggestion] = React.useState(false); // fetched since the last save
  const [asking, setAsking] = React.useState(false);

  React.useEffect(() => { getAiStatus().then(setAi).catch(() => setAi({ enabled: false })); }, []);

  React.useEffect(() => {
    if (!versionId) return;
    getVersion(versionId).then(setVersion).catch(setError);
  }, [versionId]);

  React.useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    Promise.all([getUnit(unitId, versionId), versionId ? getMyCoding(unitId, versionId) : Promise.resolve({ coding: null })])
      .then(([unitData, codingData]) => {
        if (cancelled) return;
        setData(unitData);
        const c = codingData.coding;
        setValues(c?.values || {});
        setMemo(c?.memo || '');
        setFlagged(!!c?.flagged);
        setSavedAt(c?.updatedAt || null);
        setSuggestion(c?.aiSuggestion || null);
        setNewSuggestion(false);
        setDirty(false);
        setActive(null);
        window.scrollTo(0, 0);
      })
      .catch((err) => !cancelled && setError(err));
    return () => { cancelled = true; };
  }, [unitId, versionId]);

  const codes = React.useMemo(() => version?.codes || [], [version]);
  const stepCodes = React.useMemo(() => codes.filter((c) => c.scope === 'step'), [codes]);
  const questionCodes = React.useMemo(() => codes.filter((c) => c.scope !== 'step'), [codes]);
  const codableSteps = React.useMemo(() => (stepCodes.length ? data?.unit?.codableSteps || [] : []), [stepCodes, data]);

  const valueAt = (t) => (t.step ? values[STEPS_KEY]?.[t.step]?.[t.key] : values[t.key]);

  // Every code that number keys can answer, in page order.
  const targets = React.useMemo(() => {
    const choice = (c) => c.type !== 'text';
    return [
      ...codableSteps.flatMap((step) => stepCodes.filter(choice).map((c) => ({ step, key: c.key }))),
      ...questionCodes.filter(choice).map((c) => ({ step: null, key: c.key })),
    ];
  }, [codableSteps, stepCodes, questionCodes]);
  const effectiveActive = active ?? targets.find((t) => isEmpty(valueAt(t))) ?? targets[0] ?? null;
  const activeId = effectiveActive ? `${prefixOf(effectiveActive.step)}${effectiveActive.key}` : null;

  React.useEffect(() => {
    if (!activeId || !active) return; // scroll only when the coder moves the highlight
    document.querySelector(`[data-code-target="${activeId}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [activeId, active]);

  const update = (next) => { setValues(next); setDirty(true); };
  const setStepValues = (step, next) => update({ ...values, [STEPS_KEY]: { ...(values[STEPS_KEY] || {}), [step]: next } });
  const setQuestionValues = (next) => update({ ...next, ...(values[STEPS_KEY] ? { [STEPS_KEY]: values[STEPS_KEY] } : {}) });

  const go = React.useCallback((id) => {
    if (!id) return;
    if (dirty && !window.confirm('Leave this question without saving your changes?')) return;
    navigate(`/units/${id}?version=${versionId}`);
  }, [dirty, navigate, versionId]);

  const save = React.useCallback(async ({ advance = false } = {}) => {
    setSaving(true);
    setError(null);
    try {
      await saveMyCoding(unitId, { versionId, values, memo, flagged, ...(newSuggestion ? { aiSuggestion: suggestion } : {}) });
      setNewSuggestion(false);
      setDirty(false);
      setSavedAt(new Date().toISOString());
      if (advance) {
        const next = data?.navigation?.nextUncodedId;
        if (next) navigate(`/units/${next}?version=${versionId}`);
        else navigate(`/datasets/${data.unit.datasetId}?version=${versionId}`);
      }
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }, [unitId, versionId, values, memo, flagged, data, navigate, newSuggestion, suggestion]);

  // Fills the form with the AI's codes; the coder reviews, changes any, and saves.
  const askAi = async () => {
    const hasCodes = Object.keys(values).some((k) => k !== STEPS_KEY) || Object.keys(values[STEPS_KEY] || {}).length > 0;
    if (hasCodes && !window.confirm("Replace the codes on this question with the AI's suggestion? You can change any of them before saving.")) return;
    setAsking(true);
    setError(null);
    try {
      const { suggestion: s } = await suggestCoding(unitId, versionId);
      setSuggestion(s);
      setNewSuggestion(true);
      update(s.values);
      setActive(null);
    } catch (err) {
      setError(err);
    } finally {
      setAsking(false);
    }
  };

  // Keyboard shortcuts (re-registered each render so they see current values).
  React.useEffect(() => {
    function onKey(e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); save({ advance: true }); return; }
      if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); go(data?.navigation?.nextId); return; }
      if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); go(data?.navigation?.previousId); return; }
      if (e.altKey && (e.key === 'f' || e.key === 'ƒ')) { e.preventDefault(); setFlagged((f) => !f); setDirty(true); return; }
      if (isTyping(document.activeElement) || e.ctrlKey || e.metaKey || e.altKey || !effectiveActive) return;
      const n = Number(e.key);
      const code = codes.find((c) => c.key === effectiveActive.key);
      if (!code || !Number.isInteger(n) || n < 1 || n > 9) return;
      const options = code.type === 'boolean' ? [{ value: true }, { value: false }] : code.options || [];
      const option = options[n - 1];
      if (!option) return;
      e.preventDefault();
      let nextValue = option.value;
      if (code.type === 'multi') {
        const list = Array.isArray(valueAt(effectiveActive)) ? valueAt(effectiveActive) : [];
        nextValue = list.includes(option.value) ? list.filter((v) => v !== option.value) : [...list, option.value];
      }
      if (effectiveActive.step) {
        setStepValues(effectiveActive.step, { ...(values[STEPS_KEY]?.[effectiveActive.step] || {}), [code.key]: nextValue });
      } else {
        setQuestionValues({ ...values, [code.key]: nextValue });
      }
      // After a single choice, move the highlight to the next code with no value yet.
      if (code.type !== 'multi') {
        const rest = targets.slice(targets.findIndex((t) => sameTarget(t, effectiveActive)) + 1);
        setActive(rest.find((t) => isEmpty(valueAt(t))) || rest[0] || effectiveActive);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!versionId) {
    return <Container><Alert variant="warning">Choose a codebook version from the dataset page before coding.</Alert></Container>;
  }
  if (!data || !version) {
    return <Container className="py-5 text-center">{error ? <ErrorAlert error={error} /> : <Spinner animation="border" />}</Container>;
  }

  const { unit, context, navigation } = data;
  const r = unit.record || {};
  const history = Array.isArray(r.history) ? r.history : [];
  const roster = unit.roster || [];
  const byStudent = new Map(roster.map((m) => [m.studentId, m]));
  const codable = new Set(codableSteps);
  const changedCount = history.filter((s) => s.answer_changed !== false).length;

  let previous = null; // the last changed answer, to show what each revision changed
  const items = history.map((step, index) => {
    const before = previous;
    if (step.answer_changed !== false) previous = step;
    return { step, n: index + 1, before };
  });

  return (
    <Container className="coding-page py-2">
      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
        <Link to={`/datasets/${unit.datasetId}?version=${versionId}`} className="small">← {unit.datasetName}</Link>
        <span className="small text-muted">
          Unit {unit.sequence} of {navigation.total} · {unit.groupRef}
          {' · '}{version.version.codebookName} v{version.version.versionNumber}
        </span>
        <ButtonGroup size="sm" className="ms-auto">
          <Button variant="outline-secondary" disabled={!navigation.previousId} onClick={() => go(navigation.previousId)}>← Previous</Button>
          <Button variant="outline-secondary" disabled={!navigation.nextId} onClick={() => go(navigation.nextId)}>Next →</Button>
        </ButtonGroup>
      </div>
      <ErrorAlert error={error} onClose={() => setError(null)} />

      <Roster roster={roster} />
      <QuestionCard unit={unit} context={context} />

      {ai.enabled ? (
        <div className="ai-bar">
          <Button variant="outline-primary" size="sm" onClick={askAi} disabled={asking || saving}>
            {asking ? <><Spinner animation="border" size="sm" className="me-1" />Asking the AI…</> : suggestion ? 'Ask the AI again' : 'Suggest codes with AI'}
          </Button>
          <span className="small text-muted">
            {asking ? 'This can take up to a minute.'
              : suggestion ? (newSuggestion ? 'The AI filled in the codes below. Check each one, change any you disagree with, then save.' : 'You started from an AI suggestion. Codes marked AI are the ones you kept.')
                : 'The AI reads the question and interactions and fills in the codes for you to check.'}
          </span>
        </div>
      ) : null}

      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
        <h2 className="h6 mb-0">Interactions</h2>
        <span className="small text-muted">
          {history.length} submit{history.length === 1 ? '' : 's'} · {changedCount} changed answer{changedCount === 1 ? '' : 's'}
          {r.outcome ? ` · ${OUTCOME_LABELS[r.outcome] || r.outcome}` : ''}
        </span>
        <Form.Check className="ms-auto small" type="switch" id="show-diff" label="Show what changed"
          checked={showDiff} onChange={(e) => setShowDiff(e.target.checked)} />
      </div>

      {items.map(({ step, n, before }) => {
        const who = byStudent.get(String(step.submitted_by || ''));
        if (step.answer_changed === false) {
          return (
            <div key={n} className="resubmit">
              <div className="d-flex flex-wrap align-items-center gap-2 small text-muted mb-1">
                <StudentTag member={who} fallback={step.submitted_by} />
                <span>resubmitted the same answer</span>
                {step.seconds_since_previous != null ? <span>+{formatSeconds(step.seconds_since_previous)}</span> : null}
              </div>
              <Feedback step={step} />
            </div>
          );
        }
        const diffText = showDiff && before && step.answer_text !== before.answer_text;
        const diffCode = showDiff && before && step.answer_code !== before.answer_code;
        return (
          <Card key={n} className="interaction mb-3">
            <Card.Header className="d-flex flex-wrap align-items-center gap-2 py-1">
              <StudentTag member={who} fallback={step.submitted_by} />
              <span className="small fw-semibold">{step.version ? `Version ${step.version}` : `Submit ${n}`}</span>
              <span className="small text-muted">{formatDate(step.at)}</span>
              {step.seconds_since_previous != null ? <span className="small text-muted">+{formatSeconds(step.seconds_since_previous)}</span> : null}
            </Card.Header>
            <Card.Body>
              {step.answer_text != null && step.answer_text !== '' ? (
                <AnswerView text={step.answer_text} before={diffText ? before.answer_text : null} />
              ) : null}
              {step.answer_code ? (
                diffCode ? <DiffView code before={before.answer_code} after={step.answer_code} />
                  : <pre className="code-block"><code>{step.answer_code}</code></pre>
              ) : null}
              {step.program_output ? (
                <>
                  <div className="small text-muted">Output</div>
                  <pre className="code-block output"><code>{step.program_output}</code></pre>
                </>
              ) : null}
              <Feedback step={step} />
              {codable.has(n) ? (
                <div className="step-codes mt-2">
                  <CodeForm
                    inline
                    idPrefix={prefixOf(n)}
                    codes={stepCodes}
                    values={values[STEPS_KEY]?.[n] || {}}
                    onChange={(next) => setStepValues(n, next)}
                    activeKey={effectiveActive?.step === n ? effectiveActive.key : null}
                    onActivate={(key) => setActive({ step: n, key })}
                    suggested={suggestion ? suggestion.values?.[STEPS_KEY]?.[n] || {} : null}
                  />
                  {suggestion?.reasons?.steps?.[n] ? <div className="ai-reason"><strong>AI:</strong> {suggestion.reasons.steps[n]}</div> : null}
                </div>
              ) : null}
            </Card.Body>
          </Card>
        );
      })}
      {!history.length ? <div className="text-muted mb-3">No interactions in this record.</div> : null}

      <Card className="mb-3">
        <Card.Header className="fw-semibold">Whole question</Card.Header>
        <Card.Body>
          {questionCodes.length ? (
            <CodeForm
              inline
              idPrefix={prefixOf(null)}
              codes={questionCodes}
              values={values}
              onChange={setQuestionValues}
              activeKey={effectiveActive && !effectiveActive.step ? effectiveActive.key : null}
              onActivate={(key) => setActive({ step: null, key })}
              suggested={suggestion ? suggestion.values || {} : null}
            />
          ) : null}
          {questionCodes.length && suggestion?.reasons?.question ? <div className="ai-reason"><strong>AI:</strong> {suggestion.reasons.question}</div> : null}
          <Form.Group className="mt-2">
            <Form.Label className="small fw-semibold">Notes</Form.Label>
            <Form.Control as="textarea" rows={2} value={memo} onChange={(e) => { setMemo(e.target.value); setDirty(true); }} />
          </Form.Group>
          <Form.Check className="mt-2" id="flag" label="Flag for discussion" checked={flagged}
            onChange={(e) => { setFlagged(e.target.checked); setDirty(true); }} />
        </Card.Body>
      </Card>

      <div className="save-bar">
        <Button onClick={() => save({ advance: true })} disabled={saving}>Save and next uncoded</Button>
        <Button variant="outline-primary" onClick={() => save()} disabled={saving}>Save</Button>
        <span className="small text-muted">
          {dirty ? 'Unsaved changes' : savedAt ? `Saved ${formatDate(savedAt)}` : 'Not coded yet'}
        </span>
      </div>
      <HotkeyBar />
    </Container>
  );
}
