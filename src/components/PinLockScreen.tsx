import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Delete,
  KeyRound,
  Lock,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { AuthUser, isGuestUser } from '../utils/auth';
import {
  clearAppPin,
  getAppPinDigits,
  getPinSecurityQuestion,
  hasPinRecoveryCode,
  hasPinSecurityKeyword,
  verifyAppPin,
  verifyPinRecoveryCode,
  verifyPinSecurityKeyword,
} from '../utils/pinLock';
import { ConfirmDialog } from './ConfirmDialog';
import { UserAvatar } from './UserAvatar';

interface PinLockScreenProps {
  user: AuthUser;
  onUnlock: () => void;
  onSignOut: () => void;
  onResetPinWithGoogle?: () => Promise<void>;
  onResetGuestWithPin?: () => void;
}

export function PinLockScreen({
  user,
  onUnlock,
  onSignOut,
  onResetPinWithGoogle,
  onResetGuestWithPin,
}: PinLockScreenProps) {
  const isGuest = isGuestUser(user);
  const expectedDigits = getAppPinDigits(user.id);
  const hasRecovery = hasPinRecoveryCode(user.id);
  const hasKeyword = hasPinSecurityKeyword(user.id);
  const securityQuestion = getPinSecurityQuestion(user.id);

  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [attempts, setAttempts] = useState(0);

  const [forgotMode, setForgotMode] = useState(false);
  const [keywordInput, setKeywordInput] = useState('');
  const [keywordVerified, setKeywordVerified] = useState(false);
  const [recoveryInput, setRecoveryInput] = useState('');
  const [recoveryErr, setRecoveryErr] = useState('');
  const [resetBusy, setResetBusy] = useState(false);
  const [confirmGuestReset, setConfirmGuestReset] = useState(false);

  const handleDigit = (digit: string) => {
    if (checking || forgotMode || pin.length >= expectedDigits) return;
    setError('');
    setPin((prev) => prev + digit);
  };

  const handleBackspace = () => {
    if (checking || forgotMode || pin.length === 0) return;
    setError('');
    setPin((prev) => prev.slice(0, -1));
  };

  useEffect(() => {
    if (forgotMode || pin.length !== expectedDigits) return;
    let cancelled = false;
    setChecking(true);
    void verifyAppPin(user.id, pin)
      .then((ok) => {
        if (cancelled) return;
        if (ok) {
          onUnlock();
        } else {
          setAttempts((n) => n + 1);
          setPin('');
          setError('PIN tidak cocok. Coba lagi.');
        }
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pin, expectedDigits, forgotMode, user.id, onUnlock]);

  useEffect(() => {
    if (forgotMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleVerifyRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryErr('');
    if (!recoveryInput.trim()) {
      setRecoveryErr('Masukkan kode pemulihan 6 karakter.');
      return;
    }
    setResetBusy(true);
    try {
      const ok = await verifyPinRecoveryCode(user.id, recoveryInput);
      if (ok) {
        clearAppPin(user.id);
        onUnlock();
      } else {
        setRecoveryErr('Kode pemulihan tidak cocok.');
      }
    } finally {
      setResetBusy(false);
    }
  };

  const handleVerifyKeyword = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryErr('');
    if (!keywordInput.trim()) {
      setRecoveryErr('Masukkan kata kunci rahasia Anda.');
      return;
    }
    setResetBusy(true);
    try {
      const ok = await verifyPinSecurityKeyword(user.id, keywordInput);
      if (ok) {
        setKeywordVerified(true);
      } else {
        setKeywordVerified(false);
        setRecoveryErr('Kata kunci rahasia tidak cocok.');
      }
    } finally {
      setResetBusy(false);
    }
  };

  const handleGoogleReset = async () => {
    if (!onResetPinWithGoogle) return;
    if (hasKeyword && !keywordVerified) {
      setRecoveryErr('Verifikasi kata kunci rahasia terlebih dahulu.');
      return;
    }
    setRecoveryErr('');
    setResetBusy(true);
    try {
      await onResetPinWithGoogle();
    } catch (err) {
      setRecoveryErr(
        err instanceof Error
          ? err.message
          : 'Verifikasi Google gagal atau dibatalkan. Coba lagi.'
      );
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FEF9C3] text-black flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-2xl nb-card p-6 space-y-5">
        <div className="flex flex-col items-center text-center space-y-2.5">
          <div className="relative">
            <UserAvatar name={user.name} avatarUrl={user.avatarUrl} className="w-14 h-14 rounded-2xl text-lg" />
            <span className="w-6 h-6 rounded-full bg-[#34D399] border-2 border-black flex items-center justify-center absolute -bottom-1 -right-1">
              <Lock className="w-3.5 h-3.5 text-black" />
            </span>
          </div>
          <div>
            <h1 className="text-lg font-display font-extrabold text-black">
              {forgotMode ? 'Pemulihan Kunci PIN' : 'Catatan Terkunci'}
            </h1>
            <p className="text-xs font-semibold text-neutral-600 mt-0.5">
              {forgotMode
                ? `Reset PIN untuk akun ${user.name}`
                : `Masukkan PIN ${expectedDigits} digit untuk membuka data ${user.name}`}
            </p>
          </div>
        </div>

        {forgotMode ? (
          <div className="space-y-4">
            {!isGuest && onResetPinWithGoogle && (
              <div className="rounded-xl border-2 border-black bg-[#38BDF8]/20 p-3.5 space-y-2.5">
                <div className="text-xs font-extrabold text-black">
                  Verifikasi Kata Kunci &amp; Akun Google
                </div>
                {hasKeyword && !keywordVerified ? (
                  <form onSubmit={(e) => void handleVerifyKeyword(e)} className="space-y-2">
                    <p className="text-[11px] font-medium text-neutral-700 leading-relaxed">
                      Pertanyaan keamanan: <strong>{securityQuestion}</strong>
                    </p>
                    <div className="flex gap-2">
                      <input
                        id="pin-security-keyword"
                        type="text"
                        maxLength={60}
                        value={keywordInput}
                        onChange={(e) => {
                          setKeywordInput(e.target.value);
                          setRecoveryErr('');
                        }}
                        placeholder="Masukkan kata kunci..."
                        className="flex-1 h-10 px-3 text-xs font-bold text-black bg-white border-2 border-black rounded-xl"
                      />
                      <button
                        type="submit"
                        disabled={resetBusy}
                        className="btn-press h-10 px-3 rounded-xl border-2 border-black bg-[#FDE047] hover:bg-yellow-300 nb-shadow-xs text-xs font-extrabold text-black shrink-0 disabled:opacity-60"
                      >
                        Cek
                      </button>
                    </div>
                    <p className="text-[10px] font-semibold text-neutral-600">
                      Masukkan kata kunci yang Anda buat saat mengatur PIN sebelum masuk lewat Google.
                    </p>
                  </form>
                ) : (
                  <>
                    {hasKeyword && keywordVerified && (
                      <div className="rounded-lg border-2 border-black bg-[#34D399]/35 px-2.5 py-1.5 text-[11px] font-extrabold text-black">
                        Kata kunci cocok! Silakan lanjutkan verifikasi Google.
                      </div>
                    )}
                    <p className="text-[11px] font-medium text-neutral-700 leading-relaxed">
                      Login ulang dengan akun Google <strong>{user.identifier}</strong> untuk langsung menghapus PIN lama tanpa kehilangan data apa pun.
                    </p>
                    <button
                      type="button"
                      disabled={resetBusy}
                      onClick={() => void handleGoogleReset()}
                      className="btn-press w-full h-10 rounded-xl border-2 border-black bg-[#34D399] hover:bg-[#10B981] nb-shadow-xs text-xs font-extrabold text-black disabled:opacity-60"
                    >
                      {resetBusy ? 'Memverifikasi Google...' : 'Reset PIN lewat Google'}
                    </button>
                  </>
                )}
              </div>
            )}

            {hasRecovery && (
              <form
                onSubmit={(e) => void handleVerifyRecovery(e)}
                className="rounded-xl border-2 border-black bg-neutral-50 p-3.5 space-y-2.5"
              >
                <label
                  htmlFor="pin-recovery-code"
                  className="block text-xs font-extrabold text-black"
                >
                  {isGuest ? 'Masukkan Kode Pemulihan' : 'Atau Gunakan Kode Pemulihan'}
                </label>
                <div className="flex gap-2">
                  <input
                    id="pin-recovery-code"
                    type="text"
                    maxLength={8}
                    value={recoveryInput}
                    onChange={(e) => setRecoveryInput(e.target.value.toUpperCase())}
                    placeholder="Contoh: A7K9M2"
                    className="flex-1 h-10 px-3 text-sm font-extrabold font-mono tracking-widest uppercase text-black bg-white border-2 border-black rounded-xl"
                  />
                  <button
                    type="submit"
                    disabled={resetBusy}
                    className="btn-press h-10 px-3.5 rounded-xl border-2 border-black bg-[#FDE047] hover:bg-yellow-300 nb-shadow-xs text-xs font-extrabold text-black disabled:opacity-60 shrink-0"
                  >
                    Buka PIN
                  </button>
                </div>
              </form>
            )}

            {isGuest && onResetGuestWithPin && (
              <div className="rounded-xl border-2 border-black bg-[#FB7185]/20 p-3.5 space-y-2.5">
                <div className="text-xs font-extrabold text-black flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Lupa PIN &amp; Kode Pemulihan?</span>
                </div>
                <p className="text-[11px] font-medium text-neutral-700 leading-relaxed">
                  Karena Mode Tamu tidak terhubung ke email/Google, reset tanpa kode akan menghapus sesi tamu di browser ini agar Anda bisa masuk ulang.
                </p>
                <button
                  type="button"
                  disabled={resetBusy}
                  onClick={() => setConfirmGuestReset(true)}
                  className="btn-press w-full h-9 rounded-xl border-2 border-black bg-[#FB7185] hover:bg-rose-400 nb-shadow-xs text-xs font-extrabold text-black"
                >
                  Hapus PIN &amp; Reset Mode Tamu
                </button>
              </div>
            )}

            {recoveryErr && (
              <p
                role="alert"
                className="text-xs font-bold text-black bg-[#FB7185] border-2 border-black rounded-xl px-3 py-2"
              >
                {recoveryErr}
              </p>
            )}

            <div className="flex items-center justify-between pt-2 border-t-2 border-black text-xs">
              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setRecoveryErr('');
                }}
                className="inline-flex items-center gap-1 font-extrabold text-black hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali ke Keypad PIN</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1 font-bold text-neutral-600 hover:text-black"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar Akun</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* PIN Dots */}
            <div className="flex items-center justify-center gap-3 py-1" aria-label="Indikator digit PIN">
              {Array.from({ length: expectedDigits }).map((_, idx) => {
                const filled = idx < pin.length;
                return (
                  <span
                    key={idx}
                    className={`w-4 h-4 rounded-full border-2 border-black transition-all ${
                      filled ? 'bg-[#34D399] scale-110' : 'bg-neutral-100'
                    }`}
                  />
                );
              })}
            </div>

            {error && (
              <p
                role="alert"
                className="text-center text-xs font-extrabold text-black bg-[#FB7185] border-2 border-black rounded-xl px-3 py-2"
              >
                {error}
                {attempts >= 3 ? ' Ketuk "Lupa PIN?" di bawah untuk memulihkan.' : ''}
              </p>
            )}

            {/* Numeric Keypad */}
            <div className="grid grid-cols-3 gap-2.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  disabled={checking}
                  onClick={() => handleDigit(digit)}
                  className="btn-press h-13 rounded-xl border-2 border-black bg-white hover:bg-[#FDE047] nb-shadow-xs text-lg font-extrabold font-mono text-black disabled:opacity-60"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                disabled={checking || pin.length === 0}
                onClick={() => {
                  setPin('');
                  setError('');
                }}
                className="btn-press h-13 rounded-xl border-2 border-black bg-neutral-100 hover:bg-neutral-200 text-xs font-extrabold text-black disabled:opacity-45"
              >
                Ulangi
              </button>
              <button
                type="button"
                disabled={checking}
                onClick={() => handleDigit('0')}
                className="btn-press h-13 rounded-xl border-2 border-black bg-white hover:bg-[#FDE047] nb-shadow-xs text-lg font-extrabold font-mono text-black disabled:opacity-60"
              >
                0
              </button>
              <button
                type="button"
                disabled={checking || pin.length === 0}
                onClick={handleBackspace}
                aria-label="Hapus satu digit"
                className="btn-press h-13 rounded-xl border-2 border-black bg-white hover:bg-[#FB7185] nb-shadow-xs flex items-center justify-center text-black disabled:opacity-45"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>

            <div className="pt-2 border-t-2 border-black flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1 font-semibold text-neutral-600">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                Keamanan perangkat
              </span>
              <button
                type="button"
                onClick={() => {
                  setForgotMode(true);
                  setKeywordInput('');
                  setKeywordVerified(false);
                  setRecoveryErr('');
                  setRecoveryInput('');
                }}
                className="inline-flex items-center gap-1 font-extrabold text-rose-700 hover:underline"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Lupa PIN?</span>
              </button>
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        isOpen={confirmGuestReset}
        title="Hapus PIN & Reset Mode Tamu?"
        description="Semua data lokal Mode Tamu di browser ini beserta kunci PIN akan dihapus agar Anda dapat memulai kembali tanpa kunci."
        confirmLabel="Ya, Reset Sekarang"
        onCancel={() => setConfirmGuestReset(false)}
        onConfirm={() => {
          setConfirmGuestReset(false);
          clearAppPin(user.id);
          onResetGuestWithPin?.();
        }}
      />
    </div>
  );
}
