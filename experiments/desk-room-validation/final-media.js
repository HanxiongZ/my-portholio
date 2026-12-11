export function hasFinalStill(key) {
  return document.body.dataset.finalStills?.split(' ').includes(key) ?? false;
}

export function hasFinalMotion(key) {
  return document.body.dataset.finalMotion?.split(' ').includes(key) ?? false;
}

export function finalMedia(key, file) {
  return `./assets/final/${key}/${file}`;
}

export function currentRoomStill(key, archive = false) {
  if (hasFinalStill(key)) {
    const collection = archive ? 'archive' : 'selected';
    const paperDetail = document.body.dataset.paperDetail?.split(' ').includes(key);
    return finalMedia(key, collection + (paperDetail ? '-paper.webp' : '.jpg'));
  }
  return `./assets/${key}${archive ? '-archive' : ''}-vista.jpg`;
}
