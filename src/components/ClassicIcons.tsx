// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { useId } from "react";

interface IconProps {
  className?: string;
}

/**
 * Custom 2010-2011 iOS 4 / Facebook Classic Skeuomorphic Illustrated SVG Icons
 * Directly inspired by design-references/facebook-2011-02.jpg
 */

export function ClassicNewsFeedIcon({ className = "h-12 w-12" }: IconProps) {
  const uid = useId();
  const paperId = `${uid}-nfPaper`;
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none">
      <defs>
        <linearGradient id={paperId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#DDE3EC" />
        </linearGradient>
      </defs>
      {/* Back folded page */}
      <rect x="7" y="13" width="44" height="40" rx="2" fill="#CBD3E0" stroke="#5A667A" strokeWidth="2" />
      {/* Front paper */}
      <rect x="12" y="10" width="45" height="42" rx="2" fill={`url(#${paperId})`} stroke="#4C586C" strokeWidth="2" />
      {/* Top left avatar box */}
      <rect x="17" y="16" width="11" height="11" rx="1" fill="#6D84B4" stroke="#4C586C" strokeWidth="1.2" />
      {/* Lines */}
      <rect x="32" y="16" width="20" height="4" rx="1" fill="#9AA9C4" />
      <rect x="32" y="23" width="16" height="3.5" rx="1" fill="#B9C4D8" />
      {/* Second story */}
      <rect x="17" y="33" width="11" height="11" rx="1" fill="#8B9DC3" stroke="#4C586C" strokeWidth="1.2" />
      <rect x="32" y="33" width="20" height="4" rx="1" fill="#9AA9C4" />
      <rect x="32" y="40" width="14" height="3.5" rx="1" fill="#B9C4D8" />
    </svg>
  );
}

export function ClassicCoursesIcon({ className = "h-12 w-12" }: IconProps) {
  const uid = useId();
  const bgId = `${uid}-grpBg`;
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none">
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFF7DC" />
          <stop offset="100%" stopColor="#EED9A4" />
        </linearGradient>
      </defs>
      {/* Classic Groups/Courses golden framed card (facebook-2011-02 Groups) */}
      <rect x="7" y="12" width="50" height="40" rx="3" fill={`url(#${bgId})`} stroke="#706246" strokeWidth="2" />
      <rect x="7" y="12" width="50" height="9" rx="2" fill="#E3C77C" stroke="#706246" strokeWidth="1.6" />
      {/* Open book / silhouettes inside */}
      <path d="M16 47V29c0-2 5-3 15-3v21c-9 0-15 1-15 0z" fill="#8E7246" opacity="0.85" />
      <path d="M48 47V29c0-2-5-3-15-3v21c9 0 15 1 15 0z" fill="#B09568" opacity="0.85" />
      <line x1="32" y1="26" x2="32" y2="47" stroke="#FFF7DC" strokeWidth="2" />
    </svg>
  );
}

export function ClassicCalendarIcon({ className = "h-12 w-12" }: IconProps) {
  const uid = useId();
  const redId = `${uid}-calRed`;
  const bodyId = `${uid}-calBody`;
  const day = new Date().getDate();
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none">
      <defs>
        <linearGradient id={redId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#D64949" />
          <stop offset="100%" stopColor="#A62424" />
        </linearGradient>
        <linearGradient id={bodyId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#DCDFE6" />
        </linearGradient>
      </defs>
      {/* Classic Red-Top Events Calendar (facebook-2011-02 Events 31) */}
      <rect x="10" y="10" width="44" height="44" rx="3" fill={`url(#${bodyId})`} stroke="#555C68" strokeWidth="2" />
      <path d="M10 13a3 3 0 013-3h38a3 3 0 013 3v11H10V13z" fill={`url(#${redId})`} stroke="#6B1B1B" strokeWidth="1.6" />
      <text
        x="32"
        y="46"
        textAnchor="middle"
        fill="#4E3535"
        fontSize="24"
        fontWeight="800"
        fontFamily="Helvetica Neue, Arial, sans-serif"
      >
        {day}
      </text>
    </svg>
  );
}

export function ClassicAssignmentsIcon({ className = "h-12 w-12" }: IconProps) {
  const uid = useId();
  const padId = `${uid}-padYellow`;
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none">
      <defs>
        <linearGradient id={padId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFF6C4" />
          <stop offset="100%" stopColor="#F2DC88" />
        </linearGradient>
      </defs>
      {/* Classic Status/Assignment yellow notepad (facebook-2011-03 Status icon) */}
      <rect x="12" y="10" width="40" height="44" rx="3" fill={`url(#${padId})`} stroke="#75633A" strokeWidth="2" />
      <rect x="12" y="10" width="40" height="8" rx="2" fill="#C9A857" stroke="#75633A" strokeWidth="1.5" />
      <line x1="19" y1="26" x2="45" y2="26" stroke="#968152" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="19" y1="34" x2="45" y2="34" stroke="#968152" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="19" y1="42" x2="36" y2="42" stroke="#968152" strokeWidth="2.2" strokeLinecap="round" />
      {/* Green checkmark badge */}
      <circle cx="46" cy="45" r="9" fill="#4E9A51" stroke="#2D6230" strokeWidth="1.8" />
      <path d="M42 45l3 3 5-6" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ClassicGradesIcon({ className = "h-12 w-12" }: IconProps) {
  const uid = useId();
  const blueId = `${uid}-grdBlue`;
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none">
      <defs>
        <linearGradient id={blueId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#89A4D4" />
          <stop offset="100%" stopColor="#5270A8" />
        </linearGradient>
      </defs>
      {/* Stacked polaroid/report card (facebook-2011-02 Photos/Profile feel) */}
      <rect x="8" y="12" width="38" height="32" rx="2" fill="#E3E8F2" stroke="#4F607D" strokeWidth="2" />
      <rect x="16" y="19" width="40" height="33" rx="2" fill="#FFFFFF" stroke="#4F607D" strokeWidth="2" />
      <rect x="21" y="24" width="30" height="23" fill={`url(#${blueId})`} />
      {/* Bar chart inside */}
      <rect x="25" y="37" width="5" height="8" fill="#FFFFFF" opacity="0.9" />
      <rect x="33" y="32" width="5" height="13" fill="#FFFFFF" opacity="0.95" />
      <rect x="41" y="27" width="5" height="18" fill="#FFE082" />
    </svg>
  );
}

export function ClassicQuickLinksIcon({ className = "h-12 w-12" }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none">
      {/* Classic Places Map + Burgundy Pin (facebook-2011-02 Places) */}
      <path d="M10 49l6-14h32l6 14H10z" fill="#DCE8D5" stroke="#596A55" strokeWidth="2" strokeLinejoin="round" />
      <path d="M18 49l4-14M44 49l-4-14M13 42h38" stroke="#FFFFFF" strokeWidth="2.5" />
      <path
        d="M32 10c-7.5 0-13 5.5-13 12.5C19 32 32 45 32 45s13-13 13-22.5C45 15.5 39.5 10 32 10z"
        fill="#A85572"
        stroke="#632E41"
        strokeWidth="2"
      />
      <circle cx="32" cy="22" r="4.5" fill="#F2DCE4" stroke="#632E41" strokeWidth="1.5" />
    </svg>
  );
}

export function ClassicMessagesIcon({ className = "h-12 w-12" }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none">
      {/* Classic Pink + White Speech Bubbles (facebook-2011-02 Messages) */}
      <path
        d="M10 26h26v18H24l-7 7v-7h-7V26z"
        fill="#C9889B"
        stroke="#6B424F"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M22 14h32v22h-7v8l-8-8H22V14z"
        fill="#FFFFFF"
        stroke="#4D6285"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <rect x="28" y="21" width="18" height="3.5" rx="1" fill="#8B9DC3" />
      <rect x="28" y="27" width="12" height="3" rx="1" fill="#CBD5E6" />
    </svg>
  );
}

export function ClassicWebPortalIcon({ className = "h-12 w-12" }: IconProps) {
  const uid = useId();
  const globeId = `${uid}-webGlobe`;
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none">
      <defs>
        <linearGradient id={globeId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9AB5E1" />
          <stop offset="100%" stopColor="#5272A8" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="22" fill={`url(#${globeId})`} stroke="#324B78" strokeWidth="2.2" />
      <ellipse cx="32" cy="32" rx="10" ry="22" stroke="#E4ECF9" strokeWidth="1.8" />
      <line x1="10" y1="32" x2="54" y2="32" stroke="#E4ECF9" strokeWidth="1.8" />
      <path d="M14 21h36M14 43h36" stroke="#E4ECF9" strokeWidth="1.5" opacity="0.8" />
    </svg>
  );
}

export function ClassicProfileIcon({ className = "h-12 w-12" }: IconProps) {
  const uid = useId();
  const profId = `${uid}-profSil`;
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none">
      <defs>
        <linearGradient id={profId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#B8C7DF" />
          <stop offset="100%" stopColor="#899FC4" />
        </linearGradient>
      </defs>
      {/* Classic Facebook Blue Silhouette (facebook-2011-02 Profile) */}
      <path
        d="M32 10c-6.5 0-11 5.5-11 12.5 0 4.5 2 8.2 4.5 10.2v3.3c-8 2.2-15.5 7-15.5 13.5 0 1.4 1.1 2.5 2.5 2.5h39c1.4 0 2.5-1.1 2.5-2.5 0-6.5-7.5-11.3-15.5-13.5v-3.3C41 30.7 43 27 43 22.5 43 15.5 38.5 10 32 10z"
        fill={`url(#${profId})`}
        stroke="#4B628A"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ClassicNotificationBubbleIcon({ className = "h-5 w-5" }: IconProps) {
  const uid = useId();
  const glossId = `${uid}-notifGloss`;
  return (
    <svg viewBox="0 0 28 28" className={className} fill="none">
      <defs>
        <linearGradient id={glossId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C8D7F0" />
          <stop offset="48%" stopColor="#8AA3CE" />
          <stop offset="52%" stopColor="#6985B8" />
          <stop offset="100%" stopColor="#4B68A0" />
        </linearGradient>
      </defs>
      <path
        d="M4 5a3 3 0 013-3h14a3 3 0 013 3v12a3 3 0 01-3 3h-7l-5 5v-5H7a3 3 0 01-3-3V5z"
        fill={`url(#${glossId})`}
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ClassicGrid9Icon({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 18 18" className={className} fill="currentColor">
      <rect x="1" y="1" width="4" height="4" rx="0.6" />
      <rect x="7" y="1" width="4" height="4" rx="0.6" />
      <rect x="13" y="1" width="4" height="4" rx="0.6" />
      <rect x="1" y="7" width="4" height="4" rx="0.6" />
      <rect x="7" y="7" width="4" height="4" rx="0.6" />
      <rect x="13" y="7" width="4" height="4" rx="0.6" />
      <rect x="1" y="13" width="4" height="4" rx="0.6" />
      <rect x="7" y="13" width="4" height="4" rx="0.6" />
      <rect x="13" y="13" width="4" height="4" rx="0.6" />
    </svg>
  );
}
