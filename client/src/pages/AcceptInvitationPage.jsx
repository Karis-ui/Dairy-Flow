import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { apiRequest } from "../api/client.js";

const humanize = (value) => String(value || "").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function AcceptInvitationPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const [invitation, setInvitation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    if (!token) {
      setError("This invitation link is missing its token.");
      setLoading(false);
      return () => { active = false; };
    }
    apiRequest(`/auth/invitations?token=${encodeURIComponent(token)}`)
      .then((result) => { if (active) setInvitation(result); })
      .catch((loadError) => { if (active) setError(loadError.message || "This invitation is no longer valid."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    const password = form.get("password");
    if (password !== form.get("confirmPassword")) {
      setError("The passwords do not match.");
      setSubmitting(false);
      return;
    }
    try {
      await apiRequest("/auth/invitations/accept", { method: "POST", body: { token, password } });
      navigate("/login", { replace: true, state: { notice: "Your account is ready. Sign in with the password you just set." } });
    } catch (acceptError) {
      setError(acceptError.message || "Could not activate this account.");
      setSubmitting(false);
    }
  }

  return (
    <main className="onboarding-page">
      <section className="onboarding-card">
        <Link className="onboarding-brand" to="/">DairyTrace</Link>
        <span className="section-kicker">FACILITY INVITATION</span>
        {loading ? <p>Checking your invitation…</p> : error && !invitation ? (
          <>
            <h1>Invitation unavailable.</h1>
            <p role="alert">{error}</p>
            <Link className="outline-button" to="/register">Request access instead</Link>
          </>
        ) : (
          <>
            <h1>Welcome, {invitation.name}.</h1>
            <p>You’ve been invited to join {invitation.facility.name} as a {humanize(invitation.role)}. Set a password to activate your account.</p>
            <form onSubmit={submit}>
              <label className="form-field">Email address<input readOnly value={invitation.email} /></label>
              <label className="form-field">Mobile phone<input readOnly value={invitation.phone} /></label>
              <label className="form-field">Password
                <input required type="password" name="password" minLength={10} autoComplete="new-password" />
              </label>
              <label className="form-field">Confirm password
                <input required type="password" name="confirmPassword" minLength={10} autoComplete="new-password" />
              </label>
              <p className="onboarding-hint">Use at least 10 characters with uppercase, lowercase, and a number.</p>
              {error && <p className="form-error" role="alert">{error}</p>}
              <button className="primary-button onboarding-submit" type="submit" disabled={submitting}>
                {submitting ? "Activating…" : "Activate account"}
              </button>
            </form>
          </>
        )}
        <p className="onboarding-footer"><Link to="/login">Back to sign in</Link></p>
      </section>
    </main>
  );
}
