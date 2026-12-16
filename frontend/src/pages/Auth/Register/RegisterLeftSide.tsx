import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "@/context/AuthContext";
import Mail from "@/src/components/Elements/Mail";
import Lock from "@/src/components/Elements/Lock";
import Arrow from "@/src/components/Elements/Arrow";
import EyeOpen from "@/src/components/Elements/EyeOpen";
import EyeClose from "@/src/components/Elements/EyeClose";
import AuthErrorAlert from "@/src/components/AuthErrorAlert";
import { LanguageSwitcher } from "@/src/components/LanguageSwitcher";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";


const EMAIL_RE = /^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$/;
const USERNAME_RE = /^[a-zA-Z0-9_-]+$/;
const PASSWORD_RE = /((?=.*\d)|(?=.*\W+))(?![.\n])(?=.*[A-Z])(?=.*[a-z]).*$/;

function validateRegisterForm(
  username: string,
  email: string,
  password: string,
  t: TFunction,
): string | null {
  if (username.length < 3 || username.length > 20) {
    return t("auth.errors.usernameLength");
  }
  if (!USERNAME_RE.test(username)) {
    return t("auth.errors.usernameCharacters");
  }
  if (email.length > 254 || !EMAIL_RE.test(email)) {
    return t("auth.errors.invalidEmail");
  }
  if (password.length < 8 || password.length > 64) {
    return t("auth.errors.passwordLength");
  }
  if (!PASSWORD_RE.test(password)) {
    return t("auth.errors.passwordComplexity");
  }
  return null;
}

function getAuthErrorMessage(error: unknown, t: TFunction): string {
  if (!axios.isAxiosError(error)) {
    return t("auth.errors.createAccountFailed");
  }

  if (!error.response) {
    return t("auth.errors.connection");
  }

  const message = error.response.data?.message;
  if (Array.isArray(message)) {
    return message.join(" ");
  }
  if (typeof message === "string" && message.length > 0) {
    if (message === "Email already registered") {
      return t("auth.errors.emailRegistered");
    }
    if (message === "Username already taken") {
      return t("auth.errors.usernameTaken");
    }
    return message;
  }

  return t("auth.errors.serverRejected", { status: error.response.status });
}

export default function RegisterLeftSide() {
  const { t } = useTranslation();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register, oauth42 } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const clientError = validateRegisterForm(username, email, password, t);
    if (clientError) {
      setErrorMessage(clientError);
      return;
    }
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await register(username, email, password);
      navigate("/dashboard");
        } catch (err) {
      const message = getAuthErrorMessage(err, t);
      if (message.includes("42 OAuth")) {
        navigate("/login", {
          state: {
            oauthNotice:
              "Las cuentas de 42 deben conectarse usando el botón de 42.",
          },
        });
        return;
      }
      setErrorMessage(message);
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
          {t("auth.createAccountTitle")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {t("auth.registerDescription")}
        </p>

        <div className="mt-5">
          <button
            type="button"
            onClick={oauth42}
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
          {t("auth.orSignUpWithEmail")}
          <hr className="flex-1 border-border" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {errorMessage && <AuthErrorAlert message={errorMessage} />}
          <label className="auth-label">
            <span className="mb-1 block">{t("auth.username")}</span>
            <div className="auth-input-shell">
              <input
                type="text"
                placeholder={t("auth.usernamePlaceholder")}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                minLength={3}
                maxLength={20}
                //pattern="[a-zA-Z0-9_-]+"
                title={t("auth.usernameTitle")}
                className="auth-input"
              />
            </div>
          </label>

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
                maxLength={254}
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
                minLength={8}
                maxLength={64}
                title={t("auth.passwordTitle")}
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
            {isSubmitting ? t("auth.creatingAccount") : t("auth.createAccount")}
            <Arrow />
          </button>
        </form>

        <Link
          to="/login"
          className="auth-outline-button mt-4"
        >
          {t("auth.haveAccount")} <span>{t("auth.login")}</span>
        </Link>
      </div>

      <footer className="mt-auto flex items-center justify-center gap-4 pt-4 font-sans text-[11px] text-muted">
        <Link to="/terms" className="hover:text-text-soft">
          {t("auth.termsOfService")}
        </Link>
        <span className="h-1 w-1 rounded-full bg-border" />
        <Link to="/privacy" className="hover:text-text-soft">
          {t("auth.privacyPolicy")}
        </Link>
      </footer>
    </section>
  );
}
