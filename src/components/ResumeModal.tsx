import React, { useRef, useState } from 'react';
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

  const visibleProjects = (data.projects || [])
    .filter((project) => project.isPublished !== false)
    .sort((a, b) => Number(b.featured) - Number(a.featured) || (a.displayOrder ?? 999) - (b.displayOrder ?? 999))
    .slice(0, 2);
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
        pagebreak: { mode: ['css', 'legacy'], avoid: ['.resume-section', '.resume-item'] },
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
          className="resume-modal-container relative z-10 my-auto flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface shadow-2xl"
        >
          <div className="resume-modal-header flex items-center justify-between gap-3 border-b border-white/10 bg-surface-light/80 px-4 py-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-2 text-cyan-400">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold text-white sm:text-base">CV Preview — Canva Template Layout</h3>
                <p className="hidden text-[11px] text-slate-400 sm:block">A4, two-column design populated from your live portfolio profile.</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {data.personal.resumeUrl && (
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

          <div className="overflow-auto bg-slate-900/70 p-3 sm:p-6 print:bg-white print:p-0">
            <div
              ref={resumeRef}
              id="ats-resume-document"
              className="mx-auto w-[794px] min-h-[1123px] overflow-hidden bg-white text-slate-900 shadow-xl"
              style={{ width: '794px', minHeight: '1123px', fontFamily: "Arial, 'Plus Jakarta Sans', sans-serif", color: '#1f2a37' }}
            >
              {/* Template header: deep navy band */}
              <header className="relative h-[236px] bg-[#14263d] px-[40px] pt-[40px] text-white">
                <div className="max-w-[540px] pr-[8px]">
                  <h1 className="text-[42px] font-bold leading-[1.12] tracking-[-1.2px]">{data.personal.fullName}</h1>
                  <p className="mt-2 text-[17px] leading-6 text-[#c9d6e6]">{data.personal.title || 'Computer Science'}</p>
                  <p className="mt-6 text-[12px] leading-5 text-white">
                    {[data.personal.phone, data.personal.email, data.personal.location].filter(Boolean).join('   |   ')}
                  </p>
                  <p className="mt-1 break-all text-[12px] leading-5 text-white">
                    {[linkedInUrl, githubUrl].filter(Boolean).join('   |   ')}
                  </p>
                </div>
                <div className="absolute right-[30px] top-[32px] flex h-[172px] w-[172px] items-center justify-center overflow-hidden rounded-full bg-[#2a4363] p-[8px]">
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
              <div className="grid min-h-[887px] grid-cols-[250px_544px]">
                <aside className="bg-[#f1f4f8] px-[30px] py-[30px]">
                  <section className="resume-section mb-8">
                    <h2 className="text-[13px] font-bold tracking-[1px] text-[#14263d]">Technical Skills</h2>
                    <div className="my-3 h-px bg-[#c9d2de]" />
                    <div className="space-y-2">
                      {(data.skillCategories || []).map((category, index) => (
                        <div key={category.id || index} className="resume-item text-[12px] leading-[1.35]">
                          <p className="font-bold text-[#14263d]">{category.title}</p>
                          <p className="mt-0.5 text-[#1f2a37]">{category.skills.map((skill) => skill.name).join(', ')}</p>
                        </div>
                      ))}
                    </div>
                  </section>

                  {visibleServices.length > 0 && (
                    <section className="resume-section mb-8">
                      <h2 className="text-[13px] font-bold tracking-[1px] text-[#14263d]">Focus Areas</h2>
                      <div className="my-3 h-px bg-[#c9d2de]" />
                      <ul className="list-disc space-y-1 pl-4 text-[12px] leading-[1.4] text-[#1f2a37]">
                        {visibleServices.map((service) => <li key={service.id}>{service.title}</li>)}
                      </ul>
                    </section>
                  )}

                  {visibleEducation.length > 0 && (
                    <section className="resume-section">
                      <h2 className="text-[13px] font-bold tracking-[1px] text-[#14263d]">Education</h2>
                      <div className="my-3 h-px bg-[#c9d2de]" />
                      <div className="space-y-4">
                        {visibleEducation.map((education, index) => (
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

                <main className="px-[40px] py-[30px]">
                  {data.personal.summary && (
                    <section className="resume-section mb-7">
                      <h2 className="text-[13px] font-bold tracking-[1px] text-[#14263d]">Professional Summary</h2>
                      <div className="my-3 h-px bg-[#c9d2de]" />
                      <p className="text-[12px] leading-[1.55] text-[#1f2a37]">{data.personal.summary}</p>
                    </section>
                  )}

                  {visibleProjects.length > 0 && (
                    <section className="resume-section mb-7">
                      <h2 className="text-[13px] font-bold tracking-[1px] text-[#14263d]">Selected Projects</h2>
                      <div className="my-3 h-px bg-[#c9d2de]" />
                      <div className="space-y-5">
                        {visibleProjects.map((project) => (
                          <div key={project.id} className="resume-item">
                            <div className="flex flex-wrap items-baseline gap-x-2">
                              <h3 className="text-[12px] font-bold text-[#14263d]">{project.title}</h3>
                              <span className="text-[11px] text-[#5b6675]">{project.category} · {project.technologies.slice(0, 4).join(', ')}</span>
                            </div>
                            <p className="mt-1 text-[11.5px] leading-[1.45] text-[#1f2a37]">{project.description}</p>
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

                  {visibleExperience.length > 0 && (
                    <section className="resume-section mb-7">
                      <h2 className="text-[13px] font-bold tracking-[1px] text-[#14263d]">Experience</h2>
                      <div className="my-3 h-px bg-[#c9d2de]" />
                      <div className="space-y-3">
                        {visibleExperience.map((experience) => (
                          <div key={experience.id} className="resume-item">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                              <h3 className="text-[12px] font-bold text-[#14263d]">{experience.role} · {experience.company}</h3>
                              <span className="text-[11px] text-[#5b6675]">{experience.period}</span>
                            </div>
                            {experience.responsibilities.slice(0, 2).map((item, index) => (
                              <p key={index} className="mt-1 text-[11px] leading-[1.4] text-[#1f2a37]">• {item}</p>
                            ))}
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {visibleCertifications.length > 0 && (
                    <section className="resume-section">
                      <h2 className="text-[13px] font-bold tracking-[1px] text-[#14263d]">Certifications & Achievements</h2>
                      <div className="my-3 h-px bg-[#c9d2de]" />
                      <ul className="space-y-2 text-[11.5px] leading-[1.4] text-[#1f2a37]">
                        {visibleCertifications.map((certification) => (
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
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
