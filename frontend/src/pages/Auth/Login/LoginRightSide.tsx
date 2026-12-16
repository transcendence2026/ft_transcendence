import { useState, useEffect } from "react";
import { useAuth } from "../../../../context/AuthContext";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import Mail from "@/src/components/Elements/Mail";
import Lock from "@/src/components/Elements/Lock";
import EyeOpen from "@/src/components/Elements/EyeOpen";
import EyeClose from "@/src/components/Elements/EyeClose";
import Arrow from "@/src/components/Elements/Arrow";
import AuthErrorAlert from "@/src/components/AuthErrorAlert";
import { LanguageSwitcher } from "@/src/components/LanguageSwitcher";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";

function getAuthErrorMessage(error: unknown, fallback: string, t: TFunction): string {
  if (!axios.isAxiosError(error)) {
    return fallback;
  }

  if (!error.response) {
    return t("auth.errors.connection");
  }

  if (error.response.status === 401) {
    return t("auth.errors.credentials");
  }

  if (error.response.status === 503) {
    return t("auth.errors.serviceUnavailable");
  }

  const message = error.response.data?.message;
  if (Array.isArray(message)) {
    return message.join(" ");
  }

  if (typeof message === "string" && message.length > 0) {
    if (message === "Invalid credentials") {
      return t("auth.errors.credentials");
    }
    return message;
  }

  return t("auth.errors.serverRejected", { status: error.response.status });
}

export default function LoginRightSide() {
  const { t } = useTranslation();
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 2FA state
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [userId, setUserId] = useState<string>("");
  const [code, setCode] = useState<string>("");

  const { login, oauth42, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const location = useLocation();
  const oauthNotice = (location.state as { oauthNotice?: boolean } | null)?.oauthNotice;


  useEffect(() => {
    const idFromUrl = searchParams.get("userId");
    if (idFromUrl) {
      setUserId(idFromUrl);
      setRequiresTwoFactor(true);
    }
  }, [searchParams]);

  // Submit credentials
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setErrorMessage(t("auth.errors.validEmail"));
      return;
    }
    if (!password) {
      setErrorMessage(t("auth.errors.passwordRequired"));
      return;
    }
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const response = await login(trimmedEmail, password);

      // If the backend indicates 2FA is required
      if (response && response.requiresTwoFactor) {
        setRequiresTwoFactor(true);
        setUserId(response.userId || "");
        return;
      }

      navigate("/dashboard");
    } catch (err) {
      setErrorMessage(getAuthErrorMessage(err, t("auth.errors.loginFailed"), t));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Step 2: Send userId and code to the verification endpoint (100% HttpOnly cookies, no localStorage)
  const handleVerify2Fa = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) {
      setErrorMessage(t("auth.errors.invalidTwoFactor"));
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await axios.post("/api/auth/2fa/authenticate", {
        userId,
        code,
      });

      await refreshUser();
      navigate("/dashboard");
    } catch (err) {
      setErrorMessage(getAuthErrorMessage(err, t("auth.errors.invalidTwoFactor"), t));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="auth-panel">
      <div className="flex justify-end">
        <LanguageSwitcher />
      </div>
      <div className="auth-content">
        <h1 className="text-3xl font-normal text-text sm:text-4xl">
          {requiresTwoFactor ? t("auth.twoFactorTitle") : t("auth.welcome")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {requiresTwoFactor
            ? t("auth.twoFactorDescription")
            : t("auth.loginDescription")}
        </p>

        {/* IF 2FA IS NOT REQUIRED: Show email and password form */}
        {!requiresTwoFactor ? (
          <>
		    {oauthNotice && (
              <div className="mt-4 rounded-control border border-primary-soft/40 bg-primary-soft/10 px-4 py-3 text-sm text-text">
                {t("auth.errors.oauthMustUseButton")}
              </div>
            )}
            <div className="mt-5">
              <button
                type="button"
                onClick={() => {
                  oauth42();
                }}
                className="auth-secondary-button"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-control bg-primary-soft text-xs font-bold text-background">
                  42
                </span>
                {t("auth.continueWith42")}
              </button>
            </div>

            <div className="my-5 flex items-center gap-4 text-center font-sans text-[10px] font-semibold uppercase tracking-widest text-muted">
              <hr className="flex-1 border-border" />
              {t("auth.orContinueWithEmail")}
              <hr className="flex-1 border-border" />
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
              {errorMessage && <AuthErrorAlert message={errorMessage} />}
              <label className="auth-label">
                <span className="mb-1 block">{t("auth.email")}</span>
                <div className="auth-input-shell">
                  <Mail />
                  <input
                    type="email"
                    placeholder={t("auth.emailPlaceholder")}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="auth-input"
                  />
                </div>
              </label>

              <label className="auth-label">
                <span className="mb-1 block">{t("auth.password")}</span>
                <div className="auth-input-shell">
                  <Lock />
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="auth-input tracking-widest placeholder:tracking-normal"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-muted transition-colors hover:text-text-soft"
                  >
                    {showPassword ? <EyeOpen /> : <EyeClose />}
                  </button>
                </div>
              </label>

              <button
                type="submit"
                disabled={isSubmitting}
                className="auth-button mt-2"
              >
                {isSubmitting ? t("auth.connecting") : t("auth.login")}
                <Arrow />
              </button>
            </form>

            <Link
              to="/register"
              className="auth-outline-button mt-4"
            >
              {t("auth.noAccount")} <span>{t("auth.createAccount")}</span>
            </Link>
          </>
        ) : (
          /* IF 2FA IS REQUIRED: Show only the 6-digit code input */
          <form onSubmit={handleVerify2Fa} noValidate className="mt-6 space-y-4">
            {errorMessage && <AuthErrorAlert message={errorMessage} />}
            <label className="auth-label">
              <span className="mb-1 block">{t("auth.securityCode")}</span>
              <div className="auth-input-shell">
                <Lock />
                <input
                  type="text"
                  maxLength={6}
                  autoFocus
                  placeholder="123456"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  required
                  className="auth-input text-center text-xl font-bold tracking-[0.3em]"
                />
              </div>
            </label>

            <button
              type="submit"
              disabled={code.length !== 6 || isSubmitting}
              className="auth-button mt-2 w-full disabled:opacity-50"
            >
              {t("auth.verifyAndLogin")}
              <Arrow />
            </button>

            <button
              type="button"
              onClick={() => {
                setRequiresTwoFactor(false);
                setCode("");
              }}
              className="auth-outline-button mt-2 w-full text-xs text-muted"
            >
              {t("auth.goBack")}
            </button>
          </form>
        )}
      </div>

      <footer className="mt-auto flex items-center justify-center gap-4 pt-4 font-sans text-[11px] text-muted">
        <Link to="/terms" className="hover:text-text-soft">
          {t("auth.termsOfService")}
        </Link>
        <span className="h-1 w-1 rounded-full bg-border"></span>
        <Link to="/privacy" className="hover:text-text-soft">
          {t("auth.privacyPolicy")}
        </Link>
      </footer>
    </section>
  );
}