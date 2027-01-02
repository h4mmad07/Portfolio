import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Download, Printer, FileText, Check, Loader2 } from 'lucide-react';
import { usePortfolio } from '../context/PortfolioContext';

// @ts-ignore
import html2pdf from 'html2pdf.js';

interface ResumeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ResumeModal: React.FC<ResumeModalProps> = ({ isOpen, onClose }) => {
  const { data } = usePortfolio();
  const resumeRef = useRef<HTMLDivElement>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const [targetRole, setTargetRole] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  const [suggestedRoles, setSuggestedRoles] = useState<Array<{ title: string; reason: string; match: string }>>([]);
  const [tailored, setTailored] = useState<any>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [showAiSuggestions, setShowAiSuggestions] = useState(false);

  const aiPortfolio = {
    personal: { fullName: data.personal.fullName, title: data.personal.title, summary: data.personal.summary },
    services: (data.services || []).filter((item) => item.isVisible !== false).map(({ id, title, description, technologies }) => ({ id, title, description, technologies })),
    skillCategories: (data.skillCategories || []).map((group) => ({
      title: group.title,
      skills: (group.skills || []).map((skill) => ({ name: skill.name })),
    })),
    projects: (data.projects || []).filter((item) => item.isPublished !== false).map(({ id, title, category, description, technologies, highlights, year, featured }) => ({
      id, title, category, description, technologies, highlights, year, featured,
    })),
    experience: (data.experience || []).filter((item) => item.isVisible !== false).map(({ id, role, company, period, responsibilities, tags }) => ({
      id, role, company, period, responsibilities, tags,
    })),
    education: (data.education || []).filter((item) => item.isVisible !== false).map(({ id, degree, institution, period, description, qualification, achievements }) => ({
      id, degree, institution, period, description, qualification, achievements,
    })),
    certifications: (data.certifications || []).filter((item) => item.isVisible !== false).map(({ id, title, issuer, issueDate, description, skills }) => ({
      id, title, issuer, issueDate, description, skills,
    })),
  };

  const roleSuggestions = useMemo(() => {
    const sourceText = [
      data.personal.title, data.personal.summary,
      ...(data.skillCategories || []).flatMap((group) => [group.title, ...(group.skills || []).map((skill) => skill.name)]),
      ...(data.services || []).filter((item) => item.isVisible !== false).flatMap((item) => [item.title, item.description, ...(item.technologies || [])]),
      ...(data.projects || []).filter((item) => item.isPublished !== false).flatMap((item) => [item.title, item.category, item.description, ...(item.technologies || [])]),
    ].join(' ').toLowerCase();
    const candidates = [
      { title: 'Software Developer', reason: 'Matches your programming, OOP, software design and application projects.', terms: ['c++','c#','oop','software','programming','desktop','data structures'] },
      { title: 'Frontend Developer', reason: 'Matches your React, TypeScript and interactive portfolio development.', terms: ['react','typescript','javascript','tailwind','frontend','three.js'] },
      { title: 'Python / Machine Learning Intern', reason: 'Matches your Python, data analysis and machine-learning work.', terms: ['python','machine learning','scikit','pandas','numpy','opencv','data analysis'] },
      { title: 'Unity Game Developer', reason: 'Matches your Unity, C# and real-time 3D development experience.', terms: ['unity','blender','game','3d','c#','physics','shaders'] },
      { title: 'Database Developer', reason: 'Matches your SQL, relational database and data-management projects.', terms: ['sql','database','mysql','relational','stored procedures','normalization'] },
      { title: 'Multimedia / Video Editor', reason: 'Matches your institutional video production and post-production experience.', terms: ['video','premiere','editing','motion graphics','color grading','storyboarding'] },
    ];
    return candidates.map((candidate) => ({ ...candidate, score: candidate.terms.filter((term) => sourceText.includes(term)).length }))
      .filter((candidate) => candidate.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map(({ title, reason, score }) => ({ title, reason, match: score >= 3 ? 'high' : 'medium' }));
  }, [data]);

  useEffect(() => {
    if (isOpen) {
      setSuggestedRoles(roleSuggestions);
      setAiError('');
      setShowAiSuggestions(false);
      setTargetRole('');
      setSelectedRole('');
      setTailored(null);
    }
  }, [isOpen, roleSuggestions]);

  const requestAiResume = async (mode: 'suggest' | 'generate', target = '') => {
    setIsAiLoading(true);
    setAiError('');
    try {
      const response = await fetch('/api/resume/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, target, portfolio: aiPortfolio }),
      });
      const responseText = await response.text();
      let result: any;
      try {
        result = responseText ? JSON.parse(responseText) : null;
      } catch {
        const preview = responseText.replace(/<[^>]*>/g, ' ').replace(/\\s+/g, ' ').trim().slice(0, 180);
        throw new Error(response.status >= 500
          ? `Resume server error (HTTP ${response.status}). The server did not return a valid response. Please retry shortly.${preview ? ` Details: ${preview}` : ''}`
          : `The resume service returned an invalid response (HTTP ${response.status}).`);
      }
      if (!response.ok || !result?.success) throw new Error(result?.error || `AI request failed (HTTP ${response.status}). Please try again.`);
      return result.data;
    } catch (error: any) {
      setAiError(error?.message || 'Could not connect to the AI service. Please try again.');
      return null;
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleSuggestRoles = () => {
    // Suggestions are scored locally from published portfolio data; no AI request or quota is used.
    setSuggestedRoles(roleSuggestions);
    setShowAiSuggestions((current) => !current);
    setAiError('');
  };

  const handleGenerateTailored = async (role = targetRole) => {
    if (!role.trim()) {
      setAiError('Enter a target job title or job description first.');
      return;
    }
    const result = await requestAiResume('generate', role.trim());
    if (!result || typeof result !== 'object') return;
    const validProjectIds = new Set(aiPortfolio.projects.map((item) => item.id));
    const validExperienceIds = new Set(aiPortfolio.experience.map((item) => item.id));
    const validEducationIds = new Set(aiPortfolio.education.map((item) => item.id));
    const validCertificationIds = new Set(aiPortfolio.certifications.map((item) => item.id));
    const allowedSkills = new Map<string, string>();
    [
      ...aiPortfolio.skillCategories.flatMap((group) => group.skills.map((skill) => skill.name)),
      ...aiPortfolio.projects.flatMap((project) => project.technologies),
      ...aiPortfolio.experience.flatMap((item) => item.tags),
      ...aiPortfolio.certifications.flatMap((item) => item.skills),
    ].forEach((skill) => { if (skill) allowedSkills.set(skill.toLowerCase(), skill); });
    const projectIds = Array.isArray(result.selectedProjectIds) ? result.selectedProjectIds.filter((id: string) => validProjectIds.has(id)) : [];
    const experienceIds = Array.isArray(result.selectedExperienceIds) ? result.selectedExperienceIds.filter((id: string) => validExperienceIds.has(id)) : [];
    const educationIds = Array.isArray(result.selectedEducationIds) ? result.selectedEducationIds.filter((id: string) => validEducationIds.has(id)) : [];
    const certificationIds = Array.isArray(result.selectedCertificationIds) ? result.selectedCertificationIds.filter((id: string) => validCertificationIds.has(id)) : [];
    setTailored({
      headline: typeof result.headline === 'string' ? result.headline.slice(0, 160) : data.personal.title,
      summary: typeof result.summary === 'string' ? result.summary.slice(0, 1200) : data.personal.summary,
      skills: Array.isArray(result.skills) ? result.skills.filter((item: unknown) => typeof item === 'string').map((item: string) => allowedSkills.get(item.trim().toLowerCase())).filter(Boolean).slice(0, 35) : [],
      selectedProjectIds: projectIds,
      projectDescriptions: Array.isArray(result.projectDescriptions) ? result.projectDescriptions.filter((item: any) => validProjectIds.has(item?.id) && typeof item?.description === 'string').map((item: any) => ({ id: item.id, description: item.description.slice(0, 1200) })) : [],
      selectedExperienceIds: experienceIds,
      experienceHighlights: Array.isArray(result.experienceHighlights) ? result.experienceHighlights.filter((item: any) => validExperienceIds.has(item?.id) && Array.isArray(item?.bullets)).map((item: any) => ({ id: item.id, bullets: item.bullets.filter((bullet: unknown) => typeof bullet === 'string').slice(0, 5).map((bullet: string) => bullet.slice(0, 400)) })) : [],
      selectedEducationIds: educationIds,
      selectedCertificationIds: certificationIds,
      suggestedLength: result.suggestedLength === 'two-page' ? 'two-page' : 'one-page',
    });
    setSuggestedRoles([]);
    setShowAiSuggestions(false);
  };

  const visibleProjects = (data.projects || [])
    .filter((project) => project.isPublished !== false)
    .sort((a, b) => Number(b.featured) - Number(a.featured) || (a.displayOrder ?? 999) - (b.displayOrder ?? 999))
;
  const visibleExperience = (data.experience || [])
    .filter((item) => item.isVisible !== false)
    .slice(0, 1);
  const visibleEducation = (data.education || [])
    .filter((item) => item.isVisible !== false);
  const visibleCertifications = (data.certifications || [])
    .filter((item) => item.isVisible !== false)
    .slice(0, 3);
  const visibleServices = (data.services || [])
    .filter((item) => item.isVisible !== false)
    .slice(0, 4);
  const githubUrl = (data.socialLinks || []).find((item) => /github/i.test(item.name))?.url;
  const linkedInUrl = (data.socialLinks || []).find((item) => /linkedin/i.test(item.name))?.url;
  const profileImage = data.personal.profilePhoto || data.personal.avatarImg || data.personal.avatarDigitalImg;

  const resumeProjects = tailored
    ? visibleProjects.filter((item) => tailored.selectedProjectIds.includes(item.id))
      .concat((data.projects || []).filter((item) => item.isPublished !== false && tailored.selectedProjectIds.includes(item.id) && !visibleProjects.some((shown) => shown.id === item.id)))
    : visibleProjects;
  const resumeExperience = tailored
    ? (data.experience || []).filter((item) => item.isVisible !== false && tailored.selectedExperienceIds.includes(item.id))
    : visibleExperience;
  const resumeEducation = tailored
    ? (data.education || []).filter((item) => item.isVisible !== false && tailored.selectedEducationIds.includes(item.id))
    : visibleEducation;
  const resumeCertifications = tailored
    ? (data.certifications || []).filter((item) => item.isVisible !== false && tailored.selectedCertificationIds.includes(item.id))
    : visibleCertifications;
  const tailoredSkills = tailored ? tailored.skills : null;

  const handleDownloadPDF = async () => {
    if (!resumeRef.current) return;
    setIsGenerating(true);
    setDownloadSuccess(false);

    try {
      if (document.fonts) await document.fonts.ready;
      const element = resumeRef.current;
      const fileName = `${(data.personal.fullName || 'Portfolio').replace(/[^a-z0-9]+/gi, '_')}_CV.pdf`;
      const opt = {
        margin: 0,
        filename: fileName,
        image: { type: 'jpeg' as const, quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          allowTaint: false,
          logging: false,
          backgroundColor: '#ffffff',
          windowWidth: 794,
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' as const },
        pagebreak: { mode: ['css', 'legacy'] },
      };
      await html2pdf().set(opt).from(element).save();
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 3000);
    } catch (err) {
      console.error('Error generating CV PDF:', err);
      alert('Could not generate the CV PDF. Use Print / Save PDF as a fallback.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePrint = () => window.print();

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="resume-modal-overlay fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-3 sm:p-6 bg-slate-950/85 backdrop-blur-md">
        <div className="fixed inset-0 print-hidden" onClick={onClose} />

        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 18 }}
          className="resume-modal-container relative z-10 my-auto flex max-h-[96vh] w-full max-w-[1440px] flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface shadow-2xl"
        >
          <div className="resume-modal-header flex items-center justify-between gap-3 border-b border-white/10 bg-surface-light/80 px-4 py-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-2 text-cyan-400">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold text-white sm:text-base">CV Preview — Professional A4 Layout</h3>
                <p className="hidden text-[11px] text-slate-400 sm:block">Clean, structured A4 layout populated from your live portfolio profile.</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {tailored && data.personal.resumeUrl && (
                <a href={data.personal.resumeUrl} target="_blank" rel="noopener noreferrer" className="hidden rounded-lg border border-white/15 px-3 py-2 text-xs text-slate-200 hover:border-cyan-400/50 sm:inline-flex">
                  Existing CV
                </a>
              )}
              <button onClick={handlePrint} className="hidden items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs text-slate-200 hover:border-white/30 sm:inline-flex" title="Print or save as PDF">
                <Printer className="h-4 w-4 text-cyan-400" /> Print
              </button>
              <button onClick={handleDownloadPDF} disabled={isGenerating} className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-3.5 py-2 text-xs font-bold text-slate-950 disabled:opacity-50">
                {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : downloadSuccess ? <Check className="h-4 w-4" /> : <Download className="h-4 w-4" />}
                <span>{isGenerating ? 'Generating…' : downloadSuccess ? 'Downloaded' : 'Download CV'}</span>
              </button>
              <button onClick={onClose} aria-label="Close CV preview" className="rounded-lg border border-white/10 p-2 text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="resume-modal-workspace grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-[320px_minmax(0,1fr)]">
          <aside className="print:hidden min-h-0 overflow-y-auto border-b border-white/10 bg-slate-900/95 p-4 sm:p-5 lg:border-b-0 lg:border-r">
            <div className="w-full">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-white">{tailored ? 'AI-tailored CV' : 'Your Standard CV'}</h4>
                  <p className="mt-1 text-xs text-slate-400">{tailored ? 'Review and edit your role-specific CV before downloading.' : 'Your standard portfolio CV is ready to preview, print or download.'}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {tailored && <button type="button" onClick={() => { setTailored(null); setAiError(''); }} className="text-xs text-cyan-300 hover:text-white">View standard CV</button>}
                  <button type="button" onClick={handleSuggestRoles} className="rounded-lg border border-cyan-400/40 bg-cyan-400/10 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/20">{showAiSuggestions ? 'Hide AI suggestions' : 'AI Suggestions'}</button>
                </div>
              </div>
              {showAiSuggestions && <div className="mt-3 rounded-xl border border-white/10 bg-slate-950/60 p-3">
                <p className="mb-3 text-xs text-slate-400">Choose a matching role or enter a custom job title / description. Suggestions are generated instantly from your portfolio.</p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input value={targetRole} onChange={(event) => { setTargetRole(event.target.value); setSelectedRole(''); }} onKeyDown={(event) => { if (event.key === 'Enter') void handleGenerateTailored(); }} maxLength={1200} placeholder="e.g. Junior React Developer or paste a job description" className="min-w-0 flex-1 rounded-lg border border-white/15 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400" />
                  <button type="button" onClick={() => void handleGenerateTailored()} disabled={isAiLoading || !targetRole.trim()} className="rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-50">{isAiLoading ? 'Tailoring…' : 'Tailor my CV'}</button>
                </div>
                {aiError && <p role="alert" className="mt-2 text-xs text-rose-300">{aiError}</p>}
                {suggestedRoles.length > 0 ? <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {suggestedRoles.map((role, index) => <button type="button" key={index} onClick={() => { setTargetRole(role.title); setSelectedRole(role.title); setAiError(''); }} className={`rounded-lg border p-3 text-left transition-colors ${selectedRole === role.title ? 'border-cyan-400 bg-cyan-400/10' : 'border-white/10 bg-white/5 hover:border-cyan-400/60'}`}>
                    <span className="flex items-center justify-between gap-2 text-sm font-semibold text-white">{role.title}<span className="text-[10px] uppercase tracking-wide text-cyan-300">{role.match} match</span></span>
                    <span className="mt-1 block text-xs leading-5 text-slate-400">{role.reason}</span>
                  </button>)}
                </div> : <p className="mt-2 text-xs text-slate-400">No matching roles were found from the currently published portfolio information. You can enter a custom job title above.</p>}
                {selectedRole && <p className="mt-3 text-xs text-cyan-200">Selected: {selectedRole}. Click <strong>Tailor my CV</strong> to generate its preview.</p>}
              </div>}
              {tailored && <p className="mt-3 text-xs text-emerald-300">Tailored for: {targetRole} · Suggested length: {tailored.suggestedLength === 'two-page' ? '2 pages' : '1 page'}. Edit the preview before downloading.</p>}
            </div>
          </aside>

          <div className="min-h-0 min-w-0 overflow-auto bg-slate-900/70 p-3 sm:p-6 print:overflow-visible print:bg-white print:p-0">
            <div
              ref={resumeRef}
              id="ats-resume-document"
              className="resume-template mx-auto w-[794px] min-h-[1123px] bg-white text-slate-900 shadow-xl"
              style={{ width: '794px', minHeight: '1123px', fontFamily: "'Plus Jakarta Sans', Arial, sans-serif", color: '#263548' }}
            >
              {/* Template header: deep navy band */}
              <header className="resume-template-header flex min-h-[236px] items-center justify-between gap-8 bg-[#14263d] px-[42px] py-[30px] text-white">
                <div className="min-w-0 flex-1 max-w-[510px]">
                  <h1 className="break-words text-[36px] font-bold leading-[1.1] tracking-[-1.1px]">{data.personal.fullName}</h1>
                  <p className="mt-2 text-[17px] leading-6 text-[#c9d6e6]"><span contentEditable={!!tailored} suppressContentEditableWarning onBlur={(event) => tailored && setTailored((prev: any) => ({ ...prev, headline: event.currentTarget.textContent || '' }))}>{tailored?.headline || data.personal.title || 'Computer Science'}</span></p>
                  <div className="mt-6 flex flex-wrap gap-x-3 gap-y-1 text-[12px] leading-5 text-white">
                    {data.personal.phone && <span>{data.personal.phone}</span>}
                    {data.personal.email && <a className="underline decoration-white/50 underline-offset-2 hover:text-cyan-200" href={data.personal.email.startsWith('mailto:') ? data.personal.email : `mailto:${data.personal.email}`}>{data.personal.email.replace(/^mailto:/, '')}</a>}
                    {data.personal.location && <span>{data.personal.location}</span>}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 break-all text-[12px] leading-5 text-white">
                    {linkedInUrl && <a className="underline decoration-white/50 underline-offset-2 hover:text-cyan-200" href={linkedInUrl} target="_blank" rel="noopener noreferrer">LinkedIn</a>}
                    {githubUrl && <a className="underline decoration-white/50 underline-offset-2 hover:text-cyan-200" href={githubUrl} target="_blank" rel="noopener noreferrer">GitHub</a>}
                  </div>
                </div>
                <div className="resume-template-photo relative flex h-[142px] w-[142px] shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#8fa8c4] p-[5px]">
                  <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-[#e4eaf2]">
                    <span className="absolute inset-0 flex items-center justify-center text-[42px] font-bold tracking-tight text-[#14263d]">
                      {(data.personal.firstName || data.personal.fullName || 'MH').split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}
                    </span>
                    {profileImage && (
                      <img
                        src={profileImage}
                        alt={data.personal.fullName}
                        crossOrigin="anonymous"
                        onError={(event) => { event.currentTarget.style.display = 'none'; }}
                        className="relative z-10 h-full w-full object-cover"
                      />
                    )}
                  </div>
                </div>
              </header>

              {/* Template body: light sidebar + white content column */}
              <div className="resume-template-body grid min-h-[887px] grid-cols-[250px_544px]">
                <aside className="resume-template-sidebar bg-[#f1f4f8] px-[30px] py-[30px]">
                  <section className="resume-section mb-8">
                    <h2 className="text-[12px] font-bold uppercase tracking-[1.15px] text-[#14263d]">Technical Skills</h2>
                    <div className="my-2.5 h-px bg-[#c9d2de]" />
                    <div className="space-y-2">
                      {(tailoredSkills !== null ? [{ id: 'tailored-skills', title: 'Relevant Skills', skills: tailoredSkills.map((name: string) => ({ name })) }] : (data.skillCategories || [])).map((category, index) => (
                        <div key={category.id || index} className="resume-item text-[12px] leading-[1.35]">
                          <p className="font-bold text-[#14263d]">{category.title}</p>
                          <p className="mt-0.5 text-[#1f2a37]"><span contentEditable={tailoredSkills !== null} suppressContentEditableWarning onBlur={(event) => tailored && setTailored((prev: any) => ({ ...prev, skills: (event.currentTarget.textContent || '').split(',').map((value) => value.trim()).filter(Boolean) }))}>{category.skills.map((skill) => skill.name).join(', ')}</span></p>
                        </div>
                      ))}
                    </div>
                  </section>

                  {visibleServices.length > 0 && (
                    <section className="resume-section mb-8">
                      <h2 className="text-[12px] font-bold uppercase tracking-[1.15px] text-[#14263d]">Focus Areas</h2>
                      <div className="my-2.5 h-px bg-[#c9d2de]" />
                      <ul className="list-disc space-y-1 pl-4 text-[12px] leading-[1.4] text-[#1f2a37]">
                        {visibleServices.map((service) => <li key={service.id}>{service.title}</li>)}
                      </ul>
                    </section>
                  )}

                  {resumeEducation.length > 0 && (
                    <section className="resume-section">
                      <h2 className="text-[12px] font-bold uppercase tracking-[1.15px] text-[#14263d]">Education</h2>
                      <div className="my-2.5 h-px bg-[#c9d2de]" />
                      <div className="space-y-4">
                        {resumeEducation.map((education, index) => (
                          <div key={education.id || index} className="resume-item text-[12px] leading-[1.4]">
                            <p className="font-bold text-[#14263d]">{education.degree}</p>
                            <p className="mt-0.5 text-[#1f2a37]">{education.institution}</p>
                            {education.qualification && <p className="mt-0.5 text-[#1f2a37]">{education.qualification}</p>}
                            {education.boardUniversity && <p className="mt-0.5 text-[#5b6675]">{education.boardUniversity}</p>}
                            <p className="mt-0.5 text-[#5b6675]">{education.period}</p>
                            {education.location && <p className="text-[#5b6675]">{education.location}</p>}
                            {education.gradeCgpa && <p className="mt-1 text-[#1f2a37]">Grade / CGPA: {education.gradeCgpa}{education.totalMarksScale ? ` / ${education.totalMarksScale}` : ''}</p>}
                            {education.achievements && <p className="mt-1 text-[#1f2a37]">{education.achievements}</p>}
                            {education.institutionWebsite && <p className="mt-0.5 break-all text-[#5b6675]">{education.institutionWebsite}</p>}
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </aside>

                <main className="resume-template-main px-[40px] py-[30px]">
                  {(tailored?.summary || data.personal.summary) && (
                    <section className="resume-section mb-7">
                      <h2 className="text-[12px] font-bold uppercase tracking-[1.15px] text-[#14263d]">Professional Summary</h2>
                      <div className="my-2.5 h-px bg-[#c9d2de]" />
                      <p className="text-[12px] leading-[1.55] text-[#1f2a37]"><span contentEditable={!!tailored} suppressContentEditableWarning onBlur={(event) => tailored && setTailored((prev: any) => ({ ...prev, summary: event.currentTarget.textContent || '' }))}>{tailored?.summary || data.personal.summary}</span></p>
                    </section>
                  )}

                  {resumeProjects.length > 0 && (
                    <section className="resume-section mb-7">
                      <h2 className="text-[12px] font-bold uppercase tracking-[1.15px] text-[#14263d]">Projects</h2>
                      <div className="my-2.5 h-px bg-[#c9d2de]" />
                      <div className="space-y-4">
                        {resumeProjects.map((project) => (
                          <div key={project.id} className="resume-item">
                            <div className="flex flex-wrap items-baseline gap-x-2">
                              <h3 className="text-[12px] font-bold text-[#14263d]">{project.title}</h3>
                              <span className="text-[11px] text-[#5b6675]">{project.category} · {project.technologies.slice(0, 4).join(', ')}</span>
                            </div>
                            <p className="mt-1 text-[11.5px] leading-[1.45] text-[#1f2a37]"><span contentEditable={!!tailored} suppressContentEditableWarning onBlur={(event) => tailored && setTailored((prev: any) => ({ ...prev, projectDescriptions: [...prev.projectDescriptions.filter((item: any) => item.id !== project.id), { id: project.id, description: event.currentTarget.textContent || '' }] }))}>{tailored?.projectDescriptions?.find((item: any) => item.id === project.id)?.description || project.description}</span></p>
                            {project.highlights?.length > 0 && (
                              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] leading-[1.4] text-[#1f2a37]">
                                {project.highlights.slice(0, 2).map((highlight, index) => <li key={index}>{highlight}</li>)}
                              </ul>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {resumeExperience.length > 0 && (
                    <section className="resume-section mb-7">
                      <h2 className="text-[12px] font-bold uppercase tracking-[1.15px] text-[#14263d]">Experience</h2>
                      <div className="my-2.5 h-px bg-[#c9d2de]" />
                      <div className="space-y-3">
                        {resumeExperience.map((experience) => (
                          <div key={experience.id} className="resume-item">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                              <h3 className="text-[12px] font-bold text-[#14263d]">{experience.role} · {experience.company}</h3>
                              <span className="text-[11px] text-[#5b6675]">{experience.period}</span>
                            </div>
                            {(tailored?.experienceHighlights?.find((item: any) => item.id === experience.id)?.bullets || experience.responsibilities).slice(0, 3).map((item: string, index: number) => (
                              <p key={index} contentEditable={!!tailored} suppressContentEditableWarning onBlur={(event) => tailored && setTailored((prev: any) => ({ ...prev, experienceHighlights: [...prev.experienceHighlights.filter((entry: any) => entry.id !== experience.id), { id: experience.id, bullets: (prev.experienceHighlights.find((entry: any) => entry.id === experience.id)?.bullets || experience.responsibilities).map((bullet: string, bulletIndex: number) => bulletIndex === index ? (event.currentTarget.textContent || '').replace(/^•\\s*/, '') : bullet) }] }))} className="mt-1 text-[11px] leading-[1.4] text-[#1f2a37]">• {item}</p>
                            ))}
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {resumeCertifications.length > 0 && (
                    <section className="resume-section">
                      <h2 className="text-[12px] font-bold uppercase tracking-[1.15px] text-[#14263d]">Certifications & Achievements</h2>
                      <div className="my-2.5 h-px bg-[#c9d2de]" />
                      <ul className="space-y-2 text-[11.5px] leading-[1.4] text-[#1f2a37]">
                        {resumeCertifications.map((certification) => (
                          <li key={certification.id}>
                            <span className="font-bold text-[#14263d]">{certification.title}</span>
                            {certification.issuer ? ` — ${certification.issuer}` : ''}
                            {certification.issueDate ? ` · ${certification.issueDate}` : ''}
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </main>
              </div>
            </div>
          </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
