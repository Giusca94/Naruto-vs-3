import { useState } from 'react';
import { ArrowLeft, Trash2, Volume2, VolumeX } from 'lucide-react';
import { isSfxMuted, setSfxMuted } from '../game/sfx';

interface SettingsViewProps {
  onBack: () => void;
  onResetCharacter: () => void;
}

export function SettingsView({ onBack, onResetCharacter }: SettingsViewProps) {
  const [muted, setMuted] = useState(isSfxMuted());
  const [confirmOpen, setConfirmOpen] = useState(false);

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    setSfxMuted(next);
  };

  return (
    <section className="panel-parchment rounded-xl p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#bfa47a] pb-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#2b1c12]">Impostazioni</h2>
          <p className="text-xs text-[#694d34]">Audio di gioco e gestione del salvataggio locale.</p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#3f3124] hover:bg-[#52402f] text-amber-100 text-xs font-semibold cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Torna alla Mappa
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#fbf4e4] border border-[#bfa47a] rounded-lg px-4 py-3">
        <div>
          <strong className="text-sm text-[#2a1d13] block">Effetti Sonori</strong>
          <span className="text-xs text-[#59402a]">Suoni sintetizzati per colpi, tecniche, passi e vittorie.</span>
        </div>
        <button
          type="button"
          onClick={toggleSound}
          className="whitespace-nowrap shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#3f3124] hover:bg-[#52402f] text-amber-100 text-xs font-bold cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          {muted ? 'Audio Disattivo' : 'Audio Attivo'}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#f6e3e0] border border-[#b96b60] rounded-lg px-4 py-3">
        <div>
          <strong className="text-sm text-[#5c1610] block">Elimina Ninja e Ricomincia</strong>
          <span className="text-xs text-[#732822]">Cancella il salvataggio locale e torna alla creazione personaggio.</span>
        </div>
        {!confirmOpen ? (
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-red-800 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Elimina Ninja
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onResetCharacter}
              className="whitespace-nowrap px-3 py-2 rounded-md bg-red-700 hover:bg-red-600 text-white text-xs font-bold cursor-pointer"
            >
              Conferma Eliminazione
            </button>
            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              className="whitespace-nowrap px-3 py-2 rounded-md bg-stone-700 hover:bg-stone-600 text-stone-100 text-xs font-semibold cursor-pointer"
            >
              Annulla
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
