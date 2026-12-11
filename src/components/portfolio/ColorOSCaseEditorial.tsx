import React, { Suspense } from 'react';
import { Link } from 'react-router';
import { CaseHeading, CaseIntro } from './CaseStudyTemplate';
import { OppoOpening } from './OppoOpening';
import { OppoAudioIntroduction } from './OppoAudioIntroduction';
import { LayoutStudy, CardSpecification } from './OppoDolbyDetail';
import { OppoDolbyImprovements } from './OppoDolbyImprovements';
import { OrientationDiagram, ModeIllustration, HierarchyDiagram } from './OppoSpatialAudio';
import './coloros-case-editorial.css';
const AudioDome = React.lazy(() => import('./content/AudioDome').then(m => ({ default: m.AudioDome })));
import concept1 from '../../assets/holoaudio_concept1.jpg';
import concept2 from '../../assets/holoaudio_concept2.jpg';
import concept3 from '../../assets/holoaudio_concept3.jpg';
const videoBase = 'https://hs67ubfgy9ypqo06.public.blob.vercel-storage.com/';

export function ColorOSCaseEditorial() {
 return <article className="oa-page case-template case-system coloros-editorial"><div className="case-shell">
  <Link className="case-back" to="/">↖ &nbsp; Back to home</Link>
  <CaseHeading title="ColorOS" description="Shaping everyday multimedia experiences." meta="UX Design · OPPO · 2023" />
  <OppoOpening artworkOnly />
  <div id="case-overview"><CaseIntro label="Overview" title="Designing UX at the scale of an OS">
   <p>Designing for ColorOS meant shaping pixel-perfect interfaces, rational interactions, and clear UX copy to create cohesive, intuitive experiences.</p>
   <dl className="case-project-facts"><div><dt>Role / Team</dt><dd>UX Designer / System UX Team 2</dd></div><div><dt>Focus</dt><dd>Audio · Video · Creative</dd></div><div><dt>Version</dt><dd>ColorOS 13.0–14.0</dd></div></dl>
  </CaseIntro></div>
  <div id="case-audio"><CaseIntro label="Audio settings" title="Take control of the listening experience">
   <p>Interfaces to explore sound effects and fine-tune the listening experience.</p><p>My focus was on making controls intuitive and fluid, with behaviour and visual expression consistent with ColorOS.</p>
  </CaseIntro></div>
  <div className="case-settings-media"><OppoAudioIntroduction /></div>
  <div id="oa-dolby"><CaseIntro label="Dolby Atmos" title="A consistent experience across devices">
   <p>I worked on adapting Dolby Atmos settings to different device capabilities and aligning with the card-style layout, improving the fundamental user experience.</p>
  </CaseIntro></div>
  <figure className="case-phone-media"><img src="/images/oppo-dolby-detail/4575a.png" alt="Dolby Atmos sound profile settings"/><img src="/images/oppo-dolby-detail/18534.png" alt="OPPO earbuds"/></figure>
  <CaseIntro title="Balanced layout in one view"><p>A 2×2 card view lets users compare and select all sound modes within a single view, without scrolling. It balances visual expression with the card-style layout of the system.</p></CaseIntro>
  <div className="case-wide-art"><LayoutStudy /></div>
  <div className="case-component-row"><CardSpecification /><div className="case-prose"><p>The chosen layout called for a dedicated card component, consistent with the design system.</p><p>A shared structure brings together the visual preview, profile name and description, with a distinct selected state.</p></div></div>
  <div className="case-improvement-media"><OppoDolbyImprovements /></div>
  <div id="oa-spatial"><CaseIntro label="Spatial Audio" title="Make spatial sound easier to understand">
   <p>Clear visual expressions and component hierarchies communicate functionality and support intuitive interactions.</p><p>Each mode places sound differently around the listener. Illustrations and animation show how the head, sound sources, and screen relate to one another, helping users understand how each mode responds to head movement.</p>
  </CaseIntro></div>
  <div className="case-spatial-visuals os-section"><div className="case-orientation"><OrientationDiagram /></div><div className="case-mode-media">{(['Off','Fixed','Head tracking'] as const).map(mode=><ModeIllustration key={mode} mode={mode}/>)}</div></div>
  <CaseIntro title="Experience and configure in one view"><p>A lightweight Listen button lets people preview the audio effect without taking much space. Larger icon buttons make selection visible when switching among the three modes.</p></CaseIntro>
  <div className="case-hierarchy-media os-section"><HierarchyDiagram /><img src="/images/oppo-spatial/ad4ad.png" alt="Spatial Audio interface showing a Listen button and the three listening modes"/></div>
  <div id="oa-holo"><CaseIntro label="Holo Audio" title="Control the position of sound">
   <p>Holo Audio needs an interface to control the spatial positions of audio sources. Perspective and subtle guide lines provide a sense of spatial placement.</p><p>Three sliders felt rigid and disconnected, which led to exploring more intuitive ways of controlling sound.</p>
  </CaseIntro></div>
  <div className="case-holo-before"><div className="case-media-pair"><img src={concept2} alt="Audio space concept"/><img src={concept1} alt="Holo Audio concept"/></div><video src={`${videoBase}holoaudio_interface_old.mp4`} controls muted playsInline preload="metadata" /></div>
  <CaseIntro title="Guide movement along spatial trajectories"><p>I rethought the interaction model by reducing the dimensional choices users have to make. Guiding users along spatial trajectories makes the experience more intuitive and less complex.</p></CaseIntro>
  <div className="case-media-pair case-holo-after"><video src={`${videoBase}holoaudio_interfacevideo.mp4`} controls muted playsInline preload="metadata"/><img src={concept3} alt="Holo Audio spatial interaction prototype"/></div>
  <CaseIntro title="Anticipating spatial intent"><p>The interaction felt intuitive, but sensitive to mismatch. Even small gaps between user intent and feedback could create frustration. I explored how to better anticipate spatial intent through prototyping.</p></CaseIntro>
  <div className="case-live-prototype"><Suspense fallback={<p>Loading the interaction study…</p>}><AudioDome /></Suspense></div>
  <footer className="case-end"><Link to="/">Back to selected work ↗</Link></footer>
 </div></article>;
}
