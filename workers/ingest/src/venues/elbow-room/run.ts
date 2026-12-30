import type { IngestEnv } from "@/env";
import { runApiVenue } from "@/venues/_shared/api-venue.run";
import { calendarReader, parseElbow } from "@/venues/_shared/organizer-calendar.utils";
import type { VenueConfig, VenueRunContext } from "@/venues/venue.types";
import configJson from "./venue.config.json";

export const config = configJson as VenueConfig;
export const scrape = calendarReader(config, parseElbow);
export const run = (env: IngestEnv, ctx: VenueRunContext) => runApiVenue(env, config, ctx, scrape);
