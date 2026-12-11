import {createSelectedWorks} from './selected-works.js';
import {projectPath} from '../../../src/portfolioNavigation.ts';

// Static scene UI. Only an explicit project link navigates to the existing case.
export const GALLERY_SIZE={width:900,height:680};
export const deskProjectPath=id=>'/portfolio'+projectPath(id);
export const PROJECT_ROUTES=new Map([[3,deskProjectPath(3)]]);

export function createNativeGallery(projects,{title:collection='Selected work',routes=PROJECT_ROUTES,selectedWorks=false,explicitActions=false,typography}={}){
 const gallery=document.createElement('div');gallery.className='portfolio-gallery';gallery.tabIndex=-1;gallery.setAttribute('aria-label','作品 gallery');
 if(selectedWorks){createSelectedWorks(gallery,projects,deskProjectPath,typography);return gallery;}
 const header=document.createElement('header');header.className='gallery-header';
 const name=document.createElement('span');name.textContent='Hanxiong Zhang';
 const heading=document.createElement('h1');heading.textContent=collection;header.append(name,heading);
 const list=document.createElement('div');list.className='gallery-list';list.setAttribute('role','list');
 for(const [index,project]of projects.entries()){
  const href=routes.get(project.id),item=document.createElement('div');item.setAttribute('role','listitem');
  const row=document.createElement(href&&!explicitActions?'a':'div');row.className='gallery-project';
  const link=href&&(explicitActions?document.createElement('a'):row);
  if(link){link.href=href;link.setAttribute('aria-label',`View Project: ${project.title}`);link.setAttribute('aria-haspopup','dialog');}
  else row.setAttribute('aria-disabled','true');
  const number=document.createElement('span');number.className='gallery-number';number.textContent=String(index+1).padStart(2,'0');
  const text=document.createElement('div');text.className='gallery-project-text';
  const title=document.createElement('span');title.className='gallery-project-title';title.textContent=project.title;
  const category=document.createElement('small');category.textContent=project.category;text.append(title,category);
  const image=document.createElement(project.image?'img':'span');
  image.setAttribute('aria-hidden','true');
  if(project.image){image.src=__DESK_ROUTE__+'gallery-assets/'+project.image.replace(/\.[^.]+$/,'.jpg');image.alt='';image.width=128;image.height=72;image.decoding='async';}
  const arrow=document.createElement('span');arrow.className='gallery-arrow';arrow.textContent=href?'↗':'';arrow.setAttribute('aria-hidden','true');
  row.append(number,text,image);
  if(link&&explicitActions){
   row.classList.add('gallery-project-with-action');
   link.className='gallery-project-action';link.dataset.openProject='';
   link.append('View Project',arrow);row.append(link);
  }else row.append(arrow);
  item.append(row);list.append(item);
 }
 const footer=document.createElement('footer');footer.className='gallery-footer';footer.textContent=`Interaction design · ${String(projects.length).padStart(2,'0')} projects`;
 gallery.append(header,list,footer);return gallery;
}
