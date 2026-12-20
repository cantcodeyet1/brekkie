-- Brekkie schema. Idempotent: safe to run on every start.
-- Every row hangs off a club, so a guest's data is housed under Champions like everyone else's.

create table if not exists clubs (
  id serial primary key,
  name text not null
);

create table if not exists people (
  id serial primary key,
  club_id int not null references clubs(id),
  name text not null,
  email text,
  kind text not null default 'member' check (kind in ('member','guest')),
  status text not null default 'active' check (status in ('active','temporary','inactive')),
  is_vpe boolean not null default false,
  token text not null unique,
  created_via text not null default 'vpe',      -- vpe | role_sheet | seed
  temp_until date,                               -- guests: when the temporary status lapses
  note text,
  created_at timestamptz not null default now(),
  converted_at timestamptz
);
create index if not exists people_club_idx on people(club_id, kind, status);

create table if not exists projects (
  id serial primary key,
  name text not null unique,
  level int not null,
  path text not null,
  form_title text not null,
  length_text text not null,
  green int not null, yellow int not null, red int not null,
  purpose jsonb not null default '[]',
  notes text not null default '',
  about jsonb not null default '[]'
);

create table if not exists meetings (
  id serial primary key,
  club_id int not null references clubs(id),
  number int not null,
  date date not null,
  theme text not null default '',
  word text not null default '',
  pos text not null default '',
  pron text not null default '',
  meaning text not null default '',
  example text not null default '',
  synonyms text not null default '',
  unique (club_id, number)
);

create table if not exists meeting_roles (
  id serial primary key,
  meeting_id int not null references meetings(id) on delete cascade,
  role_key text not null,
  label text not null,
  position int not null,
  person_id int references people(id),
  project_id int references projects(id),
  speech_title text not null default '',
  target_role_id int references meeting_roles(id) on delete set null,   -- evaluators: which speaker
  token text not null unique,
  sheet jsonb not null default '{}',
  submitted_at timestamptz
);
create index if not exists roles_meeting_idx on meeting_roles(meeting_id);
create index if not exists roles_person_idx on meeting_roles(person_id);

create table if not exists gram_notes (
  id serial primary key,
  role_id int not null references meeting_roles(id) on delete cascade,
  meeting_id int not null references meetings(id) on delete cascade,
  subject_id int not null references people(id),
  used_word boolean not null default false,
  liked text not null default '',
  improper text not null default '',
  suggestion text not null default ''
);
create index if not exists gram_subject_idx on gram_notes(subject_id);

create table if not exists filler_counts (
  id serial primary key,
  role_id int not null references meeting_roles(id) on delete cascade,
  meeting_id int not null references meetings(id) on delete cascade,
  subject_id int not null references people(id),
  counts jsonb not null default '{}',
  comment text not null default ''
);
create index if not exists filler_subject_idx on filler_counts(subject_id);

create table if not exists timings (
  id serial primary key,
  role_id int not null references meeting_roles(id) on delete cascade,
  meeting_id int not null references meetings(id) on delete cascade,
  subject_id int not null references people(id),
  kind text not null,                  -- Speaker | Table Topics | Evaluator | Other
  label text not null default '',
  seconds int,
  green int not null, yellow int not null, red int not null,
  project_id int references projects(id),
  comment text not null default ''
);
create index if not exists timings_subject_idx on timings(subject_id);

create table if not exists evaluations (
  id serial primary key,
  role_id int not null references meeting_roles(id) on delete cascade,
  meeting_id int not null references meetings(id) on delete cascade,
  speaker_id int not null references people(id),
  project_id int not null references projects(id),
  title text not null default '',
  ratings jsonb not null default '[]',
  comments jsonb not null default '[]',
  excelled text not null default '',
  work text not null default '',
  challenge text not null default '',
  seconds int
);
create index if not exists eval_speaker_idx on evaluations(speaker_id);

-- General Evaluator comments on each role player at a meeting
create table if not exists role_feedback (
  id serial primary key,
  meeting_id int not null references meetings(id) on delete cascade,
  author_role_id int not null references meeting_roles(id) on delete cascade,
  target_role_id int not null references meeting_roles(id) on delete cascade,
  well text not null default '',
  improve text not null default ''
);
create index if not exists rolefb_target_idx on role_feedback(target_role_id);

-- Room feedback: anyone at the meeting scans the QR code and writes to the people they choose
alter table meetings add column if not exists feedback_code text;
update meetings set feedback_code = substr(md5(random()::text || id::text), 1, 10) where feedback_code is null;
create unique index if not exists meetings_code_idx on meetings(feedback_code);

create table if not exists peer_feedback (
  id serial primary key,
  meeting_id int not null references meetings(id) on delete cascade,
  to_person_id int not null references people(id),
  from_name text not null default '',
  well text not null default '',
  improve text not null default '',
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
-- feedback from the room written to the club's executive committee rather than to one person
create table if not exists exco_feedback (
  id serial primary key,
  meeting_id int not null references meetings(id) on delete cascade,
  from_name text not null default '',
  well text not null default '',
  improve text not null default '',
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists peer_to_idx on peer_feedback(to_person_id);

-- Agenda creation: the club's Word template is filled from these
alter table meetings add column if not exists theme_quote text not null default '';
alter table meetings add column if not exists theme_quote_by text not null default '';
alter table meetings add column if not exists agenda jsonb not null default '{}';
-- the club's standard agenda layout (JSON text): new meetings start from it
alter table clubs add column if not exists agenda_default text;
alter table people add column if not exists credential text not null default '';
alter table projects add column if not exists code text not null default '';
insert into projects(name,level,path,form_title,length_text,green,yellow,red,purpose,notes,about) values
 ('Understanding Your Communication Style',2,'Presentation Mastery','Understanding Your Communication Style','5–7 minutes',300,360,420,
  '["Learn how your own style shapes the way you speak and listen.","The speaker practises adapting delivery to different styles."]',
  'Look for self-awareness and for how well the speaker adapted to the audience.',
  '["Identify the speaker''s own communication style","Look for a deliberate change of approach","Suggest how to apply it next time"]')
 on conflict (name) do nothing;
update projects set code='L1P1' where name='Ice Breaker' and code='';
update projects set code='L1P2' where name='Evaluation and Feedback' and code='';
update projects set code='L1P3' where name='Researching and Presenting' and code='';
update projects set code='L2P1' where name='Understanding Your Communication Style' and code='';
update projects set code='L2P2' where name='Effective Body Language' and code='';
update projects set code='L2P3' where name='Introduction to Vocal Variety' and code='';

-- Meeting roster: attendance is recorded per meeting
alter table meetings add column if not exists attendance int;

-- Pathways catalog: which projects sit in which path and level
alter table projects add column if not exists overview text not null default '';
alter table projects add column if not exists description text not null default '';
create table if not exists path_projects (
  id serial primary key,
  path text not null,
  level int not null,
  level_title text not null default '',
  kind text not null default 'required',     -- required | elective
  pos int not null,                           -- position within the level: L2P2 means level 2, position 2
  choose int not null default 0,              -- how many electives the level asks for
  project_id int not null references projects(id) on delete cascade,
  unique (path, level, project_id)
);
create index if not exists path_projects_idx on path_projects(path, level);
alter table meeting_roles add column if not exists path_name text;
alter table meeting_roles add column if not exists path_level int;
alter table evaluations add column if not exists path_name text;
alter table evaluations add column if not exists path_level int;

-- accounts and many clubs: each club has a join code and a meeting pattern; people can sign in with email and password
alter table clubs add column if not exists pattern jsonb;
alter table clubs add column if not exists join_code text;
alter table clubs add column if not exists created_at timestamptz not null default now();
create unique index if not exists clubs_join_code_idx on clubs(join_code) where join_code is not null;
alter table people add column if not exists password_hash text;
create index if not exists people_email_idx on people(lower(email));

-- word of the day origin (etymology)
alter table meetings add column if not exists origin text not null default '';

-- a member's Pathways path and level, used to fill in their speaker slots
alter table people add column if not exists path_name text;
alter table people add column if not exists path_level int;

-- a guest who asked to join the club
alter table people add column if not exists join_requested_at timestamptz;

-- the role is Toastmaster of the Day
update meeting_roles set label='Toastmaster of the Day' where role_key='toastmaster' and label='Toastmaster';

-- projects a member has finished, marked by the VPE (a speech on the agenda is not always delivered)
create table if not exists member_projects (
  person_id int not null references people(id) on delete cascade,
  project_id int not null references projects(id) on delete cascade,
  done_at date not null default current_date,
  primary key (person_id, project_id)
);

alter table people add column if not exists phone text;
-- the electives a member has chosen for their level (they pick as many as the level asks for)
create table if not exists member_electives (
  person_id int not null references people(id) on delete cascade,
  project_id int not null references projects(id) on delete cascade,
  primary key (person_id, project_id)
);

-- club settings: how long a guest keeps access, where and when the club meets
alter table clubs add column if not exists guest_days int not null default 30;
alter table clubs add column if not exists venue text not null default '';
alter table clubs add column if not exists meeting_time text not null default '';

-- how many times the word of the day was used
alter table gram_notes add column if not exists word_uses int not null default 0;

-- speeches a member plans to give, at this club or another (empty venue means this club)
create table if not exists speech_plans (
  id serial primary key,
  club_id int not null references clubs(id) on delete cascade,
  person_id int not null references people(id) on delete cascade,
  project_id int references projects(id) on delete set null,
  title text not null default '',
  date date not null,
  venue text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists speech_plans_idx on speech_plans(club_id, date);

-- where a manually finished project was given (empty means at this club)
alter table member_projects add column if not exists venue text not null default '';

-- a planned speech that has been marked done stays on the calendar, shown as done
alter table speech_plans add column if not exists done boolean not null default false;
alter table people add column if not exists reset_token text;
alter table people add column if not exists reset_expires timestamptz;
alter table clubs add column if not exists tm_number text;
create unique index if not exists clubs_tm_number_idx on clubs(tm_number) where tm_number is not null;
alter table people add column if not exists invited_at timestamptz;
alter table people add column if not exists last_login_at timestamptz;

-- levels a member finished before they joined Brekkie: logged by level, since the individual projects and dates are not remembered
create table if not exists member_levels (
  person_id int not null references people(id) on delete cascade,
  path text not null,
  level int not null,
  logged_at timestamptz not null default now(),
  primary key (person_id, path, level)
);

-- a level logged as finished can be dated, so it counts in that program year's Distinguished Club Program (no date: earned earlier)
alter table member_levels add column if not exists done_on date;

-- the VPE's journal on each member: dated notes from conversations, filed under a topic (their why, areas to improve, speech feedback...)
create table if not exists member_notes (
  id serial primary key,
  club_id int not null references clubs(id) on delete cascade,
  person_id int not null references people(id) on delete cascade,
  topic text not null default 'chat',
  body text not null,
  noted_on date not null default current_date,
  created_by int references people(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists member_notes_person_idx on member_notes(person_id, noted_on desc);

-- what the platform owner did from the super admin page, so every reset link issued is on record
create table if not exists admin_log (
  id serial primary key,
  at timestamptz not null default now(),
  admin_id int,
  action text not null,
  person_id int
);

-- the platform owner. Only this flag grants the super admin page, and no route in the app sets it. It is given to
-- Nyasha N. Mpofu in the club with Champions' club number (04647453), so someone signing up later with the same
-- email in a new club does not get it.
alter table people add column if not exists is_super boolean not null default false;
update people set is_super = true
 where lower(email) = 'nyashanmpofu@outlook.com' and kind = 'member'
   and club_id = (select id from clubs where tm_number = '04647453');   -- the number is unique, so a club that merely shares the name cannot be picked

-- projects made of several parts (two speeches, or two speeches and an evaluation): each part has its own purpose, length and form.
-- A speaker slot, speech plan, evaluation or finished mark says which part it is for; part 1 is the default.
alter table projects add column if not exists parts jsonb not null default '[]';
alter table meeting_roles add column if not exists part int not null default 1;
alter table evaluations add column if not exists part int not null default 1;
alter table speech_plans add column if not exists part int not null default 1;
alter table member_projects add column if not exists part int not null default 1;
do $$ begin
  if not exists (select 1 from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey)
                 where i.indrelid = 'member_projects'::regclass and i.indisprimary and a.attname = 'part') then
    alter table member_projects drop constraint member_projects_pkey;
    alter table member_projects add primary key (person_id, project_id, part);
  end if;
end $$;

-- failed sign-ins, so password guessing is slowed down across every copy of the server (see /api/auth/signin)
create table if not exists login_failures (
  key text not null,
  at timestamptz not null default now()
);
create index if not exists login_failures_key_idx on login_failures(key, at);

-- the club that the agenda template was made for keeps its own number. If an older duplicate Champions club
-- grabbed it, hand it to the Champions club that actually has the most meetings.
update clubs set tm_number=null where tm_number='04647453' and name ilike 'champions toastmasters%'
  and (select count(*) from meetings m where m.club_id=clubs.id) <
      (select max(n) from (select count(*) n from clubs c join meetings m on m.club_id=c.id where c.name ilike 'champions toastmasters%' group by c.id) t);
update clubs set tm_number='04647453' where id = (select c.id from clubs c where c.tm_number is null and c.name ilike 'champions toastmasters%' order by (select count(*) from meetings m where m.club_id=c.id) desc, c.id limit 1) and not exists (select 1 from clubs c2 where c2.tm_number='04647453');

-- Pathways enhancements: the meeting roles and Education Series presentations a level asks for, besides its projects.
-- A row is planned until done is set (or the roster slot it is linked to submits). kind 'waive' says a level's requirements were met before Brekkie.
create table if not exists member_enh (
  id serial primary key,
  club_id int not null references clubs(id) on delete cascade,
  person_id int not null references people(id) on delete cascade,
  level int not null,
  kind text not null,
  item text not null default '',
  date date,
  venue text not null default '',
  done boolean not null default false,
  role_id int references meeting_roles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists member_enh_person_idx on member_enh(person_id, level);
create index if not exists member_enh_club_idx on member_enh(club_id, date);

-- the agenda title follows a member's last completed level (PM1, EH5...) unless the VPE typed their own
alter table people add column if not exists credential_manual boolean;
update people set credential_manual = (coalesce(credential,'') not in ('','TM') and credential !~ '^[A-Z]{2}[1-5]$') where credential_manual is null;
alter table people alter column credential_manual set default false;

-- a club's own details for the agenda page (area line, mission, officers): when set, the agenda is drawn on the plain page instead of the Champions one
alter table clubs add column if not exists agenda_profile jsonb;

-- a club's own Word agenda, kept as uploaded and filled for each meeting
alter table clubs add column if not exists agenda_template bytea;
alter table clubs add column if not exists agenda_template_name text;
alter table clubs add column if not exists agenda_template_checks jsonb;
-- what a role player submitted is reviewed by the VPE before the member it is about can see it:
-- null (not submitted), 'pending' (waiting for the VPE) or 'approved'. Everything already submitted when this was added waits for review.
alter table meeting_roles add column if not exists review_status text;
update meeting_roles set review_status='pending' where submitted_at is not null and review_status is null;
-- visitors are assumed to be Toastmasters (visiting from another club) unless the VPE says they are new to Toastmasters
alter table people add column if not exists is_tm boolean not null default true;
-- the take-home page that goes behind the agenda PDF: null means the club has none. Holds the club's own area line, meeting days,
-- fees and the person to talk to (see brochurePdf.js). Champions' is set here once; any other club can have one added later.
alter table clubs add column if not exists brochure jsonb;
update clubs set brochure = '{"region":"Area 2, Division C, District 129","meets":"Every 2nd and 4th Friday","fees":{"dues":72,"joining":25,"months":6,"pay":[["Visa",false],["Cash",true],["EcoCash",true]],"note":"Cash and EcoCash payments carry a small extra to cover bank charges. Ask us for the amount.","renewal":"Your first period depends on our renewal cycle, so the amount at joining can differ a little. Ask us."},"contact":{"role":"VP Public Relations","name":"Seedwell Mpande","phone":"+263 77 354 3615"}}'::jsonb
  where tm_number = '04647453' and brochure is null;
-- every visitor is called TM by default (the agenda prints it after their name); visitors added before this had none
update people set credential='TM' where kind='guest' and coalesce(credential,'')='';
-- a member added to the VPE committee has the VPE's access and is shown as VPEc
alter table people add column if not exists committee boolean not null default false;
-- accounts of one person at several clubs share a key, set when one sign-in matches them all, so they can switch club without signing in again
alter table people add column if not exists link_key text;
create index if not exists people_link_key on people(link_key) where link_key is not null;
-- the colour of the club's side bar (a key from client/src/themes.js); null is Brekkie's blue
alter table clubs add column if not exists theme text;
-- the one link a club shares for its agendas on the web (/a/<code>); made when the VPE first opens an agenda page
alter table clubs add column if not exists agenda_code text;
-- which look the club's agenda has on screen: null is Brekkie's, 'speechaholic' the Speechaholic sheet
alter table clubs add column if not exists agenda_design text;
-- meetings still to come that were left with gaps (Speaker 1, 3, 4) by an earlier removal are numbered 1, 2, 3 again
update meeting_roles r set label = x.label
  from (select mr.id, (case mr.role_key when 'speaker' then 'Speaker ' else 'Speech Evaluator ' end) || row_number() over (partition by mr.meeting_id, mr.role_key order by mr.position, mr.id) as label
          from meeting_roles mr join meetings m on m.id = mr.meeting_id where mr.role_key in ('speaker','evaluator') and m.date >= current_date) x
 where r.id = x.id and r.label <> x.label and r.label ~ '^(Speaker|Speech Evaluator) [0-9]+$';

alter table people add column if not exists member_no text;
alter table clubs add column if not exists exco_access boolean not null default false;
alter table people add column if not exists exco_access boolean not null default false;
alter table people add column if not exists exco_role text;
alter table people add column if not exists cred_read boolean;
alter table clubs add column if not exists agenda_online text;
