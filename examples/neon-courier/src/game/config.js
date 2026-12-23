const q = new URLSearchParams(location.search);
export const TEST = q.has('test'), QUALITY = q.has('q') ? +q.get('q') : null, SAVE = 'signal-courier';
