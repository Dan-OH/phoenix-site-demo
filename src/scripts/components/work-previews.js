// Animated GIF and Vimeo previews on work images.
//
// <img class="work-preview" src="poster.png" data-motion="clip.gif" data-work>
//   Plays the GIF while its .work-card (or .media) is hovered or focused.
// Add data-autoplay to play it whenever it's on screen instead.
//
// <div class="work-video" data-vimeo="123456789"></div>
//   A Vimeo video (muted, looped, no controls) that shows its first frame,
//   plays while the card is hovered or focused, and pauses where it is when
//   the pointer leaves, so the next hover picks up from there.
//
// <img data-loop-poster="still.jpg" data-loop-motion="loop.gif">
//   Photos that loop a GIF while on screen (About page).

import { reducedMotion } from '../lib/media-queries.js';

function onVisibility(element, callback) {
  new IntersectionObserver(([entry]) => callback(entry.isIntersecting)).observe(element);
}

// Vimeo's player takes commands over postMessage, so no SDK is needed.
function setupVimeoPreview(container) {
  const card = container.closest('.work-card') || container.closest('.media');
  const frame = document.createElement('iframe');
  const params = new URLSearchParams({ background: 1, autoplay: 0, loop: 1, muted: 1, dnt: 1 });
  frame.src = `https://player.vimeo.com/video/${container.dataset.vimeo}?${params}`;
  frame.allow = 'autoplay; fullscreen; picture-in-picture';
  frame.loading = 'lazy';
  frame.tabIndex = -1;
  frame.title = '';
  container.setAttribute('aria-hidden', 'true');
  container.append(frame);

  let ready = false;
  let hovering = false;

  const send = (method, value) => {
    if (!ready) return;
    const message = value === undefined ? { method } : { method, value };
    frame.contentWindow.postMessage(JSON.stringify(message), 'https://player.vimeo.com');
  };

  window.addEventListener('message', (event) => {
    if (event.source !== frame.contentWindow) return;
    let data;
    try {
      data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
    } catch {
      return;
    }
    if (data?.event !== 'ready' || ready) return;
    ready = true;
    // Seeking makes the paused player show its first frame instead of a blank.
    send('setCurrentTime', 0);
    if (hovering) send('play');
  });

  function play(event) {
    if (reducedMotion.matches || event?.pointerType === 'touch' || hovering) return;
    hovering = true;
    send('play');
  }

  // Pauses in place, so the next hover carries on from the same point.
  function pause() {
    hovering = false;
    send('pause');
  }

  card.addEventListener('pointerenter', play);
  card.addEventListener('pointermove', play);
  card.addEventListener('pointerleave', pause);
  card.addEventListener('pointercancel', pause);
  card.addEventListener('focus', play);
  card.addEventListener('blur', pause);
  reducedMotion.addEventListener('change', pause);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
}

function setupHoverPreview(preview) {
  const card = preview.closest('.work-card') || preview.closest('.media');
  const poster = preview.getAttribute('src');
  const motion = preview.dataset.motion;
  new Image().src = motion; // preload, so playback starts immediately
  let playing = false;

  function stop() {
    playing = false;
    preview.src = poster;
  }

  function play(event) {
    if (reducedMotion.matches || event?.pointerType === 'touch' || playing) return;
    playing = true;
    preview.src = motion;
  }

  if (preview.hasAttribute('data-autoplay')) {
    let inView = false;
    const sync = () => {
      if (inView && !document.hidden && !reducedMotion.matches) play();
      else stop();
    };
    onVisibility(preview, (visible) => {
      inView = visible;
      sync();
    });
    document.addEventListener('visibilitychange', sync);
    reducedMotion.addEventListener('change', sync);
    return;
  }

  card.addEventListener('pointerenter', play);
  card.addEventListener('pointermove', play);
  card.addEventListener('pointerleave', stop);
  card.addEventListener('pointercancel', stop);
  card.addEventListener('focus', play);
  card.addEventListener('blur', stop);
  reducedMotion.addEventListener('change', stop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
}

function setupLoopPhoto(photo) {
  let inView = false;
  const update = () => {
    const play = inView && !document.hidden && !reducedMotion.matches;
    const desired = play ? photo.dataset.loopMotion : photo.dataset.loopPoster;
    if (photo.getAttribute('src') !== desired) photo.src = desired;
  };
  onVisibility(photo, (visible) => {
    inView = visible;
    update();
  });
  reducedMotion.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
}

export function initWorkPreviews() {
  document.querySelectorAll('[data-work]').forEach(setupHoverPreview);
  document.querySelectorAll('[data-vimeo]').forEach(setupVimeoPreview);
  document.querySelectorAll('[data-loop-motion]').forEach(setupLoopPhoto);
}
