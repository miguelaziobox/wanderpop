import {useId} from 'react';

export function BookLogo({title, city}: {title: string; city?: string}) {
  const ribbon = useId();
  const location = city && `${city} · Portugal`;
  return (
    <header className="wp-topbar">
      <picture className="wp-brand">
        <source media="(max-width: 600px), (max-height: 480px)" srcSet="/pop-up-book-compact.webp"/>
        <img src="/pop-up-book.webp" width="900" height="300" draggable={false}
          alt={location ? `${title} · ${location}` : title}/>
      </picture>
      {/* Follow the printed ribbon in the original illustration's coordinates. */}
      {location && <svg aria-hidden="true" viewBox="0 0 2172 724">
        <defs><path id={ribbon} d="M804 570 Q1322 451 1840 570"/></defs>
        <text textAnchor="middle" fill="#fff5da" fontFamily="Arial, sans-serif" fontSize="73" fontWeight="bold" letterSpacing="3">
          <textPath href={`#${ribbon}`} startOffset="50%">{location.toUpperCase()}</textPath>
        </text>
      </svg>}
    </header>
  );
}
