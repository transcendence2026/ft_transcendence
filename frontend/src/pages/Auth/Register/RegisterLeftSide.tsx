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

const EMAIL_RE = /^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$/;
const USERNAME_RE = /^[a-zA-Z0-9_-]+$/;
const PASSWORD_RE = /((?=.*\d)|(?=.*\W+))(?![.\n])(?=.*[A-Z])(?=.*[a-z]).*$/;

function validateRegisterForm(
  username: string,
  email: string,
  password: string,
): string | null {
  if (username.length < 3 || username.length > 20) {
    return "Username must be between 3 and 20 characters.";
  }
  if (!USERNAME_RE.test(username)) {
    return "Username can only contain letters, numbers, underscores, and hyphens.";
  }
  if (email.length > 254 || !EMAIL_RE.test(email)) {
    return "Invalid email address format.";
  }
  if (password.length < 8 || password.length > 64) {
    return "Password must be between 8 and 64 characters.";
  }
  if (!PASSWORD_RE.test(password)) {
    return "Password must contain at least one uppercase letter, one lowercase letter, and one number or symbol.";
  }
  return null;
}

function getAuthErrorMessage(error: unknown): string {
  if (!axios.isAxiosError(error)) {
<<<<<<< HEAD
    return "Could not create the account.";
  }

  if (!error.response) {
    return "Unable to reach the server. Make sure the backend is running.";
=======
    return "Could not create your account.";
  }

  if (!error.response) {
    return "Unable to connect to the server. Make sure the backend is running.";
>>>>>>> origin/dev
  }

  const message = error.response.data?.message;
  if (Array.isArray(message)) {
    return message.join(" ");
  }
  if (typeof message === "string" && message.length > 0) {
    if (message === "Email already registered") {
<<<<<<< HEAD
      return "This email is already registered.";
=======
      return "This email address is already registered.";
>>>>>>> origin/dev
    }
    if (message === "Username already taken") {
      return "This username is already taken.";
    }
    return message;
  }

  return `The server rejected the request (${error.response.status}).`;
}

export default function RegisterLeftSide() {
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
    const clientError = validateRegisterForm(username, email, password);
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
      setErrorMessage(getAuthErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };
  return (
    <section className="auth-panel">
      <div className="auth-content">
        <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-card bg-surface-raised text-xl text-secondary shadow-sm">
          Test
        </div>
        <h1 className="text-3xl font-normal text-text sm:text-4xl">
          Create your account.
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Join your team, manage your projects, and connect with your
          teammates.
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
            Continue with 42
          </button>
        </div>

        <div className="my-5 flex items-center gap-4 text-center font-sans text-[10px] font-semibold uppercase tracking-widest text-muted">
          <hr className="flex-1 border-border" />
          or sign up with email
          <hr className="flex-1 border-border" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {errorMessage && <AuthErrorAlert message={errorMessage} />}
          <label className="auth-label">
            <span className="mb-1 block">Username</span>
            <div className="auth-input-shell">
              <input
                type="text"
                placeholder="Choose a username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                minLength={3}
                maxLength={20}
                pattern="[a-zA-Z0-9_-]+"
                title="3-20 characters: letters, numbers, underscores, hyphens"
                className="auth-input"
              />
            </div>
          </label>

          <label className="auth-label">
            <span className="mb-1 block">Email address</span>
            <div className="auth-input-shell">
              <Mail />
              <input
                type="email"
                placeholder="user@domain.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                maxLength={254}
                className="auth-input"
              />
            </div>
          </label>

          <label className="auth-label">
            <span className="mb-1 block">Password</span>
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
                title="Min 8 chars with upper, lower, and a number or symbol"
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
            {isSubmitting ? "Creating account..." : "Create account"}
            <Arrow />
          </button>
        </form>

        <Link
          to="/login"
          className="auth-outline-button mt-4"
        >
          Already have an account? Log in
        </Link>
      </div>

      <footer className="mt-auto flex items-center justify-center gap-4 pt-4 font-sans text-[11px] text-muted">
<<<<<<< HEAD
        <Link to="/terms" className="hover:text-text-soft">
          Terms of service
        </Link>
        <span className="h-1 w-1 rounded-full bg-border" />
        <Link to="/privacy" className="hover:text-text-soft">
=======
        <Link to="#" className="hover:text-text-soft">
          Terms of Service
        </Link>
        <span className="h-1 w-1 rounded-full bg-border" />
        <Link to="#" className="hover:text-text-soft">
>>>>>>> origin/dev
          Privacy Policy
        </Link>
      </footer>
    </section>
  );
}
