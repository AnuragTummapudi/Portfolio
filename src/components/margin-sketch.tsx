import type { featured } from "@/data/portfolio";

// Small pen drawings tucked into the outer margins of the product screenshots.
const sketches = {
  localflow: (
    <>
      <path d="M8 51q8-1 11-13l4-10 2 27 7-43 1 51 8-42 1 37q5-30 7-27l1 16q5-15 7-10t8 3" />
      <path d="M7 61q6-4 10-3m-6 10 7-5M48 9l-2 7m12-4-6 6m15 1-12 4" />
    </>
  ),
  ipl: (
    <>
      <path
        d="M11 55Q9 31 33 25q24-4 24 19-1 21-22 23-20 1-24-12Z"
        fill="#fce3db"
      />
      <path d="M12 44q26 2 32 21M14 39q23-2 35 22M15 54q2 7 12 9" />
      <path d="M16 35q27-1 36 21M12 48q18 1 28 18" strokeDasharray="1 4" />
      <path d="M46 22 69 6M57 26l18-11M61 31l11-5" />
    </>
  ),
  nmms: (
    <>
      <path d="m9 62 6-17L54 6q7-3 14 10L29 56 9 62Z" fill="#ffefbf" />
      <path d="m15 45 8 4 6 7M23 49 55 17m-7-5q9 1 14 11M44 16q9 2 14 11M10 61l8-3-5-5Z" />
      <path d="M7 69q23-9 49-10-18 4-22 9l31-6M16 15v12m-6-6h12m4-13 2 4" />
    </>
  ),
  ari: (
    <>
      <path
        d="M11 28Q14 9 39 10q24 1 22 19-3 22-38 18L9 54l7-13q-6-5-5-13Z"
        fill="#e2eee4"
      />
      <path d="M24 28v4m6-11v15m6-20v22m6-15v13m6-11v6M64 29q10 3 9 14-1 7-7 10l4 12-13-7q-18 5-25-6" />
    </>
  ),
};

export function MarginSketch({ id }: { id: (typeof featured)[number]["id"] }) {
  return (
    <svg
      className="sketch"
      aria-hidden="true"
      width="80"
      height="80"
      viewBox="0 0 80 80"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {sketches[id]}
    </svg>
  );
}
