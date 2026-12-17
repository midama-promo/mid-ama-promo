import React, { useEffect, useState } from 'react';
import { X, Save, Image as ImageIcon, Loader2, Plus, Trash2 } from 'lucide-react';
import { User } from '../../types';
import { api } from '../../services/api';

interface CatalogueEntryModalProps {
  isOpen: boolean;
  clients: User[];
  entry?: any | null;
  initialClientId?: string;
  onClose: () => void;
  onSaved: (entry: any) => void;
}

const splitList = (value: string) => value.split(',').map(v => v.trim()).filter(Boolean);

export const CatalogueEntryModal: React.FC<CatalogueEntryModalProps> = ({
  isOpen, clients, entry, initialClientId, onClose, onSaved,
}) => {
  const [clientId, setClientId] = useState('');
  const [title, setTitle] = useState('');
  const [artistLabelName, setArtistLabelName] = useState('');
  const [primaryArtists, setPrimaryArtists] = useState('');
  const [featuredArtists, setFeaturedArtists] = useState('');
  const [releaseType, setReleaseType] = useState('Single');
  const [tracks, setTracks] = useState<Array<{id:string;title:string;genre:string;subGenre:string;language:string;isrc:string;composers:string;producers:string;explicit:boolean}>>([{id:'cat-track-1',title:'',genre:'',subGenre:'',language:'',isrc:'',composers:'',producers:'',explicit:false}]);
  const [genre, setGenre] = useState('');
  const [subGenre, setSubGenre] = useState('');
  const [language, setLanguage] = useState('');
  const [composers, setComposers] = useState('');
  const [producers, setProducers] = useState('');
  const [isrc, setIsrc] = useState('');
  const [upc, setUpc] = useState('');
  const [catalogueReleaseDate, setCatalogueReleaseDate] = useState('');
  const [royaltyAmount, setRoyaltyAmount] = useState('0.01');
  const currentCopyright = `${new Date().getFullYear()} Mid-Ama Promo`;
  const [cLine] = useState(currentCopyright);
  const [pLine] = useState(currentCopyright);
  const [previousReleaseDetails, setPreviousReleaseDetails] = useState('');
  const [notes, setNotes] = useState('');
  const [distributionStatus, setDistributionStatus] = useState('Processing');
  const [distributionNote, setDistributionNote] = useState('');
  const [preSaveUrl, setPreSaveUrl] = useState('');
  const [artwork, setArtwork] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setClientId(entry?.userId || initialClientId || '');
    setTitle(entry?.title || entry?.release?.title || '');
    setArtistLabelName(entry?.artistLabelName || entry?.release?.artistLabelName || '');
    setPrimaryArtists((entry?.primaryArtists || entry?.release?.primaryArtists || []).join(', '));
    setFeaturedArtists((entry?.featuredArtists || entry?.release?.featuredArtists || []).join(', '));
    setReleaseType(entry?.releaseType || entry?.release?.releaseType || 'Single');
    const savedTracks = entry?.tracks || entry?.release?.tracks || [];
    setTracks(savedTracks.length ? savedTracks.map((track:any,index:number)=>({id:track.id || `cat-track-${index+1}`,title:track.title || '',genre:track.genre || '',subGenre:track.subGenre || '',language:track.language || '',isrc:track.isrc || '',composers:(track.composers || []).join(', '),producers:(track.producers || []).join(', '),explicit:!!track.explicit})) : [{id:'cat-track-1',title:entry?.title || '',genre:entry?.genre || '',subGenre:entry?.subGenre || '',language:entry?.language || '',isrc:entry?.isrc || '',composers:(entry?.composers || []).join(', '),producers:(entry?.producers || []).join(', '),explicit:false}]);
    setGenre(entry?.genre || entry?.release?.genre || '');
    setSubGenre(entry?.subGenre || entry?.release?.subGenre || '');
    setLanguage(entry?.language || entry?.release?.language || '');
    setComposers((entry?.composers || entry?.release?.composers || []).join(', '));
    setProducers((entry?.producers || entry?.release?.producers || []).join(', '));
    setIsrc(entry?.isrc || '');
    setUpc(entry?.upc || '');
    setCatalogueReleaseDate(entry?.catalogueReleaseDate || '');
    setRoyaltyAmount(entry ? Number(entry.royaltyAmount || 0.01).toFixed(2) : '0.01');
    setPreviousReleaseDetails(entry?.previousReleaseDetails || entry?.release?.previousReleaseDetails || '');
    setNotes(entry?.notes || '');
    setDistributionStatus(entry?.distributionStatus || 'Processing');
    setDistributionNote(entry?.distributionNote || '');
    setPreSaveUrl(entry?.preSaveUrl || '');
    setArtwork(null);
  }, [isOpen, entry, initialClientId]);

  useEffect(() => { if (!isOpen) return; setReleaseType(tracks.length <= 1 ? 'Single' : tracks.length <= 6 ? 'EP' : 'Album'); }, [tracks.length, isOpen]);

  if (!isOpen) return null;

  const selectedClient = clients.find(c => c.id === clientId);

  const handleSave = async () => {
    try {
      setBusy(true);
      setError(null);
      if (!clientId) throw new Error('Select a registered client.');
      if (!title.trim()) throw new Error('Release title is required.');
      if (!tracks.length || tracks.some(track => !track.title.trim())) throw new Error('Enter a title for every catalogue track.');
      const credits = tracks.flatMap(track => [...splitList(track.composers), ...splitList(track.producers)]).concat(splitList(composers), splitList(producers));
      if (credits.some(name => name.split(/\s+/).filter(Boolean).length < 2)) throw new Error('Every composer and producer credit must include a real first name and surname.');
      if (!primaryArtists.trim()) throw new Error('At least one artist name is required.');
      if (!artwork && !entry?.artworkUrl) throw new Error('Upload square cover artwork between 1500×1500 and 3000×3000 pixels for this catalogue record.');
      if (!catalogueReleaseDate) throw new Error('Original release date is required.');
      const normalizedRoyalty = Number(royaltyAmount);
      if (!Number.isFinite(normalizedRoyalty) || normalizedRoyalty <= 0) throw new Error('Assign a royalty amount greater than R0.00 before creating the catalogue record.');

      let artworkData: any = {};

      if (artwork) {
        const imageDimensions = await new Promise<{ width: number; height: number }>((resolve, reject) => {
          const image = new Image();
          const objectUrl = URL.createObjectURL(artwork);
          image.onload = () => { URL.revokeObjectURL(objectUrl); resolve({ width: image.width, height: image.height }); };
          image.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error('Could not read the selected cover artwork.')); };
          image.src = objectUrl;
        });
        if (imageDimensions.width < 1500 || imageDimensions.width > 3000 || imageDimensions.height < 1500 || imageDimensions.height > 3000 || imageDimensions.width !== imageDimensions.height) {
          throw new Error(`Cover artwork must be square and between 1500×1500 and 3000×3000 pixels (selected: ${imageDimensions.width}×${imageDimensions.height}px).`);
        }
        setUploading('Uploading artwork...');
        const result = await api.uploadArtwork(artwork, imageDimensions);
        artworkData = {
          artworkUrl: result.fileUrl,
          artworkFilename: result.filename,
          storedArtworkFilename: result.storedFilename,
          artworkDimensions: result.dimensions,
        };
      }


      setUploading('Saving catalogue record...');
      const payload: Record<string, any> = {
        userId: clientId,
        title: title.trim(),
        artistLabelName: artistLabelName.trim() || selectedClient?.name || '',
        primaryArtists: splitList(primaryArtists),
        featuredArtists: splitList(featuredArtists),
        releaseType,
        genre: genre.trim(),
        subGenre: subGenre.trim(),
        language: language.trim(),
        composers: splitList(composers),
        producers: splitList(producers),
        isrc: isrc.trim(),
        upc: upc.trim(),
        catalogueReleaseDate: catalogueReleaseDate || undefined,
        royaltyAmount: Math.round(normalizedRoyalty * 100) / 100,
        previouslyReleased: true,
        previousReleaseDetails: previousReleaseDetails.trim(),
        cLine: cLine.trim(),
        pLine: pLine.trim(),
        notes: notes.trim(),
        distributionStatus,
        distributionNote: distributionNote.trim(),
        preSaveUrl: preSaveUrl.trim(),
        tracks: tracks.map((track,index)=>({
          id: track.id, trackNumber:index+1, title:track.title.trim(), version:'Original Mix',
          filename:'', fileUrl:'', storedFilename:undefined, fileSize:0,
          genre:track.genre.trim() || genre.trim(), subGenre:track.subGenre.trim() || subGenre.trim() || undefined,
          language:track.language.trim() || language.trim(), isrc:track.isrc.trim(),
          composers:splitList(track.composers), producers:splitList(track.producers), explicit:track.explicit,
        })),
        ...(artwork ? artworkData : {}),
              };

      const result = entry
        ? await api.updateCatalogueEntry(entry.id, payload)
        : await api.createCatalogueEntry(payload);
      onSaved(result.entry);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Could not save catalogue record.');
    } finally {
      setBusy(false);
      setUploading('');
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-neutral-950 border border-neutral-800 rounded-3xl shadow-2xl">
        <div className="sticky top-0 z-10 bg-neutral-950/95 backdrop-blur border-b border-neutral-800 p-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">{entry ? 'Edit Catalogue Record' : 'Create Catalogue Record'}</h2>
            <p className="text-xs text-neutral-500 mt-1">Add a catalogue record and its release metadata. Upload cover artwork only; no MP3 is required.</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl text-neutral-400 hover:text-white hover:bg-neutral-900"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-5 sm:p-7 space-y-6">
          {error && <div className="p-3 rounded-xl bg-red-950/40 border border-red-800 text-xs text-red-300">{error}</div>}

          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-2 md:col-span-2"><span className="label">Registered Client *</span>
              <select value={clientId} onChange={e => setClientId(e.target.value)} disabled={!!entry} className="field">
                <option value="">Select client...</option>
                {clients.map(c => <option key={c.id} value={c.id}>{c.name} — {c.email}</option>)}
              </select>
            </label>
            <label className="space-y-2"><span className="label">Song / Release Title *</span><input value={title} onChange={e => setTitle(e.target.value)} className="field" /></label>
            <label className="space-y-2"><span className="label">Artist / Label Name</span><input value={artistLabelName} onChange={e => setArtistLabelName(e.target.value)} className="field" /></label>
            <label className="space-y-2"><span className="label">Primary Artist(s) *</span><input value={primaryArtists} onChange={e => setPrimaryArtists(e.target.value)} placeholder="Comma separated" className="field" /></label>
            <label className="space-y-2"><span className="label">Featured Artist(s)</span><input value={featuredArtists} onChange={e => setFeaturedArtists(e.target.value)} placeholder="Comma separated" className="field" /></label>
            <label className="space-y-2"><span className="label">Release Type</span><input value={`${releaseType} · ${tracks.length} track(s) detected`} readOnly className="field opacity-80" /></label>
            <label className="space-y-2"><span className="label">Original Release Date *</span><input required type="date" value={catalogueReleaseDate} onChange={e => setCatalogueReleaseDate(e.target.value)} className="field" /></label>
            <label className="space-y-2"><span className="label">Assigned Royalties (ZAR) *</span><input required type="number" min="0.01" step="0.01" value={royaltyAmount} onChange={e => setRoyaltyAmount(e.target.value)} className="field" /><span className="text-[10px] text-neutral-500">Assign the royalty balance for this catalogue record. Required.</span></label>
            <div className="md:col-span-2 rounded-2xl border border-neutral-800 bg-neutral-900/40 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div><h3 className="text-xs font-bold text-white">Tracklist & Track-Specific Metadata</h3><p className="text-[10px] text-neutral-500 mt-1">Each track has its own genre, language, ISRC, composer and producer credits. Catalogue creation does not request MP3 files.</p></div>
                <button type="button" onClick={()=>setTracks(current=>[...current,{id:`cat-track-${Date.now()}-${current.length+1}`,title:'',genre:'',subGenre:'',language:'',isrc:'',composers:'',producers:'',explicit:false}])} className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-red-900/60 bg-red-950/20 px-3 py-2 text-[10px] font-bold text-red-300"><Plus className="h-3 w-3"/> Add Track</button>
              </div>
              {tracks.map((track,index)=><div key={track.id} className="rounded-xl border border-neutral-800 bg-neutral-950/60 p-3 space-y-3">
                <div className="flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Track {index+1}</span>{tracks.length>1&&<button type="button" onClick={()=>setTracks(current=>current.filter(item=>item.id!==track.id))} className="text-neutral-500 hover:text-red-400"><Trash2 className="h-3.5 w-3.5"/></button>}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1"><span className="label">Track Title *</span><input value={track.title} onChange={e=>setTracks(current=>current.map(item=>item.id===track.id?{...item,title:e.target.value}:item))} className="field"/></label>
                  <label className="space-y-1"><span className="label">Track ISRC</span><input value={track.isrc} onChange={e=>setTracks(current=>current.map(item=>item.id===track.id?{...item,isrc:e.target.value}:item))} className="field"/></label>
                  <label className="space-y-1"><span className="label">Track Genre</span><input value={track.genre} onChange={e=>setTracks(current=>current.map(item=>item.id===track.id?{...item,genre:e.target.value}:item))} placeholder={genre || 'Genre'} className="field"/></label>
                  <label className="space-y-1"><span className="label">Track Sub-Genre</span><input value={track.subGenre} onChange={e=>setTracks(current=>current.map(item=>item.id===track.id?{...item,subGenre:e.target.value}:item))} className="field"/></label>
                  <label className="space-y-1"><span className="label">Track Language</span><input value={track.language} onChange={e=>setTracks(current=>current.map(item=>item.id===track.id?{...item,language:e.target.value}:item))} placeholder={language || 'Language'} className="field"/></label>
                  <label className="space-y-1"><span className="label">Composer(s) — real name + surname</span><input value={track.composers} onChange={e=>setTracks(current=>current.map(item=>item.id===track.id?{...item,composers:e.target.value}:item))} placeholder="First name Surname" className="field"/></label>
                  <label className="space-y-1 sm:col-span-2"><span className="label">Producer(s) — real name + surname</span><input value={track.producers} onChange={e=>setTracks(current=>current.map(item=>item.id===track.id?{...item,producers:e.target.value}:item))} placeholder="First name Surname" className="field"/></label>
                </div>
              </div>)}
            </div>
            <label className="space-y-2"><span className="label">Genre (optional default)</span><input value={genre} onChange={e => setGenre(e.target.value)} className="field" /></label>
            <label className="space-y-2"><span className="label">Sub-Genre</span><input value={subGenre} onChange={e => setSubGenre(e.target.value)} className="field" /></label>
            <label className="space-y-2"><span className="label">Language</span><input value={language} onChange={e => setLanguage(e.target.value)} className="field" /></label>
            <label className="space-y-2"><span className="label">ISRC</span><input value={isrc} onChange={e => setIsrc(e.target.value)} className="field" /></label>
            <label className="space-y-2"><span className="label">UPC / Barcode</span><input value={upc} onChange={e => setUpc(e.target.value)} className="field" /></label>
            <label className="space-y-2"><span className="label">C-Line (fixed)</span><input value={cLine} readOnly className="field opacity-80 cursor-not-allowed" /></label>
            <label className="space-y-2"><span className="label">P-Line (fixed)</span><input value={pLine} readOnly className="field opacity-80 cursor-not-allowed" /></label>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-1 gap-4">
            <label className="space-y-2"><span className="label">Cover Artwork (1500–3000 px square)</span><div className="filebox"><ImageIcon className="w-4 h-4" /><input type="file" accept="image/jpeg,image/png" onChange={e => setArtwork(e.target.files?.[0] || null)} />{artwork?.name || (entry?.artworkFilename ? `Current: ${entry.artworkFilename}` : 'Choose image')}</div><span className="text-[10px] text-neutral-500">Exactly 1500 × 1500 pixels. No audio file upload.</span></label>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-2"><span className="label">Distribution Status</span><select value={distributionStatus} onChange={e => setDistributionStatus(e.target.value)} className="field"><option>Delivered</option><option>Processing</option><option>Rejected</option></select></label>
            <label className="space-y-2"><span className="label">Distribution Note</span><input value={distributionNote} onChange={e => setDistributionNote(e.target.value)} className="field" /></label>
            <label className="space-y-2 md:col-span-2"><span className="label">Pre-save / Smartlink URL</span><input type="url" value={preSaveUrl} onChange={e => setPreSaveUrl(e.target.value)} placeholder="https://..." className="field" /></label>
            <label className="space-y-2 md:col-span-2"><span className="label">Previous Release Details</span><textarea value={previousReleaseDetails} onChange={e => setPreviousReleaseDetails(e.target.value)} rows={3} className="field resize-y" placeholder="Original distributor, previous release date, catalogue number, etc." /></label>
            <label className="space-y-2 md:col-span-2"><span className="label">Internal Notes</span><textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3} className="field resize-y" /></label>
          </section>

          <div className="flex items-center justify-between gap-4 pt-2">
            <span className="text-[11px] text-neutral-500">{uploading || 'Saved records remain in the server database and uploaded assets folder.'}</span>
            <div className="flex gap-2">
              <button onClick={onClose} disabled={busy} className="px-4 py-2.5 rounded-xl bg-neutral-900 border border-neutral-800 text-neutral-300 text-xs font-bold">Cancel</button>
              <button onClick={handleSave} disabled={busy} className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2"><>{busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}</> {entry ? 'Save Changes' : 'Create Catalogue Record'}</button>
            </div>
          </div>
        </div>
      </div>
      <style>{`.label{display:block;font-size:10px;text-transform:uppercase;letter-spacing:.08em;font-family:monospace;color:#737373}.field{width:100%;background:#0a0a0a;border:1px solid #262626;border-radius:.75rem;padding:.65rem .8rem;color:#f5f5f5;font-size:.8rem;outline:none}.field:focus{border-color:#dc2626}.filebox{min-height:44px;display:flex;align-items:center;gap:.5rem;background:#0a0a0a;border:1px dashed #404040;border-radius:.75rem;padding:.6rem .75rem;color:#a3a3a3;font-size:.72rem;overflow:hidden}.filebox input{width:100%;font-size:.68rem}`}</style>
    </div>
  );
};
