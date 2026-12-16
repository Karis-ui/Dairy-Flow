import { useEffect, useState } from "react";
import { ScanSearch } from "lucide-react";
import { useSearchParams } from "react-router-dom";

export default function TracePage() {
  const [code, setCode] = useState("");
  const [searchedCode, setSearchedCode] = useState("");
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const initialCode = searchParams.get("code")?.trim() || "";
    setCode(initialCode);
    setSearchedCode(initialCode);
  }, [searchParams]);

  function search(event) {
    event.preventDefault();
    setSearchedCode(code.trim());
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
            }}
            placeholder="Enter a lot code (LOT-...) or product code (PL-...)"
          />
          <button type="submit">Search</button>
        </form>
      </div>
      <div className="trace-empty" aria-live="polite">
        <span className="trace-empty-icon"><ScanSearch size={22} /></span>
        {searchedCode ? (
          <>
            <h2>No trace record found</h2>
            <p>We couldn’t find “{searchedCode}”. Check the code and try again.</p>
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
