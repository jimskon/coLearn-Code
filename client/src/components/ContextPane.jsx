import React from 'react';
import { Badge, Button, Card, Collapse } from 'react-bootstrap';
import MarkupView from './MarkupView';

/** Left pane: the question as students saw it, and what came before it. */
export default function ContextPane({ unit, context }) {
  const [showActivity, setShowActivity] = React.useState(false);
  const r = unit.record || {};
  return (
    <Card className="h-100 pane">
      <Card.Header className="d-flex align-items-center gap-2">
        <span className="fw-semibold">Question {unit.questionId}</span>
        {r.question_type && r.question_type !== 'unknown' ? <Badge bg="secondary">{r.question_type}</Badge> : null}
        {r.has_code ? <Badge bg="info">code</Badge> : null}
      </Card.Header>
      <Card.Body className="pane-scroll">
        <div className="small text-muted mb-2">{unit.activityTitle}</div>
        <MarkupView source={r.question_markup} />
        {r.question_group_context ? (
          <>
            <hr />
            <div className="small text-muted mb-1">Before this question in its group</div>
            <MarkupView source={r.question_group_context} />
          </>
        ) : null}
        {context?.markup ? (
          <>
            <hr />
            <Button variant="link" size="sm" className="p-0" onClick={() => setShowActivity((v) => !v)}>
              {showActivity ? 'Hide' : 'Show'} the whole activity
            </Button>
            <Collapse in={showActivity}>
              <div className="mt-2"><MarkupView source={context.markup} /></div>
            </Collapse>
          </>
        ) : null}
      </Card.Body>
    </Card>
  );
}
