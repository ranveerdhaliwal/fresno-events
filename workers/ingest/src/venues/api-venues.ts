/** Venue keys with strategy=api (direct lane). */
export const API_VENUE_KEYS = [
  "summer-fox",
  "elbow-room",
  "good-company-players",
  "fresno-library",
  "lgbtq-fresno",
  "ccparent-snow-day",
  "fresno-state-arts",
  "fresno-philharmonic",
  "visit-fresno-county",
  "downtown-fresno",
  "milb-grizzlies",
  "save-mart",
  "big-fresno-fair",
  "gobulldogs"
] as const;

export type ApiVenueKey = (typeof API_VENUE_KEYS)[number];
