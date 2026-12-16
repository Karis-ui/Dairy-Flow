import { useCallback, useEffect, useState } from "react";
import { ScanSearch } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { apiRequest } from "../../api/client.js";
import { useAuth } from "../../context/AuthContext.jsx";

export default function TracePage() {
  const { isAuthenticated } = useAuth();
  const [code, setCode] = useState("");
  const [searchedCode, setSearchedCode] = useState("");
  const [journey, setJourney] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [searchParams] = useSearchParams();
  const codeParam = searchParams.get("code")?.trim() || "";

  const lookup = useCallback(async (query) => {
    const value = query.trim().toUpperCase();
    setSearchedCode(value);
    setJourney(null);
    setError("");
    if (!value) return;
    if (!isAuthenticated) {
      setError("Trace lookup is available after signing in to a connected workspace.");
      return;
    }

    setLoading(true);
    try {
      const matches = await apiRequest(`/trace/search?q=${encodeURIComponent(value)}`);
      const match = Array.isArray(matches) ? matches.find((item) => item.code === value) : null;
      if (!match) {
        setError("No matching lot or product code was found. Check the code and try again.");
        return;
      }
      const result = await apiRequest(`/trace/${encodeURIComponent(match.code)}`);
      if (result != null) setJourney(result);
    } catch (requestError) {
      setError(requestError.message || "Trace search failed.");
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    setCode(codeParam);
    if (codeParam) lookup(codeParam);
  }, [codeParam, lookup]);

  function search(event) {
    event.preventDefault();
    lookup(code);
  }

  return (
    <section className="trace-page" aria-labelledby="trace-title">
      <div className="trace-heading">
        <h1 id="trace-title">Trace a lot</h1>
        <p>Follow any litre or product from the farm, through every test and transfer, to where it is now.</p>
        <form className="trace-search" onSubmit={search}>
          <ScanSearch size={19} aria-hidden="true" />
          <input
            aria-label="Lot or product code"
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
              setSearchedCode("");
              setJourney(null);
              setError("");
            }}
            placeholder="Enter a lot code (LOT-...) or product code (PL-...)"
          />
          <button type="submit">Search</button>
        </form>
      </div>
      <div className="trace-empty" aria-live="polite">
        <span className="trace-empty-icon"><ScanSearch size={22} /></span>
        {loading ? (
          <>
            <h2>Following this lot’s journey…</h2>
            <p>Checking collection, quality, transfer, and processing records.</p>
          </>
        ) : journey ? (
          <>
            <h2>{journey.kind === "product" ? "Product journey found" : "Lot journey found"}</h2>
            <p><strong>{journey.code}</strong> · {journey.trail?.events?.length || journey.events?.length || 0} trace events</p>
            <div className="trace-journey">
              {(journey.trail?.events || journey.events || []).map((item) => (
                <article key={`${item.subjectCode}-${item.seq}`}><strong>{item.type.replaceAll("_", " ")}</strong><span>{item.facility?.name || "Supply chain event"}</span><time>{new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.at))}</time></article>
              ))}
              {journey.integrity && <p className="trace-integrity">{journey.integrity.valid ? "Trace history integrity verified" : `Trace history verification failed at event ${journey.integrity.brokenAtSeq}`}</p>}
            </div>
          </>
        ) : error ? (
          <>
            <h2>{!isAuthenticated ? "Sign in to trace lots" : searchedCode ? "No trace record found" : "Trace lookup unavailable"}</h2>
            <p>{error}</p>
          </>
        ) : (
          <>
            <h2>Search for a lot to see its journey</h2>
            <p>Type or scan a code from a can, tank label or product pack.<br />You can also press Ctrl+K from anywhere.</p>
          </>
        )}
      </div>
    </section>
  );
}
