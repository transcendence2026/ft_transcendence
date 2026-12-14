import { FormEvent, useState } from "react";
import axios from "axios";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { Button } from "./Button";

const API_BASE_URL =
  import.meta.env.VITE_API_URL !== undefined
    ? import.meta.env.VITE_API_URL
    : import.meta.env.DEV
      ? "http://localhost:3000"
      : "";

export function TwoFactorSettings() {
  const { user, refreshUser } = useAuth();
  const [show2FaModal, setShow2FaModal] = useState(false);
  const [qrCodeImage, setQrCodeImage] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSuccess, setIsSuccess] = useState(false);
  const [loading2Fa, setLoading2Fa] = useState(false);
  const [showDisableModal, setShowDisableModal] = useState(false);
  const [disableCode, setDisableCode] = useState("");

  const handleStart2FA = async () => {
    setErrorMessage("");
    setLoading2Fa(true);
    try {
      const response = await axios.post<{ secret: string; qrCodeImage: string }>(
        `${API_BASE_URL}/api/auth/2fa/generate`,
      );
      setQrCodeImage(response.data.qrCodeImage);
      setSecret(response.data.secret);
      setShowDisableModal(false);
      setShow2FaModal(true);
    } catch (err) {
      console.error("Error generating 2FA:", err);
      setErrorMessage("Could not generate the QR code. Please try again.");
    } finally {
      setLoading2Fa(false);
    }
  };

  const handleConfirm2FA = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage("");

    if (twoFactorCode.length !== 6) {
      setErrorMessage("Enter the 6-digit code.");
      return;
    }

    setLoading2Fa(true);
    try {
      await axios.post(`${API_BASE_URL}/api/auth/2fa/turn-on`, {
        code: twoFactorCode,
      });
      setIsSuccess(true);
      await refreshUser();
      setTimeout(() => {
        setShow2FaModal(false);
        setIsSuccess(false);
        setTwoFactorCode("");
      }, 2000);
    } catch (err) {
      console.error("Error activating 2FA:", err);
      setErrorMessage("Incorrect code. Please try again.");
    } finally {
      setLoading2Fa(false);
    }
  };

  const handleDisable2FA = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage("");

    if (disableCode.length !== 6) {
      setErrorMessage("Enter the 6-digit code.");
      return;
    }

    setLoading2Fa(true);
    try {
      await axios.post(`${API_BASE_URL}/api/auth/2fa/turn-off`, {
        code: disableCode,
      });
      setIsSuccess(true);
      await refreshUser();
      setTimeout(() => {
        setShowDisableModal(false);
        setIsSuccess(false);
        setDisableCode("");
      }, 2000);
    } catch (err: unknown) {
      console.error("Error deactivating 2FA:", err);
      const message =
        axios.isAxiosError(err) && typeof err.response?.data?.message === "string"
          ? err.response.data.message
          : "Incorrect code. Could not deactivate 2FA.";
      setErrorMessage(message);
    } finally {
      setLoading2Fa(false);
    }
  };

  return (
    <div className="border border-white/5 bg-[#211f1e] p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <ShieldCheck aria-hidden="true" className="size-4 text-[#fabc4d]" strokeWidth={1.5} />
            <span className="text-[10px] font-bold tracking-[1.5px] text-[#fabc4d] uppercase">
              ACCOUNT SECURITY
            </span>
          </div>
          <h3 className="mt-1 text-[16px] text-[#e6e1df]">Two-Factor Authentication (2FA)</h3>
          <p className="mt-1 text-[12px] leading-relaxed text-[#a88a83]">
            {user?.isTwoFactorEnabled
              ? "Your account is protected with two-step verification."
              : "Add a temporary code to protect access to your account."}
          </p>
        </div>

        {user?.isTwoFactorEnabled ? (
          <div className="flex shrink-0 flex-row items-center gap-2 sm:flex-col sm:items-end">
            <span className="inline-flex items-center gap-1.5 border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] tracking-[0.8px] text-emerald-400 uppercase">
              <span className="size-1.5 rounded-full bg-emerald-400" />
              Activated
            </span>
            <button
              type="button"
              onClick={() => {
                setErrorMessage("");
                setDisableCode("");
                setShowDisableModal(true);
                setShow2FaModal(false);
              }}
              className="border border-red-500/30 bg-red-950/30 px-2.5 py-1 text-[10px] tracking-[0.5px] text-red-300 uppercase hover:bg-red-950/50"
            >
              Deactivate
            </button>
          </div>
        ) : (
          <Button
            type="button"
            disabled={loading2Fa}
            onClick={() => void handleStart2FA()}
            className="shrink-0 self-start bg-[#ef6540] px-3 py-1.5 text-[11px] tracking-[0.5px] text-[#611300] uppercase transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {loading2Fa ? "Loading..." : "Activate"}
          </Button>
        )}
      </div>

      {show2FaModal && (
        <div className="mt-4 border border-white/5 bg-[#141312] p-4">
          <h4 className="text-[14px] text-[#e6e1df]">Set up your Authenticator app</h4>
          <p className="mt-1 text-[12px] text-[#a88a83]">
            Scan the QR code or enter the key manually.
          </p>
          {errorMessage && (
            <div className="mt-3 border border-red-500/30 bg-red-950/40 p-2 text-xs text-red-200">
              {errorMessage}
            </div>
          )}
          {isSuccess ? (
            <div className="mt-4 border border-green-500/30 bg-green-950/40 p-3 text-center text-sm text-green-300">
              2FA activated successfully!
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {qrCodeImage && (
                <div className="mx-auto w-fit bg-white p-2">
                  <img src={qrCodeImage} alt="2FA QR Code" className="h-36 w-36" />
                </div>
              )}
              <div>
                <span className="text-[10px] tracking-[1px] text-[#a88a83] uppercase">
                  Secret key
                </span>
                <p className="mt-0.5 font-mono text-xs break-all text-[#ffb4a1] select-all">
                  {secret}
                </p>
              </div>
              <form onSubmit={(event) => void handleConfirm2FA(event)} className="space-y-3">
                <label className="block text-[10px] tracking-[1px] text-[#a88a83] uppercase">
                  6-digit code
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="123456"
                    value={twoFactorCode}
                    onChange={(event) => setTwoFactorCode(event.target.value.replace(/\D/g, ""))}
                    className="mt-1 w-full border border-white/10 bg-[#0f0e0d] px-3 py-2 text-center font-mono text-lg tracking-widest text-[#e6e1df] outline-none focus:border-[#fabc4d]"
                  />
                </label>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={loading2Fa}
                    className="flex-1 bg-[#ef6540] py-2 text-[11px] tracking-[0.5px] text-[#611300] uppercase hover:opacity-90 disabled:opacity-50"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setShow2FaModal(false)}
                    className="border border-white/10 bg-[#211f1e] px-3 py-2 text-[11px] text-[#a88a83] uppercase hover:text-[#e6e1df]"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {showDisableModal && (
        <div className="mt-4 border border-white/5 bg-[#141312] p-4">
          <h4 className="text-[14px] text-[#e6e1df]">Deactivate 2FA</h4>
          <p className="mt-1 text-[12px] text-[#a88a83]">
            Enter the 6-digit code from your app.
          </p>
          {errorMessage && (
            <div className="mt-3 border border-red-500/30 bg-red-950/40 p-2 text-xs text-red-200">
              {errorMessage}
            </div>
          )}
          {isSuccess ? (
            <div className="mt-4 border border-green-500/30 bg-green-950/40 p-3 text-center text-sm text-green-300">
              2FA deactivated successfully!
            </div>
          ) : (
            <form onSubmit={(event) => void handleDisable2FA(event)} className="mt-4 space-y-3">
              <label className="block text-[10px] tracking-[1px] text-[#a88a83] uppercase">
                6-digit code
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="123456"
                  autoFocus
                  value={disableCode}
                  onChange={(event) => setDisableCode(event.target.value.replace(/\D/g, ""))}
                  className="mt-1 w-full border border-white/10 bg-[#0f0e0d] px-3 py-2 text-center font-mono text-lg tracking-widest text-[#e6e1df] outline-none focus:border-[#fabc4d]"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={loading2Fa}
                  className="flex-1 border border-red-500/40 bg-red-950/60 py-2 text-[11px] tracking-[0.5px] text-red-200 uppercase hover:bg-red-900/60 disabled:opacity-50"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setShowDisableModal(false)}
                  className="border border-white/10 bg-[#211f1e] px-3 py-2 text-[11px] text-[#a88a83] uppercase hover:text-[#e6e1df]"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

export default TwoFactorSettings;
