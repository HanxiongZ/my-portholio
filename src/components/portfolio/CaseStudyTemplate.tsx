import React from 'react';
import { Link, useSearchParams } from 'react-router';
import './case-editorial.css';
import './case-reading-template.css';

export function CaseHeading({ title, description, meta }: { title: string; description: React.ReactNode; meta?: React.ReactNode }) {
  return <header className="case-heading"><h1>{title}</h1><div className="case-heading-copy"><p>{description}</p>{meta && <p className="case-meta">{meta}</p>}</div></header>;
}
export function CaseIntro({ label, title, children }: { label?: string; title: string; children: React.ReactNode }) {
  return <section className="case-intro">{label && <p className="case-label">{label}</p>}<div className="case-intro-grid"><h2>{title}</h2><div className="case-prose">{children}</div></div></section>;
}
function Placeholder({ label, className = '' }: { label: string; className?: string }) {
 return <div className={`case-placeholder ${className}`} role="img" aria-label={label}><span>{label}</span></div>;
}
export function CaseMediaPair({ left, right }: { left: React.ReactNode; right: React.ReactNode }) {
 return <div className="case-media-pair">{left}{right}</div>;
}
export function CaseEvidence({ media, children }: { media: React.ReactNode; children: React.ReactNode }) {
 return <div className="case-evidence">{media}<div className="case-prose">{children}</div></div>;
}
export function CaseSequence({ steps }: { steps: { title: string; media: React.ReactNode; description: string }[] }) {
 return <div className="case-sequence">{steps.map(step=><figure key={step.title}>{step.media}<figcaption><h3>{step.title}</h3><p>{step.description}</p></figcaption></figure>)}</div>;
}
export function LegacyCaseStudyTemplate() {
 return <article className="case-template case-system"><div className="case-shell">
  <Link className="case-back" to="/">↖ &nbsp; Back to home</Link>
  <CaseHeading title="Project title" description="A short introduction to the project and its context." meta="Role · Year" />
  <Placeholder label="Project cover" className="case-cover" />
  <nav className="case-contents" aria-label="Case study contents"><a href="#template-overview">Overview</a><a href="#template-problem">Problem</a><a href="#template-decisions">Design decisions</a><a href="#template-interaction">Interaction</a><a href="#template-reflection">Reflection</a></nav>

  <div id="template-overview"><CaseIntro label="Overview" title="The project at a glance"><p>A short account of the context, the people this project serves, and the scope of the work.</p></CaseIntro></div>
  <dl className="case-facts"><div><dt>Contribution</dt><dd>Role and responsibilities</dd></div><div><dt>Collaboration</dt><dd>Team and partners</dd></div><div><dt>Scope</dt><dd>Timeline and deliverables</dd></div></dl>

  <div id="template-problem"><CaseIntro label="Problem & context" title="What needed to change?"><p>The user’s goal, the difficulty they faced, and why it mattered in this context.</p></CaseIntro></div>
  <div className="case-reading-pair"><div><h3>User need</h3><p>The task or situation the design should support.</p></div><div><h3>Constraints</h3><p>The conditions and limitations that shaped the response.</p></div></div>

  <CaseIntro label="Evidence" title="What informed the direction?"><p>The observation or finding that changed how the problem was understood.</p></CaseIntro>
  <CaseEvidence media={<Placeholder label="Research material or existing experience"/>}><h3>What the evidence revealed</h3><p>A focused observation tied to the material shown here.</p><p className="case-secondary">Source or research context, when relevant.</p></CaseEvidence>

  <CaseIntro label="Task flow" title="Where the experience breaks down"><p>The relevant part of the journey, with enough context to understand the point of friction.</p></CaseIntro>
  <Placeholder label="Task flow or journey map" className="case-flow" />

  <div id="template-decisions"><CaseIntro label="Design decision" title="From observation to a design choice"><p>The options considered, the chosen response, and the trade-off behind it.</p></CaseIntro></div>
  <CaseMediaPair left={<figure><Placeholder label="Existing experience or alternative"/><figcaption>What was difficult or limited.</figcaption></figure>} right={<figure><Placeholder label="Selected direction"/><figcaption>What changed and why.</figcaption></figure>}/>

  <CaseIntro label="Iteration" title="How the direction developed"><p>The change between versions and the evidence or feedback that prompted it.</p></CaseIntro>
  <CaseSequence steps={[
    {title:'Initial direction',media:<Placeholder label="Early concept"/>,description:'The starting point and the question it raised.'},
    {title:'Revision',media:<Placeholder label="Revised concept"/>,description:'The adjustment made in response to that question.'},
    {title:'Selected direction',media:<Placeholder label="Refined design"/>,description:'The reasoning behind the direction taken forward.'},
  ]}/>

  <div id="template-interaction"><CaseIntro label="Interaction" title="What happens when someone uses it?"><p>The connection between an action, the system’s response, and the state that follows.</p></CaseIntro></div>
  <CaseSequence steps={[
    {title:'User action',media:<Placeholder label="Starting state"/>,description:'The action that begins the interaction.'},
    {title:'System response',media:<Placeholder label="Feedback or transition"/>,description:'The feedback that makes the change understandable.'},
    {title:'Resulting state',media:<Placeholder label="Result or recovery"/>,description:'What the person can understand or do next.'},
  ]}/>

  <CaseIntro label="Detail" title="A closer look at a key behaviour"><p>A specific rule, edge case, or component relationship that supports the main design decision.</p></CaseIntro>
  <CaseEvidence media={<Placeholder label="Focused interface detail"/>}><h3>Behaviour and rationale</h3><p>The detail that matters here, and how it helps the person using the product.</p></CaseEvidence>

  <CaseIntro label="Final experience" title="The design in context"><p>A concise introduction to the completed interface or prototype.</p></CaseIntro>
  <Placeholder label="Full-width image, prototype or video" className="case-wide"/>

  <div id="template-reflection"><CaseIntro label="Validation & reflection" title="What was learned?"><p>What was tested or reviewed, what the evidence supports, and what remains uncertain.</p></CaseIntro></div>
  <div className="case-reading-pair"><div><h3>Findings</h3><p>Observed results or feedback, with their context and limits.</p></div><div><h3>Open questions</h3><p>Unresolved issues and the next step that would help address them.</p></div></div>
 </div></article>;
}

function ReadingBlock({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
 return <section id={id} className="rt-text"><h2>{title}</h2>{children}</section>;
}
function ReadingMedia({ label, caption, narrow = false }: { label: string; caption?: string; narrow?: boolean }) {
 return <figure className={`rt-media${narrow ? ' rt-media--reading' : ''}`}><Placeholder label={label}/>{caption && <figcaption>{caption}</figcaption>}</figure>;
}
export function CaseStudyTemplate() {
 const [params] = useSearchParams();
 const options = [
  {id:'reading',label:'01 / Reading'},
  {id:'columns',label:'02 / Columns'},
  {id:'asymmetric',label:'03 / Asymmetric'},
  {id:'product',label:'04 / Product'},
 ];
 const alternative = options.some(item=>item.id===params.get('layout')) ? params.get('layout')! : 'reading';
 return <article className="case-system rt-page" data-alternative={alternative}><div className="rt-shell">
  <Link className="rt-back" to="/">Back to work</Link>
  <nav className="rt-alternatives" aria-label="Template alternatives">{options.map(item=><Link key={item.id} to={`?view=template&layout=${item.id}`} aria-current={alternative===item.id ? 'page' : undefined}>{item.label}</Link>)}</nav>
  <header className="rt-header rt-column"><p className="rt-kicker">Project / Year</p><h1>Project title</h1><p className="rt-deck">A concise introduction to the experience, who it serves, and the focus of the work.</p>
   <dl className="rt-facts"><div><dt>Role</dt><dd>Design responsibilities</dd></div><div><dt>Scope</dt><dd>Product and platforms</dd></div><div><dt>Team</dt><dd>Collaborators</dd></div><div><dt>Timeline</dt><dd>Project period</dd></div></dl>
  </header>
  <ReadingMedia label="Project image or demonstration"/>
  <nav className="rt-contents rt-column" aria-label="Case study contents"><a href="#reading-overview">Overview</a><a href="#reading-approach">Approach</a><a href="#reading-interaction">Interaction</a><a href="#reading-reflection">Reflection</a></nav>

  <section id="reading-overview" className="rt-parallel"><div><h2>Project overview</h2><p>Introduce the situation and the people using the product. Explain what needed attention and where the project fits within the broader experience.</p></div><div><h2>My contribution</h2><p>Describe the part of the work you owned, the people you collaborated with, and the boundaries of your involvement.</p></div></section>
  <ReadingBlock title="The problem"><p>Explain the difficulty in its real context. Start with what people were trying to do, then describe the friction that made the task harder.</p><p>Keep related ideas in the same reading column. <strong>Make the central observation easy to find</strong>, with enough context to understand why it matters.</p></ReadingBlock>
  <ReadingMedia label="The existing experience" caption="A brief explanation of the detail to notice in the image."/>

  <section id="reading-approach" className="rt-margin-section"><h2>Design direction</h2><div><p>Describe how the evidence informed the response. Explain the options considered, the constraints that mattered, and the reasoning behind the direction taken forward.</p><p>Keep the distinction between an observed finding and a design hypothesis clear.</p></div></section>
  <div className="rt-pair"><ReadingMedia label="An alternative" caption="The relevant limitation or trade-off."/><ReadingMedia label="The chosen direction" caption="The change made in response."/></div>

  <ReadingBlock title="Refining the experience"><p>Focus on a decision that changed the design. Connect the feedback or observation to the revision, rather than documenting every step in the process.</p><p>A second paragraph can explain the remaining trade-off or the behaviour that needed further attention.</p></ReadingBlock>
  <section className="rt-annotated"><ReadingMedia label="A focused view of the design"/><div><h3>A closer look</h3><p>Explain the specific relationship or behaviour shown here. The note stays close to the visual it describes.</p></div></section>

  <ReadingBlock id="reading-interaction" title="How the interaction works"><p>Introduce the user’s goal before showing the sequence. Keep the action, feedback, and resulting state together so the behaviour can be understood at a glance.</p></ReadingBlock>
  <div className="rt-sequence">{['User action','System response','Resulting state'].map(title=><figure key={title}><Placeholder label="Interface state"/><figcaption><h3>{title}</h3><p>A short description of what changes at this moment.</p></figcaption></figure>)}</div>
  <ReadingBlock title="The final experience"><p>Show the design in context. A complete interface or short demonstration can bring together the decisions described above.</p></ReadingBlock>
  <ReadingMedia label="Full experience / image or video"/>

  <ReadingBlock id="reading-reflection" title="What was learned"><p>Describe what was reviewed or tested, what the evidence supports, and the limits of that evidence.</p><h3>What remains open</h3><p>Close with unresolved questions or a concrete next step. The conclusion should reflect the work that actually happened.</p></ReadingBlock>
  <footer className="rt-footer rt-column"><a href="#top" onClick={e=>{e.preventDefault();window.scrollTo({top:0,behavior:'smooth'});}}>Back to top</a></footer>
 </div></article>;
}
