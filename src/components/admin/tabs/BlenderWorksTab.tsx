import React, { useEffect, useRef, useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { Upload, Plus, Trash2, Eye, EyeOff, Save, Box } from 'lucide-react';

type Work = { id:string; title:string; description:string; category:string; software:string; year:string; cover_url:string; asset_url:string; asset_path:string; asset_name:string; asset_type:string; preview_url:string; tags:string[]; display_order:number; is_published:boolean };
const blank = (): Work => ({ id: crypto.randomUUID(), title:'', description:'', category:'Environment', software:'Blender', year:String(new Date().getFullYear()), cover_url:'', asset_url:'', asset_path:'', asset_name:'', asset_type:'model', preview_url:'', tags:[], display_order:0, is_published:true });
const accepted = '.blend,.fbx,.glb,.gltf,.obj,.stl,.mp4,.webm,.png,.jpg,.jpeg,.webp,.gif';
const upload = async (file:File, folder:string) => {
  if (file.size > 500 * 1024 * 1024) throw new Error('Maximum file size is 500 MB.');
  const path = folder + '/' + Date.now() + '_' + file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
  const { error } = await supabase.storage.from('portfolio-blender').upload(path,file,{ upsert:false, contentType:file.type || 'application/octet-stream' });
  if (error) throw error;
  return { path, url:supabase.storage.from('portfolio-blender').getPublicUrl(path).data.publicUrl };
};

export const BlenderWorksTab: React.FC = () => {
  const [items,setItems] = useState<Work[]>([]);
  const [form,setForm] = useState<Work|null>(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const assetRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const refresh = async () => {
    const {data,error} = await supabase.from('portfolio_blender_works').select('*').order('display_order');
    if(error) setError(error.message); else setItems((data||[]) as Work[]);
  };
  useEffect(()=>{ void refresh(); },[]);
  const setField = (key:keyof Work,value:any) => setForm(current=>current ? {...current,[key]:value}:current);
  const handleFile = async (file:File|null,kind:'asset'|'cover') => {
    if(!file || !form) return;
    setBusy(true); setError('');
    try {
      const result = await upload(file,kind==='asset'?'assets':'covers');
      if(kind==='asset') setForm({...form,asset_url:result.url,asset_path:result.path,asset_name:file.name,asset_type:/\.(mp4|webm|mov)$/i.test(file.name)?'video':'model'});
      else setForm({...form,cover_url:result.url});
      setNotice(file.name+' uploaded.');
    } catch(e:any) { setError(e.message || 'Upload failed.'); }
    finally { setBusy(false); }
  };
  const save = async (event:React.FormEvent) => {
    event.preventDefault(); if(!form) return;
    setBusy(true); setError(''); setNotice('');
    const payload = {...form,tags:form.tags.filter(Boolean),updated_at:new Date().toISOString()};
    const {error} = await supabase.from('portfolio_blender_works').upsert(payload);
    if(error) setError(error.message); else { setNotice('Artwork saved.'); setForm(null); await refresh(); }
    setBusy(false);
  };
  const remove = async (item:Work) => {
    if(!confirm('Delete “'+item.title+'” and its uploaded files?')) return;
    setBusy(true);
    const paths=[item.asset_path,...[item.cover_url].map(url=>{try{return url ? new URL(url).pathname.split('/portfolio-blender/')[1] : ''}catch{return ''}})].filter(Boolean);
    if(paths.length) await supabase.storage.from('portfolio-blender').remove(paths);
    const {error}=await supabase.from('portfolio_blender_works').delete().eq('id',item.id);
    if(error) setError(error.message); else await refresh();
    setBusy(false);
  };
  const toggle = async (item:Work) => {
    const {error}=await supabase.from('portfolio_blender_works').update({is_published:!item.is_published}).eq('id',item.id);
    if(error) setError(error.message); else await refresh();
  };
  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4"><div><h2 className="text-lg font-bold text-white">Blender Works CMS</h2><p className="text-xs text-muted">Manage 3D models, renders, environments and animation showcases. Max 500 MB per file.</p></div><button onClick={()=>setForm(blank())} className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950"><Plus size={15}/> Add Artwork</button></div>
    {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">{error}</p>}
    {notice && <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">{notice}</p>}
    {form && <form onSubmit={save} className="space-y-4 rounded-2xl border border-white/10 bg-surface p-5">
      <div className="flex items-center justify-between"><h3 className="font-bold text-white">{items.some(item=>item.id===form.id)?'Edit artwork':'New artwork'}</h3><button type="button" onClick={()=>setForm(null)} className="text-xs text-slate-400">Close</button></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs text-slate-300">Title *<input required value={form.title} onChange={e=>setField('title',e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 p-3 text-sm text-white"/></label>
        <label className="text-xs text-slate-300">Category<select value={form.category} onChange={e=>setField('category',e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 p-3 text-sm text-white">{['Environment','Character','Props','Product Visualization','Architecture','Animation','Experiment','Other'].map(x=><option key={x}>{x}</option>)}</select></label>
        <label className="text-xs text-slate-300">Software<input value={form.software} onChange={e=>setField('software',e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 p-3 text-sm text-white"/></label>
        <label className="text-xs text-slate-300">Year<input value={form.year} onChange={e=>setField('year',e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 p-3 text-sm text-white"/></label>
        <label className="text-xs text-slate-300 sm:col-span-2">Description<textarea rows={3} value={form.description} onChange={e=>setField('description',e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 p-3 text-sm text-white"/></label>
        <label className="text-xs text-slate-300 sm:col-span-2">Tags (comma separated)<input value={form.tags.join(', ')} onChange={e=>setField('tags',e.target.value.split(',').map(x=>x.trim()))} className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 p-3 text-sm text-white"/></label>
        <div className="flex flex-wrap gap-2 sm:col-span-2"><input ref={assetRef} type="file" accept={accepted} className="hidden" onChange={e=>{void handleFile(e.target.files?.[0]||null,'asset');e.target.value='';}}/><button type="button" disabled={busy} onClick={()=>assetRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-cyan-400/30 px-3 py-2 text-xs text-cyan-200"><Upload size={14}/> {form.asset_name||'Upload 3D asset / video'}</button><input ref={coverRef} type="file" accept="image/*,video/mp4,video/webm" className="hidden" onChange={e=>{void handleFile(e.target.files?.[0]||null,'cover');e.target.value='';}}/><button type="button" disabled={busy} onClick={()=>coverRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg border border-violet-400/30 px-3 py-2 text-xs text-violet-200"><Upload size={14}/> Upload cover / render</button></div>
        <label className="text-xs text-slate-300 sm:col-span-2">External preview URL (optional)<input value={form.preview_url} onChange={e=>setField('preview_url',e.target.value)} placeholder="https://…" className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 p-3 text-sm text-white"/></label>
        <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={form.is_published} onChange={e=>setField('is_published',e.target.checked)}/> Publish on portfolio</label>
      </div>
      <button disabled={busy || !form.title.trim()} className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 disabled:opacity-50"><Save size={14}/>{busy?'Working…':'Save artwork'}</button>
    </form>}
    <div className="grid gap-3">{items.map(item=><div key={item.id} className="flex flex-col gap-3 rounded-xl border border-white/10 bg-surface p-4 sm:flex-row sm:items-center"><div className="flex h-16 w-20 items-center justify-center overflow-hidden rounded-lg bg-slate-950">{item.cover_url?<img src={item.cover_url} className="h-full w-full object-cover" alt=""/>:<Box className="text-cyan-300"/>}</div><div className="min-w-0 flex-1"><p className="font-semibold text-white">{item.title}</p><p className="text-xs text-slate-400">{item.category} · {item.year} · {item.asset_name||'No asset attached'}</p></div><div className="flex gap-2"><button onClick={()=>setForm(item)} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-200">Edit</button><button onClick={()=>void toggle(item)} title={item.is_published?'Unpublish':'Publish'} className="rounded-lg border border-white/10 p-2 text-cyan-300">{item.is_published?<Eye size={15}/>:<EyeOff size={15}/>}</button><button disabled={busy} onClick={()=>void remove(item)} className="rounded-lg border border-red-500/20 p-2 text-red-300"><Trash2 size={15}/></button></div></div>)}</div>
    {!items.length && !form && <div className="rounded-2xl border border-dashed border-white/15 p-10 text-center text-sm text-slate-400">No Blender artwork added yet. Select “Add Artwork” to publish your first piece.</div>}
  </div>;
};
