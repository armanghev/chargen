export function ManuscriptOrnament({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <path
        d="M100 20c-22 0-40 18-40 40v20c0 8-6 14-14 14H36c-8 0-14 6-14 14v52c0 8 6 14 14 14h128c8 0 14-6 14-14v-52c0-8-6-14-14-14h-10c-8 0-14-6-14-14V60c0-22-18-40-40-40z"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeOpacity="0.35"
      />
      <path
        d="M100 44c-12 0-22 10-22 22v18c0 5-4 9-9 9H58c-5 0-9 4-9 9v40c0 5 4 9 9 9h84c5 0 9-4 9-9v-40c0-5-4-9-9-9h-11c-5 0-9-4-9-9V66c0-12-10-22-22-22z"
        stroke="currentColor"
        strokeWidth="1"
        strokeOpacity="0.2"
      />
      <circle cx="100" cy="118" r="4" fill="currentColor" fillOpacity="0.25" />
      <path
        d="M70 154h60M85 164h30"
        stroke="currentColor"
        strokeWidth="1"
        strokeOpacity="0.3"
        strokeLinecap="round"
      />
    </svg>
  )
}
