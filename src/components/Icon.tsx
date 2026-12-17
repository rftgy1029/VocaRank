const icons = {
  home: (
    <>
      <rect x="5" y="3" width="15" height="18" rx="3" />
      <path d="m9 12 2.5 2.5L16 10M2 7v10" />
    </>
  ),
  book: (
    <>
      <path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5Q16 3 12 6v14Z" />
    </>
  ),
  note: (
    <>
      <rect x="5" y="3" width="15" height="18" rx="2" />
      <path d="M3 8h4m-4 4h4m-4 4h4m5-8 4 4m0-4-4 4m-4 4h4" />
    </>
  ),
  sound: (
    <>
      <path d="M11 4 6 8H3v8h3l5 4zM15 9q3 3 0 6m3-9q6 6 0 12" />
    </>
  ),
  mute: (
    <>
      <path d="M11 4 6 8H3v8h3l5 4zM16 10l5 5m0-5-5 5" />
    </>
  ),
  check: (
    <>
      <path strokeWidth="3" d="m5 12 4.5 4.5L19 7" />
    </>
  ),
  close: (
    <>
      <path d="M6 6l12 12m0-12L6 18" />
    </>
  ),
  play: (
    <>
      <path fill="currentColor" strokeWidth="3" d="m6 4 13 8-13 8z" />
    </>
  ),
  mode: (
    <>
      <path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5" />
    </>
  ),
  size: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="2" />
      <rect x="14" y="3" width="7" height="7" rx="2" />
      <rect x="3" y="14" width="7" height="7" rx="2" />
      <rect x="14" y="14" width="7" height="7" rx="2" />
    </>
  ),
  shuffle: (
    <>
      <path d="M3 6h2c6 0 7 12 13 12h2M3 18h2q2 0 4-3M14 8q2-2 4-2h2" />
      <circle cx="20" cy="6" r="1.5" />
      <circle cx="20" cy="18" r="1.5" />
    </>
  ),
  repeat: (
    <>
      <path d="M3 10a9 9 0 1 1 2 8M3 4v6h6" />
    </>
  ),
  search: (
    <>
      <circle cx="10" cy="10" r="7" />
      <path d="m15 15 6 6" />
    </>
  ),
  flame: (
    <>
      <path
        fill="#ff8346"
        stroke="#29263e"
        strokeWidth="1.7"
        d="M12 2c1 6-4 6-5 10-1-1-1-3-1-4-5 6-2 14 6 14 9 0 11-10 5-16 0 3-1 4-2 4 1-3-1-7-3-8Z"
      />
      <path fill="#ffe569" stroke="none" d="M13 12c0 3-5 4-4 7s7 2 7-1q0-3-3-6Z" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12S5 5 12 5s10 7 10 7-3 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  hide: (
    <>
      <path d="M3 3l18 18M9 5.5Q17 3 22 12l-3 4M6 7Q3 9 2 12q5 9 15 6" />
      <path d="M9 10q-1 5 5 5" />
    </>
  ),
  chart: (
    <>
      <path d="M5 19v-6m7 6V5m7 14V9" strokeWidth="4" />
    </>
  ),
  pause: (
    <>
      <path d="M8 5v14M16 5v14" strokeWidth="4" />
    </>
  ),
  passkey: (
    <>
      <circle cx="8" cy="7" r="3.5" />
      <path d="M2 19v-2a6 6 0 0 1 10-4.5" />
      <circle cx="18" cy="11" r="3.25" />
      <path d="M18 14.25V22m0-5h2.5M18 20h2" />
    </>
  ),
  cloud: <path d="M7 18h11a4 4 0 0 0 .36-7.98A6.5 6.5 0 0 0 5.7 9.2 4.5 4.5 0 0 0 7 18Z" />,
  save: <path d="M4 4h13l3 3v13H4zM8 4v6h8V4M8 20v-6h8v6" />,
}

export function Icon({ name, size = 20 }: { name: keyof typeof icons; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[name]}
    </svg>
  )
}
