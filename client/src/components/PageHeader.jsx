import React from 'react';
import { Breadcrumb } from 'react-bootstrap';
import { Link } from 'react-router-dom';

/** Page title with optional breadcrumbs ([{label, to}]) and actions on the right. */
export default function PageHeader({ title, subtitle, crumbs = [], actions = null }) {
  return (
    <div className="mb-3">
      {crumbs.length ? (
        <Breadcrumb className="small mb-1">
          {crumbs.map((c) => (
            <Breadcrumb.Item key={c.label} linkAs={Link} linkProps={{ to: c.to }}>{c.label}</Breadcrumb.Item>
          ))}
          <Breadcrumb.Item active>{title}</Breadcrumb.Item>
        </Breadcrumb>
      ) : null}
      <div className="d-flex flex-wrap align-items-center gap-2">
        <h1 className="h3 mb-0 me-auto">{title}</h1>
        {actions}
      </div>
      {subtitle ? <div className="text-muted small mt-1">{subtitle}</div> : null}
    </div>
  );
}
