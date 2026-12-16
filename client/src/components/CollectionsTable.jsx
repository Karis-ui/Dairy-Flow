import { useMemo, useState } from "react";
import { ChevronDown, MapPin, MoreHorizontal, Plus, Search } from "lucide-react";

function StatusPill({ status }) {
  const stateClass = status.toLowerCase().replaceAll(" ", "-");
  return <span className={`status-pill status-${stateClass}`}><i />{status}</span>;
}

export default function CollectionsTable({ collections, onAdd }) {
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => collections.filter((item) => `${item.id} ${item.farmer} ${item.point} ${item.quality}`.toLowerCase().includes(search.toLowerCase())), [collections, search]);
  return (
    <section className="panel collections-panel">
      <div className="panel-heading collection-heading"><div><div className="title-with-count"><h2>Recent collections</h2><span className="count-pill">{collections.length}</span></div><p>Latest milk intake across all collection points</p></div><button className="outline-button" onClick={onAdd}><Plus size={16} /> Add collection</button></div>
      <div className="table-toolbar">
        <label className="table-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search farmer or point..." /></label>
        <button className="table-filter"><span>Today</span><ChevronDown size={14} /></button>
      </div>
      <div className="table-scroll"><table>
        <thead><tr><th>COLLECTION ID</th><th>FARMER</th><th>COLLECTION POINT</th><th>VOLUME</th><th>QUALITY</th><th>STATUS</th><th /></tr></thead>
        <tbody>{filtered.map((item) => <tr key={item.id}>
          <td><span className="collection-id">{item.id}</span><small>{item.time}</small></td>
          <td><span className="farmer-name">{item.farmer}</span></td>
          <td><span className="point-name"><MapPin size={13} />{item.point}</span></td>
          <td><strong className="volume-number">{item.volume} <small>L</small></strong></td>
          <td><span className={`quality-tag ${item.quality === "Grade A" ? "quality-a" : "quality-b"}`}><i />{item.quality}</span></td>
          <td><StatusPill status={item.status} /></td>
          <td><button className="row-more" aria-label={`More options for ${item.id}`}><MoreHorizontal size={18} /></button></td>
        </tr>)}</tbody>
      </table>{!filtered.length && <div className="empty-search">No collections match “{search}”.</div>}</div>
      <button className="view-all-button" onClick={() => document.querySelector(".table-search input")?.focus()}>View all collections <span aria-hidden="true">→</span></button>
    </section>
  );
}
