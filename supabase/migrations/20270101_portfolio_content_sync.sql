-- Persist editable CV/profile fields that were previously only kept in browser cache.
alter table public.portfolio_profile
  add column if not exists skill_categories jsonb;

alter table public.portfolio_education
  add column if not exists qualification text,
  add column if not exists board_university text,
  add column if not exists grade_cgpa text,
  add column if not exists total_marks_scale text,
  add column if not exists achievements text,
  add column if not exists institution_website text;


alter table public.portfolio_site_settings
  add column if not exists theme_font text,
  add column if not exists theme_appearance text;
