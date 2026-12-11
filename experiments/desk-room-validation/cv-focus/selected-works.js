export const SELECTED_WORKS_SIZE = {width: 1230, height: 900};

const coAct = {
 subtitle: 'a digital product for serviceability',
 description: 'CoAct is a collaborative tool that helps service mechanics troubleshoot forestry machinery. It combines intuitive interfaces designed for different work settings with a near-future vision of how AI could support the diagnosis.',
 details: [['Role', 'Product Designer'], ['Project', 'School-Industry Collaboration']],
 tags: ['GUI Design', 'Industry Service', 'AI assistant'],
};
const dotCenters = [6, 33, 57, 84, 111];
const revisedCoActDescription = 'CoAct is a collaborative tool that helps mechanics troubleshoot forestry machinery. Combining intuitive interfaces with a near-future vision of how AI could support the diagnosis.';
const assetURL = name => __DESK_ROUTE__ + 'gallery-assets/' + name;

function element(tag, className, content) {
 const node = document.createElement(tag);
 if (className) node.className = className;
 if (content) node.textContent = content;
 return node;
}

function projectSection(project, title, route, first, typography) {
 const section = element('article', 'selected-project');
 section.setAttribute('aria-label', title);
 const isCoAct = project.id === 3;
 const isFigma = typography === 'figma';
 if (project.image) {
  const cover = element('img', 'selected-cover');
  const coActCover = isFigma ? 'coact-figma-revised.webp' : 'coact-figma.jpg';
  cover.src = assetURL(isCoAct ? coActCover : 'wide-' + project.image.replace(/\.[^.]+$/, '.jpg'));
  cover.alt = title + ' project cover';
  cover.width = 580;
  cover.height = 348;
  cover.loading = first ? 'eager' : 'lazy';
  cover.decoding = 'async';
  section.append(cover);
 }

 const metadata = element('div', 'selected-metadata');
 const coActDescription = isFigma ? revisedCoActDescription : coAct.description;
 const description = element('p', 'selected-description', isCoAct ? coActDescription : project.description);
 const details = element('dl', 'selected-facts');
 for (const [label, value] of (isCoAct ? coAct.details : [['Project', project.category], ['Year', project.year]])) {
  const fact = element('div');
  fact.append(element('dt', '', label), element('dd', '', value));
  details.append(fact);
 }
 const tags = element('ul', 'selected-tags');
 for (const label of (isCoAct ? coAct.tags : project.tags.split(' · '))) tags.append(element('li', '', label));
 const actions = element('div', 'selected-action');
 const link = element('a', 'selected-link', 'View Project');
 link.href = route;
 link.dataset.openProject = '';
 link.dataset.projectTitle = title;
 link.setAttribute('aria-label', 'View Project: ' + title);
 link.setAttribute('aria-haspopup', 'dialog');
 const arrow = element('img');
 arrow.src = assetURL(isFigma ? 'project-arrow-revised.svg' : 'project-arrow.svg');
 arrow.alt = '';
 link.append(arrow);
 actions.append(link);
 if (isFigma) metadata.append(description, tags, actions);
 else if (typography === 'reading') metadata.append(description, tags, actions, details);
 else metadata.append(description, details, tags, actions);
 section.append(metadata);
 return section;
}

export function createSelectedWorks(gallery, projects, projectHref, typography) {
 gallery.dataset.layout = 'selected';
 if (typography) gallery.dataset.typography = typography;
 gallery.dataset.nodeId = '3550:255';
 gallery.setAttribute('aria-label', 'Selected works');
 const heading = element('h1', 'selected-heading', 'Selected works');
 const layout = element('div', 'selected-layout');
 const titles = element('div', 'selected-titles');
 titles.setAttribute('aria-hidden', 'true');
 const nav = element('nav', 'selected-nav');
 nav.setAttribute('aria-label', 'Jump to a project');
 const navArtwork = element('img');
 navArtwork.src = assetURL('navbar.svg');
 navArtwork.alt = '';
 nav.append(navArtwork);

 const feed = element('section', 'selected-feed');
 feed.setAttribute('aria-label', 'Project previews');
 feed.tabIndex = 0;
 const entries = projects.map((project, index) => {
  const title = project.id === 2 ? 'Beyond the Click' : project.title;
  const titleCard = element('div', 'selected-title-card');
  titleCard.append(
   element('p', 'selected-title', title),
   element('p', 'selected-subtitle', project.id === 3 ? coAct.subtitle : project.category),
  );
  const card = projectSection(project, title, projectHref(project.id), index === 0, typography);
  const dot = element('button', 'selected-dot');
  dot.type = 'button';
  if (typography) dot.style.setProperty('--dot-position', dotCenters[index]);
  else dot.style.top = dotCenters[index] + 'px';
  dot.setAttribute('aria-label', title);
  dot.addEventListener('click', () => feed.scrollTo({
   top: card.offsetTop,
   behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  }));
  titles.append(titleCard);
  nav.append(dot);
  feed.append(card);
  return {titleCard, card, dot};
 });
 layout.append(titles, nav, feed);
 gallery.append(heading, layout);

 let active = -1;
 function updateTitles(index) {
  if (index === active) return;
  active = index;
  nav.dataset.firstActive = String(index === 0);
  entries.forEach(({titleCard, dot}, position) => {
   const distance = position - active;
   titleCard.style.setProperty('--title-offset', distance * 96 + 'px');
   titleCard.style.setProperty('--title-position', distance);
   titleCard.dataset.position = distance === 0 ? 'active' : Math.abs(distance) === 1 ? 'adjacent' : 'hidden';
   if (distance === 0) dot.setAttribute('aria-current', 'true');
   else dot.removeAttribute('aria-current');
  });
 }

 // The browser owns rolling, touch scrolling and momentum in the content
 // column. The title rail only responds to the anchor that crossed its line.
 feed.addEventListener('scroll', () => {
  const readingLine = feed.scrollTop + feed.clientHeight * .43;
  updateTitles(Math.max(0, entries.findLastIndex(({card}) => card.offsetTop <= readingLine)));
 }, {passive: true});
 layout.addEventListener('wheel', event => {
  if (feed.contains(event.target) || event.ctrlKey || !event.deltaY) return;
  const units = event.deltaMode === 1 ? 20 : event.deltaMode === 2 ? feed.clientHeight : 1;
  event.preventDefault();
  feed.scrollTop += event.deltaY * units;
 }, {passive: false});
 updateTitles(0);
}
