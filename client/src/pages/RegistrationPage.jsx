import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client.js";

const roleOptions = [
  ["collection_clerk", "Collection point operator", "collection_point"],
  ["chilling_manager", "Chilling center operator", "chilling_center"],
  ["processor", "Processing plant operator", "processor"],
  ["retailer", "Retailer", "retailer"],
  ["farmer", "Farmer", null],
];

export default function RegistrationPage() {
  const [values, setValues] = useState({ name: "", email: "", phone: "", password: "", role: "collection_clerk", facility: "" });
  const [facilities, setFacilities] = useState([]);
  const [registrationId, setRegistrationId] = useState("");
  const [pending, setPending] = useState(false);
  const [loadingFacilities, setLoadingFacilities] = useState(true);
  const [facilityLoadError, setFacilityLoadError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const facilityType = roleOptions.find(([role]) => role === values.role)?.[2];
  const availableFacilities = useMemo(
    () => facilities.filter((facility) => !facilityType || facility.type === facilityType),
    [facilities, facilityType],
  );

  useEffect(() => {
    let active = true;
    apiRequest("/auth/registration-options")
      .then((rows) => { if (active) setFacilities(rows || []); })
      .catch((loadError) => { if (active) setFacilityLoadError(`Could not load active facilities: ${loadError.message}`); })
      .finally(() => { if (active) setLoadingFacilities(false); });
    return () => { active = false; };
  }, []);

  function update(key, value) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function submitRegistration(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const request = await apiRequest("/auth/register", {
        method: "POST",
        body: {
          name: values.name.trim(),
          email: values.email.trim().toLowerCase(),
          phone: values.phone.trim(),
          password: values.password,
          role: values.role,
          ...(values.role === "farmer" ? {} : { facility: values.facility }),
        },
      });
      setRegistrationId(request.registrationId);
    } catch (submitError) {
      setError(submitError.message || "Could not start registration.");
    } finally {
      setSubmitting(false);
    }
  }

  async function verifyCode(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest("/auth/register/verify", {
        method: "POST",
        body: { registrationId, code: form.get("code") },
      });
      setPending(true);
    } catch (verifyError) {
      setError(verifyError.message || "Could not verify the code.");
    } finally {
      setSubmitting(false);
    }
  }

  async function resendCode() {
    setSubmitting(true);
    setError("");
    try {
      await apiRequest("/auth/register/resend", { method: "POST", body: { registrationId } });
    } catch (resendError) {
      setError(resendError.message || "Could not resend the code.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="onboarding-page">
      <section className="onboarding-card">
        <Link className="onboarding-brand" to="/">DairyTrace</Link>
        {pending ? (
          <>
            <span className="section-kicker">REQUEST SUBMITTED</span>
            <h1>Thanks for signing up.</h1>
            <p>Your phone is verified. A manager for your facility must approve access; we’ll text you when a decision is made.</p>
            <Link className="primary-button onboarding-submit" to="/login">Back to sign in</Link>
          </>
        ) : registrationId ? (
          <>
            <span className="section-kicker">VERIFY YOUR PHONE</span>
            <h1>Enter your code.</h1>
            <p>We sent a six-digit code to {values.phone}. It expires in 10 minutes.</p>
            <form key="verify-registration" onSubmit={verifyCode}>
              <label className="form-field">Verification code
                <input autoFocus required name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" />
              </label>
              {error && <p className="form-error" role="alert">{error}</p>}
              <button className="primary-button onboarding-submit" type="submit" disabled={submitting}>{submitting ? "Verifying…" : "Verify phone"}</button>
            </form>
            <button className="onboarding-text-button" type="button" onClick={resendCode} disabled={submitting}>Resend code</button>
            <button className="onboarding-text-button" type="button" onClick={() => { setRegistrationId(""); setError(""); }}>Start over</button>
          </>
        ) : (
          <>
            <span className="section-kicker">CREATE YOUR ACCOUNT</span>
            <h1>Request access.</h1>
            <p>Verify your phone, choose your facility, and its manager will review your request.</p>
            <form key="start-registration" onSubmit={submitRegistration}>
              <label className="form-field">Full name
                <input required minLength={2} maxLength={120} autoComplete="name" value={values.name} onChange={(event) => update("name", event.target.value)} />
              </label>
              <label className="form-field">Email address
                <input required type="email" autoComplete="email" value={values.email} onChange={(event) => update("email", event.target.value)} />
              </label>
              <label className="form-field">Mobile phone
                <input required type="tel" autoComplete="tel" placeholder="07xx xxx xxx" value={values.phone} onChange={(event) => update("phone", event.target.value)} />
              </label>
              <label className="form-field">I work as
                <select value={values.role} onChange={(event) => { update("role", event.target.value); update("facility", ""); }}>
                  {roleOptions.map(([role, label]) => <option value={role} key={role}>{label}</option>)}
                </select>
              </label>
              {values.role !== "farmer" && (
                <label className="form-field">Facility
                  <select required value={values.facility} onChange={(event) => update("facility", event.target.value)} disabled={loadingFacilities || !!facilityLoadError || !availableFacilities.length}>
                    <option value="">
                      {loadingFacilities ? "Loading facilities…" : facilityLoadError ? "Facilities unavailable" : availableFacilities.length ? "Select your facility" : "No active facilities available"}
                    </option>
                    {availableFacilities.map((facility) => <option value={facility._id} key={facility._id}>{facility.name} ({facility.code})</option>)}
                  </select>
                  {facilityLoadError && <p className="form-error" role="alert">{facilityLoadError}</p>}
                  {!loadingFacilities && !facilityLoadError && !availableFacilities.length && (
                    <p className="onboarding-hint" role="status">No active facilities are available for this role. Contact an administrator to add or activate one.</p>
                  )}
                </label>
              )}
              {values.role === "farmer" && <p className="onboarding-hint">Farmer access requires an existing farmer profile with this phone number.</p>}
              <label className="form-field">Password
                <input required type="password" minLength={10} autoComplete="new-password" value={values.password} onChange={(event) => update("password", event.target.value)} />
              </label>
              <p className="onboarding-hint">Use at least 10 characters with uppercase, lowercase, and a number.</p>
              {error && <p className="form-error" role="alert">{error}</p>}
              <button className="primary-button onboarding-submit" type="submit" disabled={submitting || (values.role !== "farmer" && (loadingFacilities || !!facilityLoadError || !availableFacilities.length))}>
                {submitting ? "Sending code…" : "Continue"}
              </button>
            </form>
          </>
        )}
        {!pending && <p className="onboarding-footer">Already have an account? <Link to="/login">Sign in</Link></p>}
      </section>
    </main>
  );
}
