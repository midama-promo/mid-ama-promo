import React, { useState, useEffect } from 'react';
import { VideoSubmissions } from '../common/VideoSubmissions';
import {
  LogOut,
  UploadCloud,
  Search,
  Filter,
  Disc,
  Clock,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Play,
  Copy,
  Check,
  ExternalLink,
  ChevronRight,
  Layers,
  Calendar,
  Bell,
  Download,
  FileCheck,
  Eye,
  MessageSquare,
  Wallet,
  Banknote,
  ShieldAlert
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Release, ReleaseStatus, WithdrawalRequest } from '../../types';
import { api } from '../../services/api';
import { Logo } from '../common/Logo';
import { RoyaltyWithdrawalModal } from './RoyaltyWithdrawalModal';
import { PlanManagement } from './PlanManagement';

interface ClientDashboardProps {
  onOpenUpload: () => void;
  newlyCreatedRelease?: Release | null;
  onSelectRelease: (release: Release) => void;
  onOpenSharePage: (refNumber: string) => void;
  onOpenNotifications: () => void;
  onGoHome: () => void;
}

export const ClientDashboard: React.FC<ClientDashboardProps> = ({
  onOpenUpload,
  newlyCreatedRelease,
  onSelectRelease,
  onOpenSharePage,
  onOpenNotifications,
  onGoHome,
}) => {
  const { user, logout, isImpersonating, exitClientAccount } = useAuth();
  const isAccountRestricted = user?.status === 'disabled';
  const [releases, setReleases] = useState<Release[]>([]);
  const [catalogueEntries, setCatalogueEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [copiedRef, setCopiedRef] = useState<string | null>(null);
  const [royaltySummary, setRoyaltySummary] = useState({ totalEarnings: 0, pendingAmount: 0, paidAmount: 0, availableAmount: 0 });
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [withdrawalOpen, setWithdrawalOpen] = useState(false);
  const [spotifyClaimed, setSpotifyClaimed] = useState<boolean | null>(
    typeof user?.spotifyProfileClaimed === 'boolean' ? user.spotifyProfileClaimed : null
  );
  const [spotifyClaimSaving, setSpotifyClaimSaving] = useState(false);
  const [spotifyClaimMessage, setSpotifyClaimMessage] = useState<string | null>(null);
  const activePlan = user?.planId && user.planId !== 'free' && user.planExpiresAt && new Date(user.planExpiresAt).getTime() > Date.now() ? 'starter' : 'free';
  const isPaidDashboard = activePlan !== 'free';

  const fetchReleases = async (showSpinner = true) => {
    try {
      if (showSpinner) setLoading(true);
      setError(null);
      // Show the main catalogue as soon as it is available instead of waiting
      // for every request (including royalties) to finish.
      const [releaseRes, catalogueRes] = await Promise.all([
        api.getReleases().then(result => { setReleases(result.releases); return result; }),
        api.getClientCatalogue().then(result => { setCatalogueEntries(result.entries); return result; }),
      ]);
      // Main dashboard data is ready; don't make clients wait for royalty requests
      // before the release list becomes visible.
      if (showSpinner) setLoading(false);
      if (!isAccountRestricted) {
        const royaltyRes = await api.getRoyaltySummary();
        setRoyaltySummary({ totalEarnings: royaltyRes.totalEarnings, pendingAmount: royaltyRes.pendingAmount, paidAmount: royaltyRes.paidAmount, availableAmount: royaltyRes.availableAmount });
        setWithdrawals(royaltyRes.withdrawals || []);
      } else {
        setRoyaltySummary({ totalEarnings: 0, pendingAmount: 0, paidAmount: 0, availableAmount: 0 });
        setWithdrawals([]);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load releases.');
    } finally {
      if (showSpinner) setLoading(false);
    }
  };

  useEffect(() => {
    fetchReleases();
  }, [isAccountRestricted]);

  useEffect(() => {
    setSpotifyClaimed(typeof user?.spotifyProfileClaimed === 'boolean' ? user.spotifyProfileClaimed : null);
  }, [user?.spotifyProfileClaimed]);

  const saveSpotifyClaimStatus = async (claimed: boolean) => {
    if (spotifyClaimSaving) return;
    setSpotifyClaimSaving(true);
    setSpotifyClaimMessage(null);
    try {
      const result = await api.setSpotifyProfileClaimed(claimed);
      setSpotifyClaimed(result.user.spotifyProfileClaimed ?? claimed);
      setSpotifyClaimMessage(result.message);
    } catch (err: any) {
      setSpotifyClaimMessage(err.message || 'Could not save your confirmation. Please try again.');
    } finally {
      setSpotifyClaimSaving(false);
    }
  };

  // Listen to midama:release-submitted event for instantaneous dashboard update without refresh
  useEffect(() => {
    const handleReleaseSubmitted = (e: Event) => {
      const customEvent = e as CustomEvent<Release>;
      const newRel = customEvent.detail;
      if (newRel) {
        setReleases((prev) => {
          const filtered = prev.filter(
            (r) => r.id !== newRel.id && r.refNumber !== newRel.refNumber
          );
          return [newRel, ...filtered];
        });
        fetchReleases(false);
      }
    };

    window.addEventListener('midama:release-submitted', handleReleaseSubmitted);
    return () => {
      window.removeEventListener('midama:release-submitted', handleReleaseSubmitted);
    };
  }, []);

  useEffect(() => {
    const handleStatusUpdated = (e: Event) => {
      const updated = (e as CustomEvent<Release>).detail;
      if (updated?.id) setReleases(prev => prev.map(r => r.id === updated.id ? updated : r));
    };
    window.addEventListener('midama:release-status-updated', handleStatusUpdated);
    return () => window.removeEventListener('midama:release-status-updated', handleStatusUpdated);
  }, []);

  useEffect(() => {
    if (!newlyCreatedRelease) return;
    setReleases((current) => [
      newlyCreatedRelease,
      ...current.filter((release) => release.id !== newlyCreatedRelease.id && release.refNumber !== newlyCreatedRelease.refNumber),
    ]);
    void fetchReleases(false);
  }, [newlyCreatedRelease]);

  const handleCopyLink = (refNumber: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const url = `${window.location.origin}?ref=${refNumber}`;
    navigator.clipboard.writeText(url);
    setCopiedRef(refNumber);
    setTimeout(() => setCopiedRef(null), 2000);
  };

  const getStatusBadge = (status: ReleaseStatus) => {
    switch (status) {
      case 'Pending Review':
        return 'text-amber-400 bg-amber-950/40 border-amber-800/80';
      case 'Approved':
      case 'Review Passed':
        return 'text-emerald-400 bg-emerald-950/40 border-emerald-800/80';
      case 'Delivered':
        return 'text-cyan-300 bg-cyan-950/40 border-cyan-800/80';
      case 'Completed':
        return 'text-blue-400 bg-blue-950/40 border-blue-800/80';
      case 'Denied':
        return 'text-red-400 bg-red-950/40 border-red-800/80';
      case 'Corrections Required':
        return 'text-orange-400 bg-orange-950/40 border-orange-800/80';
      case 'Takedown Requested':
        return 'text-amber-300 bg-amber-950/40 border-amber-700/80';
      case 'Takedown Processing':
        return 'text-orange-300 bg-orange-950/40 border-orange-700/80';
      case 'Takedown Completed':
        return 'text-blue-300 bg-blue-950/40 border-blue-700/80';
      default:
        return 'text-neutral-300 bg-neutral-900 border-neutral-800';
    }
  };

  const filteredReleases = releases.filter((r) => {
    const matchesSearch =
      r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.refNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.primaryArtists.some((a) => a.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesStatus = statusFilter === 'All' || r.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className={`min-h-screen text-neutral-100 pb-20 transition-colors duration-500 ${activePlan === 'starter' ? 'bg-[radial-gradient(ellipse_at_top,_rgba(244,63,94,0.13),_transparent_45%),#08080d]' : 'bg-neutral-950'}`} data-plan-theme={activePlan}>
      <VideoSubmissions />
      
      {/* Admin Impersonation Notice Bar */}
      {isImpersonating && (
        <div className="bg-amber-400 text-neutral-950 px-4 py-2.5 text-xs font-bold flex items-center justify-between shadow-lg sticky top-0 z-40 border-b border-amber-500">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
            <span>Admin Support Session: Viewing client portal for <strong>{user?.name}</strong> ({user?.email})</span>
          </div>
          <button
            onClick={exitClientAccount}
            className="px-3 py-1 bg-neutral-950 hover:bg-neutral-800 text-white text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
          >
            ← Return to Admin Portal
          </button>
        </div>
      )}

      {/* Top Client Portal Bar */}
      <header className={`sticky top-0 z-30 backdrop-blur-md px-4 sm:px-6 lg:px-8 ${activePlan === 'starter' ? 'bg-[#13090d]/90 border-b border-rose-500/25' : 'bg-neutral-950/95 border-b border-neutral-800/80'}`}>
        <div className="max-w-7xl mx-auto flex items-center justify-between h-20">
          <div className="flex items-center gap-3">
            <Logo size="md" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-neutral-400 text-xs font-mono font-bold">
              <span>CLIENT DASHBOARD</span>
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">


            <a href="mailto:midnightamapiano@yahoo.com?subject=Mid-Ama%20Promo%20Query" className="hidden md:flex items-center gap-1.5 px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 hover:text-white text-xs font-semibold rounded-xl transition-colors" title="Contact Mid-Ama Promo">
              <MessageSquare className="w-3.5 h-3.5 text-red-400" />
              <span>Make a Query</span>
            </a>

            <button
              onClick={onGoHome}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-300 hover:text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
              title="View Public Homepage"
            >
              <Eye className="w-3.5 h-3.5 text-neutral-400" />
              <span className="hidden md:inline">View Public Site</span>
            </button>

            <button
              onClick={onOpenNotifications}
              className="p-2 text-neutral-400 hover:text-white hover:bg-neutral-900 rounded-xl transition-colors relative cursor-pointer"
              title="Notifications Audit Log"
            >
              <Bell className="w-5 h-5" />
            </button>

            {!isAccountRestricted && (
              <button
                type="button"
                onClick={onOpenUpload}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-red-950 transition-colors hover:bg-red-500"
                title="Submit a new audio release"
              >
                <UploadCloud className="h-4 w-4" />
                <span className="hidden sm:inline">Submit Audio Release</span>
                <span className="sm:hidden">Submit</span>
              </button>
            )}

            <button
              onClick={logout}
              className="p-2 text-neutral-400 hover:text-red-400 hover:bg-neutral-900 rounded-xl transition-colors cursor-pointer"
              title="Logout"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {!isAccountRestricted && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-5" aria-label="Audio release submission information">
          <div className="rounded-2xl border border-red-500/30 bg-red-950/20 p-4 sm:p-5">
            <p className="text-xs font-bold text-red-300">AUDIO RELEASE SUBMISSIONS</p>
            <p className="mt-1 text-xs leading-relaxed text-neutral-300">
              Submit your audio release metadata and exactly 1500 × 1500 px cover artwork here.
              MP3 files are not uploaded through this portal; audio masters are delivered separately.
            </p>
            <button type="button" onClick={onOpenUpload} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-500">
              <UploadCloud className="h-4 w-4" /> Submit Audio Release
            </button>
          </div>
        </section>
      )}

      {isPaidDashboard && !isAccountRestricted && (
        <div className={`mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-5`}>
          <div className={`relative overflow-hidden rounded-2xl border p-4 sm:p-5 border-rose-400/25 bg-gradient-to-r from-rose-950/60 via-neutral-950/90 to-fuchsia-950/40 shadow-xl shadow-rose-950/15`}>
            <div className={`absolute -right-8 -top-10 h-36 w-36 rounded-full blur-3xl bg-rose-500/20`} />
            <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div><p className={`text-[10px] font-black uppercase tracking-[0.24em] text-rose-300`}>{'PREMIUM EXPERIENCE'}</p><h2 className="mt-1 text-lg font-extrabold text-white">Your upgraded artist workspace is active.</h2><p className="mt-1 text-xs text-neutral-300">{'Premium studio theme, unlimited release submissions and artist profiles.'}</p></div>
              <span className={`inline-flex w-fit items-center rounded-full border px-3 py-2 text-xs font-bold border-rose-300/30 bg-rose-400/10 text-rose-100`}>PREMIUM MEMBER</span>
            </div>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
        {isAccountRestricted && (
          <div className="bg-red-950/30 border border-red-900/70 rounded-2xl p-5 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-950 border border-red-900 flex items-center justify-center shrink-0"><ShieldAlert className="w-5 h-5 text-red-400" /></div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-red-300">Account Banned / Terminated</h2>
                <p className="text-xs text-neutral-300 mt-1">Your Mid-Ama Promo client account has been deactivated by the administrator. Release submissions, royalty access, withdrawals, uploads, and other client actions are currently unavailable.</p>
                {user?.disabledReason && <div className="mt-3 p-3 bg-neutral-950/70 border border-red-900/50 rounded-xl text-xs text-red-200"><strong>Reason:</strong> {user.disabledReason}</div>}
                <p className="text-[11px] text-neutral-500 mt-3">If you believe this was done in error, contact Mid-Ama Promo administration.</p>
              </div>
            </div>
          </div>
        )}
        
        {/* Artist Profile Header / Welcome Banner */}
        <div className={`border rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative overflow-hidden ${activePlan === 'starter' ? 'bg-gradient-to-br from-rose-950/30 via-neutral-900/70 to-fuchsia-950/20 border-rose-500/25' : 'bg-neutral-900/60 border-neutral-800'}`}>
          <div className="absolute top-0 right-0 w-80 h-80 bg-red-600/5 rounded-full blur-3xl pointer-events-none" />

          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-neutral-950 border border-neutral-800 text-[11px] font-mono text-neutral-400">
              <span className={`w-2 h-2 rounded-full ${isAccountRestricted ? 'bg-red-500' : 'bg-emerald-500'}`} />
              <span>Client Portal</span>
              <span className="text-neutral-600">·</span>
              <span className="text-neutral-300 font-bold">{user?.email}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white font-['Space_Grotesk']">
              Welcome, {user?.name || 'Artist / Record Label'}
            </h1>

            <p className="text-xs sm:text-sm text-neutral-400 max-w-xl">
              This dashboard provides access to your existing Mid-Ama Promo catalogue and account information. Use our new Artist Distribution Portal for all new music distribution.
            </p>
          </div>

          <div className="flex items-center gap-3">
          </div>
        </div>

        {!isAccountRestricted && <PlanManagement />}

        {/* Spotify for Artists claim checklist */}
        {!isAccountRestricted && (
          <section aria-labelledby="spotify-claim-heading" className="rounded-2xl border border-emerald-900/60 bg-neutral-900/70 p-5 sm:p-6 shadow-lg">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-emerald-950/70 border border-emerald-800/70 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <h2 id="spotify-claim-heading" className="text-base sm:text-lg font-bold text-white">Claim your Spotify for Artists profile</h2>
                  <p className="text-sm text-neutral-300 mt-1 max-w-2xl">
                    Claim your artist profile so you can manage your image, view Spotify for Artists analytics and access artist tools. Sign in with your own Spotify account; never share your password with anyone.
                  </p>
                  <a href="https://artists.spotify.com/claim" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 mt-3 text-sm font-semibold text-emerald-400 hover:text-emerald-300 underline underline-offset-4">
                    Open Spotify for Artists claim page <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <p className="text-xs text-neutral-400 mt-3">Have you claimed your artist profile yet?</p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2 shrink-0">
                <button type="button" disabled={spotifyClaimSaving} onClick={() => saveSpotifyClaimStatus(true)} className={`px-4 py-2.5 rounded-xl border text-sm font-bold disabled:opacity-50 ${spotifyClaimed === true ? 'bg-emerald-900/60 border-emerald-600 text-emerald-100' : 'bg-neutral-800 border-neutral-600 text-neutral-100 hover:bg-neutral-700'}`}>
                  {spotifyClaimSaving && spotifyClaimed !== true ? 'Saving…' : 'Yes, claimed it'}
                </button>
                <button type="button" disabled={spotifyClaimSaving} onClick={() => saveSpotifyClaimStatus(false)} className={`px-4 py-2.5 rounded-xl border text-sm font-bold disabled:opacity-50 ${spotifyClaimed === false ? 'bg-amber-900/50 border-amber-600 text-amber-100' : 'bg-neutral-800 border-neutral-600 text-neutral-100 hover:bg-neutral-700'}`}>
                  {spotifyClaimSaving && spotifyClaimed !== false ? 'Saving…' : 'Not yet'}
                </button>
              </div>
            </div>
            {spotifyClaimMessage && <p role="status" className="text-xs text-neutral-300 mt-4">{spotifyClaimMessage}</p>}
            {spotifyClaimed === true && !spotifyClaimMessage && <p className="text-xs text-emerald-400 mt-4">Your confirmation is saved: profile claimed.</p>}
            {spotifyClaimed === false && !spotifyClaimMessage && <p className="text-xs text-amber-300 mt-4">Your confirmation is saved: profile not claimed yet.</p>}
          </section>
        )}

        {/* Customer Submission Status Metrics */}
        {releases.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-4 bg-neutral-900/60 border border-neutral-800 rounded-xl space-y-1">
              <span className="text-[10px] font-mono text-neutral-400 uppercase tracking-wider block">Total Submissions</span>
              <span className="text-2xl font-bold text-white font-['Space_Grotesk']">{releases.length}</span>
            </div>

            <div className="p-4 bg-amber-950/20 border border-amber-900/50 rounded-xl space-y-1">
              <span className="text-[10px] font-mono text-amber-400 uppercase tracking-wider block">Under Review</span>
              <span className="text-2xl font-bold text-amber-400 font-['Space_Grotesk']">
                {releases.filter(r => r.status === 'Pending Review').length}
              </span>
            </div>

            <div className="p-4 bg-orange-950/20 border border-orange-900/50 rounded-xl space-y-1">
              <span className="text-[10px] font-mono text-orange-400 uppercase tracking-wider block">Corrections Needed</span>
              <span className="text-2xl font-bold text-orange-400 font-['Space_Grotesk']">
                {releases.filter(r => r.status === 'Corrections Required').length}
              </span>
            </div>

            <div className="p-4 bg-emerald-950/20 border border-emerald-900/50 rounded-xl space-y-1">
              <span className="text-[10px] font-mono text-emerald-400 uppercase tracking-wider block">Approved</span>
              <span className="text-2xl font-bold text-emerald-400 font-['Space_Grotesk']">
                {releases.filter(r => r.status === 'Approved').length}
              </span>
            </div>

            <div className="p-4 bg-blue-950/20 border border-blue-900/50 rounded-xl space-y-1 col-span-2 sm:col-span-1">
              <span className="text-[10px] font-mono text-blue-400 uppercase tracking-wider block">Completed</span>
              <span className="text-2xl font-bold text-blue-400 font-['Space_Grotesk']">
                {releases.filter(r => r.status === 'Completed').length}
              </span>
            </div>
          </div>
        )}

        {/* Administrator Feedback / Actions Notice if any release requires corrections */}
        {releases.some(r => r.status === 'Corrections Required' && r.adminNotes) && (
          <div className="p-4 bg-orange-950/30 border border-orange-800/80 rounded-2xl space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-orange-400 text-xs font-bold font-['Space_Grotesk']">
                <AlertTriangle className="w-4 h-4" />
                <span>Action Required: Administrator Feedback</span>
              </div>
              <span className="text-[10px] font-mono text-orange-400">Please review & update</span>
            </div>
            {releases.filter(r => r.status === 'Corrections Required' && r.adminNotes).map(r => (
              <div
                key={r.id}
                onClick={() => onSelectRelease(r)}
                className="p-3 bg-neutral-900/80 hover:bg-neutral-900 rounded-xl border border-neutral-800 flex items-center justify-between cursor-pointer group transition-all"
              >
                <div>
                  <span className="font-mono text-[11px] font-bold text-red-400 mr-2">{r.refNumber}</span>
                  <strong className="text-xs text-white">{r.title}:</strong>
                  <span className="text-xs text-neutral-300 ml-2 italic font-mono">"{r.adminNotes}"</span>
                </div>
                <span className="text-xs text-orange-400 group-hover:underline flex items-center gap-1 shrink-0 ml-3">
                  <span>View Details</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Real Summary Bar (Only shown if user has submitted releases) */}
        {releases.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-500" />
              <input
                type="text"
                placeholder="Search releases by title or ref number..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-neutral-900/80 border border-neutral-800 rounded-xl pl-9 pr-4 py-2 text-xs sm:text-sm text-neutral-100 placeholder-neutral-500 focus:outline-none focus:border-red-600"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-1 sm:pb-0">
              <span className="text-xs text-neutral-400 font-mono flex items-center gap-1 shrink-0">
                <Filter className="w-3.5 h-3.5" /> Filter:
              </span>
              {['All', 'Pending Review', 'Review Passed', 'Approved', 'Delivered', 'Completed', 'Corrections Required', 'Denied'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    statusFilter === st
                      ? 'bg-red-600 text-white font-bold'
                      : 'bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-white'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Existing / Legacy Catalogue Section */}
        {catalogueEntries.length > 0 && (
          <section className="space-y-4">
            <div>
              <h2 className="text-base font-bold text-white font-['Space_Grotesk']">Your Catalogue</h2>
              <p className="text-xs text-neutral-500 mt-1">Songs already released or added by Mid-Ama Promo administration.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {catalogueEntries.map((entry) => (
                <div key={entry.id} className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-4">
                  <div className="flex items-center gap-3">
                    {entry.artworkUrl ? <img src={entry.artworkUrl} alt={entry.title} className="w-14 h-14 rounded-xl object-cover border border-neutral-700" /> : <div className="w-14 h-14 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center justify-center"><Disc className="w-6 h-6 text-neutral-600" /></div>}
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-white truncate">{entry.title}</h3>
                      <p className="text-xs text-neutral-400 truncate">{(entry.primaryArtists || []).join(', ')}</p>
                      <p className="text-[10px] text-neutral-500 mt-1">Released: {entry.catalogueReleaseDate ? new Date(`${entry.catalogueReleaseDate}T00:00:00`).toLocaleDateString() : '—'}</p>
                    </div>
                  </div>
                  <div className="mt-3 space-y-2 border-t border-neutral-800 pt-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] text-neutral-500">Distribution status</span>
                      <span className={`rounded-full border px-2 py-1 text-[10px] font-bold ${
                        entry.distributionStatus === 'Delivered' ? 'border-emerald-800 bg-emerald-950/40 text-emerald-300' :
                        entry.distributionStatus === 'Rejected' ? 'border-red-800 bg-red-950/40 text-red-300' :
                        'border-amber-800 bg-amber-950/40 text-amber-300'
                      }`}>{entry.distributionStatus || 'Processing'}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] text-neutral-500">
                      <span>Type: {entry.releaseType || '—'}</span>
                      <span>Genre: {[entry.genre, entry.subGenre].filter(Boolean).join(' / ') || '—'}</span>
                      <span>Language: {entry.language || '—'}</span>
                      <span>ISRC: {entry.isrc || '—'}</span>
                      <span>UPC: {entry.upc || '—'}</span>
                      <span className="col-span-2">Featured artists: {(entry.featuredArtists || []).join(', ') || '—'}</span>
                      <span className="col-span-2">Composers: {(entry.composers || []).join(', ') || '—'}</span>
                      <span className="col-span-2">Producers: {(entry.producers || []).join(', ') || '—'}</span>
                      <span className="col-span-2">C-Line: {entry.cLine || '—'}</span>
                      <span className="col-span-2">P-Line: {entry.pLine || '—'}</span>
                    </div>
                    {entry.preSaveUrl && (
                      <a href={entry.preSaveUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-red-900/60 bg-red-950/30 px-3 py-2 text-[11px] font-semibold text-red-300 hover:bg-red-950/60">
                        <ExternalLink className="h-3 w-3" /> Open Pre-save / Smartlink
                      </a>
                    )}
                    {entry.distributionNote && <p className="text-[10px] text-neutral-400">{entry.distributionNote}</p>}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Release Catalogue Section */}
        {loading ? (
          <div className="py-20 text-center space-y-3">
            <div className="w-8 h-8 border-2 border-red-600 border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-mono text-neutral-400">Loading your releases...</p>
          </div>
        ) : error ? (
          <div className="p-6 bg-red-950/40 border border-red-800 rounded-2xl text-center space-y-3">
            <AlertTriangle className="w-8 h-8 text-red-500 mx-auto" />
            <p className="text-xs text-red-300">{error}</p>
            <button
              onClick={() => fetchReleases(true)}
              className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs rounded-xl"
            >
              Retry
            </button>
          </div>
        ) : releases.length === 0 ? (
          /* EMPTY STATE AS REQUIRED BY USER */
          <div className="py-24 bg-neutral-900/30 border border-dashed border-neutral-800 rounded-2xl text-center space-y-4 p-8">
            <div className="w-14 h-14 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center mx-auto text-neutral-600">
              <Disc className="w-7 h-7" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <h3 className="text-base font-bold text-white font-['Space_Grotesk']">
                No releases submitted yet.
              </h3>
              <p className="text-xs text-neutral-400">
                No previous releases are recorded in this portal. Use the new Artist Distribution Portal for all new distribution submissions.
              </p>
            </div>
          </div>
        ) : filteredReleases.length === 0 ? (
          <div className="py-16 bg-neutral-900/20 border border-neutral-800 rounded-2xl text-center space-y-2 p-6">
            <p className="text-xs text-neutral-400">No releases match the selected filter "{statusFilter}".</p>
            <button
              onClick={() => { setStatusFilter('All'); setSearchQuery(''); }}
              className="text-xs text-red-400 hover:underline"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredReleases.map((rel) => (
              <div
                key={rel.id}
                onClick={() => onSelectRelease(rel)}
                className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-5 hover:border-neutral-700 hover:bg-neutral-900/90 transition-all cursor-pointer group flex flex-col justify-between"
              >
                <div>
                  {/* Ref number & Status */}
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-[11px] font-mono font-bold text-red-400">
                      {rel.refNumber}
                    </span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${getStatusBadge(rel.status)}`}>
                      {rel.status}
                    </span>
                  </div>

                  {/* Artwork & Title */}
                  <div className="flex items-center gap-4 mb-4">
                    <img
                      src={rel.artworkUrl}
                      alt={rel.title}
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="%23666" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg>';
                      }}
                      className="w-16 h-16 rounded-xl object-cover border border-neutral-700 shadow-md shrink-0 group-hover:scale-105 transition-transform"
                    />
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono text-neutral-400 block">
                        {rel.releaseType} · {rel.genre}
                      </span>
                      <h3 className="text-base font-bold text-white font-['Space_Grotesk'] truncate group-hover:text-red-400 transition-colors">
                        {rel.title}
                      </h3>
                      <p className="text-xs text-neutral-400 truncate">
                        {rel.primaryArtists.join(', ')}
                        {rel.featuredArtists && rel.featuredArtists.length > 0 && ` feat. ${rel.featuredArtists.join(', ')}`}
                      </p>
                    </div>
                  </div>

                  {!isAccountRestricted && (
                    <div className="mb-3 p-3 rounded-xl bg-emerald-950/20 border border-emerald-900/60 flex items-center justify-between gap-3">
                      <div><span className="text-[10px] uppercase tracking-wider text-neutral-500 block">Release Royalty</span><strong className="text-lg text-emerald-400">R{Number(rel.royaltyAmount || 0).toFixed(2)}</strong></div>
                      <span className="text-[10px] text-neutral-500">Assigned by Mid-Ama Promo</span>
                    </div>
                  )}

                  {/* Feedback / Notes callouts */}
                  {rel.status === 'Denied' && rel.denialReason && (
                    <div className="mb-3 p-2.5 rounded-lg text-xs bg-red-950/40 text-red-300 border border-red-800/80 flex items-start gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-red-400" />
                      <div>
                        <span className="font-bold block">Denial Reason:</span>
                        <p className="text-[11px] leading-relaxed">{rel.denialReason}</p>
                      </div>
                    </div>
                  )}

                  {(rel.status === 'Review Passed' || rel.status === 'Delivered') && (
                    <div className={`mb-3 p-2.5 rounded-lg text-xs border flex items-center gap-1.5 ${rel.status === 'Delivered' ? 'bg-cyan-950/30 text-cyan-300 border-cyan-800/60' : 'bg-emerald-950/30 text-emerald-300 border-emerald-800/60'}`}>
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="text-[11px]">
                        {rel.status === 'Review Passed'
                          ? 'Your release has passed Mid-Ama Promo review.'
                          : 'Your release has been marked as delivered.'}
                      </span>
                    </div>
                  )}

                  {rel.status === 'Corrections Required' && rel.adminNotes && (
                    <div className="mb-3 p-2.5 rounded-lg text-xs bg-orange-950/40 text-orange-300 border border-orange-800/80 flex items-start gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-orange-400" />
                      <div>
                        <span className="font-bold block">Administrator Feedback:</span>
                        <p className="text-[11px] leading-relaxed">{rel.adminNotes}</p>
                      </div>
                    </div>
                  )}

                  {(rel.status === 'Approved' || rel.status === 'Completed') && (
                    <>
                      <div className="mb-3 p-2 rounded-lg text-xs bg-emerald-950/30 text-emerald-300 border border-emerald-800/60 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="text-[11px]">{rel.status === 'Completed' ? 'Approved and distribution completed' : 'Approved by Mid-Ama Promo Administrator'}</span>
                      </div>

                      {(rel.preSaveLinks || []).length > 0 && (
                        <div className="mb-3 p-3 rounded-xl bg-neutral-950/70 border border-neutral-800" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center gap-2 mb-2">
                            <ExternalLink className="w-3.5 h-3.5 text-red-400" />
                            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-neutral-400">Pre-save Links</span>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {(rel.preSaveLinks || []).map((link) => (
                              <a
                                key={link.id}
                                href={link.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600/10 border border-red-700/60 text-red-300 hover:bg-red-600 hover:text-white transition-colors text-[11px] font-bold"
                              >
                                {link.label}
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Bottom Bar: Submission Date & Actions */}
                <div className="pt-3 border-t border-neutral-800/80 flex items-center justify-between text-xs">
                  <span className="text-[10px] font-mono text-neutral-500">
                    Submitted: {new Date(rel.submittedAt).toLocaleDateString()}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => handleCopyLink(rel.refNumber, e)}
                      className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-lg transition-colors"
                      title="Copy Reference Link"
                    >
                      {copiedRef === rel.refNumber ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>

                    <span className="text-neutral-500 flex items-center gap-0.5 text-[11px] group-hover:text-red-400 transition-colors">
                      <span>View</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}


        {/* Integrated Royalty Dashboard */}
        {!isAccountRestricted && <section className="space-y-4">
          <div className="bg-gradient-to-r from-neutral-900/95 via-neutral-900/70 to-neutral-950 border border-neutral-800 rounded-2xl p-6 shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div>
                <h2 className="text-base font-bold text-white font-['Space_Grotesk'] flex items-center gap-2"><Wallet className="w-4 h-4 text-emerald-400" /> Royalties & Withdrawals</h2>
                <p className="text-xs text-neutral-400 mt-1 max-w-xl">Your royalty earnings are assigned to your releases by the Mid-Ama Promo administrator. You can request payment of your available balance using your banking details.</p>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
              <div className="p-4 rounded-xl bg-neutral-950/70 border border-neutral-800"><span className="text-[10px] uppercase tracking-wider text-neutral-500 block">Total Earnings</span><strong className="text-xl text-white">R{royaltySummary.totalEarnings.toFixed(2)}</strong></div>
              <div className="p-4 rounded-xl bg-neutral-950/70 border border-neutral-800"><span className="text-[10px] uppercase tracking-wider text-neutral-500 block">Available</span><strong className="text-xl text-emerald-400">R{royaltySummary.availableAmount.toFixed(2)}</strong></div>
              <div className="p-4 rounded-xl bg-neutral-950/70 border border-neutral-800"><span className="text-[10px] uppercase tracking-wider text-neutral-500 block">Pending Withdrawal</span><strong className="text-xl text-amber-400">R{royaltySummary.pendingAmount.toFixed(2)}</strong></div>
              <div className="p-4 rounded-xl bg-neutral-950/70 border border-neutral-800"><span className="text-[10px] uppercase tracking-wider text-neutral-500 block">Already Paid</span><strong className="text-xl text-blue-400">R{royaltySummary.paidAmount.toFixed(2)}</strong></div>
            </div>

            <div className="mt-5 pt-5 border-t border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-[11px] text-neutral-500 text-center sm:text-left">Available funds can be withdrawn using the banking details you provide.</p>
              <button type="button" onClick={() => setWithdrawalOpen(true)} disabled={royaltySummary.availableAmount <= 0} className="inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold rounded-xl shadow-md shrink-0"><Banknote className="w-4 h-4" /> Withdraw Available Funds</button>
            </div>
          </div>

          {withdrawals.length > 0 && (
            <div className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3"><h3 className="text-sm font-bold text-white">Withdrawal History</h3><span className="text-[10px] text-neutral-500">Latest requests</span></div>
              <div className="space-y-2">
                {withdrawals.slice(0, 5).map(w => (
                  <div key={w.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-neutral-950/70 border border-neutral-800 rounded-xl">
                    <div><span className="font-bold text-white text-xs">R{w.amount.toFixed(2)}</span><span className="text-[10px] text-neutral-500 ml-2">{new Date(w.createdAt).toLocaleString()}</span></div>
                    <span className={`text-[10px] font-bold px-2 py-1 rounded border w-fit ${w.status === 'paid' ? 'text-emerald-400 bg-emerald-950/40 border-emerald-800' : w.status === 'pending' ? 'text-amber-400 bg-amber-950/40 border-amber-800' : 'text-red-400 bg-red-950/40 border-red-800'}`}>{w.status === 'paid' ? 'Paid' : w.status === 'pending' ? 'Pending' : 'Rejected'}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>}
      </main>

      {!isAccountRestricted && <RoyaltyWithdrawalModal
        isOpen={withdrawalOpen}
        summary={royaltySummary}
        onClose={() => setWithdrawalOpen(false)}
        onSubmitted={(summary, withdrawal) => {
          setRoyaltySummary(summary);
          setWithdrawals(prev => [withdrawal, ...prev]);
        }}
      />}
    </div>
  );
};
