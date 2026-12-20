import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Camera,
  Check,
  Cloud,
  KeyRound,
  Lock,
  LogOut,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import {
  getDueNotificationEnabled,
  setDueNotificationEnabled,
} from '../utils/reminders';
import { createEmptyState } from '../data/seed';
import { updateCloudUserProfile } from '../services/firestoreFinance';
import { FinanceState } from '../types/finance';
import {
  AuthUser,
  isAdminUser,
  isGuestUser,
  listLocalFinanceBackups,
  LocalFinanceBackupSummary,
  persistGuestProfileMetadata,
} from '../utils/auth';
import {
  clearAppPin,
  hasAppPin,
  isValidPinFormat,
  markSessionPinUnlocked,
  setAppPin,
} from '../utils/pinLock';
import { ConfirmDialog } from './ConfirmDialog';
import { ModalPortal } from './ModalPortal';
import { PWAInstallButton } from './PWAInstallButton';
import { getInitials, resizeImageFileToAvatarDataUrl, UserAvatar } from './UserAvatar';

export { getInitials };

interface ProfileModalProps {
  isOpen: boolean;
  user: AuthUser;
  walletCount: number;
  transactionCount: number;
  onClose: () => void;
  onUpdateUser: (updatedUser: AuthUser) => void;
  onImportState?: (state: FinanceState) => void;
  onOpenAdmin?: () => void;
  onUpgradeToGoogle?: () => Promise<void>;
  onRequestLogout: () => void;
  onDeleteAccount?: () => Promise<void>;
  onLockApp?: () => void;
}

function formatJoinDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Baru bergabung';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function ProfileModal({
  isOpen,
  user,
  walletCount,
  transactionCount,
  onClose,
  onUpdateUser,
  onImportState,
  onOpenAdmin,
  onUpgradeToGoogle,
  onRequestLogout,
  onDeleteAccount,
  onLockApp,
}: ProfileModalProps) {
  const isGuest = isGuestUser(user);
  const [nameInput, setNameInput] = useState(user.name);
  const [nameSaving, setNameSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [pendingAvatarUrl, setPendingAvatarUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedLocalId, setSelectedLocalId] = useState('');
  const [migrateMsg, setMigrateMsg] = useState('');
  const [upgradingGoogle, setUpgradingGoogle] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteErr, setDeleteErr] = useState('');
  const [confirmAction, setConfirmAction] = useState<
    'name' | 'save-avatar' | 'remove-avatar' | 'migrate-local' | 'delete-account' | 'remove-pin' | null
  >(null);
  const [pinEnabled, setPinEnabled] = useState(() => hasAppPin(user.id));
  const [pinFormOpen, setPinFormOpen] = useState(false);
  const [pinDraft, setPinDraft] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinQuestion, setPinQuestion] = useState('Nama kucing pertama');
  const [pinKeyword, setPinKeyword] = useState('');
  const [pinErr, setPinErr] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const [pinRecoveryCode, setPinRecoveryCode] = useState<string | null>(null);
  const [pinBusy, setPinBusy] = useState(false);
  const [dueNotifEnabled, setDueNotifEnabled] = useState(() => getDueNotificationEnabled(user.id));
  const [dueNotifFeedback, setDueNotifFeedback] = useState('');

  const localBackups: LocalFinanceBackupSummary[] = useMemo(() => {
    if (!isOpen || isGuest) return [];
    return listLocalFinanceBackups(window.localStorage, user.identifier);
  }, [isOpen, isGuest, user.identifier]);

  useEffect(() => {
    if (isOpen) {
      setNameInput(user.name);
      setNameSaving(false);
      setProfileMsg('');
      setProfileErr('');
      setPendingAvatarUrl(null);
      setAvatarBusy(false);
      setMigrateMsg('');
      setDeletingAccount(false);
      setDeleteErr('');
      setConfirmAction(null);
      setPinEnabled(hasAppPin(user.id));
      setPinFormOpen(false);
      setPinDraft('');
      setPinConfirm('');
      setPinQuestion('Nama kucing pertama');
      setPinKeyword('');
      setPinErr('');
      setPinMsg('');
      setPinRecoveryCode(null);
      setDueNotifEnabled(getDueNotificationEnabled(user.id));
      setDueNotifFeedback('');
    }
  }, [isOpen, user.id, user.name]);

  useEffect(() => {
    if (localBackups.length > 0 && !selectedLocalId) {
      setSelectedLocalId(localBackups[0].userId);
    }
  }, [localBackups, selectedLocalId]);

  if (!isOpen) return null;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    if (nameInput.trim().length < 2) {
      setProfileErr('Nama lengkap minimal 2 karakter.');
      return;
    }
    setConfirmAction('name');
  };

  const executeSaveName = async () => {
    setConfirmAction(null);
    setNameSaving(true);
    try {
      const cleanName = nameInput.trim();
      if (isGuest) {
        const updated = { ...user, name: cleanName };
        persistGuestProfileMetadata(updated);
        onUpdateUser(updated);
      } else {
        await updateCloudUserProfile(user.id, { name: cleanName });
        onUpdateUser({ ...user, name: cleanName });
      }
      setProfileMsg('Nama profil berhasil diperbarui.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setNameSaving(false);
    }
  };

  const handleSelectAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProfileMsg('');
    setProfileErr('');
    setAvatarBusy(true);
    try {
      const resized = await resizeImageFileToAvatarDataUrl(file);
      setPendingAvatarUrl(resized);
      setConfirmAction('save-avatar');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Gagal memproses foto profil.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const executeSaveAvatar = async () => {
    setConfirmAction(null);
    if (!pendingAvatarUrl) return;
    setAvatarBusy(true);
    try {
      if (isGuest) {
        const updated = { ...user, avatarUrl: pendingAvatarUrl };
        persistGuestProfileMetadata(updated);
        onUpdateUser(updated);
      } else {
        await updateCloudUserProfile(user.id, { avatarUrl: pendingAvatarUrl });
        onUpdateUser({ ...user, avatarUrl: pendingAvatarUrl });
      }
      setPendingAvatarUrl(null);
      setProfileMsg('Foto profil berhasil diperbarui.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Gagal menyimpan foto profil.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const executeRemoveAvatar = async () => {
    setConfirmAction(null);
    setAvatarBusy(true);
    try {
      if (isGuest) {
        const updated = { ...user, avatarUrl: undefined };
        persistGuestProfileMetadata(updated);
        onUpdateUser(updated);
      } else {
        await updateCloudUserProfile(user.id, { avatarUrl: null });
        onUpdateUser({ ...user, avatarUrl: undefined });
      }
      setPendingAvatarUrl(null);
      setProfileMsg('Foto profil dihapus.');
    } catch (err) {
      setProfileErr(err instanceof Error ? err.message : 'Gagal menghapus foto profil.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const executeMigrateLocalBackup = () => {
    setConfirmAction(null);
    const chosen = localBackups.find((b) => b.userId === selectedLocalId) || localBackups[0];
    if (!chosen || !onImportState) return;
    try {
      const parsed = JSON.parse(chosen.rawJson) as Partial<FinanceState>;
      const base = createEmptyState();
      onImportState({
        wallets: Array.isArray(parsed.wallets) ? parsed.wallets : [],
        categories: Array.isArray(parsed.categories) && parsed.categories.length > 0 ? parsed.categories : base.categories,
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        budgets: Array.isArray(parsed.budgets) ? parsed.budgets : [],
        goals: Array.isArray(parsed.goals) ? parsed.goals : [],
        debts: Array.isArray(parsed.debts) ? parsed.debts : [],
        bills: Array.isArray(parsed.bills) ? parsed.bills : [],
      });
      setMigrateMsg(`Data browser "${chosen.name}" berhasil disalin ke akun Google Anda.`);
    } catch {
      setProfileErr('Gagal memigrasikan data lama ke akun Google.');
    }
  };

  const executeDeleteAccount = async () => {
    setConfirmAction(null);
    if (!onDeleteAccount) return;
    setDeleteErr('');
    setDeletingAccount(true);
    try {
      await onDeleteAccount();
    } catch (err) {
      setDeleteErr(
        err instanceof Error
          ? err.message
          : 'Gagal menghapus akun. Silakan coba lagi atau login ulang terlebih dahulu.'
      );
      setDeletingAccount(false);
    }
  };

  const selectedBackup = localBackups.find((b) => b.userId === selectedLocalId) || localBackups[0];

  return (
    <ModalPortal onClose={onClose}>
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget && !deletingAccount) onClose();
        }}
        className="animate-modal-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3.5 sm:p-5"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
      >
        <div className="animate-modal-panel w-full max-w-lg bg-white rounded-2xl nb-card max-h-[90dvh] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-5 sm:px-6 py-4 sm:py-5 border-b-2 border-black bg-[#FDE047] text-black flex items-start justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3.5 min-w-0">
              <UserAvatar
                name={user.name}
                avatarUrl={pendingAvatarUrl || user.avatarUrl}
                className="w-12 h-12 rounded-xl text-base"
              />
              <div className="min-w-0">
                <h2 id="profile-modal-title" className="text-lg font-display font-extrabold text-black truncate">
                  {user.name}
                </h2>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold text-black/80 mt-0.5">
                  <span className="truncate">{isGuest ? 'Mode Tamu' : 'Pengaturan Akun'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-black font-extrabold">
                    <Cloud className="w-3.5 h-3.5 shrink-0" />
                    <span>{isGuest ? 'Tersimpan di Browser' : 'Akun Google'}</span>
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup profil"
              className="btn-press w-9 h-9 rounded-lg border-2 border-black bg-white hover:bg-neutral-100 text-black flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 sm:p-6 space-y-6 overflow-y-auto flex-1">
            {/* Account Summary Stats */}
            <div className="grid grid-cols-1 min-[360px]:grid-cols-3 gap-3 bg-neutral-50 rounded-xl p-3.5 border-2 border-black">
              <div>
                <div className="text-[11px] font-bold text-neutral-600">Dompet Aktif</div>
                <div className="text-lg font-extrabold font-mono text-black tabular-nums mt-0.5">{walletCount}</div>
              </div>
              <div>
                <div className="text-[11px] font-bold text-neutral-600">Transaksi</div>
                <div className="text-lg font-extrabold font-mono text-black tabular-nums mt-0.5">{transactionCount}</div>
              </div>
              <div>
                <div className="text-[11px] font-bold text-neutral-600">Bergabung</div>
                <div className="text-xs font-extrabold text-black mt-1.5 truncate">
                  {formatJoinDate(user.createdAt)}
                </div>
              </div>
            </div>

            {/* Aplikasi (PWA) */}
            <div className="space-y-3">
              <h3 className="text-sm font-display font-extrabold text-black flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-[#38BDF8] text-black border border-black flex items-center justify-center">
                  <Smartphone className="w-3.5 h-3.5" />
                </span>
                <span>Aplikasi Perangkat (PWA)</span>
              </h3>
              <div className="rounded-xl bg-neutral-50 border-2 border-black p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  <div className="text-xs font-extrabold text-black">Pasang ke Layar Utama</div>
                  <div className="text-[11px] font-medium text-neutral-600">
                    Buka Catatan langsung dari layar utama HP atau komputer
                  </div>
                </div>
                <PWAInstallButton variant="settings" />
              </div>
            </div>

            {/* Foto Profil */}
            <div className="pt-5 border-t-2 border-black space-y-3">
              <h3 className="text-sm font-display font-extrabold text-black flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-[#C4B5FD] text-black border border-black flex items-center justify-center">
                  <Camera className="w-3.5 h-3.5" />
                </span>
                <span>Foto Profil</span>
              </h3>
              <div className="flex flex-wrap items-center justify-between gap-3 bg-neutral-50 border-2 border-black rounded-xl p-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <UserAvatar
                    name={user.name}
                    avatarUrl={pendingAvatarUrl || user.avatarUrl}
                    className="w-12 h-12 rounded-xl text-base"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-black">
                      {user.avatarUrl ? 'Foto profil aktif' : 'Menggunakan inisial nama'}
                    </div>
                    <div className="text-[11px] font-medium text-neutral-600 mt-0.5">
                      Format PNG, JPG, atau WEBP (otomatis disesuaikan 256×256)
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleSelectAvatarFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={avatarBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-press inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border-2 border-black hover:bg-[#FDE047] nb-shadow-xs text-black text-xs font-bold whitespace-nowrap"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{avatarBusy ? 'Memproses...' : user.avatarUrl ? 'Ganti Foto' : 'Pilih Foto'}</span>
                  </button>
                  {user.avatarUrl && (
                    <button
                      type="button"
                      disabled={avatarBusy}
                      onClick={() => setConfirmAction('remove-avatar')}
                      className="btn-press inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FB7185] hover:bg-rose-400 border-2 border-black nb-shadow-xs text-black text-xs font-extrabold whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus Foto</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Update Display Name */}
            <form onSubmit={handleSaveName} className="pt-5 border-t-2 border-black space-y-3">
              <h3 className="text-sm font-display font-extrabold text-black flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-[#34D399] text-black border border-black flex items-center justify-center">
                  <User className="w-3.5 h-3.5" />
                </span>
                <span>Informasi Profil</span>
              </h3>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="flex-1">
                  <label htmlFor="profile-name-input" className="sr-only">
                    Nama Lengkap
                  </label>
                  <input
                    id="profile-name-input"
                    type="text"
                    maxLength={80}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Nama lengkap"
                    className="w-full px-3.5 py-2.5 text-sm font-semibold text-black bg-white border-2 border-black rounded-xl focus:outline-none focus:bg-[#FFFBEB]"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={nameSaving}
                  className="btn-press px-4 py-2.5 rounded-xl bg-[#34D399] hover:bg-[#10B981] border-2 border-black nb-shadow-xs disabled:opacity-60 text-black text-sm font-extrabold whitespace-nowrap shrink-0"
                >
                  {nameSaving ? 'Menyimpan...' : 'Simpan Nama'}
                </button>
              </div>
              {profileErr && (
                <p role="alert" className="text-xs font-bold text-black bg-[#FB7185] border-2 border-black rounded-lg px-3 py-2">
                  {profileErr}
                </p>
              )}
              {profileMsg && (
                <p className="text-xs font-extrabold text-emerald-700 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  <span>{profileMsg}</span>
                </p>
              )}
            </form>

            {/* Optional Migrate Legacy Local Browser Data into Google Account */}
            {localBackups.length > 0 && onImportState && (
              <div className="pt-5 border-t-2 border-black space-y-3">
                <h3 className="text-sm font-display font-extrabold text-black flex items-center gap-2">
                  <span className="w-6 h-6 rounded-md bg-[#FDE047] text-black border border-black flex items-center justify-center">
                    <Upload className="w-3.5 h-3.5" />
                  </span>
                  <span>Impor Data Lama Browser Ini</span>
                </h3>
                <p className="text-xs font-medium text-neutral-600 leading-relaxed">
                  Ditemukan catatan keuangan lama pada browser ini. Anda bisa menyalinnya ke akun Google Anda.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={selectedLocalId}
                    onChange={(e) => setSelectedLocalId(e.target.value)}
                    className="flex-1 px-3 py-2 text-xs font-semibold text-black bg-white border-2 border-black rounded-xl"
                  >
                    {localBackups.map((b) => (
                      <option key={b.userId} value={b.userId}>
                        {b.name} ({b.identifier}) — {b.walletCount} dompet, {b.transactionCount} transaksi
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setConfirmAction('migrate-local')}
                    className="btn-press px-3.5 py-2 rounded-xl bg-[#FDE047] hover:bg-yellow-300 border-2 border-black nb-shadow-xs text-black text-xs font-extrabold whitespace-nowrap shrink-0"
                  >
                    Salin ke Akun
                  </button>
                </div>
                {migrateMsg && (
                  <p className="text-xs font-extrabold text-emerald-700 flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    <span>{migrateMsg}</span>
                  </p>
                )}
              </div>
            )}

            {/* Keamanan & Kunci PIN */}
            <div className="pt-5 border-t-2 border-black space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-display font-extrabold text-black flex items-center gap-2">
                  <span className="w-6 h-6 rounded-md bg-[#FDE047] text-black border border-black flex items-center justify-center">
                    <Lock className="w-3.5 h-3.5" />
                  </span>
                  <span>Kunci PIN Keamanan</span>
                </h3>
                <span
                  className={`text-xs font-extrabold ${
                    pinEnabled ? 'text-emerald-700' : 'text-neutral-600'
                  }`}
                >
                  {pinEnabled ? 'Aktif' : 'Nonaktif'}
                </span>
              </div>

              <div className="rounded-xl border-2 border-black bg-neutral-50 p-3.5 space-y-3">
                <p className="text-xs font-medium text-neutral-700 leading-relaxed">
                  Lindungi saldo dan catatan transaksi dengan PIN 4–6 angka khusus di perangkat ini setiap kali aplikasi dibuka.
                </p>

                {pinMsg && (
                  <p className="text-xs font-extrabold text-emerald-700 flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    <span>{pinMsg}</span>
                  </p>
                )}

                {pinRecoveryCode && (
                  <div className="rounded-xl border-2 border-black bg-[#FDE047] p-3 space-y-1">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-black">
                      Kode Pemulihan PIN (Simpan Baik-Baik)
                    </div>
                    <div className="text-base font-extrabold font-mono tracking-widest text-black select-all">
                      {pinRecoveryCode}
                    </div>
                    <p className="text-[11px] font-semibold text-neutral-800">
                      Gunakan kode ini jika lupa PIN, atau verifikasi ulang lewat akun Google Anda.
                    </p>
                  </div>
                )}

                {pinErr && (
                  <p role="alert" className="text-xs font-bold text-black bg-[#FB7185] border-2 border-black rounded-lg px-3 py-2">
                    {pinErr}
                  </p>
                )}

                {pinFormOpen ? (
                  <div className="space-y-2.5 bg-white border-2 border-black rounded-xl p-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label htmlFor="pin-draft" className="block text-[11px] font-extrabold uppercase text-neutral-700 mb-1">
                          PIN Baru (4–6 angka)
                        </label>
                        <input
                          id="pin-draft"
                          type="password"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={6}
                          value={pinDraft}
                          onChange={(e) => setPinDraft(e.target.value.replace(/[^\d]/g, ''))}
                          placeholder="Contoh: 1234"
                          className="w-full h-10 px-3 text-sm font-extrabold font-mono tracking-widest text-black bg-white border-2 border-black rounded-lg"
                        />
                      </div>
                      <div>
                        <label htmlFor="pin-confirm" className="block text-[11px] font-extrabold uppercase text-neutral-700 mb-1">
                          Ulangi PIN
                        </label>
                        <input
                          id="pin-confirm"
                          type="password"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={6}
                          value={pinConfirm}
                          onChange={(e) => setPinConfirm(e.target.value.replace(/[^\d]/g, ''))}
                          placeholder="Ulangi angka"
                          className="w-full h-10 px-3 text-sm font-extrabold font-mono tracking-widest text-black bg-white border-2 border-black rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="pt-2 border-t-2 border-black/15 space-y-2">
                      <div>
                        <label htmlFor="pin-question" className="block text-[11px] font-extrabold uppercase text-neutral-700 mb-1">
                          Petunjuk / Pertanyaan Keamanan
                        </label>
                        <input
                          id="pin-question"
                          type="text"
                          maxLength={80}
                          value={pinQuestion}
                          onChange={(e) => setPinQuestion(e.target.value)}
                          placeholder="Contoh: Nama kucing pertama"
                          className="w-full h-9 px-3 text-xs font-bold text-black bg-white border-2 border-black rounded-lg"
                        />
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {[
                            'Nama kucing pertama',
                            'Kota kelahiran',
                            'Makanan favorit',
                            'Nama panggilan',
                          ].map((q) => (
                            <button
                              key={q}
                              type="button"
                              onClick={() => setPinQuestion(q)}
                              className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                                pinQuestion === q
                                  ? 'bg-[#FDE047] border-black text-black'
                                  : 'bg-neutral-50 border-neutral-300 text-neutral-700 hover:border-black'
                              }`}
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <label htmlFor="pin-keyword" className="block text-[11px] font-extrabold uppercase text-neutral-700 mb-1">
                          Kata Kunci Rahasia (Wajib untuk Reset PIN)
                        </label>
                        <input
                          id="pin-keyword"
                          type="text"
                          maxLength={60}
                          value={pinKeyword}
                          onChange={(e) => setPinKeyword(e.target.value)}
                          placeholder="Contoh: Mochi, Bandung, Bakso..."
                          className="w-full h-10 px-3 text-xs font-bold text-black bg-white border-2 border-black rounded-lg"
                        />
                        <p className="text-[10px] font-medium text-neutral-600 mt-1">
                          Kata kunci ini wajib dimasukkan sebelum login Google saat lupa PIN. Tidak sensitif huruf besar/kecil.
                        </p>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPinFormOpen(false);
                          setPinErr('');
                        }}
                        className="px-3 py-1.5 rounded-lg border-2 border-black bg-white text-xs font-bold text-black hover:bg-neutral-100"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={pinBusy}
                        onClick={() => {
                          setPinErr('');
                          setPinMsg('');
                          if (!isValidPinFormat(pinDraft)) {
                            setPinErr('Masukkan 4 hingga 6 angka PIN.');
                            return;
                          }
                          if (pinDraft !== pinConfirm) {
                            setPinErr('Konfirmasi PIN tidak sama.');
                            return;
                          }
                          if (pinKeyword.trim().length < 2) {
                            setPinErr('Masukkan kata kunci rahasia minimal 2 karakter (misal nama kucing).');
                            return;
                          }
                          setPinBusy(true);
                          void setAppPin(user.id, pinDraft, {
                            securityQuestion: pinQuestion.trim() || 'Kata kunci pribadi',
                            securityAnswer: pinKeyword,
                          })
                            .then(({ recoveryCode }) => {
                              markSessionPinUnlocked(user.id);
                              setPinEnabled(true);
                              setPinFormOpen(false);
                              setPinDraft('');
                              setPinConfirm('');
                              setPinKeyword('');
                              setPinRecoveryCode(recoveryCode);
                              setPinMsg('Kunci PIN & kata kunci keamanan berhasil disimpan.');
                            })
                            .catch((err) => {
                              setPinErr(err instanceof Error ? err.message : 'Gagal menyimpan PIN.');
                            })
                            .finally(() => setPinBusy(false));
                        }}
                        className="px-3.5 py-1.5 rounded-lg border-2 border-black bg-[#34D399] hover:bg-[#10B981] nb-shadow-xs text-xs font-extrabold text-black disabled:opacity-60"
                      >
                        {pinBusy ? 'Menyimpan...' : 'Simpan PIN'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPinErr('');
                        setPinMsg('');
                        setPinDraft('');
                        setPinConfirm('');
                        setPinQuestion('Nama kucing pertama');
                        setPinKeyword('');
                        setPinFormOpen(true);
                      }}
                      className="btn-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FDE047] hover:bg-yellow-300 border-2 border-black nb-shadow-xs text-black text-xs font-extrabold"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>{pinEnabled ? 'Ubah PIN' : 'Aktifkan PIN'}</span>
                    </button>
                    {pinEnabled && onLockApp && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onLockApp();
                        }}
                        className="btn-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#38BDF8] border-2 border-black nb-shadow-xs text-black text-xs font-extrabold"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Kunci Sekarang</span>
                      </button>
                    )}
                    {pinEnabled && (
                      <button
                        type="button"
                        onClick={() => {
                          setPinErr('');
                          setPinMsg('');
                          setConfirmAction('remove-pin');
                        }}
                        className="btn-press inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#FB7185] border-2 border-black text-black text-xs font-bold"
                      >
                        <span>Matikan PIN</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Pengingat Tagihan & Notifikasi Browser */}
            <div className="pt-5 border-t-2 border-black space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-display font-extrabold text-black flex items-center gap-2">
                  <span className="w-6 h-6 rounded-md bg-[#34D399] text-black border border-black flex items-center justify-center">
                    <Bell className="w-3.5 h-3.5" />
                  </span>
                  <span>Notifikasi Pengingat Tagihan</span>
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setDueNotifFeedback('');
                    if (dueNotifEnabled) {
                      setDueNotificationEnabled(user.id, false);
                      setDueNotifEnabled(false);
                      setDueNotifFeedback('Notifikasi pengingat dimatikan.');
                      return;
                    }
                    if (typeof Notification === 'undefined') {
                      setDueNotifFeedback('Browser ini belum mendukung notifikasi.');
                      return;
                    }
                    if (Notification.permission === 'granted') {
                      setDueNotificationEnabled(user.id, true);
                      setDueNotifEnabled(true);
                      setDueNotifFeedback('Notifikasi pengingat aktif.');
                      return;
                    }
                    void Notification.requestPermission().then((perm) => {
                      if (perm === 'granted') {
                        setDueNotificationEnabled(user.id, true);
                        setDueNotifEnabled(true);
                        setDueNotifFeedback('Notifikasi pengingat aktif.');
                      } else {
                        setDueNotifFeedback('Izin notifikasi ditolak di browser.');
                      }
                    });
                  }}
                  className={`btn-press px-3 py-1.5 rounded-lg border-2 border-black text-xs font-extrabold ${
                    dueNotifEnabled
                      ? 'bg-[#34D399] text-black nb-shadow-xs'
                      : 'bg-white hover:bg-[#FDE047] text-black'
                  }`}
                >
                  {dueNotifEnabled ? 'Aktif' : 'Aktifkan'}
                </button>
              </div>
              <p className="text-xs font-medium text-neutral-700 leading-relaxed">
                Tampilkan pengingat browser otomatis saat ada tagihan atau utang yang jatuh tempo.
              </p>
              {dueNotifFeedback && (
                <p className="text-xs font-bold text-emerald-700">{dueNotifFeedback}</p>
              )}
            </div>

            {/* Account Storage Info */}
            <div className="pt-5 border-t-2 border-black space-y-3">
              <h3 className="text-sm font-display font-extrabold text-black flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-[#38BDF8] text-black border border-black flex items-center justify-center">
                  <Cloud className="w-3.5 h-3.5" />
                </span>
                <span>{isGuest ? 'Mode Tamu & Akun Google' : 'Penyimpanan Akun'}</span>
              </h3>
              {isGuest ? (
                <div className="rounded-xl border-2 border-black bg-[#38BDF8]/20 p-3.5 space-y-3">
                  <p className="text-xs font-medium text-neutral-800 leading-relaxed">
                    Saat ini Anda menggunakan <strong>Mode Tamu</strong>. Catatan tersimpan di browser perangkat ini saja. Hubungkan akun Google kapan saja agar data tetap aman saat pindah perangkat.
                  </p>
                  {onUpgradeToGoogle && (
                    <button
                      type="button"
                      disabled={upgradingGoogle}
                      onClick={() => {
                        setProfileErr('');
                        setUpgradingGoogle(true);
                        void onUpgradeToGoogle()
                          .then(() => {
                            onClose();
                          })
                          .catch((err) => {
                            setProfileErr(
                              err instanceof Error
                                ? err.message
                                : 'Gagal menghubungkan akun Google.'
                            );
                          })
                          .finally(() => {
                            setUpgradingGoogle(false);
                          });
                      }}
                      className="btn-press inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FDE047] hover:bg-yellow-300 border-2 border-black nb-shadow-xs disabled:opacity-60 text-black text-xs font-extrabold"
                    >
                      <Cloud className="w-3.5 h-3.5" />
                      <span>{upgradingGoogle ? 'Menghubungkan...' : 'Hubungkan Akun Google'}</span>
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-xs font-medium text-neutral-700 bg-neutral-50 border-2 border-black rounded-xl p-3.5 leading-relaxed">
                  Catatan Anda tersimpan dengan aman pada akun Google ini dan dapat dibuka kembali dari HP maupun komputer lain.
                </p>
              )}
            </div>

            {/* Admin Menu inside Settings (only for admin account) */}
            {isAdminUser(user) && onOpenAdmin && (
              <div className="pt-5 border-t-2 border-black space-y-3">
                <h3 className="text-sm font-display font-extrabold text-black flex items-center gap-2">
                  <span className="w-6 h-6 rounded-md bg-[#C4B5FD] text-black border border-black flex items-center justify-center">
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </span>
                  <span>Pengelola Akun (Admin)</span>
                </h3>
                <div className="rounded-xl border-2 border-black bg-[#C4B5FD]/35 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-xs font-extrabold text-black">
                      Panel Admin &amp; Kelola Akun
                    </div>
                    <p className="text-[11px] font-medium text-neutral-700 leading-relaxed">
                      Pantau pengguna terdaftar, nonaktifkan akses sementara, atau hapus data akun.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdmin();
                    }}
                    className="btn-press inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C4B5FD] hover:bg-violet-300 border-2 border-black nb-shadow-xs text-black text-xs font-extrabold whitespace-nowrap shrink-0"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Buka Panel Admin</span>
                  </button>
                </div>
              </div>
            )}

            {/* Delete Account Danger Zone */}
            {!isGuest && onDeleteAccount && (
              <div className="pt-5 border-t-2 border-black space-y-3">
                <h3 className="text-sm font-display font-extrabold text-rose-600 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Hapus Akun Permanen</span>
                </h3>
                <div className="rounded-xl border-2 border-black bg-[#FB7185]/20 p-3.5 space-y-3">
                  <p className="text-xs font-semibold text-black leading-relaxed">
                    Menghapus akun akan menghapus seluruh profil, dompet, transaksi, kategori, target, tagihan, dan catatan utang/piutang secara permanen serta memutus akun Google Anda dari Catatan.
                  </p>
                  {deleteErr && (
                    <p role="alert" className="text-xs font-bold text-black bg-[#FB7185] border-2 border-black rounded-lg px-3 py-2">
                      {deleteErr}
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={deletingAccount}
                    onClick={() => {
                      setDeleteErr('');
                      setConfirmAction('delete-account');
                    }}
                    className="btn-press inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#FB7185] hover:bg-rose-400 border-2 border-black nb-shadow-xs disabled:opacity-60 text-black text-xs font-extrabold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{deletingAccount ? 'Menghapus Akun...' : 'Hapus Akun Saya'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-5 sm:px-6 py-4 bg-neutral-50 border-t-2 border-black flex items-center justify-between gap-3 shrink-0">
            <button
              type="button"
              disabled={deletingAccount}
              onClick={onRequestLogout}
              className="btn-press inline-flex items-center gap-2 px-4 py-2 rounded-xl border-2 border-black bg-[#FB7185] hover:bg-rose-400 nb-shadow-xs text-sm font-extrabold text-black disabled:opacity-60 whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span>{isGuest ? 'Keluar Mode Tamu' : 'Keluar dari Akun'}</span>
            </button>
            <button
              type="button"
              disabled={deletingAccount}
              onClick={onClose}
              className="btn-press px-4 py-2 rounded-xl text-sm font-bold text-black bg-white border-2 border-black hover:bg-[#FDE047] nb-shadow-xs disabled:opacity-60 whitespace-nowrap"
            >
              Tutup
            </button>
          </div>
        </div>

        <ConfirmDialog
          isOpen={confirmAction !== null}
          variant={
            confirmAction === 'remove-avatar' ||
            confirmAction === 'delete-account' ||
            confirmAction === 'remove-pin'
              ? 'danger'
              : 'primary'
          }
          title={
            confirmAction === 'name'
              ? 'Simpan Perubahan Nama Profil?'
              : confirmAction === 'save-avatar'
              ? 'Simpan Foto Profil Baru?'
              : confirmAction === 'remove-avatar'
              ? 'Hapus Foto Profil?'
              : confirmAction === 'remove-pin'
              ? 'Matikan Kunci PIN Keamanan?'
              : confirmAction === 'delete-account'
              ? 'Hapus Akun Secara Permanen?'
              : 'Impor Data Lama ke Akun?'
          }
          description={
            confirmAction === 'name'
              ? `Ubah nama tampilan profil Anda menjadi "${nameInput.trim()}"?`
              : confirmAction === 'save-avatar'
              ? 'Terapkan foto profil yang Anda pilih ke akun Catatan Anda?'
              : confirmAction === 'remove-avatar'
              ? 'Foto profil kustom akan dihapus dan tampilan dikembalikan ke inisial nama Anda.'
              : confirmAction === 'remove-pin'
              ? 'Kunci PIN di perangkat ini akan dinonaktifkan sehingga aplikasi bisa langsung dibuka tanpa PIN.'
              : confirmAction === 'delete-account'
              ? `Semua data keuangan (${walletCount} dompet, ${transactionCount} transaksi) dan akun Google "${user.identifier}" di Catatan akan dihapus permanen dan tidak bisa dikembalikan. Google mungkin meminta konfirmasi login ulang.`
              : `Data keuangan dari catatan lama "${selectedBackup?.name || ''}" akan disalin ke akun ini dan menggantikan isi saat ini.`
          }
          confirmLabel={
            confirmAction === 'name'
              ? 'Ya, Simpan Nama'
              : confirmAction === 'save-avatar'
              ? 'Ya, Simpan Foto'
              : confirmAction === 'remove-avatar'
              ? 'Ya, Hapus Foto'
              : confirmAction === 'remove-pin'
              ? 'Ya, Matikan PIN'
              : confirmAction === 'delete-account'
              ? 'Ya, Hapus Akun Permanen'
              : 'Ya, Impor Data'
          }
          onCancel={() => {
            setPendingAvatarUrl(null);
            setConfirmAction(null);
          }}
          onConfirm={() => {
            if (confirmAction === 'name') {
              void executeSaveName();
            } else if (confirmAction === 'save-avatar') {
              void executeSaveAvatar();
            } else if (confirmAction === 'remove-avatar') {
              void executeRemoveAvatar();
            } else if (confirmAction === 'remove-pin') {
              clearAppPin(user.id);
              setPinEnabled(false);
              setPinMsg('Kunci PIN keamanan dimatikan.');
              setConfirmAction(null);
            } else if (confirmAction === 'migrate-local') {
              executeMigrateLocalBackup();
            } else if (confirmAction === 'delete-account') {
              void executeDeleteAccount();
            }
          }}
        />
      </div>
    </ModalPortal>
  );
}
