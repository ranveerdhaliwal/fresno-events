import { issue, type Story } from "./issues";
// Only reviewed records may enter the public bundle.
const published: Story[] = [];
export const stories = import.meta.env.DEV ? issue : published;
export const hasStories = stories.length > 0;
