import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "./client.js";
import { useAuth } from "../context/AuthContext.jsx";

const identity = (value) => value;

export default function useApiData(path, fallback, mapData = identity) {
  const { isAuthenticated, isPreview } = useAuth();
  const [state, setState] = useState({ data: fallback, loading: false, error: "", isFallback: true });
  const [revision, setRevision] = useState(0);

  const reload = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    if (isPreview || !isAuthenticated || !path) {
      setState({ data: fallback, loading: false, error: "", isFallback: true });
      return () => { active = false; };
    }

    setState({ data: fallback, loading: true, error: "", isFallback: true });
    apiRequest(path)
      .then((result) => {
        if (!active) return;
        setState({
          data: result == null ? fallback : mapData(result),
          loading: false,
          error: "",
          isFallback: result == null,
        });
      })
      .catch((error) => {
        if (!active) return;
        setState({
          data: fallback,
          loading: false,
          error: `${error.message} Showing sample data instead.`,
          isFallback: true,
        });
      });
    return () => { active = false; };
  }, [path, fallback, mapData, isAuthenticated, isPreview, revision]);

  return { ...state, reload };
}
