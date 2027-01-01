import React, { useEffect, useState } from 'react';
import { usePortfolio } from '../../../context/PortfolioContext';
import { 
  Settings, 
  Save, 
  Check, 
  Sliders, 
  Globe, 
  ShieldCheck, 
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Database,
  Palette
} from 'lucide-react';

export const SettingsTab: React.FC = () => {
  const { data, updateSettings, toggleSectionVisibility, isConfigured } = usePortfolio();
  const [form, setForm] = useState(data.settings);
  const [saved, setSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const accentHexByPreset: Record<string, string> = { cyan: '#06b6d4', violet: '#8b5cf6', emerald: '#10b981', rose: '#f43f5e', amber: '#f59e0b' };
  const customAccent = /^#[0-9a-f]{6}$/i.test(form.themeAccent || '') ? form.themeAccent : '';
  const accentColor = customAccent || accentHexByPreset[form.themeAccent || 'cyan'] || '#06b6d4';
  const selectedAccentPreset = customAccent ? 'custom' : (form.themeAccent || 'cyan');

  // Apply draft theme choices immediately while the admin previews them.
  // Persistence still happens only when Save Website Settings is selected.
  useEffect(() => {
    const applyTheme = (settings: typeof form) => {
      const root = document.documentElement;
      const accent = settings.themeAccent || 'cyan';
      const supportedAccents = ['cyan', 'violet', 'emerald', 'rose', 'amber'];
      if (/^#[0-9a-f]{6}$/i.test(accent)) {
        root.dataset.themeAccent = 'custom';
        root.style.setProperty('--portfolio-accent', accent);
      } else {
        root.dataset.themeAccent = supportedAccents.includes(accent) ? accent : 'cyan';
        root.style.removeProperty('--portfolio-accent');
      }
      const fonts = ['plus-jakarta', 'inter', 'space-grotesk'];
      const appearances = ['midnight', 'charcoal', 'deep-navy'];
      root.dataset.themeFont = fonts.includes(settings.themeFont) ? settings.themeFont : 'plus-jakarta';
      root.dataset.themeAppearance = appearances.includes(settings.themeAppearance) ? settings.themeAppearance : 'midnight';
    };
    applyTheme(form);
    return () => applyTheme(data.settings);
  }, [form.themeAccent, form.themeFont, form.themeAppearance, data.settings]);

  const handleSave = async () => {
    setIsSaving(true);
    setSaveError('');
    setSaved(false);
    try {
      await updateSettings(form);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err: any) {
      setSaveError(err.message || 'Could not save settings to the cloud. Your local changes are still cached.');
    } finally {
      setIsSaving(false);
    }
  };

  const sectionsList: Array<{ key: keyof typeof data.settings.sectionsVisibility; label: string; desc: string }> = [
    { key: 'hero', label: 'Hero 3D Section', desc: 'Main title, interactive 3D canvas, metrics & resume CTA' },
    { key: 'about', label: 'About & Biography', desc: 'Narrative summary, personal details, and live time clock' },
    { key: 'services', label: 'Services / What I Do', desc: 'Engineering pillars & capability cards' },
    { key: 'skills', label: 'Tech Stack & Skills', desc: 'Categorized proficiency meters and scrolling marquee' },
    { key: 'projects', label: 'Projects Showcase', desc: 'Featured applications, games, and system architecture deep-dives' },
    { key: 'certifications', label: 'Certifications', desc: 'Verified technical badges, CS/AI credentials, and honors' },
    { key: 'experience', label: 'Experience & Education', desc: 'Work history timeline, leadership roles, and academic degrees' },
    { key: 'contact', label: 'Contact Form', desc: 'Direct message submission form and contact metadata' },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="pb-4 border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h4 className="text-lg font-bold text-white font-display">Website Settings & SEO</h4>
          <p className="text-xs text-muted font-mono">
            Control brand tokens, global metadata, and toggle section visibility across the entire portfolio.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-lg transition-all"
        >
          {isSaving ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-900/30 border-t-slate-900" /> : saved ? <Check className="w-4 h-4 text-emerald-950" /> : <Save className="w-4 h-4" />}
          <span>{isSaving ? 'Saving…' : saved ? (isConfigured ? 'Saved to Cloud' : 'Saved Locally') : 'Save Website Settings'}</span>
        </button>
      </div>

      {saveError && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
          {saveError}
        </div>
      )}

      {/* Cloud Status Banner */}
      <div className="p-5 rounded-2xl bg-surface border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className={`p-3 rounded-2xl border ${
            isConfigured ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
          }`}>
            <Database className="w-6 h-6" />
          </div>
          <div>
            <h5 className="font-bold text-white text-sm font-display flex items-center gap-2">
              Cloud Database & Storage Status
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                isConfigured
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
              }`}>
                {isConfigured ? 'CONNECTED' : 'LOCAL CACHE MODE'}
              </span>
            </h5>
            <p className="text-xs text-muted font-mono mt-0.5">
              {isConfigured
                ? 'Changes are committed live to Supabase PostgreSQL & Realtime Channel.'
                : 'Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Vercel to activate cloud sync.'}
            </p>
          </div>
        </div>
      </div>

      {/* Theme Studio */}
      <div className="p-6 rounded-3xl bg-surface border border-white/10 space-y-4">
        <div className="flex items-center gap-2 text-cyan-400">
          <Palette className="w-5 h-5" />
          <h5 className="font-bold text-white text-base font-display">Theme Studio</h5>
        </div>
        <p className="text-xs text-muted font-mono">Live preview: changes apply instantly to the public site while you experiment. They are not saved until you select “Save Website Settings”.</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <label className="block text-[11px] font-mono text-slate-300">ACCENT COLOUR</label>
            <select
              value={selectedAccentPreset}
              onChange={(event) => setForm({ ...form, themeAccent: event.target.value === 'custom' ? accentColor : event.target.value })}
              className="w-full rounded-xl border border-white/10 bg-surface-light px-3 py-2.5 text-xs text-white outline-none focus:border-cyan-400"
            >
              <option value="cyan">Electric Cyan</option>
              <option value="violet">Neon Violet</option>
              <option value="emerald">Cyber Emerald</option>
              <option value="rose">Laser Rose</option>
              <option value="amber">Solar Amber</option>
              <option value="custom">Custom colour</option>
            </select>
            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-surface-light px-3 py-2">
              <input
                type="color"
                aria-label="Custom accent colour"
                value={accentColor}
                onChange={(event) => setForm({ ...form, themeAccent: event.target.value })}
                className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
              />
              <span className="font-mono text-[11px] text-slate-300">{accentColor.toUpperCase()}</span>
              <span className="ml-auto h-5 w-5 rounded-full border border-white/20" style={{ backgroundColor: accentColor }} />
            </div>
          </div>
          <div className="space-y-2">
            <label className="block text-[11px] font-mono text-slate-300">TYPOGRAPHY</label>
            <select
              value={form.themeFont || 'plus-jakarta'}
              onChange={(event) => setForm({ ...form, themeFont: event.target.value as typeof form.themeFont })}
              className="w-full rounded-xl border border-white/10 bg-surface-light px-3 py-2.5 text-xs text-white outline-none focus:border-cyan-400"
            >
              <option value="plus-jakarta">Plus Jakarta Sans</option>
              <option value="inter">Inter</option>
              <option value="space-grotesk">Space Grotesk</option>
            </select>
            <p className="text-[10px] text-muted">Changes headings and body text; code labels keep their monospace style.</p>
          </div>
          <div className="space-y-2">
            <label className="block text-[11px] font-mono text-slate-300">DARK APPEARANCE</label>
            <select
              value={form.themeAppearance || 'midnight'}
              onChange={(event) => setForm({ ...form, themeAppearance: event.target.value as typeof form.themeAppearance })}
              className="w-full rounded-xl border border-white/10 bg-surface-light px-3 py-2.5 text-xs text-white outline-none focus:border-cyan-400"
            >
              <option value="midnight">Midnight Black</option>
              <option value="charcoal">Soft Charcoal</option>
              <option value="deep-navy">Deep Navy</option>
            </select>
            <p className="text-[10px] text-muted">Updates page, card and panel backgrounds without changing your content.</p>
          </div>
        </div>
      </div>

      {/* Section Visibility Controls */}
      <div className="p-6 rounded-3xl bg-surface border border-white/10 space-y-4">
        <div className="flex items-center gap-2 text-cyan-400">
          <Sliders className="w-5 h-5" />
          <h5 className="font-bold text-white text-base font-display">Section Visibility Controls</h5>
        </div>
        <p className="text-xs text-muted font-mono">
          Enable or disable sections on the public site without touching source code.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
          {sectionsList.map((sec) => {
            const isVisible = data.settings?.sectionsVisibility?.[sec.key] !== false;
            return (
              <button
                type="button"
                key={sec.key}
                onClick={() => toggleSectionVisibility(sec.key)}
                aria-pressed={isVisible}
                className={`w-full text-left p-3.5 rounded-2xl border cursor-pointer flex items-center justify-between transition-all select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  isVisible
                    ? 'bg-surface-light border-cyan-500/40 hover:border-cyan-400'
                    : 'bg-surface/50 border-white/5 opacity-60 hover:opacity-100'
                }`}
              >
                <div>
                  <h6 className="font-bold text-white text-xs font-display flex items-center gap-2">
                    <span>{sec.label}</span>
                    <span className={`w-2 h-2 rounded-full ${isVisible ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                  </h6>
                  <p className="text-[11px] text-muted font-sans mt-0.5">{sec.desc}</p>
                </div>

                <div className="text-cyan-400 flex-shrink-0 ml-3">
                  {isVisible ? <ToggleRight className="w-6 h-6 text-cyan-400" /> : <ToggleLeft className="w-6 h-6 text-slate-500" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* SEO & Brand Tokens */}
      <form onSubmit={(event) => { event.preventDefault(); void handleSave(); }} className="p-6 rounded-3xl bg-surface border border-white/10 space-y-4">
        <div className="flex items-center gap-2 text-purple-400">
          <Globe className="w-5 h-5" />
          <h5 className="font-bold text-white text-base font-display">Brand & Search Engine Optimization (SEO)</h5>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-[11px] font-mono text-slate-300 mb-1">BRAND / LOGO MONOGRAM</label>
            <input
              type="text"
              value={form.logoText || 'MH'}
              onChange={(e) => setForm({ ...form, logoText: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-surface-light border border-white/10 text-white text-xs font-mono focus:border-cyan-400 focus:outline-none"
            />
          </div>



          <div className="sm:col-span-2">
            <label className="block text-[11px] font-mono text-slate-300 mb-1">GLOBAL PAGE TITLE (BROWSER TAB)</label>
            <input
              type="text"
              value={form.siteTitle || ''}
              onChange={(e) => setForm({ ...form, siteTitle: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-surface-light border border-white/10 text-white text-xs font-mono focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-[11px] font-mono text-slate-300 mb-1">META DESCRIPTION (GOOGLE / SOCIAL CARDS)</label>
            <textarea
              rows={3}
              value={form.metaDescription || ''}
              onChange={(e) => setForm({ ...form, metaDescription: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-surface-light border border-white/10 text-white text-xs font-sans focus:border-cyan-400 focus:outline-none resize-none leading-relaxed"
            />
          </div>
        </div>
      </form>
    </div>
  );
};
