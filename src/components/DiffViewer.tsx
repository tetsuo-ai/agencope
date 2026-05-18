export interface DiffFileChange {
  path: string;
  status: "modified" | "added" | "deleted" | "renamed" | "unknown";
  additions?: number | null;
  deletions?: number | null;
  diff?: string | null;
}

interface DiffViewerProps {
  files: DiffFileChange[];
}

export function DiffViewer({ files }: DiffViewerProps) {
  if (files.length === 0) {
    return <p className="empty-state">No file diff metadata is attached.</p>;
  }

  return (
    <div className="diff-viewer" aria-label="Diff viewer">
      <p className="eyebrow">File changes</p>
      <ul className="stack-list">
        {files.map((file) => (
          <li key={`${file.path}:${file.status}`}>
            <div className="timeline-head">
              <strong>{file.path}</strong>
              <span className={`badge ${file.status === "deleted" ? "warn" : file.status === "added" ? "good" : ""}`}>
                {file.status}
              </span>
            </div>
            <p className="muted">
              +{file.additions ?? 0} / -{file.deletions ?? 0}
            </p>
            {file.diff ? <pre className="json-preview">{file.diff}</pre> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
