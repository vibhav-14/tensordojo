/**
 * Every section of the site, most used first. The header shows the `inHeader` ones as links from
 * the md width and keeps the rest in its menu; on a phone the menu holds them all.
 */
export const SECTIONS: readonly { href: string; label: string; inHeader?: true }[] = [
  { href: "/problems", label: "Problems", inHeader: true },
  { href: "/learn", label: "Learn", inHeader: true },
  { href: "/labs", label: "Labs", inHeader: true },
  { href: "/compete", label: "Compete", inHeader: true },
  { href: "/roadmaps", label: "Roadmaps" },
  { href: "/study-plans", label: "Study plans" },
  { href: "/topics/map", label: "Topic map" },
  { href: "/library", label: "Library" },
  { href: "/sims", label: "Simulations" },
  { href: "/problem-list", label: "Topics" },
  { href: "/leaderboard", label: "Leaderboard" },
];
