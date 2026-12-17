import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Upload,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Disc,
  Calendar,
  Layers,
  FileCheck2,
  Play,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  Save,
  BookmarkCheck,
  AlertCircle,
  Check,
  FileText,
  Users,
  ExternalLink,
  Info
} from 'lucide-react';
import { api } from '../../services/api';
import { Release, ReleaseType, ArtistCredit, TrackItem } from '../../types';
import { useAuth } from '../../context/AuthContext';

interface UploadReleaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newRelease: Release) => void;
  editingRelease?: Release | null;
}

export interface TrackPrimaryArtist {
  name: string;
  spotifyProfileUrl?: string;
  appleMusicProfileUrl?: string;
  spotifyProfileCreateRequested?: boolean;
  appleMusicProfileCreateRequested?: boolean;
}

export interface TrackFeaturedArtist {
  name: string;
  spotifyProfileUrl?: string;
  appleMusicProfileUrl?: string;
  spotifyProfileCreateRequested?: boolean;
  appleMusicProfileCreateRequested?: boolean;
}

type ArtistProfilePlatform = 'spotify' | 'apple';

interface ArtistProfileFieldProps {
  platform: ArtistProfilePlatform;
  url?: string;
  createRequested?: boolean;
  onUrlChange: (value: string) => void;
  onCreateRequested: () => void;
  onUseExisting: () => void;
  compact?: boolean;
}

const ArtistProfileField: React.FC<ArtistProfileFieldProps> = ({
  platform,
  url = '',
  createRequested = false,
  onUrlChange,
  onCreateRequested,
  onUseExisting,
  compact = false,
}) => {
  const isSpotify = platform === 'spotify';
  const label = isSpotify ? 'Spotify Artist Profile' : 'Apple Music Artist Profile';
  const placeholder = isSpotify
    ? 'https://open.spotify.com/artist/...'
    : 'https://music.apple.com/.../artist/...';
  const createLabel = isSpotify ? 'Create new Spotify profile' : 'Create new Apple Music profile';

  return (
    <div>
      <label className={`block ${compact ? 'text-[10px]' : 'text-[11px]'} font-semibold text-neutral-400 mb-1`}>
        {label}
      </label>

      <div className="flex flex-wrap gap-1.5 mb-1.5">
        <button
          type="button"
          onClick={onUseExisting}
          className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors ${
            !createRequested
              ? 'bg-neutral-800 border-neutral-600 text-white'
              : 'bg-neutral-950 border-neutral-800 text-neutral-500 hover:text-neutral-300'
          }`}
        >
          Use existing profile
        </button>
        <button
          type="button"
          onClick={onCreateRequested}
          className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors ${
            createRequested
              ? 'bg-red-950/60 border-red-700 text-red-300'
              : 'bg-neutral-950 border-neutral-800 text-neutral-400 hover:text-white'
          }`}
        >
          {createLabel}
        </button>
      </div>

      {createRequested ? (
        <div className="rounded-lg border border-red-900/50 bg-red-950/20 px-2.5 py-2 text-[10px] leading-relaxed text-neutral-400">
          No profile URL is required. This release will be submitted with a request to create a new {isSpotify ? 'Spotify' : 'Apple Music'} artist profile.
        </div>
      ) : (
        <input
          type="url"
          value={url}
          onChange={(e) => onUrlChange(e.target.value)}
          placeholder={placeholder}
          className={`w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 ${compact ? 'text-xs' : 'text-xs'} text-neutral-100 placeholder-neutral-500 focus:outline-none focus:border-red-600 font-mono`}
        />
      )}
    </div>
  );
};

export interface AudioTrackFormItem {
  id: string;
  trackNumber: number;
  title: string;
  version: string;
  file: File | null;
  fileUrl?: string;
  filename?: string;
  storedFilename?: string;
  fileSize?: number;
  duration?: number;
  isrc?: string;
  explicit?: boolean;
  uploading?: boolean;
  uploadProgress?: number;
  uploadError?: string;
  uploadedSuccess?: boolean;
  primaryArtist?: string;
  primaryArtists?: TrackPrimaryArtist[];
  primaryArtistSpotifyUrl?: string;
  primaryArtistAppleMusicUrl?: string;
  primaryArtistSpotifyProfileCreateRequested?: boolean;
  primaryArtistAppleMusicProfileCreateRequested?: boolean;
  featuredArtists?: TrackFeaturedArtist[];
  genre?: string;
  subGenre?: string;
  language?: string;
  composers?: string[];
  producers?: string[];
}

export interface ArtistFormItem {
  id: string;
  name: string;
  spotifyProfileUrl: string;
  appleMusicProfileUrl: string;
  spotifyProfileCreateRequested?: boolean;
  appleMusicProfileCreateRequested?: boolean;
}

export const UploadReleaseModal: React.FC<UploadReleaseModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  editingRelease = null,
}) => {
  const { user } = useAuth();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  const getMinTargetDate = (): string => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().split('T')[0];
  };

  const minTargetDate = getMinTargetDate();

  // Step 1: Real Metadata
  const [title, setTitle] = useState('');
  const [releaseType, setReleaseType] = useState<ReleaseType>('Single');
  const [primaryArtistsList, setPrimaryArtistsList] = useState<ArtistFormItem[]>([
    { id: 'pa_1', name: '', spotifyProfileUrl: '', appleMusicProfileUrl: '', spotifyProfileCreateRequested: false, appleMusicProfileCreateRequested: false },
  ]);
  const [artistLibrary, setArtistLibrary] = useState<ArtistCredit[]>([]);

  // Populate the existing submission when a client opens the correction editor.
  // Existing asset URLs and stored filenames are retained unless the client uploads replacements.
  useEffect(() => {
    if (!isOpen || !editingRelease) return;
    const release = editingRelease;
    setStep(1);
    setTitle(release.title || '');
    setReleaseType(release.releaseType || 'Single');
    const primaryProfiles = release.primaryArtistProfiles?.length
      ? release.primaryArtistProfiles
      : (release.primaryArtists || []).map(name => ({ name, role: 'primary' as const }));
    const featuredProfiles = release.featuredArtistProfiles?.length
      ? release.featuredArtistProfiles
      : (release.featuredArtists || []).map(name => ({ name, role: 'featured' as const }));
    setPrimaryArtistsList(primaryProfiles.map((a, i) => ({
      id: `edit_pa_${i}`, name: a.name || '', spotifyProfileUrl: a.spotifyProfileUrl || '',
      appleMusicProfileUrl: a.appleMusicProfileUrl || '',
      spotifyProfileCreateRequested: !!a.spotifyProfileCreateRequested,
      appleMusicProfileCreateRequested: !!a.appleMusicProfileCreateRequested,
    })));
    setFeaturedArtistsList(featuredProfiles.map((a, i) => ({
      id: `edit_fa_${i}`, name: a.name || '', spotifyProfileUrl: a.spotifyProfileUrl || '',
      appleMusicProfileUrl: a.appleMusicProfileUrl || '',
      spotifyProfileCreateRequested: !!a.spotifyProfileCreateRequested,
      appleMusicProfileCreateRequested: !!a.appleMusicProfileCreateRequested,
    })));
    setGenre(release.genre || 'Amapiano');
    setSubGenre(release.subGenre || '');
    setLanguage(release.language || 'Zulu');
    setComposers(release.composers || []);
    setProducers(release.producers || []);
    setTargetReleaseDate(release.targetReleaseDate || getMinTargetDate());
    setPreviouslyReleased(!!release.previouslyReleased);
    setPreviousReleaseDetails(release.previousReleaseDetails || '');
    setClientNotes(release.clientNotes || '');
    setCLine(release.cLine || currentCopyright);
    setPLine(release.pLine || currentCopyright);
    setUploadedArtworkUrl(release.artworkUrl || null);
    setUploadedArtworkFilename(release.artworkFilename || null);
    setStoredArtworkFilename(release.storedArtworkFilename || null);
    setArtworkPreviewUrl(release.artworkUrl || null);
    setArtworkDimensions(release.artworkDimensions || null);
    setArtworkFile(null);
    setTracks((release.tracks || []).map((track, i) => {
      const profiles = track.artistProfiles || [];
      const trackPrimaryProfiles = profiles.filter(a => a.role === 'primary');
      const trackFeaturedProfiles = profiles.filter(a => a.role === 'featured');
      const primary: ArtistCredit[] = trackPrimaryProfiles.length ? trackPrimaryProfiles : [{
        name: track.primaryArtist || '', role: 'primary',
        spotifyProfileUrl: track.primaryArtistSpotifyUrl,
        appleMusicProfileUrl: track.primaryArtistAppleMusicUrl,
      }];
      const featured: ArtistCredit[] = trackFeaturedProfiles.length ? trackFeaturedProfiles : (track.featuredArtists || []).map(name => ({ name, role: 'featured' as const }));
      return {
        id: track.id || `edit_track_${i}`, trackNumber: track.trackNumber || i + 1,
        title: track.title || '', version: track.version || 'Original Mix', file: null,
        fileUrl: track.fileUrl, filename: track.filename, storedFilename: track.storedFilename,
        fileSize: track.fileSize || 0, duration: track.duration, isrc: track.isrc || '',
        explicit: !!track.explicit, uploadedSuccess: true,
        primaryArtist: track.primaryArtist || '',
        primaryArtists: primary.map(a => ({
          name: a.name || '', spotifyProfileUrl: a.spotifyProfileUrl || '',
          appleMusicProfileUrl: a.appleMusicProfileUrl || '',
          spotifyProfileCreateRequested: !!a.spotifyProfileCreateRequested,
          appleMusicProfileCreateRequested: !!a.appleMusicProfileCreateRequested,
        })),
        primaryArtistSpotifyUrl: track.primaryArtistSpotifyUrl || '',
        primaryArtistAppleMusicUrl: track.primaryArtistAppleMusicUrl || '',
        featuredArtists: featured.map(a => ({
          name: a.name || '', spotifyProfileUrl: a.spotifyProfileUrl || '',
          appleMusicProfileUrl: a.appleMusicProfileUrl || '',
          spotifyProfileCreateRequested: !!a.spotifyProfileCreateRequested,
          appleMusicProfileCreateRequested: !!a.appleMusicProfileCreateRequested,
        })),
      };
    }));
    setConfirmedAccuracy(false);
    setSubmittedRelease(null);
    setSubmitError(null);
  }, [isOpen, editingRelease?.id]);
  useEffect(() => {
    if (!isOpen || !user?.id) return;
    let cancelled = false;
    api.getArtistLibrary().then(({ artists }) => { if (!cancelled) setArtistLibrary(Array.isArray(artists) ? artists : []); })
      .catch((error) => console.warn('Could not load saved artist library:', error));
    return () => { cancelled = true; };
  }, [isOpen, user?.id]);
  const [artistDialogOpen, setArtistDialogOpen] = useState(false);
  const [artistDialogRole, setArtistDialogRole] = useState<'primary' | 'featured'>('primary');
  const [artistSearch, setArtistSearch] = useState('');
  const [newArtistName, setNewArtistName] = useState('');
  const [newSpotifyUrl, setNewSpotifyUrl] = useState('');
  const [newAppleUrl, setNewAppleUrl] = useState('');
  const [newSpotifyCreate, setNewSpotifyCreate] = useState(false);
  const [newAppleCreate, setNewAppleCreate] = useState(false);
  const [artistSaving, setArtistSaving] = useState(false);
  const [featuredArtistsList, setFeaturedArtistsList] = useState<ArtistFormItem[]>([]);
  const [genre, setGenre] = useState('Amapiano');
  const [subGenre, setSubGenre] = useState('');
  const [language, setLanguage] = useState('Zulu');
  const [composerFirstName, setComposerFirstName] = useState('');
  const [composerSurname, setComposerSurname] = useState('');
  const [composers, setComposers] = useState<string[]>([]);
  const [producerFirstName, setProducerFirstName] = useState('');
  const [producerSurname, setProducerSurname] = useState('');
  const [producers, setProducers] = useState<string[]>([]);
  const [targetReleaseDate, setTargetReleaseDate] = useState(minTargetDate);
  const [previouslyReleased, setPreviouslyReleased] = useState(false);
  const [previousReleaseDetails, setPreviousReleaseDetails] = useState('');
  const currentCopyright = `${new Date().getFullYear()} Mid-Ama Promo`;
  const [cLine, setCLine] = useState(currentCopyright);
  const [pLine, setPLine] = useState(currentCopyright);

  // Step 2: Cover Artwork Upload
  const localPreviewRef = useRef<string | null>(null);
  const [artworkFile, setArtworkFile] = useState<File | null>(null);
  const [artworkPreviewUrl, setArtworkPreviewUrl] = useState<string | null>(null);
  const [artworkDimensions, setArtworkDimensions] = useState<{ width: number; height: number } | null>(null);
  const [artworkValidationError, setArtworkValidationError] = useState<string | null>(null);
  const [artworkUploading, setArtworkUploading] = useState(false);
  const [uploadedArtworkUrl, setUploadedArtworkUrl] = useState<string | null>(null);
  const [uploadedArtworkFilename, setUploadedArtworkFilename] = useState<string | null>(null);
  const [storedArtworkFilename, setStoredArtworkFilename] = useState<string | null>(null);

  // Step 3: Tracks (Audio Upload)
  const [tracks, setTracks] = useState<AudioTrackFormItem[]>([
    {
      id: 'trk_1',
      trackNumber: 1,
      title: '',
      version: 'Original Mix',
      file: null,
      explicit: false,
      primaryArtist: '',
      primaryArtists: [{ name: '', spotifyProfileUrl: '', appleMusicProfileUrl: '', spotifyProfileCreateRequested: false, appleMusicProfileCreateRequested: false }],
      primaryArtistSpotifyUrl: '',
      primaryArtistAppleMusicUrl: '',
      primaryArtistSpotifyProfileCreateRequested: false,
      primaryArtistAppleMusicProfileCreateRequested: false,
      featuredArtists: [],
    },
  ]);

  // Automatically classify the release from the number of uploaded track slots.
  useEffect(() => {
    const detected: ReleaseType = tracks.length <= 1 ? 'Single' : tracks.length <= 6 ? 'EP' : 'Album';
    setReleaseType(detected);
  }, [tracks.length]);

  // Step 4: Client Notes & Final Confirmation
  const [clientNotes, setClientNotes] = useState('');
  const [confirmedAccuracy, setConfirmedAccuracy] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRelease, setSubmittedRelease] = useState<Release | null>(null);

  // Draft & Unsaved Progress State
  const DRAFT_KEY = `midama_release_draft_v2_${user?.id || 'anonymous'}`;
  const [hasDraftNotice, setHasDraftNotice] = useState(false);
  const [showExitWarning, setShowExitWarning] = useState(false);
  const [draftToast, setDraftToast] = useState<string | null>(null);

  const isValidUrl = (urlStr: string): boolean => {
    if (!urlStr || !urlStr.trim()) return true;
    try {
      const u = new URL(urlStr.trim());
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  };

  // Prefill primary artist name from signed in user if empty
  useEffect(() => {
    if (user?.name && primaryArtistsList.length === 1 && !primaryArtistsList[0].name.trim()) {
      setPrimaryArtistsList([
        {
          id: 'pa_1',
          name: user.name,
          spotifyProfileUrl: '',
          appleMusicProfileUrl: '',
        },
      ]);
    }
  }, [user]);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      if (localPreviewRef.current) {
        URL.revokeObjectURL(localPreviewRef.current);
        localPreviewRef.current = null;
      }
    };
  }, []);

  // When modal is opened/closed
  useEffect(() => {
    if (isOpen && !editingRelease) {
      try {
        const saved = localStorage.getItem(DRAFT_KEY);
        if (saved && !title && primaryArtistsList.every((a) => !(a?.name || '').trim())) {
          setHasDraftNotice(true);
        }
      } catch (_) {}
    }
  }, [isOpen, editingRelease?.id]);

  const handleSaveDraft = () => {
    try {
      const draftData = {
        title,
        releaseType,
        primaryArtistsList,
        featuredArtistsList,
        genre,
        subGenre,
        language,
        composers,
        producers,
        targetReleaseDate,
        previouslyReleased,
        previousReleaseDetails,
        cLine,
        pLine,
        clientNotes,
        uploadedArtworkUrl,
        uploadedArtworkFilename,
        storedArtworkFilename,
        artworkDimensions,
        tracks: tracks.map((t) => ({
          id: t.id,
          trackNumber: t.trackNumber,
          title: t.title,
          version: t.version,
          fileUrl: t.fileUrl,
          filename: t.filename,
          storedFilename: t.storedFilename,
          fileSize: t.fileSize,
          isrc: t.isrc,
          explicit: t.explicit,
          uploadedSuccess: t.uploadedSuccess,
          primaryArtist: t.primaryArtist,
          primaryArtistSpotifyUrl: t.primaryArtistSpotifyUrl,
          primaryArtistAppleMusicUrl: t.primaryArtistAppleMusicUrl,
          primaryArtistSpotifyProfileCreateRequested: t.primaryArtistSpotifyProfileCreateRequested,
          primaryArtistAppleMusicProfileCreateRequested: t.primaryArtistAppleMusicProfileCreateRequested,
          featuredArtists: t.featuredArtists,
        })),
        savedAt: new Date().toISOString(),
      };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draftData));
      setDraftToast('Draft saved successfully! You can resume anytime.');
      setTimeout(() => setDraftToast(null), 3500);
    } catch (e) {
      console.warn('Draft save error', e);
    }
  };

  const handleRestoreDraft = () => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d) {
        if (d.title) setTitle(d.title);
        if (d.releaseType) setReleaseType(d.releaseType);
        if (Array.isArray(d.primaryArtistsList) && d.primaryArtistsList.length > 0) {
          setPrimaryArtistsList(d.primaryArtistsList);
        }
        if (Array.isArray(d.featuredArtistsList)) {
          setFeaturedArtistsList(d.featuredArtistsList);
        }
        if (d.genre) setGenre(d.genre);
        if (d.subGenre) setSubGenre(d.subGenre);
        if (d.language) setLanguage(d.language);
        const draftArtistNames = (Array.isArray(d.primaryArtistsList) ? d.primaryArtistsList : [])
          .map((artist: any) => String(artist?.name || '').trim().toLocaleLowerCase()).filter(Boolean);
        const accountArtistNames = [user?.name, (user as any)?.artistName, ...draftArtistNames]
          .map(name => String(name || '').trim().toLocaleLowerCase()).filter(Boolean);
        if (Array.isArray(d.composers)) setComposers(d.composers.filter((name: string) => !accountArtistNames.includes(String(name).trim().toLocaleLowerCase())));
        if (Array.isArray(d.producers)) setProducers(d.producers.filter((name: string) => !accountArtistNames.includes(String(name).trim().toLocaleLowerCase())));
        if (d.targetReleaseDate) setTargetReleaseDate(d.targetReleaseDate);
        if (d.previouslyReleased !== undefined) setPreviouslyReleased(d.previouslyReleased);
        if (d.previousReleaseDetails) setPreviousReleaseDetails(d.previousReleaseDetails);
        if (d.clientNotes) setClientNotes(d.clientNotes);
        if (d.uploadedArtworkUrl) {
          setUploadedArtworkUrl(d.uploadedArtworkUrl);
          setUploadedArtworkFilename(d.uploadedArtworkFilename);
          setStoredArtworkFilename(d.storedArtworkFilename);
          setArtworkPreviewUrl(d.uploadedArtworkUrl);
          setArtworkDimensions(d.artworkDimensions);
        }
        if (Array.isArray(d.tracks) && d.tracks.length > 0) {
          setTracks(
            d.tracks.map((t: any) => ({
              ...t,
              file: null,
            }))
          );
        }
        setHasDraftNotice(false);
        setDraftToast('Draft restored successfully!');
        setTimeout(() => setDraftToast(null), 2500);
      }
    } catch (e) {
      console.warn('Draft restore error', e);
    }
  };

  const handleDiscardDraft = () => {
    localStorage.removeItem(DRAFT_KEY);
    setHasDraftNotice(false);
  };

  const resetForm = () => {
    setStep(1);
    setTitle('');
    setReleaseType('Single');
    setPrimaryArtistsList([
      { id: 'pa_1', name: user?.name || '', spotifyProfileUrl: '', appleMusicProfileUrl: '', spotifyProfileCreateRequested: false, appleMusicProfileCreateRequested: false },
    ]);
    setFeaturedArtistsList([]);
    setGenre('Amapiano');
    setSubGenre('');
    setLanguage('Zulu');
    setComposerFirstName(''); setComposerSurname('');
    setComposers([]);
    setProducerFirstName(''); setProducerSurname('');
    setProducers([]);
    setArtistDialogOpen(false); setArtistSearch(''); setNewArtistName(''); setNewSpotifyUrl(''); setNewAppleUrl(''); setNewSpotifyCreate(false); setNewAppleCreate(false);
    setTargetReleaseDate(getMinTargetDate());
    setPreviouslyReleased(false);
    setPreviousReleaseDetails('');
    if (localPreviewRef.current) {
      URL.revokeObjectURL(localPreviewRef.current);
      localPreviewRef.current = null;
    }
    setArtworkFile(null);
    setArtworkPreviewUrl(null);
    setArtworkDimensions(null);
    setArtworkValidationError(null);
    setUploadedArtworkUrl(null);
    setUploadedArtworkFilename(null);
    setStoredArtworkFilename(null);
    setTracks([
      {
        id: 'trk_1',
        trackNumber: 1,
        title: '',
        version: 'Original Mix',
        file: null,
        explicit: false,
        primaryArtist: '',
        primaryArtistSpotifyUrl: '',
        primaryArtistAppleMusicUrl: '',
        featuredArtists: [],
      },
    ]);
    setClientNotes('');
    setConfirmedAccuracy(false);
    setSubmitError(null);
    setSubmittedRelease(null);
    setShowExitWarning(false);
  };

  const hasUnsavedProgress = () => {
    if (submittedRelease) return false;
    return !!(
      title.trim() ||
      primaryArtistsList.some((a) => (a?.name || '').trim()) ||
      uploadedArtworkUrl ||
      tracks.some((t) => t.fileUrl || (t?.title || '').trim())
    );
  };

  const handleAttemptClose = () => {
    if (hasUnsavedProgress()) {
      setShowExitWarning(true);
    } else {
      resetForm();
      onClose();
    }
  };

  const handleConfirmClose = () => {
    setShowExitWarning(false);
    resetForm();
    onClose();
  };

  if (!isOpen) return null;

  // Add primary artist
  const openArtistDialog = (role: 'primary' | 'featured') => {
    setArtistDialogRole(role);
    setArtistSearch('');
    setNewArtistName('');
    setNewSpotifyUrl('');
    setNewAppleUrl('');
    setNewSpotifyCreate(false);
    setNewAppleCreate(false);
    setArtistDialogOpen(true);
  };
  const handleAddPrimaryArtist = () => openArtistDialog('primary');
  const handleAddFeaturedArtist = () => openArtistDialog('featured');

  const addArtistToRelease = (artist: ArtistCredit) => {
    const item: ArtistFormItem = {
      id: `${artistDialogRole}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: artist.name,
      spotifyProfileUrl: artist.spotifyProfileUrl || '',
      appleMusicProfileUrl: artist.appleMusicProfileUrl || '',
      spotifyProfileCreateRequested: !!artist.spotifyProfileCreateRequested,
      appleMusicProfileCreateRequested: !!artist.appleMusicProfileCreateRequested,
    };
    if (artistDialogRole === 'primary') {
      setPrimaryArtistsList(current => [...current.filter(a => a.name.trim()), item]);
    } else {
      setFeaturedArtistsList(current => [...current, item]);
    }
    setArtistDialogOpen(false);
  };

  const handleCreateArtist = async () => {
    const name = newArtistName.trim();
    if (!name) { setSubmitError('Enter an artist name.'); return; }
    if ((!newSpotifyUrl.trim() && !newSpotifyCreate) || (!newAppleUrl.trim() && !newAppleCreate)) {
      setSubmitError('For each platform, provide an existing profile link or select the profile creation option.');
      return;
    }
    setArtistSaving(true);
    try {
      const result = await api.saveArtist({
        name,
        role: artistDialogRole,
        spotifyProfileUrl: newSpotifyCreate ? undefined : newSpotifyUrl.trim(),
        appleMusicProfileUrl: newAppleCreate ? undefined : newAppleUrl.trim(),
        spotifyProfileCreateRequested: newSpotifyCreate,
        appleMusicProfileCreateRequested: newAppleCreate,
      });
      setArtistLibrary(result.artists || [...artistLibrary, result.artist]);
      addArtistToRelease(result.artist);
      setSubmitError(null);
    } catch (error: any) {
      setSubmitError(error?.message || 'Could not save this artist. Please try again.');
    } finally {
      setArtistSaving(false);
    }
  };

  const findSavedArtist = (name: string) => artistLibrary.find((artist) => artist.name.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase());

  const handleUpdatePrimaryArtist = (idx: number, field: keyof ArtistFormItem, val: any) => {
    const copy = [...primaryArtistsList];
    copy[idx] = { ...copy[idx], [field]: val };
    if (field === 'name' && typeof val === 'string') {
      const saved = findSavedArtist(val);
      if (saved) copy[idx] = { ...copy[idx], name: saved.name, spotifyProfileUrl: saved.spotifyProfileUrl || '', appleMusicProfileUrl: saved.appleMusicProfileUrl || '', spotifyProfileCreateRequested: !!saved.spotifyProfileCreateRequested, appleMusicProfileCreateRequested: !!saved.appleMusicProfileCreateRequested };
      else if (primaryArtistsList[idx].name !== val) copy[idx] = { ...copy[idx], spotifyProfileUrl: '', appleMusicProfileUrl: '', spotifyProfileCreateRequested: false, appleMusicProfileCreateRequested: false };
    }
    setPrimaryArtistsList(copy);
  };

  const selectSavedPrimaryArtist = (saved: ArtistCredit) => {
    const emptyIndex = primaryArtistsList.findIndex((artist) => !artist.name.trim());
    if (emptyIndex >= 0) {
      const copy = [...primaryArtistsList];
      copy[emptyIndex] = { ...copy[emptyIndex], name: saved.name, spotifyProfileUrl: saved.spotifyProfileUrl || '', appleMusicProfileUrl: saved.appleMusicProfileUrl || '', spotifyProfileCreateRequested: !!saved.spotifyProfileCreateRequested, appleMusicProfileCreateRequested: !!saved.appleMusicProfileCreateRequested };
      setPrimaryArtistsList(copy);
    } else {
      setPrimaryArtistsList(current => [...current, { id: `pa_${Date.now()}`, name: saved.name, spotifyProfileUrl: saved.spotifyProfileUrl || '', appleMusicProfileUrl: saved.appleMusicProfileUrl || '', spotifyProfileCreateRequested: !!saved.spotifyProfileCreateRequested, appleMusicProfileCreateRequested: !!saved.appleMusicProfileCreateRequested }]);
    }
  };

  const handleRemovePrimaryArtist = (idx: number) => {
    if (primaryArtistsList.length <= 1) return;
    setPrimaryArtistsList(primaryArtistsList.filter((_, i) => i !== idx));
  };

  // Track primary artist handlers (EP/Album)
  const getTrackPrimaryArtists = (track: AudioTrackFormItem): TrackPrimaryArtist[] => {
    if (track.primaryArtists && track.primaryArtists.length > 0) return track.primaryArtists;
    return [{
      name: track.primaryArtist || '',
      spotifyProfileUrl: track.primaryArtistSpotifyUrl || '',
      appleMusicProfileUrl: track.primaryArtistAppleMusicUrl || '',
      spotifyProfileCreateRequested: !!track.primaryArtistSpotifyProfileCreateRequested,
      appleMusicProfileCreateRequested: !!track.primaryArtistAppleMusicProfileCreateRequested,
    }];
  };

  const handleAddTrackPrimaryArtist = (trackIdx: number) => {
    const copy = [...tracks];
    const cur = getTrackPrimaryArtists(copy[trackIdx]);
    copy[trackIdx].primaryArtists = [
      ...cur,
      { name: '', spotifyProfileUrl: '', appleMusicProfileUrl: '', spotifyProfileCreateRequested: false, appleMusicProfileCreateRequested: false },
    ];
    setTracks(copy);
  };

  const handleUpdateTrackPrimaryArtist = (
    trackIdx: number,
    artistIdx: number,
    field: keyof TrackPrimaryArtist,
    val: string | boolean
  ) => {
    const copy = [...tracks];
    const cur = getTrackPrimaryArtists(copy[trackIdx]);
    const previousName = cur[artistIdx]?.name || '';
    cur[artistIdx] = { ...cur[artistIdx], [field]: val };
    if (field === 'name' && typeof val === 'string') {
      const saved = findSavedArtist(val);
      if (saved) cur[artistIdx] = { ...cur[artistIdx], name: saved.name, spotifyProfileUrl: saved.spotifyProfileUrl || '', appleMusicProfileUrl: saved.appleMusicProfileUrl || '', spotifyProfileCreateRequested: !!saved.spotifyProfileCreateRequested, appleMusicProfileCreateRequested: !!saved.appleMusicProfileCreateRequested };
      else if (previousName !== val) cur[artistIdx] = { ...cur[artistIdx], spotifyProfileUrl: '', appleMusicProfileUrl: '', spotifyProfileCreateRequested: false, appleMusicProfileCreateRequested: false };
    }
    copy[trackIdx].primaryArtists = cur;
    if (artistIdx === 0) {
      copy[trackIdx].primaryArtist = cur[0].name;
      copy[trackIdx].primaryArtistSpotifyUrl = cur[0].spotifyProfileUrl || '';
      copy[trackIdx].primaryArtistAppleMusicUrl = cur[0].appleMusicProfileUrl || '';
      copy[trackIdx].primaryArtistSpotifyProfileCreateRequested = !!cur[0].spotifyProfileCreateRequested;
      copy[trackIdx].primaryArtistAppleMusicProfileCreateRequested = !!cur[0].appleMusicProfileCreateRequested;
    }
    setTracks(copy);
  };

  const handleRemoveTrackPrimaryArtist = (trackIdx: number, artistIdx: number) => {
    const copy = [...tracks];
    const cur = getTrackPrimaryArtists(copy[trackIdx]).filter((_, i) => i !== artistIdx);
    copy[trackIdx].primaryArtists = cur;
    const first = cur[0];
    copy[trackIdx].primaryArtist = first?.name || '';
    copy[trackIdx].primaryArtistSpotifyUrl = first?.spotifyProfileUrl || '';
    copy[trackIdx].primaryArtistAppleMusicUrl = first?.appleMusicProfileUrl || '';
    copy[trackIdx].primaryArtistSpotifyProfileCreateRequested = !!first?.spotifyProfileCreateRequested;
    copy[trackIdx].primaryArtistAppleMusicProfileCreateRequested = !!first?.appleMusicProfileCreateRequested;
    setTracks(copy);
  };

  const handleUpdateFeaturedArtist = (idx: number, field: keyof ArtistFormItem, val: any) => {
    const copy = [...featuredArtistsList];
    copy[idx] = { ...copy[idx], [field]: val };
    if (field === 'name' && typeof val === 'string') {
      const saved = findSavedArtist(val);
      if (saved) copy[idx] = { ...copy[idx], name: saved.name, spotifyProfileUrl: saved.spotifyProfileUrl || '', appleMusicProfileUrl: saved.appleMusicProfileUrl || '', spotifyProfileCreateRequested: !!saved.spotifyProfileCreateRequested, appleMusicProfileCreateRequested: !!saved.appleMusicProfileCreateRequested };
      else if (featuredArtistsList[idx].name !== val) copy[idx] = { ...copy[idx], spotifyProfileUrl: '', appleMusicProfileUrl: '', spotifyProfileCreateRequested: false, appleMusicProfileCreateRequested: false };
    }
    setFeaturedArtistsList(copy);
  };

  const handleRemoveFeaturedArtist = (idx: number) => {
    setFeaturedArtistsList(featuredArtistsList.filter((_, i) => i !== idx));
  };

  const selectSavedFeaturedArtist = (saved: ArtistCredit) => {
    setFeaturedArtistsList(current => [...current, {
      id: `fa_${Date.now()}_${current.length}`,
      name: saved.name,
      spotifyProfileUrl: saved.spotifyProfileUrl || '',
      appleMusicProfileUrl: saved.appleMusicProfileUrl || '',
      spotifyProfileCreateRequested: !!saved.spotifyProfileCreateRequested,
      appleMusicProfileCreateRequested: !!saved.appleMusicProfileCreateRequested,
    }]);
  };


  // Track featured artist handlers
  const handleAddTrackFeaturedArtist = (trackIdx: number) => {
    const copy = [...tracks];
    const cur = copy[trackIdx].featuredArtists || [];
    copy[trackIdx].featuredArtists = [
      ...cur,
      { name: '', spotifyProfileUrl: '', appleMusicProfileUrl: '' },
    ];
    setTracks(copy);
  };

  const handleUpdateTrackFeaturedArtist = (
    trackIdx: number,
    faIdx: number,
    field: keyof TrackFeaturedArtist,
    val: string
  ) => {
    const copy = [...tracks];
    const cur = [...(copy[trackIdx].featuredArtists || [])];
    const previousName = cur[faIdx]?.name || '';
    cur[faIdx] = { ...cur[faIdx], [field]: val };
    if (field === 'name') {
      const saved = findSavedArtist(val);
      if (saved) cur[faIdx] = { ...cur[faIdx], name: saved.name, spotifyProfileUrl: saved.spotifyProfileUrl || '', appleMusicProfileUrl: saved.appleMusicProfileUrl || '', spotifyProfileCreateRequested: !!saved.spotifyProfileCreateRequested, appleMusicProfileCreateRequested: !!saved.appleMusicProfileCreateRequested };
      else if (previousName !== val) cur[faIdx] = { ...cur[faIdx], spotifyProfileUrl: '', appleMusicProfileUrl: '', spotifyProfileCreateRequested: false, appleMusicProfileCreateRequested: false };
    }
    copy[trackIdx].featuredArtists = cur;
    setTracks(copy);
  };

  const handleRemoveTrackFeaturedArtist = (trackIdx: number, faIdx: number) => {
    const copy = [...tracks];
    const cur = (copy[trackIdx].featuredArtists || []).filter((_, i) => i !== faIdx);
    copy[trackIdx].featuredArtists = cur;
    setTracks(copy);
  };

  // Each composer/songwriter and producer credit must use a real first name and surname.
  const handleAddComposer = () => {
    const fullName = `${composerFirstName.trim()} ${composerSurname.trim()}`.trim();
    if (!composerFirstName.trim() || !composerSurname.trim()) {
      setSubmitError('Enter both the composer/songwriter first name and surname.');
      return;
    }
    if (!composers.some(name => name.toLowerCase() === fullName.toLowerCase())) setComposers(current => [...current, fullName]);
    setComposerFirstName(''); setComposerSurname(''); setSubmitError(null);
  };
  const handleRemoveComposer = (idx: number) => setComposers(current => current.filter((_, i) => i !== idx));
  const handleAddProducer = () => {
    const fullName = `${producerFirstName.trim()} ${producerSurname.trim()}`.trim();
    if (!producerFirstName.trim() || !producerSurname.trim()) {
      setSubmitError('Enter both the producer first name and surname.');
      return;
    }
    if (!producers.some(name => name.toLowerCase() === fullName.toLowerCase())) setProducers(current => [...current, fullName]);
    setProducerFirstName(''); setProducerSurname(''); setSubmitError(null);
  };
  const handleRemoveProducer = (idx: number) => setProducers(current => current.filter((_, i) => i !== idx));

  // Artwork file upload & validation
  const handleArtworkChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setArtworkValidationError(null);

    // Validate that the selected file is actually an image
    setUploadedArtworkUrl(null);
    setUploadedArtworkFilename(null);
    setStoredArtworkFilename(null);
    setArtworkDimensions(null);

    if (!file.type.startsWith('image/')) {
      setArtworkValidationError('Selected file is not an image. Please provide a valid JPG or PNG image.');
      return;
    }

    const validFormats = ['image/jpeg', 'image/png', 'image/jpg'];
    if (!validFormats.includes(file.type.toLowerCase())) {
      setArtworkValidationError('Artwork must be in JPG/JPEG or PNG format.');
      return;
    }

    // Immediately show visual preview using the actual selected file
    if (localPreviewRef.current) {
      URL.revokeObjectURL(localPreviewRef.current);
    }
    const objectUrl = URL.createObjectURL(file);
    localPreviewRef.current = objectUrl;
    setArtworkPreviewUrl(objectUrl);
    setArtworkFile(file);

    const img = new Image();
    img.onload = async () => {
      const width = img.width;
      const height = img.height;
      const isSquare = width === height;

      if (!isSquare) {
        setArtworkValidationError(`Artwork must have 1:1 square dimensions. Current is ${width}×${height}px.`);
        return;
      }

      if (width < 1500 || width > 3000 || height < 1500 || height > 3000) {
        setArtworkValidationError(
          `Artwork must be square and between 1500×1500 and 3000×3000 pixels. Current is ${width}×${height}px.`
        );
        return;
      }

      setArtworkDimensions({ width, height });

      // Real upload to server to get persistent URL
      try {
        setArtworkUploading(true);
        const res = await api.uploadArtwork(file, { width, height });
        setUploadedArtworkUrl(res.fileUrl);
        setUploadedArtworkFilename(res.filename);
        setStoredArtworkFilename(res.storedFilename);
        // Keep the local blob URL for the browser preview. The persistent server URL may be auth-protected.
        // uploadedArtworkUrl is stored separately and used for the submitted release.
      } catch (err: any) {
        setArtworkValidationError(err.message || 'Failed to upload cover artwork to server.');
      } finally {
        setArtworkUploading(false);
      }
    };

    img.onerror = () => {
      setArtworkValidationError('Unable to read image file. Please provide a valid JPG or PNG.');
    };

    img.src = objectUrl;
  };

  const handleRemoveArtwork = () => {
    if (localPreviewRef.current) {
      URL.revokeObjectURL(localPreviewRef.current);
      localPreviewRef.current = null;
    }
    setArtworkFile(null);
    setArtworkPreviewUrl(null);
    setUploadedArtworkUrl(null);
    setUploadedArtworkFilename(null);
    setStoredArtworkFilename(null);
    setArtworkDimensions(null);
    setArtworkValidationError(null);
  };

  // Add Track
  const handleAddTrack = () => {
    const nextNum = tracks.length + 1;
    setTracks([
      ...tracks,
      {
        id: `trk_${Date.now()}_${nextNum}`,
        trackNumber: nextNum,
        title: '',
        version: 'Original Mix',
        file: null,
        explicit: false,
        primaryArtist: primaryArtistsList[0]?.name || '',
        primaryArtistSpotifyUrl: primaryArtistsList[0]?.spotifyProfileUrl || '',
        primaryArtistAppleMusicUrl: primaryArtistsList[0]?.appleMusicProfileUrl || '',
        primaryArtistSpotifyProfileCreateRequested: false,
        primaryArtistAppleMusicProfileCreateRequested: false,
        featuredArtists: [],
      },
    ]);
  };

  const handleRemoveTrack = (index: number) => {
    if (tracks.length === 1) return;
    const updated = tracks.filter((_, i) => i !== index).map((t, idx) => ({
      ...t,
      trackNumber: idx + 1,
    }));
    setTracks(updated);
  };

  // MP3 masters are uploaded only as part of a release submission (never catalogue creation).
  const handleTrackFileChange = async (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isMp3 = file.name.toLowerCase().endsWith('.mp3');
    if (!isMp3) {
      setTracks(current => current.map((track, i) => i === index ? { ...track, uploadError: 'Only MP3 audio files are accepted.' } : track));
      e.target.value = '';
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      setTracks(current => current.map((track, i) => i === index ? { ...track, uploadError: 'MP3 files must be 100 MB or smaller.' } : track));
      e.target.value = '';
      return;
    }
    setTracks(current => current.map((track, i) => i === index ? { ...track, file, filename: file.name, fileSize: file.size, uploading: true, uploadedSuccess: false, uploadError: undefined } : track));
    try {
      const uploaded = await api.uploadAudio(file);
      setTracks(current => current.map((track, i) => i === index ? { ...track, fileUrl: uploaded.fileUrl, storedFilename: uploaded.storedFilename, filename: uploaded.filename || file.name, fileSize: uploaded.fileSize || file.size, uploading: false, uploadedSuccess: true, uploadError: undefined } : track));
    } catch (error: any) {
      setTracks(current => current.map((track, i) => i === index ? { ...track, uploading: false, uploadedSuccess: false, uploadError: error.message || 'MP3 upload failed.' } : track));
    }
  };

  const handleMoveTrack = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === tracks.length - 1) return;

    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    const newTracks = [...tracks];
    const temp = newTracks[index];
    newTracks[index] = newTracks[targetIndex];
    newTracks[targetIndex] = temp;

    // update track numbers
    const reordered = newTracks.map((t, i) => ({ ...t, trackNumber: i + 1 }));
    setTracks(reordered);
  };

  const validateStep1 = (): boolean => {
    if (!title.trim()) {
      setSubmitError('Please enter the release title.');
      return false;
    }

    if (!language.trim()) {
      setSubmitError('Please select the release language.');
      return false;
    }
    if ((composerFirstName.trim() || composerSurname.trim()) && (!composerFirstName.trim() || !composerSurname.trim())) {
      setSubmitError('Complete both composer/songwriter first name and surname.');
      return false;
    }
    if ((producerFirstName.trim() || producerSurname.trim()) && (!producerFirstName.trim() || !producerSurname.trim())) {
      setSubmitError('Complete both producer first name and surname.');
      return false;
    }
    if (composerFirstName.trim() && composerSurname.trim()) {
      setSubmitError('Click Add to save the composer/songwriter credit before continuing.');
      return false;
    }
    if (producerFirstName.trim() && producerSurname.trim()) {
      setSubmitError('Click Add to save the producer credit before continuing.');
      return false;
    }

    // Require Primary Artist
    const hasPrimaryArtist = primaryArtistsList.some((a) => (a?.name || '').trim().length > 0);
    if (!hasPrimaryArtist) {
      setSubmitError('Please specify at least one Primary Artist name.');
      return false;
    }

    // Validate URLs for Primary Artists
    for (let i = 0; i < primaryArtistsList.length; i++) {
      const a = primaryArtistsList[i];
      if (a.spotifyProfileUrl && !isValidUrl(a.spotifyProfileUrl)) {
        setSubmitError(`Spotify Artist Profile for "${a.name || `Primary Artist #${i + 1}`}" must be a valid URL when provided.`);
        return false;
      }
      if (a.appleMusicProfileUrl && !isValidUrl(a.appleMusicProfileUrl)) {
        setSubmitError(`Apple Music Artist Profile for "${a.name || `Primary Artist #${i + 1}`}" must be a valid URL when provided.`);
        return false;
      }
    }

    // Validate Featured Artists
    for (let i = 0; i < featuredArtistsList.length; i++) {
      const fa = featuredArtistsList[i];
      if (!(fa?.name || '').trim()) {
        setSubmitError(`Please provide the name for Featured Artist #${i + 1} or remove the row.`);
        return false;
      }
      if (fa.spotifyProfileUrl && !isValidUrl(fa.spotifyProfileUrl)) {
        setSubmitError(`Spotify Artist Profile for featured artist "${fa.name}" must be a valid URL when provided.`);
        return false;
      }
      if (fa.appleMusicProfileUrl && !isValidUrl(fa.appleMusicProfileUrl)) {
        setSubmitError(`Apple Music Artist Profile for featured artist "${fa.name}" must be a valid URL when provided.`);
        return false;
      }
    }

    // Strict 7-Day Release Rule
    const parts = targetReleaseDate.split('-').map(Number);
    const selectedDate =
      parts.length === 3 ? new Date(parts[0], parts[1] - 1, parts[2]) : new Date(targetReleaseDate);

    const minDateObj = new Date();
    minDateObj.setHours(0, 0, 0, 0);
    minDateObj.setDate(minDateObj.getDate() + 7);

    if (!targetReleaseDate || isNaN(selectedDate.getTime()) || selectedDate < minDateObj) {
      setSubmitError('Release date must be at least 7 days from today.');
      return false;
    }

    setSubmitError(null);
    return true;
  };

  // Step 2 Validation
  const validateStep2 = (): boolean => {
    if (!uploadedArtworkUrl) {
      setArtworkValidationError('Please upload square cover artwork between 1500×1500 and 3000×3000 pixels (JPG/PNG).');
      return false;
    }
    if (artworkValidationError) return false;
    return true;
  };

  // Step 3 Validation
  const validateStep3 = (): boolean => {
    if (tracks.length === 0) {
      setSubmitError('At least one track is required.');
      return false;
    }

    const isEpOrAlbum = releaseType === 'EP' || releaseType === 'Album';
    const mainPrimaryName = primaryArtistsList[0]?.name?.trim() || '';

    for (let i = 0; i < tracks.length; i++) {
      const t = tracks[i];
      if (!(t?.title || '').trim()) {
        setSubmitError(`Please provide a track title for Track #${i + 1}.`);
        return false;
      }
      if (!t.fileUrl || !t.uploadedSuccess) {
        setSubmitError(`Upload the MP3 master for Track #${i + 1} before continuing.`);
        return false;
      }
      for (const credit of [...(t.composers || []), ...(t.producers || []), ...(composers || []), ...(producers || [])]) {
        if (String(credit).trim().split(/\s+/).filter(Boolean).length < 2) {
          setSubmitError(`Every composer and producer credit must include a real first name and surname (Track #${i + 1}).`);
          return false;
        }
      }
            // For EP/Album releases, require at least one primary artist for every song.
      const songPrimaryArtists = getTrackPrimaryArtists(t);
      if (isEpOrAlbum) {
        const namedPrimaryArtists = songPrimaryArtists.filter((a) => (a?.name || '').trim());
        if (namedPrimaryArtists.length === 0) {
          setSubmitError(`Track #${i + 1} (${t.title}) requires at least one Primary Artist for ${releaseType === 'EP' ? 'EP' : 'Album'} releases.`);
          return false;
        }
        for (let pIdx = 0; pIdx < songPrimaryArtists.length; pIdx++) {
          const pa = songPrimaryArtists[pIdx];
          if (!(pa?.name || '').trim()) {
            setSubmitError(`Track #${i + 1} Primary Artist #${pIdx + 1} requires a name or must be removed.`);
            return false;
          }
          if (pa.spotifyProfileUrl && !isValidUrl(pa.spotifyProfileUrl)) {
            setSubmitError(`Track #${i + 1} Spotify Artist Profile for "${pa.name}" must be a valid URL when provided.`);
            return false;
          }
          if (pa.appleMusicProfileUrl && !isValidUrl(pa.appleMusicProfileUrl)) {
            setSubmitError(`Track #${i + 1} Apple Music Artist Profile for "${pa.name}" must be a valid URL when provided.`);
            return false;
          }
        }
      }

      // Validate song featured artists
      if (t.featuredArtists) {
        for (let faIdx = 0; faIdx < t.featuredArtists.length; faIdx++) {
          const fa = t.featuredArtists[faIdx];
          if (!(fa?.name || '').trim()) {
            setSubmitError(`Track #${i + 1} featured artist #${faIdx + 1} requires a name.`);
            return false;
          }
          if (isEpOrAlbum && fa.spotifyProfileUrl && !isValidUrl(fa.spotifyProfileUrl)) {
            setSubmitError(`Track #${i + 1} featured artist "${fa.name}" Spotify Artist Profile must be a valid URL when provided.`);
            return false;
          }
          if (isEpOrAlbum && fa.appleMusicProfileUrl && !isValidUrl(fa.appleMusicProfileUrl)) {
            setSubmitError(`Track #${i + 1} featured artist "${fa.name}" Apple Music Artist Profile must be a valid URL when provided.`);
            return false;
          }
        }
      }
    }

    setSubmitError(null);
    return true;
  };

  const handleNext = () => {
    setSubmitError(null);
    if (step === 1 && validateStep1()) setStep(2);
    else if (step === 2 && validateStep2()) setStep(3);
    else if (step === 3 && validateStep3()) setStep(4);
  };

  const handlePrev = () => {
    setSubmitError(null);
    if (step > 1) setStep((step - 1) as any);
  };

  // {editingRelease ? 'Resubmit Corrected Release' : 'Submit Release'} to server
  const handleFinalSubmit = async () => {
    try {
      setIsSubmitting(true);
      setSubmitError(null);

      const effectivePrimaryArtists = primaryArtistsList.map((a) => (a?.name || '').trim()).filter(Boolean);
      const effectiveFeaturedArtists = featuredArtistsList.map((a) => (a?.name || '').trim()).filter(Boolean);

      const primaryArtistProfiles: ArtistCredit[] = primaryArtistsList
        .filter((a) => (a?.name || '').trim())
        .map((a) => ({
          name: (a?.name || '').trim(),
          role: 'primary',
          spotifyProfileUrl: (a?.spotifyProfileUrl || '').trim() || undefined,
          appleMusicProfileUrl: (a?.appleMusicProfileUrl || '').trim() || undefined,
          spotifyProfileCreateRequested: !!a.spotifyProfileCreateRequested,
          appleMusicProfileCreateRequested: !!a.appleMusicProfileCreateRequested,
        }));

      const featuredArtistProfiles: ArtistCredit[] = featuredArtistsList
        .filter((a) => (a?.name || '').trim())
        .map((a) => ({
          name: (a?.name || '').trim(),
          role: 'featured',
          spotifyProfileUrl: (a?.spotifyProfileUrl || '').trim() || undefined,
          appleMusicProfileUrl: (a?.appleMusicProfileUrl || '').trim() || undefined,
          spotifyProfileCreateRequested: !!a.spotifyProfileCreateRequested,
          appleMusicProfileCreateRequested: !!a.appleMusicProfileCreateRequested,
        }));

      const finalTracks = tracks.map((t, idx) => {
        const trackPrimaryArtists = getTrackPrimaryArtists(t).filter((a) => (a?.name || '').trim());
        const trackPrimary = trackPrimaryArtists.map((a) => (a?.name || '').trim()).join(', ') || effectivePrimaryArtists[0] || user?.name || 'Artist';
        const firstTrackPrimary = trackPrimaryArtists[0];
        const trackSpotify = firstTrackPrimary?.spotifyProfileUrl?.trim() || t.primaryArtistSpotifyUrl?.trim() || primaryArtistProfiles[0]?.spotifyProfileUrl;
        const trackApple = firstTrackPrimary?.appleMusicProfileUrl?.trim() || t.primaryArtistAppleMusicUrl?.trim() || primaryArtistProfiles[0]?.appleMusicProfileUrl;

        const songPrimaryProfiles: ArtistCredit[] = trackPrimaryArtists.map((pa) => ({
          name: (pa?.name || '').trim(),
          role: 'primary' as const,
          spotifyProfileUrl: pa.spotifyProfileUrl?.trim() || undefined,
          appleMusicProfileUrl: pa.appleMusicProfileUrl?.trim() || undefined,
          spotifyProfileCreateRequested: !!pa.spotifyProfileCreateRequested,
          appleMusicProfileCreateRequested: !!pa.appleMusicProfileCreateRequested,
        }));

        const songFeaturedProfiles: ArtistCredit[] = (t.featuredArtists || [])
          .filter((fa) => (fa?.name || '').trim())
          .map((fa) => ({
            name: (fa?.name || '').trim(),
            role: 'featured' as const,
            spotifyProfileUrl: fa.spotifyProfileUrl?.trim() || undefined,
            appleMusicProfileUrl: fa.appleMusicProfileUrl?.trim() || undefined,
            spotifyProfileCreateRequested: !!fa.spotifyProfileCreateRequested,
            appleMusicProfileCreateRequested: !!fa.appleMusicProfileCreateRequested,
          }));

        const trackArtistProfiles: ArtistCredit[] = [
          ...(songPrimaryProfiles.length > 0 ? songPrimaryProfiles : [{
            name: trackPrimary,
            role: 'primary' as const,
            spotifyProfileUrl: trackSpotify || undefined,
            appleMusicProfileUrl: trackApple || undefined,
            spotifyProfileCreateRequested: !findSavedArtist(trackPrimary) && !!t.primaryArtistSpotifyProfileCreateRequested,
            appleMusicProfileCreateRequested: !findSavedArtist(trackPrimary) && !!t.primaryArtistAppleMusicProfileCreateRequested,
          }]),
          ...songFeaturedProfiles,
        ];

        return {
          id: t.id || `trk_${Date.now()}_${idx + 1}`,
          trackNumber: idx + 1,
          title: (t?.title || '').trim(),
          version: t.version || 'Original Mix',
          filename: t.filename || '',
          storedFilename: t.storedFilename || undefined,
          fileUrl: t.fileUrl || '',
          fileSize: t.fileSize || 0,
          genre: t.genre?.trim() || genre,
          subGenre: t.subGenre?.trim() || subGenre.trim() || undefined,
          language: t.language?.trim() || language,
          composers: t.composers || composers,
          producers: t.producers || producers,
          isrc: t.isrc?.trim() || '',
          explicit: !!t.explicit,
          primaryArtist: trackPrimary,
          primaryArtistSpotifyUrl: trackSpotify || undefined,
          primaryArtistAppleMusicUrl: trackApple || undefined,
          featuredArtists: (t.featuredArtists || []).map((fa) => (fa?.name || '').trim()).filter(Boolean),
          artistProfiles: trackArtistProfiles,
        };
      });

      const payload: Partial<Release> = {
        title: title.trim(),
        releaseType,
        primaryArtists: effectivePrimaryArtists.length > 0 ? effectivePrimaryArtists : [user?.name || 'Artist'],
        featuredArtists: effectiveFeaturedArtists,
        primaryArtistProfiles,
        featuredArtistProfiles,
        artistProfiles: [...primaryArtistProfiles, ...featuredArtistProfiles],
        genre,
        subGenre: subGenre.trim() || undefined,
        language: language.trim() || 'Zulu',
        composers,
        producers,
        targetReleaseDate,
        previouslyReleased,
        previousReleaseDetails: previouslyReleased ? previousReleaseDetails : undefined,
        cLine: cLine.trim(),
        pLine: pLine.trim(),
        artworkUrl: uploadedArtworkUrl!,
        artworkFilename: uploadedArtworkFilename || 'cover.jpg',
        storedArtworkFilename: storedArtworkFilename || undefined,
        artworkDimensions: artworkDimensions || { width: 1500, height: 1500 },
        tracks: finalTracks as any,
        clientNotes: clientNotes.trim(),
        allowPublicShare: true,
      };

      const res = editingRelease
        ? await api.resubmitCorrectedRelease(editingRelease.id, payload)
        : await api.createRelease(payload);
      setSubmittedRelease(res.release);
      localStorage.removeItem(DRAFT_KEY);

      // Dispatch global custom event for immediate UI update without browser refresh
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('midama:release-submitted', { detail: res.release })
        );
      }

      onSuccess(res.release);
    } catch (err: any) {
      setSubmitError(err.message || 'Failed to submit release.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReturnToDashboard = () => {
    resetForm();
    onClose();
  };

  const effectivePrimaryDisplay = primaryArtistsList.map((a) => (a?.name || '').trim()).filter(Boolean);
  const effectiveFeaturedDisplay = featuredArtistsList.map((a) => (a?.name || '').trim()).filter(Boolean);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/90 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl bg-neutral-950 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh] sm:max-h-[88vh]">
        {/* Top Header */}
        <div className="shrink-0 px-6 py-4 border-b border-neutral-800 flex items-center justify-between bg-neutral-900/40">
          <div>
            <h2 className="text-lg font-bold text-white font-['Space_Grotesk'] flex items-center gap-2">
              <Disc className="w-5 h-5 text-red-500" />
              <span>{editingRelease ? 'Edit & Resubmit Release' : 'Submit New Music Release'}</span>
            </h2>
            <p className="text-xs text-neutral-400">
              Submit your audio release metadata and square cover artwork (1500×1500 to 3000×3000 pixels) for review. No MP3 upload is required.
            </p>
          </div>
          <button
            onClick={handleAttemptClose}
            className="p-2 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Draft Notice Banner */}
        {hasDraftNotice && !editingRelease && !submittedRelease && (
          <div className="shrink-0 px-6 py-2.5 bg-amber-950/40 border-b border-amber-900/60 flex items-center justify-between text-xs text-amber-300">
            <span className="flex items-center gap-1.5">
              <BookmarkCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <span>You have a saved release draft from a previous session.</span>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRestoreDraft}
                className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold rounded-lg text-[11px] cursor-pointer"
              >
                Restore Draft
              </button>
              <button
                type="button"
                onClick={handleDiscardDraft}
                className="px-2 py-1 text-neutral-400 hover:text-neutral-200 text-[11px] cursor-pointer"
              >
                Discard
              </button>
            </div>
          </div>
        )}

        {/* Draft Toast Message */}
        {draftToast && (
          <div className="shrink-0 px-6 py-2 bg-emerald-950/80 border-b border-emerald-800 text-xs text-emerald-300 flex items-center gap-2 animate-in fade-in">
            <Check className="w-4 h-4 text-emerald-400" />
            <span>{draftToast}</span>
          </div>
        )}

        {/* Step Indicator */}
        {!submittedRelease && (
          <div className="shrink-0 px-6 py-3 bg-neutral-900/20 border-b border-neutral-900 flex items-center justify-between text-xs font-mono">
            {[
              { num: 1, label: 'Metadata & Credits' },
              { num: 2, label: 'Cover Artwork' },
              { num: 3, label: 'Track Metadata & MP3' },
              { num: 4, label: 'Final Review & Submit' },
            ].map((s) => (
              <div
                key={s.num}
                className={`flex items-center gap-1.5 ${
                  step === s.num
                    ? 'text-red-500 font-bold'
                    : step > s.num
                    ? 'text-emerald-400'
                    : 'text-neutral-500'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
                    step === s.num
                      ? 'bg-red-600 text-white'
                      : step > s.num
                      ? 'bg-emerald-950 border border-emerald-800 text-emerald-400'
                      : 'bg-neutral-800 text-neutral-400'
                  }`}
                >
                  {step > s.num ? '✓' : s.num}
                </span>
                <span className="hidden sm:inline">{s.label}</span>
              </div>
            ))}
          </div>
        )}

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 min-h-0">
          {submitError && (
            <div className="mb-4 p-3 bg-red-950/50 border border-red-800 rounded-xl flex items-start gap-2 text-xs text-red-400">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {/* SUCCESS CONFIRMATION */}
          {submittedRelease ? (
            <div className="text-center py-8 space-y-5">
              <div className="w-16 h-16 rounded-full bg-emerald-950/60 border border-emerald-800 flex items-center justify-center mx-auto text-emerald-400 shadow-xl">
                <CheckCircle2 className="w-8 h-8" />
              </div>

              <div className="space-y-2">
                <span className="text-xs font-mono text-emerald-400 uppercase tracking-widest font-semibold flex items-center justify-center gap-1.5">
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>{editingRelease ? 'Corrected release resubmitted successfully.' : 'Release submitted successfully.'}</span>
                </span>
                <h3 className="text-2xl font-bold text-white font-['Space_Grotesk']">
                  {submittedRelease.title}
                </h3>
                <p className="text-xs sm:text-sm text-neutral-300 max-w-md mx-auto">
                  {editingRelease ? 'Your corrected release has been received and logged against the original release record.' : 'Your music submission has been received and logged in the system.'} The status is now{' '}
                  <strong>Pending Review</strong>. Mid-Ama Promo administration has been notified.
                </p>
              </div>

              <div className="p-4 bg-neutral-900 border border-neutral-800 rounded-xl max-w-sm mx-auto space-y-2.5 text-xs text-left">
                <div className="flex justify-between items-center text-neutral-400 pb-2 border-b border-neutral-800">
                  <span>Release ID:</span>
                  <span className="font-mono font-bold text-white text-xs select-all bg-neutral-950 px-2 py-0.5 rounded border border-neutral-800">
                    {submittedRelease.id}
                  </span>
                </div>
                <div className="flex justify-between items-center text-neutral-400 pb-2 border-b border-neutral-800">
                  <span>Reference Number:</span>
                  <span className="font-mono font-bold text-red-400 text-sm select-all">
                    {submittedRelease.refNumber}
                  </span>
                </div>
                <div className="flex justify-between items-center text-neutral-400">
                  <span>Release Title:</span>
                  <span className="text-neutral-200 font-semibold truncate max-w-[180px]">
                    {submittedRelease.title}
                  </span>
                </div>
                <div className="flex justify-between items-center text-neutral-400">
                  <span>Initial Status:</span>
                  <span className="font-semibold text-amber-400">Pending Review</span>
                </div>
                <div className="flex justify-between items-center text-neutral-400">
                  <span>Track Metadata:</span>
                  <span className="text-neutral-200">{submittedRelease.tracks.length} track(s) recorded</span>
                </div>
                <div className="flex justify-between items-center text-neutral-400">
                  <span>Target Release Date:</span>
                  <span className="text-neutral-200">{submittedRelease.targetReleaseDate}</span>
                </div>
              </div>

              <div className="pt-4 flex justify-center">
                <button
                  type="button"
                  onClick={handleReturnToDashboard}
                  className="px-6 py-2.5 bg-red-600 hover:bg-red-500 text-white font-bold text-xs sm:text-sm rounded-xl transition-all shadow-md shadow-red-950 cursor-pointer"
                >
                  Return to Dashboard
                </button>
              </div>
            </div>
          ) : (
            <div>
              {/* STEP 1: METADATA & ARTIST FLOW */}
              {step === 1 && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                        Release Title <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Enter the official release title"
                        className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-neutral-100 placeholder-neutral-500 focus:outline-none focus:border-red-600"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-neutral-300 mb-1.5">Label Name</label>
                      <input type="text" readOnly value={user?.name || ''} className="w-full bg-neutral-900/70 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-neutral-300 opacity-80 cursor-not-allowed" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                        Release Type <span className="ml-1 text-[10px] font-normal text-neutral-500">(detected from track count)</span>
                      </label>
                      <select
                        value={releaseType}
                        disabled
                        className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-neutral-100 opacity-80 cursor-not-allowed"
                      >
                        <option value="Single">Single (1 Track)</option>
                        <option value="EP">EP / Episode (2–6 Tracks)</option>
                        <option value="Album">Album (7+ Tracks)</option>
                      </select>
                    </div>
                  </div>

                  <div className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-3 flex flex-col sm:flex-row sm:items-center gap-3">
                    {artworkPreviewUrl ? <img src={artworkPreviewUrl} alt="Selected release cover" className="h-16 w-16 rounded-lg border border-neutral-700 object-cover" /> : <div className="h-16 w-16 rounded-lg border border-dashed border-neutral-700 flex items-center justify-center text-neutral-500"><Disc className="h-6 w-6" /></div>}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-neutral-200">Cover Artwork <span className="text-red-500">*</span></p>
                      <p className="mt-1 text-[10px] text-neutral-500">Square JPG/PNG · 1500×1500 to 3000×3000 px · {artworkDimensions ? `${artworkDimensions.width}×${artworkDimensions.height}px` : 'No artwork selected'}</p>
                      {artworkValidationError && <p className="mt-1 text-[10px] text-red-400">{artworkValidationError}</p>}
                    </div>
                    <label className="shrink-0 cursor-pointer rounded-lg border border-neutral-700 bg-neutral-950 px-3 py-2 text-[11px] font-bold text-neutral-200 hover:border-red-500">
                      {artworkUploading ? 'Uploading…' : artworkPreviewUrl ? 'Replace Cover' : 'Choose Cover'}
                      <input type="file" accept="image/jpeg,image/png" onChange={handleArtworkChange} disabled={artworkUploading} className="hidden" />
                    </label>
                  </div>

                  {/* Flow Banner for EP / Album */}
                  {(releaseType === 'EP' || releaseType === 'Album') && (
                    <div className="p-3 bg-red-950/20 border border-red-900/40 rounded-xl flex items-start gap-2.5 text-xs text-neutral-300">
                      <Info className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-white block font-semibold">
                          {releaseType === 'EP' ? 'Episode / EP' : 'Album'} Artist Workflow:
                        </strong>
                        <span>
                          Step 1: Enter the release title, rights information, primary/secondary artists, composers and producers. For EPs and Albums, Step 3 lets you assign artists and their DSP profiles per track.
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Primary Artist(s) */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-semibold text-neutral-300">
                        Primary Artist <span className="text-red-500">*</span>
                      </label>
                      <button
                          type="button"
                          onClick={handleAddPrimaryArtist}
                          className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1 font-semibold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Artist</span>
                        </button>
                    </div>
                    {primaryArtistsList.map((artist, idx) => (
                      <div
                        key={artist.id}
                        className="p-3.5 bg-neutral-900/60 border border-neutral-800 rounded-xl space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-neutral-300 font-mono">
                            Primary Artist {primaryArtistsList.length > 1 ? `#${idx + 1}` : ''}
                          </span>
                          {primaryArtistsList.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemovePrimaryArtist(idx)}
                              className="text-neutral-500 hover:text-red-400 text-xs flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          )}
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-neutral-400 mb-1">
                            Artist Name <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            readOnly
                            value={artist.name}
                            onClick={() => openArtistDialog('primary')}
                            placeholder="Click to search or create an artist"
                            className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs sm:text-sm text-neutral-100 placeholder-neutral-500 focus:outline-none focus:border-red-600"
                          />
                        </div>

                        {!artist.name.trim() ? <p className="text-[11px] text-neutral-500">Use Add Artist to create a new artist or select one from your saved library.</p> : findSavedArtist(artist.name) ? <p className="text-[11px] text-emerald-400">Saved artist selected — existing profile details will be reused automatically.</p> : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <ArtistProfileField
                            platform="spotify"
                            url={artist.spotifyProfileUrl}
                            createRequested={artist.spotifyProfileCreateRequested}
                            onUrlChange={(value) => handleUpdatePrimaryArtist(idx, 'spotifyProfileUrl', value)}
                            onCreateRequested={() => {
                              setPrimaryArtistsList((current) => current.map((item, itemIdx) =>
                                itemIdx === idx ? { ...item, spotifyProfileUrl: '', spotifyProfileCreateRequested: true } : item
                              ));
                            }}
                            onUseExisting={() => handleUpdatePrimaryArtist(idx, 'spotifyProfileCreateRequested' as any, false)}
                          />

                          <ArtistProfileField
                            platform="apple"
                            url={artist.appleMusicProfileUrl}
                            createRequested={artist.appleMusicProfileCreateRequested}
                            onUrlChange={(value) => handleUpdatePrimaryArtist(idx, 'appleMusicProfileUrl', value)}
                            onCreateRequested={() => {
                              setPrimaryArtistsList((current) => current.map((item, itemIdx) =>
                                itemIdx === idx ? { ...item, appleMusicProfileUrl: '', appleMusicProfileCreateRequested: true } : item
                              ));
                            }}
                            onUseExisting={() => handleUpdatePrimaryArtist(idx, 'appleMusicProfileCreateRequested' as any, false)}
                          />
                        </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Featured / Additional Artists Section */}
                  <div className="space-y-3 pt-1">
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="block text-xs font-semibold text-neutral-300">
                          Featured / Additional Artist(s) (Optional)
                        </label>
                        <p className="text-[11px] text-neutral-500">
                          For new artists, add Spotify and Apple Music links or request profile creation. Saved artists reuse their existing profile details automatically.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={handleAddFeaturedArtist}
                        className="px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-200 hover:text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 text-red-500" />
                        <span>Add Artist</span>
                      </button>
                    </div>
                    {featuredArtistsList.length > 0 && (
                      <div className="space-y-3">
                        {featuredArtistsList.map((artist, idx) => (
                          <div
                            key={artist.id}
                            className="p-3.5 bg-neutral-900/40 border border-neutral-800 rounded-xl space-y-3"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-neutral-400 font-mono">
                                Featured Artist #{idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveFeaturedArtist(idx)}
                                className="text-neutral-500 hover:text-red-400 text-xs flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Remove</span>
                              </button>
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold text-neutral-400 mb-1">
                                Featured Artist Name <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="text"
                                required
                                readOnly
                                value={artist.name}
                                onClick={() => openArtistDialog('featured')}
                                placeholder="Click to search or create an artist"
                                className="w-full bg-neutral-950 border border-neutral-800 rounded-xl px-3 py-2 text-xs sm:text-sm text-neutral-100 placeholder-neutral-500 focus:outline-none focus:border-red-600"
                              />
                            </div>

                            {findSavedArtist(artist.name) ? <p className="text-[11px] text-emerald-400">Saved artist selected — existing profile details will be reused automatically.</p> : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <ArtistProfileField
                                platform="spotify"
                                url={artist.spotifyProfileUrl}
                                createRequested={artist.spotifyProfileCreateRequested}
                                onUrlChange={(value) => handleUpdateFeaturedArtist(idx, 'spotifyProfileUrl', value)}
                                onCreateRequested={() => {
                                  setFeaturedArtistsList((current) => current.map((item, itemIdx) =>
                                    itemIdx === idx ? { ...item, spotifyProfileUrl: '', spotifyProfileCreateRequested: true } : item
                                  ));
                                }}
                                onUseExisting={() => handleUpdateFeaturedArtist(idx, 'spotifyProfileCreateRequested' as any, false)}
                              />

                              <ArtistProfileField
                                platform="apple"
                                url={artist.appleMusicProfileUrl}
                                createRequested={artist.appleMusicProfileCreateRequested}
                                onUrlChange={(value) => handleUpdateFeaturedArtist(idx, 'appleMusicProfileUrl', value)}
                                onCreateRequested={() => {
                                  setFeaturedArtistsList((current) => current.map((item, itemIdx) =>
                                    itemIdx === idx ? { ...item, appleMusicProfileUrl: '', appleMusicProfileCreateRequested: true } : item
                                  ));
                                }}
                                onUseExisting={() => handleUpdateFeaturedArtist(idx, 'appleMusicProfileCreateRequested' as any, false)}
                              />
                              </div>
                              )}
                            </div>
                        ))}

                        <button
                          type="button"
                          onClick={handleAddFeaturedArtist}
                          className="w-full py-2 bg-neutral-900/40 hover:bg-neutral-900 border border-dashed border-neutral-800 hover:border-neutral-700 text-neutral-300 hover:text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5 text-red-500" />
                          <span>Add Artist</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Genre, Language, Target Date */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-neutral-900">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                        Genre <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={genre}
                        onChange={(e) => setGenre(e.target.value)}
                        className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-neutral-100 focus:outline-none focus:border-red-600"
                      >
                        <option value="Amapiano">Amapiano</option>
                        <option value="Afro Tech">Afro Tech</option>
                        <option value="Deep House">Deep House</option>
                        <option value="Afro House">Afro House</option>
                        <option value="Gqom">Gqom</option>
                        <option value="Afrobeat">Afrobeat</option>
                        <option value="Afro Pop">Afro Pop</option>
                        <option value="Kwaito">Kwaito</option>
                        <option value="Electronic">Electronic</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                        Release Language <span className="text-red-500">*</span>
                      </label>
                      <select
                        required
                        value={language}
                        onChange={(e) => setLanguage(e.target.value)}
                        className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-neutral-100 focus:outline-none focus:border-red-600"
                      >
                        <option value="" disabled>Select release language</option>
                        <option value="Afar">Afar</option>
                        <option value="Abkhazian">Abkhazian</option>
                        <option value="Afrikaans">Afrikaans</option>
                        <option value="Akan">Akan</option>
                        <option value="Amharic">Amharic</option>
                        <option value="Arabic">Arabic</option>
                        <option value="Aragonese">Aragonese</option>
                        <option value="Assamese">Assamese</option>
                        <option value="Avaric">Avaric</option>
                        <option value="Avestan">Avestan</option>
                        <option value="Aymara">Aymara</option>
                        <option value="Azerbaijani">Azerbaijani</option>
                        <option value="Bashkir">Bashkir</option>
                        <option value="Bambara">Bambara</option>
                        <option value="Belarusian">Belarusian</option>
                        <option value="Bengali">Bengali</option>
                        <option value="Bislama">Bislama</option>
                        <option value="Tibetan">Tibetan</option>
                        <option value="Bosnian">Bosnian</option>
                        <option value="Breton">Breton</option>
                        <option value="Bulgarian">Bulgarian</option>
                        <option value="Catalan">Catalan</option>
                        <option value="Czech">Czech</option>
                        <option value="Chamorro">Chamorro</option>
                        <option value="Chechen">Chechen</option>
                        <option value="Church Slavic">Church Slavic</option>
                        <option value="Chuvash">Chuvash</option>
                        <option value="Cornish">Cornish</option>
                        <option value="Corsican">Corsican</option>
                        <option value="Cree">Cree</option>
                        <option value="Welsh">Welsh</option>
                        <option value="Danish">Danish</option>
                        <option value="German">German</option>
                        <option value="Dhivehi">Dhivehi</option>
                        <option value="Dzongkha">Dzongkha</option>
                        <option value="Modern Greek (1453-)">Modern Greek (1453-)</option>
                        <option value="English">English</option>
                        <option value="Esperanto">Esperanto</option>
                        <option value="Estonian">Estonian</option>
                        <option value="Basque">Basque</option>
                        <option value="Ewe">Ewe</option>
                        <option value="Faroese">Faroese</option>
                        <option value="Persian">Persian</option>
                        <option value="Fijian">Fijian</option>
                        <option value="Finnish">Finnish</option>
                        <option value="French">French</option>
                        <option value="Western Frisian">Western Frisian</option>
                        <option value="Fulah">Fulah</option>
                        <option value="Scottish Gaelic">Scottish Gaelic</option>
                        <option value="Irish">Irish</option>
                        <option value="Galician">Galician</option>
                        <option value="Manx">Manx</option>
                        <option value="Guarani">Guarani</option>
                        <option value="Gujarati">Gujarati</option>
                        <option value="Haitian">Haitian</option>
                        <option value="Hausa">Hausa</option>
                        <option value="Serbo-Croatian">Serbo-Croatian</option>
                        <option value="Hebrew">Hebrew</option>
                        <option value="Herero">Herero</option>
                        <option value="Hindi">Hindi</option>
                        <option value="Hiri Motu">Hiri Motu</option>
                        <option value="Croatian">Croatian</option>
                        <option value="Hungarian">Hungarian</option>
                        <option value="Armenian">Armenian</option>
                        <option value="Igbo">Igbo</option>
                        <option value="Ido">Ido</option>
                        <option value="Sichuan Yi">Sichuan Yi</option>
                        <option value="Inuktitut">Inuktitut</option>
                        <option value="Interlingue">Interlingue</option>
                        <option value="Interlingua (International Auxiliary Language Association)">Interlingua (International Auxiliary Language Association)</option>
                        <option value="Indonesian">Indonesian</option>
                        <option value="Inupiaq">Inupiaq</option>
                        <option value="Icelandic">Icelandic</option>
                        <option value="Italian">Italian</option>
                        <option value="Javanese">Javanese</option>
                        <option value="Japanese">Japanese</option>
                        <option value="Kalaallisut">Kalaallisut</option>
                        <option value="Kannada">Kannada</option>
                        <option value="Kashmiri">Kashmiri</option>
                        <option value="Georgian">Georgian</option>
                        <option value="Kanuri">Kanuri</option>
                        <option value="Kazakh">Kazakh</option>
                        <option value="Khmer">Khmer</option>
                        <option value="Kikuyu">Kikuyu</option>
                        <option value="Kinyarwanda">Kinyarwanda</option>
                        <option value="Kirghiz">Kirghiz</option>
                        <option value="Komi">Komi</option>
                        <option value="Kongo">Kongo</option>
                        <option value="Korean">Korean</option>
                        <option value="Kuanyama">Kuanyama</option>
                        <option value="Kurdish">Kurdish</option>
                        <option value="Lao">Lao</option>
                        <option value="Latin">Latin</option>
                        <option value="Latvian">Latvian</option>
                        <option value="Limburgan">Limburgan</option>
                        <option value="Lingala">Lingala</option>
                        <option value="Lithuanian">Lithuanian</option>
                        <option value="Luxembourgish">Luxembourgish</option>
                        <option value="Luba-Katanga">Luba-Katanga</option>
                        <option value="Ganda">Ganda</option>
                        <option value="Marshallese">Marshallese</option>
                        <option value="Malayalam">Malayalam</option>
                        <option value="Marathi">Marathi</option>
                        <option value="Macedonian">Macedonian</option>
                        <option value="Malagasy">Malagasy</option>
                        <option value="Maltese">Maltese</option>
                        <option value="Mongolian">Mongolian</option>
                        <option value="Maori">Maori</option>
                        <option value="Malay (macrolanguage)">Malay (macrolanguage)</option>
                        <option value="Burmese">Burmese</option>
                        <option value="Nauru">Nauru</option>
                        <option value="Navajo">Navajo</option>
                        <option value="South Ndebele">South Ndebele</option>
                        <option value="North Ndebele">North Ndebele</option>
                        <option value="Ndonga">Ndonga</option>
                        <option value="Nepali (macrolanguage)">Nepali (macrolanguage)</option>
                        <option value="Dutch">Dutch</option>
                        <option value="Norwegian Nynorsk">Norwegian Nynorsk</option>
                        <option value="Norwegian Bokmål">Norwegian Bokmål</option>
                        <option value="Norwegian">Norwegian</option>
                        <option value="Nyanja">Nyanja</option>
                        <option value="Occitan (post 1500)">Occitan (post 1500)</option>
                        <option value="Ojibwa">Ojibwa</option>
                        <option value="Oriya (macrolanguage)">Oriya (macrolanguage)</option>
                        <option value="Oromo">Oromo</option>
                        <option value="Ossetian">Ossetian</option>
                        <option value="Panjabi">Panjabi</option>
                        <option value="Pali">Pali</option>
                        <option value="Polish">Polish</option>
                        <option value="Portuguese">Portuguese</option>
                        <option value="Pushto">Pushto</option>
                        <option value="Quechua">Quechua</option>
                        <option value="Romansh">Romansh</option>
                        <option value="Romanian">Romanian</option>
                        <option value="Rundi">Rundi</option>
                        <option value="Russian">Russian</option>
                        <option value="Sango">Sango</option>
                        <option value="Sanskrit">Sanskrit</option>
                        <option value="Sinhala">Sinhala</option>
                        <option value="Slovak">Slovak</option>
                        <option value="Slovenian">Slovenian</option>
                        <option value="Northern Sami">Northern Sami</option>
                        <option value="Samoan">Samoan</option>
                        <option value="Shona">Shona</option>
                        <option value="Sindhi">Sindhi</option>
                        <option value="Somali">Somali</option>
                        <option value="Southern Sotho">Southern Sotho</option>
                        <option value="Spanish">Spanish</option>
                        <option value="Albanian">Albanian</option>
                        <option value="Sardinian">Sardinian</option>
                        <option value="Serbian">Serbian</option>
                        <option value="Swati">Swati</option>
                        <option value="Sundanese">Sundanese</option>
                        <option value="Swahili (macrolanguage)">Swahili (macrolanguage)</option>
                        <option value="Swedish">Swedish</option>
                        <option value="Tahitian">Tahitian</option>
                        <option value="Tamil">Tamil</option>
                        <option value="Tatar">Tatar</option>
                        <option value="Telugu">Telugu</option>
                        <option value="Tajik">Tajik</option>
                        <option value="Tagalog">Tagalog</option>
                        <option value="Thai">Thai</option>
                        <option value="Tigrinya">Tigrinya</option>
                        <option value="Tonga (Tonga Islands)">Tonga (Tonga Islands)</option>
                        <option value="Tswana">Tswana</option>
                        <option value="Tsonga">Tsonga</option>
                        <option value="Turkmen">Turkmen</option>
                        <option value="Turkish">Turkish</option>
                        <option value="Twi">Twi</option>
                        <option value="Uighur">Uighur</option>
                        <option value="Ukrainian">Ukrainian</option>
                        <option value="Urdu">Urdu</option>
                        <option value="Uzbek">Uzbek</option>
                        <option value="Venda">Venda</option>
                        <option value="Vietnamese">Vietnamese</option>
                        <option value="Volapük">Volapük</option>
                        <option value="Walloon">Walloon</option>
                        <option value="Wolof">Wolof</option>
                        <option value="Xhosa">Xhosa</option>
                        <option value="Yiddish">Yiddish</option>
                        <option value="Yoruba">Yoruba</option>
                        <option value="Zhuang">Zhuang</option>
                        <option value="Chinese">Chinese</option>
                        <option value="Zulu">Zulu</option>
                        <option value="isiNdebele">isiNdebele</option>
                        <option value="isiXhosa">isiXhosa</option>
                        <option value="isiZulu">isiZulu</option>
                        <option value="Sepedi">Sepedi</option>
                        <option value="Sesotho">Sesotho</option>
                        <option value="Setswana">Setswana</option>
                        <option value="siSwati">siSwati</option>
                        <option value="Tshivenda">Tshivenda</option>
                        <option value="itsonga">itsonga</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                        Target Release Date <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        min={minTargetDate}
                        value={targetReleaseDate}
                        onChange={(e) => setTargetReleaseDate(e.target.value)}
                        className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-neutral-100 focus:outline-none focus:border-red-600"
                      />
                      <span className="block text-[10px] text-neutral-500 mt-1 font-mono">
                        At least 7 days in advance (Earliest: {minTargetDate})
                      </span>
                    </div>
                  </div>

                  {/* Composers & Producers — legal names only; never prefill with artist names */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-neutral-300">
                        Composer(s) / Songwriter(s) — real first name and surname *
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input type="text" value={composerFirstName} onChange={e => setComposerFirstName(e.target.value)} placeholder="First name *" className="min-w-0 bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-100 focus:outline-none focus:border-red-600" />
                        <input type="text" value={composerSurname} onChange={e => setComposerSurname(e.target.value)} placeholder="Surname *" className="min-w-0 bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-100 focus:outline-none focus:border-red-600" />
                      </div>
                      <button type="button" onClick={handleAddComposer} className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs rounded-xl cursor-pointer">Add</button>
                      {composers.length > 0 && <div className="flex flex-wrap gap-1.5">{composers.map((c, i) => <span key={`${c}-${i}`} className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-neutral-900 border border-neutral-800 text-neutral-300 text-[11px] rounded"><span>{c}</span><button type="button" onClick={() => handleRemoveComposer(i)} className="text-neutral-500 hover:text-red-400">×</button></span>)}</div>}
                    </div>
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-neutral-300">
                        Producer(s) — real first name and surname *
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input type="text" value={producerFirstName} onChange={e => setProducerFirstName(e.target.value)} placeholder="First name *" className="min-w-0 bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-100 focus:outline-none focus:border-red-600" />
                        <input type="text" value={producerSurname} onChange={e => setProducerSurname(e.target.value)} placeholder="Surname *" className="min-w-0 bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-100 focus:outline-none focus:border-red-600" />
                      </div>
                      <button type="button" onClick={handleAddProducer} className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs rounded-xl cursor-pointer">Add</button>
                      {producers.length > 0 && <div className="flex flex-wrap gap-1.5">{producers.map((p, i) => <span key={`${p}-${i}`} className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-neutral-900 border border-neutral-800 text-neutral-300 text-[11px] rounded"><span>{p}</span><button type="button" onClick={() => handleRemoveProducer(i)} className="text-neutral-500 hover:text-red-400">×</button></span>)}</div>}
                    </div>
                  </div>

                  {/* Copyright Notices */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-neutral-900">
                    <div>
                      <label className="block text-xs font-semibold text-neutral-400 mb-1">
                        C-Line (Copyright Notice — fixed)
                      </label>
                      <input
                        type="text"
                        value={cLine}
                        readOnly
                        className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-300 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-neutral-400 mb-1">
                        P-Line (Sound Recording Notice — fixed)
                      </label>
                      <input
                        type="text"
                        value={pLine}
                        readOnly
                        className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-3 py-2 text-xs text-neutral-300 font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2: COVER ART UPLOAD & FULLY FUNCTIONAL PREVIEW */}
              {step === 2 && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-sm font-bold text-white mb-1 font-['Space_Grotesk']">
                      Cover Artwork Upload (Square JPG/JPEG or PNG)
                    </h3>
                    <p className="text-xs text-neutral-400">
                      Must be square, with each dimension between 1500×1500 and 3000×3000 pixels.
                    </p>
                  </div>

                  {artworkValidationError && (
                    <div className="p-3.5 bg-red-950/50 border border-red-800 rounded-xl flex items-start gap-2.5 text-xs text-red-400">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{artworkValidationError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
                    {/* Dropzone */}
                    <div>
                      <label className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-neutral-800 hover:border-red-600/70 rounded-2xl cursor-pointer bg-neutral-900/40 transition-all text-center">
                        <Upload className="w-8 h-8 text-neutral-400 mb-2" />
                        <span className="text-xs font-bold text-white mb-1">
                          {artworkPreviewUrl ? 'Replace Cover Artwork' : 'Upload Cover Artwork'}
                        </span>
                        <span className="text-[11px] text-neutral-500 font-mono">
                          JPG/JPEG or PNG · 1:1 Square
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/jpg"
                          onChange={handleArtworkChange}
                          className="hidden"
                        />
                      </label>

                      {artworkUploading && (
                        <p className="text-xs text-amber-400 mt-2 font-mono text-center animate-pulse">
                          Uploading and validating artwork on server...
                        </p>
                      )}
                    </div>

                    {/* Functional Cover Art Preview Box */}
                    <div className="flex flex-col items-center justify-center bg-neutral-900/30 border border-neutral-800 rounded-2xl p-4 min-h-[220px]">
                      {artworkPreviewUrl ? (
                        <div className="space-y-3 text-center">
                          <img
                            src={artworkPreviewUrl}
                            alt="Cover Artwork Preview"
                            className="w-44 h-44 object-cover rounded-xl shadow-lg border border-neutral-700 mx-auto"
                            onError={() =>
                              setArtworkValidationError('Unable to display selected image preview.')
                            }
                          />
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-950/70 border border-emerald-800 text-emerald-300 text-xs font-semibold rounded-lg">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Cover artwork ready</span>
                            </span>
                            {artworkDimensions && (
                              <span className="block text-[11px] font-mono text-neutral-400">
                                {artworkDimensions.width} × {artworkDimensions.height} px (1:1 Square)
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={handleRemoveArtwork}
                            className="text-xs text-red-400 hover:text-red-300 transition-colors inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Remove and replace artwork</span>
                          </button>
                        </div>
                      ) : (
                        <div className="text-center text-neutral-500 space-y-1">
                          <Disc className="w-10 h-10 mx-auto text-neutral-700" />
                          <span className="text-xs block">No cover artwork uploaded</span>
                          <span className="text-[11px] text-neutral-600">
                            The actual uploaded file will display here
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: AUDIO TRACKS & PER-SONG ARTIST INFORMATION */}
              {step === 3 && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-white mb-0.5 font-['Space_Grotesk']">
                        Track Metadata
                      </h3>
                      <p className="text-xs text-neutral-400">
                        {releaseType === 'EP' || releaseType === 'Album'
                          ? 'For EP and Album releases, enter each track title, per-track metadata, artist information and MP3 master.'
                          : 'Enter the track metadata and upload its MP3 master.'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddTrack}
                      className="px-3 py-1.5 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-red-500" />
                      <span>Add Track</span>
                    </button>
                  </div>

                  <div className="space-y-5">
                    {tracks.map((track, idx) => (
                      <div
                        key={track.id}
                        className="bg-neutral-900/60 border border-neutral-800 rounded-xl p-4 space-y-3.5"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-neutral-800 text-neutral-300 text-xs font-mono font-bold flex items-center justify-center">
                              {idx + 1}
                            </span>
                            <span className="text-xs font-bold text-white">Track #{idx + 1}</span>
                          </div>

                          <div className="flex items-center gap-1">
                            {tracks.length > 1 && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleMoveTrack(idx, 'up')}
                                  disabled={idx === 0}
                                  className="p-1 text-neutral-400 hover:text-white disabled:opacity-30 cursor-pointer"
                                  title="Move Up"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMoveTrack(idx, 'down')}
                                  disabled={idx === tracks.length - 1}
                                  className="p-1 text-neutral-400 hover:text-white disabled:opacity-30 cursor-pointer"
                                  title="Move Down"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveTrack(idx)}
                                  className="p-1 text-neutral-400 hover:text-red-400 ml-1 cursor-pointer"
                                  title="Remove Track"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {track.uploadError && (
                          <div className="p-2.5 bg-red-950/40 border border-red-800 rounded-lg text-xs text-red-400 flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>{track.uploadError}</span>
                          </div>
                        )}

                        {/* MP3 master upload is required for each submitted track. */}
                        <div className="rounded-xl border border-neutral-800 bg-neutral-950/70 p-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-neutral-300">MP3 MASTER <span className="text-red-500">*</span></span>
                            <span className="text-[10px] font-mono text-neutral-500">MP3 · Max 100 MB</span>
                          </div>
                          {track.fileUrl ? (
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs text-emerald-400 flex items-center gap-2"><CheckCircle2 className="w-4 h-4" />{track.filename || 'MP3 uploaded'}</span>
                              <label className="text-xs cursor-pointer rounded-lg border border-neutral-700 px-3 py-1.5 hover:border-red-500">Replace MP3<input type="file" accept=".mp3,audio/mpeg,audio/mp3" className="hidden" onChange={e => handleTrackFileChange(idx,e)} /></label>
                            </div>
                          ) : (
                            <label className="flex items-center gap-3 rounded-lg border border-dashed border-neutral-700 p-3 cursor-pointer hover:border-red-500/70">
                              <Upload className="w-5 h-5 text-red-400" />
                              <span className="text-xs text-neutral-300">{track.uploading ? 'Uploading MP3…' : 'Choose MP3 master file'}</span>
                              <input type="file" accept=".mp3,audio/mpeg,audio/mp3" className="hidden" disabled={!!track.uploading} onChange={e => handleTrackFileChange(idx,e)} />
                            </label>
                          )}
                          {track.uploadError && <p className="text-xs text-red-400">{track.uploadError}</p>}
                          {track.uploading && <p className="text-xs text-amber-400 animate-pulse">Uploading MP3 master…</p>}
                        </div>

                        {/* Title and Mix Version */}
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                          <div className="sm:col-span-7">
                            <label className="block text-[11px] font-semibold text-neutral-400 mb-1">
                              Track Title <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="text"
                              required
                              value={track.title}
                              onChange={(e) => {
                                const copy = [...tracks];
                                copy[idx].title = e.target.value;
                                setTracks(copy);
                              }}
                              placeholder="e.g. Midnight Rhythm"
                              className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-neutral-100 placeholder-neutral-500 focus:outline-none focus:border-red-600"
                            />
                          </div>

                          <div className="sm:col-span-5">
                            <label className="block text-[11px] font-semibold text-neutral-400 mb-1">
                              Version / Mix
                            </label>
                            <input
                              type="text"
                              value={track.version}
                              onChange={(e) => {
                                const copy = [...tracks];
                                copy[idx].version = e.target.value;
                                setTracks(copy);
                              }}
                              placeholder="e.g. Original Mix"
                              className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-neutral-100 placeholder-neutral-500 focus:outline-none focus:border-red-600"
                            />
                          </div>
                        </div>

                        {(releaseType === 'EP' || releaseType === 'Album') && (<>
                        {/* Per-Song Artist Metadata (Required for EP & Album releases, customizable for all) */}
                        <div className="p-3 bg-neutral-950/60 border border-neutral-800/80 rounded-xl space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-neutral-300 font-mono flex items-center gap-1.5">
                              <Users className="w-3.5 h-3.5 text-red-500" />
                              <span>
                                Song Artist Metadata{' '}
                                {(releaseType === 'EP' || releaseType === 'Album') && (
                                  <span className="text-red-500">*</span>
                                )}
                              </span>
                            </span>

                            <div className="flex items-center gap-3">
                              <button type="button" onClick={() => handleAddTrackPrimaryArtist(idx)} className="text-[11px] text-neutral-400 hover:text-white flex items-center gap-1 font-semibold cursor-pointer">
                                <Plus className="w-3 h-3 text-red-500" />
                                <span>Add Primary Artist</span>
                              </button>
                              <button type="button" onClick={() => handleAddTrackFeaturedArtist(idx)} className="text-[11px] text-neutral-400 hover:text-white flex items-center gap-1 font-semibold cursor-pointer">
                                <Plus className="w-3 h-3 text-red-500" />
                                <span>Add Featured Artist</span>
                              </button>
                            </div>
                          </div>

                          {/* Per-Song Primary Artists */}
                           <div className="space-y-2">
                             {getTrackPrimaryArtists(track).map((pa, paIdx) => (
                               <div key={`primary-${paIdx}`} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end bg-neutral-900/50 p-2 rounded-lg border border-neutral-800/60">
                                 <div className="sm:col-span-4">
                                   <label className="block text-[10px] font-mono text-neutral-400 mb-1">Primary Artist {paIdx + 1} {releaseType === 'EP' || releaseType === 'Album' ? '*' : ''}</label>
                                   <input type="text" value={pa.name} onChange={(e) => handleUpdateTrackPrimaryArtist(idx, paIdx, 'name', e.target.value)} placeholder="Primary artist name" className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-100 focus:outline-none focus:border-red-600" />
                                 </div>
                                 {findSavedArtist(pa.name) ? <div className="sm:col-span-6 text-[10px] text-emerald-400">Saved artist — existing profile details reused.</div> : (
                                    <>
<div className="sm:col-span-3">
                                   <ArtistProfileField platform="spotify" compact url={pa.spotifyProfileUrl || ''} createRequested={pa.spotifyProfileCreateRequested} onUrlChange={(value) => handleUpdateTrackPrimaryArtist(idx, paIdx, 'spotifyProfileUrl', value)} onCreateRequested={() => { const copy = [...tracks]; const cur = getTrackPrimaryArtists(copy[idx]); cur[paIdx] = { ...cur[paIdx], spotifyProfileUrl: '', spotifyProfileCreateRequested: true }; copy[idx].primaryArtists = cur; setTracks(copy); }} onUseExisting={() => handleUpdateTrackPrimaryArtist(idx, paIdx, 'spotifyProfileCreateRequested', false)} />
                                 </div>
                                 <div className="sm:col-span-3">
                                   <ArtistProfileField platform="apple" compact url={pa.appleMusicProfileUrl || ''} createRequested={pa.appleMusicProfileCreateRequested} onUrlChange={(value) => handleUpdateTrackPrimaryArtist(idx, paIdx, 'appleMusicProfileUrl', value)} onCreateRequested={() => { const copy = [...tracks]; const cur = getTrackPrimaryArtists(copy[idx]); cur[paIdx] = { ...cur[paIdx], appleMusicProfileUrl: '', appleMusicProfileCreateRequested: true }; copy[idx].primaryArtists = cur; setTracks(copy); }} onUseExisting={() => handleUpdateTrackPrimaryArtist(idx, paIdx, 'appleMusicProfileCreateRequested', false)} />
                                 </div>
                                                                     </>
                                  )}
<div className="sm:col-span-2 flex justify-end gap-1">
                                   {paIdx > 0 && <button type="button" onClick={() => handleRemoveTrackPrimaryArtist(idx, paIdx)} className="text-neutral-500 hover:text-red-400 p-1 cursor-pointer" title="Remove primary artist"><Trash2 className="w-3 h-3" /></button>}
                                 </div>
                               </div>
                             ))}
                           </div>

                           {/* Per-Song Featured Artists via "+ Add Artist" */}
                          {track.featuredArtists && track.featuredArtists.length > 0 && (
                            <div className="space-y-2 pt-2 border-t border-neutral-900">
                              <span className="text-[10px] font-mono text-neutral-400 block uppercase">
                                Song Featured Artist(s):
                              </span>
                              {track.featuredArtists.map((fa, faIdx) => (
                                <div
                                  key={faIdx}
                                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-neutral-900/50 p-2 rounded-lg border border-neutral-800/60"
                                >
                                  <div className="sm:col-span-4">
                                    <input
                                      type="text"
                                      value={fa.name}
                                      onChange={(e) =>
                                        handleUpdateTrackFeaturedArtist(
                                          idx,
                                          faIdx,
                                          'name',
                                          e.target.value
                                        )
                                      }
                                      placeholder="Featured artist name"
                                            className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1 text-xs text-neutral-100 focus:outline-none focus:border-red-600"
                                    />
                                  </div>
                                  {findSavedArtist(fa.name) ? <div className="sm:col-span-7 text-[10px] text-emerald-400">Saved artist — existing profile details reused.</div> : (
                                    <>
<div className="sm:col-span-4">
                                    <ArtistProfileField
                                      platform="spotify"
                                      compact
                                      url={fa.spotifyProfileUrl || ''}
                                      createRequested={fa.spotifyProfileCreateRequested}
                                      onUrlChange={(value) => handleUpdateTrackFeaturedArtist(idx, faIdx, 'spotifyProfileUrl', value)}
                                      onCreateRequested={() => {
                                        const copy = [...tracks];
                                        copy[idx].featuredArtists![faIdx].spotifyProfileUrl = '';
                                        copy[idx].featuredArtists![faIdx].spotifyProfileCreateRequested = true;
                                        setTracks(copy);
                                      }}
                                      onUseExisting={() => {
                                        const copy = [...tracks];
                                        copy[idx].featuredArtists![faIdx].spotifyProfileCreateRequested = false;
                                        setTracks(copy);
                                      }}
                                    />
                                  </div>
                                  <div className="sm:col-span-3">
                                    <ArtistProfileField
                                      platform="apple"
                                      compact
                                      url={fa.appleMusicProfileUrl || ''}
                                      createRequested={fa.appleMusicProfileCreateRequested}
                                      onUrlChange={(value) => handleUpdateTrackFeaturedArtist(idx, faIdx, 'appleMusicProfileUrl', value)}
                                      onCreateRequested={() => {
                                        const copy = [...tracks];
                                        copy[idx].featuredArtists![faIdx].appleMusicProfileUrl = '';
                                        copy[idx].featuredArtists![faIdx].appleMusicProfileCreateRequested = true;
                                        setTracks(copy);
                                      }}
                                      onUseExisting={() => {
                                        const copy = [...tracks];
                                        copy[idx].featuredArtists![faIdx].appleMusicProfileCreateRequested = false;
                                        setTracks(copy);
                                      }}
                                    />
                                  </div>
                                                                      </>
                                  )}
<div className="sm:col-span-1 text-right">
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveTrackFeaturedArtist(idx, faIdx)}
                                      className="text-neutral-500 hover:text-red-400 p-1 cursor-pointer"
                                      title="Remove artist"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                          </>)}



                        {/* Track-level metadata: every song keeps its own values. */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-neutral-800/80 bg-neutral-950/40 p-3">
                          <label className="text-[11px] text-neutral-400">Track Genre
                            <input value={track.genre || ''} onChange={e => setTracks(current => current.map((item,i) => i === idx ? {...item, genre:e.target.value} : item))} placeholder={genre || 'Genre'} className="mt-1 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-xs text-neutral-100" />
                          </label>
                          <label className="text-[11px] text-neutral-400">Track Language
                            <input value={track.language || ''} onChange={e => setTracks(current => current.map((item,i) => i === idx ? {...item, language:e.target.value} : item))} placeholder={language || 'Language'} className="mt-1 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-xs text-neutral-100" />
                          </label>
                          <label className="text-[11px] text-neutral-400">Track Composer(s) — real first name + surname
                            <input value={(track.composers || []).join(', ')} onChange={e => setTracks(current => current.map((item,i) => i === idx ? {...item, composers:e.target.value.split(',').map(x=>x.trim()).filter(Boolean)} : item))} placeholder="First name Surname" className="mt-1 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-xs text-neutral-100" />
                          </label>
                          <label className="text-[11px] text-neutral-400">Track Producer(s) — real first name + surname
                            <input value={(track.producers || []).join(', ')} onChange={e => setTracks(current => current.map((item,i) => i === idx ? {...item, producers:e.target.value.split(',').map(x=>x.trim()).filter(Boolean)} : item))} placeholder="First name Surname" className="mt-1 w-full rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-xs text-neutral-100" />
                          </label>
                        </div>

                        {/* Explicit toggle */}
                        <div className="pt-1">
                          <label className="flex items-center gap-2 cursor-pointer text-xs text-neutral-400">
                            <input
                              type="checkbox"
                              checked={track.explicit}
                              onChange={(e) => {
                                const copy = [...tracks];
                                copy[idx].explicit = e.target.checked;
                                setTracks(copy);
                              }}
                              className="rounded border-neutral-800 text-red-600"
                            />
                            <span>Explicit Content (Parental Advisory)</span>
                          </label>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* STEP 4: FINAL REVIEW & SUBMIT */}
              {step === 4 && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-sm font-bold text-white mb-0.5 font-['Space_Grotesk']">
                      Final Release Confirmation
                    </h3>
                    <p className="text-xs text-neutral-400">
                      Carefully review your release metadata and cover artwork before clicking{' '}
                      <strong>{editingRelease ? 'RESUBMIT CORRECTED RELEASE' : 'SUBMIT RELEASE'}</strong>.
                    </p>
                  </div>

                  {/* Summary Card */}
                  <div className="bg-neutral-900/70 border border-neutral-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-5">
                    <div className="flex flex-col items-center text-center">
                      <img
                        src={uploadedArtworkUrl || artworkPreviewUrl!}
                        alt={title}
                        className="w-36 h-36 object-cover rounded-xl border border-neutral-700 shadow"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                      <span className="text-[11px] font-mono text-neutral-400 mt-2">
                        {artworkDimensions
                          ? `${artworkDimensions.width}×${artworkDimensions.height}px`
                          : '1:1 Square'}
                      </span>
                    </div>

                    <div className="sm:col-span-2 space-y-2.5 text-xs">
                      <div>
                        <span className="text-[10px] font-mono text-neutral-500 uppercase block">
                          Release Title & Type
                        </span>
                        <h4 className="text-base font-bold text-white font-['Space_Grotesk']">{title}</h4>
                        <span className="text-xs text-red-400 font-semibold">
                          {releaseType} · {genre} {subGenre && `(${subGenre})`}
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] font-mono text-neutral-500 uppercase block">
                          Artist(s)
                        </span>
                        <p className="text-neutral-200 font-medium">
                          {effectivePrimaryDisplay.join(', ')}
                          {effectiveFeaturedDisplay.length > 0 &&
                            ` (feat. ${effectiveFeaturedDisplay.join(', ')})`}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-neutral-300">
                        <div>
                          <span className="text-[10px] font-mono text-neutral-500 uppercase block">
                            Language
                          </span>
                          <span>{language}</span>
                        </div>
                        <div>
                          <span className="text-[10px] font-mono text-neutral-500 uppercase block">
                            Target Date
                          </span>
                          <span className="font-mono">{targetReleaseDate}</span>
                        </div>
                      </div>

                      <div>
                        <span className="text-[10px] font-mono text-neutral-500 uppercase block">
                          Tracklist ({tracks.length} track metadata item(s))
                        </span>
                        <ul className="text-neutral-300 space-y-1 pt-1 max-h-36 overflow-y-auto">
                          {tracks.map((t, idx) => (
                            <li
                              key={t.id}
                              className="flex items-center justify-between bg-neutral-950/60 px-2.5 py-1 rounded border border-neutral-800 text-[11px]"
                            >
                              <span className="truncate">
                                <strong className="font-mono mr-1.5">{idx + 1}.</strong> {t.title} (
                                {t.version})
                                {t.primaryArtist && (
                                  <span className="text-neutral-400 ml-1">· {t.primaryArtist}</span>
                                )}
                              </span>
                              <span className="text-[10px] font-mono text-neutral-500 shrink-0 ml-2">
                                {t.filename}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Client Notes / Instructions */}
                  <div>
                    <label className="block text-xs font-semibold text-neutral-300 mb-1.5">
                      Notes / Instructions for Mid-Ama Promo Administrator (Optional)
                    </label>
                    <textarea
                      rows={3}
                      value={clientNotes}
                      onChange={(e) => setClientNotes(e.target.value)}
                      placeholder="Add any additional notes for the administrator regarding this release..."
                      className="w-full bg-neutral-900 border border-neutral-800 rounded-xl px-3.5 py-2.5 text-xs text-neutral-100 placeholder-neutral-500 focus:outline-none focus:border-red-600 resize-none"
                    />
                  </div>

                  {/* Final Review Confirmation Checklist */}
                  <div className="p-4 bg-red-950/20 border border-red-900/50 rounded-xl space-y-3">
                    <div className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        id="confirmAccuracy"
                        checked={confirmedAccuracy}
                        onChange={(e) => setConfirmedAccuracy(e.target.checked)}
                        className="mt-0.5 rounded border-neutral-800 text-red-600 cursor-pointer"
                      />
                      <label htmlFor="confirmAccuracy" className="text-xs text-neutral-200 cursor-pointer">
                        <strong>I hereby certify and confirm:</strong> I have finalized the audio masters for delivery separately, cover artwork is square original art between 1500×1500 and 3000×3000 pixels, artist links are accurate, and I own
                        or control 100% of the distribution and master rights.
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Navigation Buttons */}
        {!submittedRelease && (
          <div className="shrink-0 px-6 py-4 border-t border-neutral-800 flex items-center justify-between bg-neutral-900/40">
            <div>
              {step === 1 ? (
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="px-3.5 py-2 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-300 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5 text-amber-400" />
                  <span>Save Draft</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePrev}
                  className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              {step < 4 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="px-5 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all shadow-md shadow-red-950 cursor-pointer"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleFinalSubmit}
                  disabled={!confirmedAccuracy || isSubmitting}
                  className="px-6 py-2.5 bg-red-600 hover:bg-red-500 disabled:opacity-40 disabled:hover:bg-red-600 text-white text-xs sm:text-sm font-bold rounded-xl flex items-center gap-2 transition-all shadow-lg shadow-red-950 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Submitting Release...</span>
                    </>
                  ) : (
                    <>
                      <Disc className="w-4 h-4" />
                      <span>{editingRelease ? 'RESUBMIT CORRECTED RELEASE' : 'SUBMIT RELEASE'}</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        )}

        {artistDialogOpen && (
          <div className="absolute inset-0 z-[70] bg-black/85 backdrop-blur-sm flex items-center justify-center p-3">
            <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-neutral-900 border border-neutral-700 rounded-2xl p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-white">Add {artistDialogRole === 'primary' ? 'Primary' : 'Featured'} Artist</h3>
                  <p className="text-xs text-neutral-400 mt-1">Create and save an artist, or select one from your private library.</p>
                </div>
                <button type="button" onClick={() => setArtistDialogOpen(false)} className="p-2 text-neutral-400 hover:text-white"><X className="w-4 h-4" /></button>
              </div>

              <section className="rounded-xl border border-neutral-700 bg-neutral-950/70 p-3 space-y-3">
                <h4 className="text-xs font-bold text-white">Search saved artists</h4>
                <input value={artistSearch} onChange={e => setArtistSearch(e.target.value)} placeholder="Search your saved artists..." className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-red-600" />
                <div className="max-h-36 overflow-y-auto space-y-1">
                  {artistLibrary.filter(a => a.name.toLowerCase().includes(artistSearch.trim().toLowerCase())).map(saved => (
                    <button key={saved.id || saved.name} type="button" onClick={() => addArtistToRelease(saved)} className="w-full text-left rounded-lg px-3 py-2 hover:bg-neutral-800 text-sm text-neutral-200 flex items-center justify-between">
                      <span>{saved.name}</span><span className="text-[10px] text-emerald-400">Use saved artist</span>
                    </button>
                  ))}
                  {artistLibrary.filter(a => a.name.toLowerCase().includes(artistSearch.trim().toLowerCase())).length === 0 && <p className="text-xs text-neutral-500 py-2">No matching saved artists. Create a new artist below.</p>}
                </div>
              </section>

              <section className="rounded-xl border border-neutral-700 bg-neutral-950/70 p-3 space-y-3">
                <h4 className="text-xs font-bold text-white">Create a new artist</h4>
                <div>
                  <label className="block text-[11px] text-neutral-400 mb-1">Artist name *</label>
                  <input value={newArtistName} onChange={e => setNewArtistName(e.target.value)} placeholder="Enter artist or stage name" className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-red-600" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <label className="block text-[11px] font-semibold text-neutral-300">Spotify profile</label>
                    <input value={newSpotifyUrl} onChange={e => { setNewSpotifyUrl(e.target.value); if (e.target.value) setNewSpotifyCreate(false); }} placeholder="Paste Spotify artist link" className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-xs text-white" />
                    <label className="flex gap-2 items-center text-[11px] text-neutral-300"><input type="checkbox" checked={newSpotifyCreate} onChange={e => { setNewSpotifyCreate(e.target.checked); if (e.target.checked) setNewSpotifyUrl(''); }} /> Create new Spotify profile</label>
                  </div>
                  <div className="space-y-2">
                    <label className="block text-[11px] font-semibold text-neutral-300">Apple Music profile</label>
                    <input value={newAppleUrl} onChange={e => { setNewAppleUrl(e.target.value); if (e.target.value) setNewAppleCreate(false); }} placeholder="Paste Apple Music artist link" className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-xs text-white" />
                    <label className="flex gap-2 items-center text-[11px] text-neutral-300"><input type="checkbox" checked={newAppleCreate} onChange={e => { setNewAppleCreate(e.target.checked); if (e.target.checked) setNewAppleUrl(''); }} /> Create new Apple Music profile</label>
                  </div>
                </div>
                <p className="text-[10px] text-neutral-500">For each platform, enter its existing link or request a new profile. These details are saved to your account for future releases.</p>
                <div className="flex justify-end">
                  <button type="button" disabled={artistSaving} onClick={handleCreateArtist} className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-bold">{artistSaving ? 'Saving artist...' : 'Create Artist'}</button>
                </div>
              </section>
              <div className="flex justify-end"><button type="button" onClick={() => setArtistDialogOpen(false)} className="px-3 py-2 text-xs text-neutral-400 hover:text-white">Cancel</button></div>
            </div>
          </div>
        )}

        {/* Exit confirmation modal warning */}
        {showExitWarning && (
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 max-w-sm w-full space-y-4 shadow-2xl animate-in zoom-in-95">
              <div className="flex items-center gap-2.5 text-amber-400">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <h3 className="text-sm font-bold text-white font-['Space_Grotesk']">
                  Discard Unsaved Release?
                </h3>
              </div>
              <p className="text-xs text-neutral-300 leading-relaxed">
                You have unsaved form progress. You can save your draft to resume later, or discard and exit.
              </p>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-800">
                <button
                  type="button"
                  onClick={() => setShowExitWarning(false)}
                  className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs rounded-lg cursor-pointer"
                >
                  Stay
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleSaveDraft();
                    setShowExitWarning(false);
                    onClose();
                  }}
                  className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold text-xs rounded-lg cursor-pointer"
                >
                  Save Draft & Exit
                </button>
                <button
                  type="button"
                  onClick={handleConfirmClose}
                  className="px-3 py-1.5 bg-red-600/80 hover:bg-red-600 text-white font-bold text-xs rounded-lg cursor-pointer"
                >
                  Discard & Exit
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
