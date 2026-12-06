export function GalleryPlayback({paused,onToggle}:{paused:boolean;onToggle:()=>void}) {
  return <button className="lens-toggle gallery-playback" type="button"
    aria-label={paused?'Play slideshow':'Pause slideshow'} onClick={onToggle}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {paused?<path d="M8 4l13 8-13 8z"/>:<path d="M7 5v14M17 5v14"/>}
    </svg>
  </button>;
}
