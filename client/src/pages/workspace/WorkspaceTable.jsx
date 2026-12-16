import { useMemo, useState } from "react";
import { ChevronDown, MoreHorizontal, Search } from "lucide-react";

const fieldOrder = ["name", "location", "category", "volume", "status"];
const normalized = (value) => String(value ?? "—");

export default function WorkspaceTable({ title, description, columns, rows, compact = false, onRowAction }) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => rows.filter((row) => Object.values(row).join(" ").toLowerCase().includes(query.toLowerCase())), [rows, query]);
  return (
    <section className={`panel workspace-table-panel ${compact ? "workspace-table-compact" : ""}`}>
      {!compact && title && <div className="panel-heading collection-heading"><div><h2>{title}</h2><p>{description}</p></div></div>}
      {!compact && <div className="table-toolbar"><label className="table-search"><Search size={16} /><input aria-label="Search records" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search records..." /></label><button className="table-filter"><span>All records</span><ChevronDown size={14} /></button></div>}
      <div className="table-scroll"><table><thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}<th /></tr></thead>
        <tbody>{filtered.map((row, index) => <tr key={`${row.name}-${index}`}>{columns.map((_, columnIndex) => {
          const rowFields = columns.length === 3 ? ["name", "location", "status"] : fieldOrder;
          const value = row[rowFields[columnIndex]];
          return <td key={`${row.name}-${columnIndex}`}>{columnIndex === 0 ? <strong className="farmer-name">{normalized(value)}</strong> : columnIndex === columns.length - 1 ? <span className={`status-pill status-${normalized(value).toLowerCase().replaceAll(" ", "-")}`}><i />{normalized(value)}</span> : normalized(value)}</td>;
        })}<td><button className="row-more" aria-label={`${onRowAction ? "Acknowledge" : "More options for"} ${row.name}`} onClick={() => onRowAction?.(row)}><MoreHorizontal size={18} /></button></td></tr>)}</tbody>
      </table>{!filtered.length && <div className="empty-search">No matching records found.</div>}</div>
      {!compact && <div className="table-pagination"><span>Showing {filtered.length} of {rows.length} records</span><div><button disabled aria-label="Previous page">‹</button><button className="current-page">1</button><button aria-label="Next page">›</button></div></div>}
    </section>
  );
}
