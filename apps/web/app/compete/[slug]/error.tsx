"use client";

// The site's own error page, but inside the contest's layout: a problem that failed to load must
// not end the monitoring session, which would then log that the contestant left the contest.
export { default } from "../../error";
