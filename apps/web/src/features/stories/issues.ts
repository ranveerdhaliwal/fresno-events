export interface Story {
  slug: string;
  section: string;
  title: string;
  intro: string;
  date: string;
  through: string;
  art: number;
  paragraphs: Array<[string, string]>;
  sources: Array<[string, string]>;
  events?: Array<[string, string]>;
  hook: string;
  shots: string;
}

export const issue: Story[] = [
  {
    slug: "new-years-eve-fresno-2026",
    section: "New Year’s Eve",
    date: "2026-12-26",
    through: "2026-12-31",
    art: 0,
    title: "From the fairgrounds to the dance floor, Fresno’s last day of 2026",
    intro:
      "The first gates open at 8 a.m. The last party on this list ends at 4 the next morning. Here’s where those 20 hours can take you.",
    paragraphs: [
      [
        "8 a.m. · A four-day celebration begins",
        "Fresno Hmong New Year opens at the fairgrounds on Thursday, Dec. 31. There’s a good reason to go early if you also have plans that night. The gates close at 5 p.m. If you’d rather sleep in, you have three more days to visit. The celebration continues through Sunday, Jan. 3, with the same hours each day.",
      ],
      [
        "What to budget",
        "The fairgrounds lists general admission at $15. Children ages 6–12, seniors 62 and older and military guests with ID pay $8. Children five and under get in free. Parking is a separate expense. The Butler Avenue lot is $15 per car and the Chance Avenue lot is $20.",
      ],
      [
        "9 p.m. · Dinner or a decade?",
        "For a sit-down start to the night, Club One Casino’s Midnight in Paris runs from 9 p.m. to 1 a.m. Dinner service ends at 11, so arriving just in time for the countdown means missing the meal. The event is for guests 21 and older, and the hosts request cocktail or formal attire.",
      ],
      [
        "Two rooms in the Tower District",
        "Strummer’s opens at 9 for a 21-and-over Decades Party. Two rooms of DJs cover the ’70s through the 2000s, with a balloon and confetti drop at midnight. Double-check the date on your ticket. The club is also advertising a separate 2016-themed night on Wednesday, Dec. 30.",
      ],
      [
        "After the countdown",
        "Club Encore on North Maroa lists a 9 p.m. start, a cash balloon drop and a 1:30 a.m. finish for its 21-and-over party. Downtown, Mezcal Lounge at 1310 Van Ness lists a 9 p.m. start and a 4 a.m. finish on Jan. 1. Before buying, check the venue’s current ticket tier, age policy and last admission time.",
      ],
    ],
    events: [
      ["Hmong New Year", "hmong-new-year-2026-12-31-0800"],
      [
        "Strummer’s Decades Party",
        "nye-2027-decades-party-70s-vs-80s-vs-90s-vs-2000s-bangers-2026-12-31-2100",
      ],
    ],
    sources: [
      [
        "Fresno Fairgrounds",
        "https://www.fresnofair.com/events/2026/hmong-new-year",
      ],
      [
        "Club One",
        "https://www.clubonecasino.com/calendar-event/2027-new-years-eve-in-fresno/",
      ],
      [
        "Strummer’s",
        "https://www.strummersclub.com/shows/2026/12/31/nye-2027-decades-party-70s-vs-80s-vs-90s-vs-2000s-bangers",
      ],
      [
        "Dec. 30 show",
        "https://www.strummersclub.com/shows/2026/12/30/2016-night-nye-eve-party",
      ],
      ["Club Encore", "https://www.clubencorefresno.com/"],
      ["Mezcal Lounge", "https://www.mezcalloungefresno.com/events/nye-2027"],
    ],
    hook: "How early does Fresno start celebrating on Dec. 31? Try eight in the morning.",
    shots:
      "Start on a clock at 8 a.m. Cut to a map of the fairgrounds, Tower and downtown. Roll the date forward at midnight. Use illustrated time cards instead of implying the event already happened.",
  },
  {
    slug: "who-paints-fresno-murals",
    section: "Downtown",
    date: "2026-12-26",
    through: "2027-01-11",
    art: 1,
    title: "Who gets to paint a wall in Fresno?",
    intro:
      "Before the first brush touches a storefront, somebody has to find the wall, get permission and figure out who’s paying. A Fulton Street lunch takes those questions seriously.",
    paragraphs: [
      [
        "Start with the wall",
        "Imagine putting a mural on the side of a shop you rent. You might know exactly what you want it to look like. You might even know the artist. But whose approval do you need? And what does the artist need to know before they can give you a price?",
      ],
      [
        "Two sides of a mural",
        "On Monday, Jan. 11, Fresno muralist Robert Amador and the Fresno Arts Council’s Lauren Nikkel will talk through how a project gets started. Their subjects include finding a location, arranging funding, getting permission and choosing an artist.",
      ],
      [
        "Bring a question to lunch",
        "If you have a building in mind, take a photo of the wall and note who owns it. If you’re an artist, think about what you’d want included in the first message from a prospective client. Those are two very different ways into the same conversation.",
      ],
      [
        "Where to go",
        "The session runs from 11:30 a.m. to 1 p.m. at Ppl HQ, 1612 Fulton St., Suite 130. My Guy Market is supplying lunch. Ppl requires an RSVP, and space is limited.",
      ],
    ],
    sources: [
      [
        "Fresno Arts Council",
        "https://www.fresnoartscouncil.org/arts-calendar/lunch-with-ppl-paint-where-it-aint-how-to-make-a-mural-happen",
      ],
      [
        "Check RSVP availability",
        "https://posh.vip/e/lunch-wppl-paint-where-it-aint-how-to-make-a-mural-happen?c=6b22db397f2615b2625f4cf7",
      ],
    ],
    hook: "Say you want a mural on the side of your shop. Who gets the first call?",
    shots:
      "Open on a blank wall. Show a hand sketching a mural idea. Add the Jan. 11 RSVP details. Get artist permission before featuring an existing mural.",
  },
  {
    slug: "big-fresno-card-show-2027",
    section: "Collecting",
    date: "2026-12-26",
    through: "2027-01-16",
    art: 2,
    title: "Fresno’s card collectors get five shows and one extra day",
    intro:
      "The Big Fresno Card Show’s 2027 dates are out. June is the one to circle if you want another day to think about a trade.",
    paragraphs: [
      [
        "First stop, the fairgrounds",
        "On Saturday, Jan. 16, the Big Fresno Card Show returns to the Commerce Building at the Fresno Fairgrounds. Sports cards and Pokémon cards share the billing, and visitors can bring their own collections to sell or trade.",
      ],
      [
        "Five stops, six dates",
        "The next date after January is March 20. Then comes the only two-day stop on the schedule, June 19 and 20. The remaining shows are Aug. 21 and Nov. 13. All five stops fall on weekends.",
      ],
      [
        "Which ticket do you need?",
        "The organizer lists $5 general admission and free parking. There’s also a separate fast-pass link. A price you may see farther down the page is for reserving an eight-foot vendor table. That’s a different purchase from getting in the door.",
      ],
      [
        "Before you pack the binder",
        "If you’re going with a 12-year-old, check with the organizer first. Two sections of the show page disagree about whether that age qualifies for free entry. We’re also waiting on clear public door times, so check the January listing before you drive over.",
      ],
    ],
    sources: [
      [
        "Show schedule and admission",
        "https://www.thebigfresnocardshowllc.com/",
      ],
    ],
    hook: "How do five Fresno card shows give you six days to trade?",
    shots:
      "Use a binder opening, an overhead calendar and a two-day June highlight. Show only original or cleared card art.",
  },
  {
    slug: "fresno-jazz-brunch-jam",
    section: "Live music",
    date: "2026-12-26",
    through: "2027-01-09",
    art: 3,
    title: "Two ways into Fresno jazz, with or without an instrument",
    intro:
      "A Sunday morning set on McKinley and a Saturday jam on Bedford make room for two kinds of jazz fans.",
    paragraphs: [
      [
        "For the listener",
        "The Fresno Arts Council lists Joe Lenigan and company at Chez Maryse on Sunday, Dec. 27. The set runs from 10 a.m. to 1 p.m. at 4945 E. McKinley Ave. Expect standards from the Great American Songbook. Check the restaurant’s holiday hours before you head out.",
      ],
      [
        "For the player",
        "On Saturday, Jan. 9, Mike Saviez and Trio Expression host a jam at Tap & Cellar, 317 W. Bedford Ave. The session runs from 1 to 4 p.m. The organizers welcome musicians at different experience levels, including students, and listeners are welcome too.",
      ],
      [
        "What to bring",
        "Admission to the jam is free. The hosts invite players to bring their instruments and tunes. If this is your first session, it’s worth having one song in mind and asking the host how to join the rotation.",
      ],
    ],
    sources: [
      [
        "Chez Maryse set",
        "https://www.fresnoartscouncil.org/arts-calendar/live-jazz-chez-maryse-f5jej-mnt48-3l4hm-xggmh-ngpg5-58phj",
      ],
      [
        "Tap & Cellar jam",
        "https://www.fresnoartscouncil.org/arts-calendar/jazz-jam-1-26e3x-x9xby-6yybt-5fem2-x54l5-zn4sg-t98tk",
      ],
    ],
    hook: "You can sit down to jazz in Fresno, or sit in with the band.",
    shots:
      "Show coffee, then a saxophone case opening. Label each date and venue. Use original narration and cleared footage only.",
  },
];
