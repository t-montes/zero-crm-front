import './DraftsPanel.css';

function DraftsPanel({ emailDrafts }) {
  if (!emailDrafts || emailDrafts.length === 0) {
    return null;
  }

  // Only show the first draft
  const draft = emailDrafts[0];

  return (
    <div className="drafts-panel">
      <h2 className="panel-header">Drafts</h2>
      <div className="draft-item">
        <div className="draft-header">
          <div className="draft-to">To: {draft.to || ''}</div>
          <div className="draft-subject">Subject: {draft.subject || ''}</div>
        </div>
        <div className="draft-body">{draft.body || ''}</div>
      </div>
    </div>
  );
}

export default DraftsPanel;

