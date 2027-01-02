import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Box, ExternalLink, Play } from 'lucide-react';
import { SectionHeader } from './ui/SectionHeader';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

type BlenderWork = {
  id: string; title: string; description: string; category: string; software: string;
  year: string; cover_url: string; asset_url: string; asset_name: string;
  asset_type: string; preview_url: string; tags: string[]; display_order: number;
  is_published: boolean;
};

const isVideo = (url: string) => /\.(mp4|webm|mov)(\?|$)/i.test(url);
const isImage = (url: string) => /\.(png|jpe?g|webp|gif)(\?|$)/i.test(url);

export const BlenderWorks: React.FC = () => {
  const [works, setWorks] = useState<BlenderWork[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState('All');

  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (!isSupabaseConfigured()) { setLoading(false); return; }
      const { data, error } = await supabase.from('portfolio_blender_works')
        .select('*').eq('is_published', true).order('display_order', { ascending: true });
      if (!error && alive) setWorks((data || []) as BlenderWork[]);
      setLoading(false);
    };
    void load();
    return () => { alive = false; };
  }, []);

  if (!loading && works.length === 0) return null;
  const categories = ['All', ...Array.from(new Set(works.map((work) => work.category)))];
  const visible = works.filter((work) => active === 'All' || work.category === active);

  return (
    <section id="blender-works" className="redesign-section relative py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeader badge="3D ART & VISUALIZATION" title="Blender Works" subtitle="A collection of 3D models, environments, experiments and visual explorations." />
        {categories.length > 1 && <div className="mb-8 flex flex-wrap justify-center gap-2">{categories.map((category) =>
          <button key={category} onClick={() => setActive(category)} className={`rounded-full border px-4 py-2 text-xs transition ${active === category ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200' : 'border-white/10 bg-white/5 text-slate-300 hover:border-cyan-400/40'}`}>{category}</button>
        )}</div>}
        {loading ? <div className="py-12 text-center text-sm text-slate-400">Loading 3D artwork…</div> :
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((work, index) => <motion.article key={work.id} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: index * 0.06 }} className="group overflow-hidden rounded-3xl border border-white/10 bg-slate-900/65 shadow-xl transition hover:-translate-y-1 hover:border-cyan-400/40">
              <div className="relative aspect-[4/3] overflow-hidden bg-slate-950">
                {work.cover_url && isVideo(work.cover_url) ? <video src={work.cover_url} muted loop autoPlay playsInline className="h-full w-full object-cover" /> :
                  work.cover_url && isImage(work.cover_url) ? <img src={work.cover_url} alt={work.title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" /> :
                  <div className="flex h-full items-center justify-center bg-gradient-to-br from-cyan-500/10 via-slate-900 to-violet-500/10"><Box className="h-16 w-16 text-cyan-300/60" /></div>}
                <span className="absolute left-4 top-4 rounded-full border border-white/15 bg-black/50 px-3 py-1 text-[10px] uppercase tracking-wider text-cyan-200 backdrop-blur">{work.category}</span>
              </div>
              <div className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-3"><h3 className="text-lg font-bold text-white">{work.title}</h3><span className="shrink-0 font-mono text-xs text-slate-500">{work.year}</span></div>
                <p className="line-clamp-3 text-sm leading-relaxed text-slate-400">{work.description}</p>
                <div className="flex flex-wrap gap-2">{(work.tags || []).map(tag => <span key={tag} className="rounded-md bg-white/5 px-2 py-1 text-[10px] text-slate-300">{tag}</span>)}</div>
                {work.asset_url && <a href={work.asset_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 pt-1 text-xs font-semibold text-cyan-300 hover:text-cyan-100"><ExternalLink className="h-3.5 w-3.5" /> View / Download {work.asset_name ? work.asset_name : '3D asset'}</a>}
                {work.preview_url && <a href={work.preview_url} target="_blank" rel="noreferrer" className="ml-4 inline-flex items-center gap-2 pt-1 text-xs font-semibold text-violet-300 hover:text-violet-100"><Play className="h-3.5 w-3.5" /> Preview</a>}
              </div>
            </motion.article>)}
          </div>}
      </div>
    </section>
  );
};
