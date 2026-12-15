// Recipes for service businesses, and for creators and writers. Each combines several apps across
// several steps. Slugs are the ones confirmed in Composio's toolkit documentation.

import type { Recipe, RecipeCategory } from "@/lib/recipes/catalog";

const app = (name: string, slug: string) => ({ name, slug });

const GCAL = app("Google Calendar", "googlecalendar");
const CALENDLY = app("Calendly", "calendly");
const GMAIL = app("Gmail", "gmail");
const SHEETS = app("Google Sheets", "googlesheets");
const DOCS = app("Google Docs", "googledocs");
const DRIVE = app("Google Drive", "googledrive");
const NOTION = app("Notion", "notion");
const STRIPE = app("Stripe", "stripe");
const MAILCHIMP = app("Mailchimp", "mailchimp");
const INSTAGRAM = app("Instagram", "instagram");
const FACEBOOK = app("Facebook", "facebook");
const LINKEDIN = app("LinkedIn", "linkedin");
const TYPEFULLY = app("Typefully", "typefully");
const YOUTUBE = app("YouTube", "youtube");
const CANVA = app("Canva", "canva");
const ELEVENLABS = app("ElevenLabs", "elevenlabs");
const GMAPS = app("Google Maps", "google_maps");
const ONEDRIVE = app("OneDrive", "one_drive");
const SLACK = app("Slack", "slack");

export const SERVICE_CATEGORIES: RecipeCategory[] = [
  { id: "services", label: "Service businesses" },
  { id: "creators", label: "Creators & writers" },
];

export const SERVICE_RECIPES: Recipe[] = [
  {
    category: "services",
    id: "salon-rebook",
    steps: [
      "List clients whose last visit was six or more weeks ago, from the client sheet",
      "Check each one's upcoming bookings in the calendar, to skip anyone already booked",
      "Draft a friendly rebooking message with the booking link, for your approval",
      "Send approved messages and log each one in the sheet",
    ],
    summary:
      "Finds clients due for their next appointment, and sends each a booking link.",
    title: "Clients due for a rebooking",
    toolkits: [CALENDLY, GCAL, GMAIL, SHEETS],
  },
  {
    category: "services",
    id: "salon-no-show",
    steps: [
      "List tomorrow's appointments from the calendar",
      "Draft a short reminder with the time and the address for each client",
      "Send the reminders once you approve them",
      "Flag clients who missed two or more appointments, in the no-show sheet",
    ],
    summary:
      "Sends a reminder the day before each appointment, and flags repeat no-shows.",
    title: "Appointment reminders and no-shows",
    toolkits: [GCAL, GMAIL, SHEETS, CALENDLY],
  },
  {
    category: "services",
    id: "salon-payments",
    steps: [
      "Pull today's card payments from Stripe",
      "Match each payment to the appointment it paid for in the calendar",
      "List any payment with no appointment, and any appointment with no payment",
      "Post the totals and the unmatched items to your team channel",
    ],
    summary:
      "Matches each day's card payments to the appointments, and flags any that do not tie.",
    title: "Daily takings check",
    toolkits: [STRIPE, SHEETS, GCAL, SLACK],
  },
  {
    category: "services",
    id: "painter-quote",
    steps: [
      "Read the site visit notes from Google Docs",
      "Check the distance and the access on Google Maps",
      "Write the scope of work and a line-item quote in the price sheet",
      "Draft the quote email with the document attached, for your review",
    ],
    summary: "Turns a site visit's notes into a quote and a scope of work.",
    title: "Quote from site visit notes",
    toolkits: [DOCS, DRIVE, SHEETS, GMAIL, GMAPS],
  },
  {
    category: "services",
    id: "painter-job-schedule",
    steps: [
      "List the confirmed jobs for next week from the job sheet",
      "Group them by area and order them by the best route",
      "Book each crew slot on the calendar with the address",
      "Send each crew their jobs for the day in Slack",
    ],
    summary: "Plans next week's jobs by location, and books each crew slot.",
    title: "Weekly job route and crew plan",
    toolkits: [GCAL, GMAPS, SHEETS, GMAIL, SLACK],
  },
  {
    category: "services",
    id: "trade-invoice-chase",
    steps: [
      "List completed jobs with no payment recorded, from the job sheet",
      "Check each against the payments in Stripe",
      "Draft a polite reminder for each, matched to how overdue it is",
      "Send the approved reminders and note the date in the sheet",
    ],
    summary:
      "Finds the jobs that are finished but unpaid, and drafts a polite reminder for each.",
    title: "Unpaid job reminders",
    toolkits: [SHEETS, STRIPE, GMAIL, SLACK],
  },
  {
    category: "services",
    id: "trade-review-requests",
    steps: [
      "List jobs completed in the last day from the job sheet",
      "Draft a short review request with the direct review link",
      "Send the requests once you approve them",
      "Record each request in the sheet, and check for new reviews each week",
    ],
    summary:
      "After each completed job, asks the customer for a review, and records the answer.",
    title: "Review requests after jobs",
    toolkits: [SHEETS, GMAIL, FACEBOOK, GMAPS],
  },

  {
    category: "creators",
    id: "creator-content-plan",
    steps: [
      "Read last month's best-performing posts from Instagram and YouTube",
      "Pick the topics from your ideas list in Notion",
      "Lay out the month in the plan sheet, with the format and the date for each",
      "Add each post to the calendar",
    ],
    summary:
      "Plans a month of posts from your topics and what performed best last month.",
    title: "Monthly content plan",
    toolkits: [NOTION, INSTAGRAM, YOUTUBE, SHEETS, GCAL],
  },
  {
    category: "creators",
    id: "creator-script-to-posts",
    steps: [
      "Read the script from Google Docs",
      "Write a LinkedIn post, a thread and an Instagram caption from its main points",
      "Write a YouTube title, description and chapter list",
      "Save the drafts to the Posts folder in Drive, for your review before anything is scheduled",
    ],
    summary:
      "Turns a finished script into posts for each platform, in your voice.",
    title: "Script into platform posts",
    toolkits: [DOCS, LINKEDIN, TYPEFULLY, INSTAGRAM, YOUTUBE],
  },
  {
    category: "creators",
    id: "creator-brand-deals",
    steps: [
      "List the sponsorship enquiries in your inbox this week",
      "Score each against your rate card and audience fit, in the enquiry sheet",
      "Draft replies for the strongest, using your media kit",
      "Book a call for any enquiry you mark as interested",
    ],
    summary:
      "Sorts sponsorship enquiries by fit, and drafts replies for the good ones.",
    title: "Sponsorship enquiries",
    toolkits: [GMAIL, SHEETS, DOCS, GCAL],
  },
  {
    category: "creators",
    id: "creator-thumbnail-and-voice",
    steps: [
      "Read the script from Google Docs",
      "Generate the voiceover in your voice",
      "Make the thumbnail in Canva from your template, with the title",
      "Save both to the video's folder in Drive",
    ],
    summary:
      "Makes a video's voiceover and thumbnail together, from the script and your brand.",
    title: "Voiceover and thumbnail for a video",
    toolkits: [DOCS, ELEVENLABS, CANVA, DRIVE],
  },
  {
    category: "creators",
    id: "writer-newsletter",
    steps: [
      "Pick this week's published pieces from Notion",
      "Write the newsletter in Google Docs, with a short intro and the links",
      "Create the draft in Mailchimp",
      "Send a test to your inbox, and wait for your go-ahead",
    ],
    summary:
      "Builds your newsletter from the week's writing, and sends a test to you first.",
    title: "Weekly newsletter from your writing",
    toolkits: [NOTION, DOCS, MAILCHIMP, GMAIL],
  },
  {
    category: "creators",
    id: "writer-research",
    steps: [
      "Gather the notes and sources for the topic from Drive and OneDrive",
      "Pull the key facts and quotes into one document",
      "List every claim that needs a source before publishing",
      "Save the pack to the piece's folder in Notion",
    ],
    summary:
      "Gathers sources and notes for a piece, and lists the claims that need checking.",
    title: "Research pack for a piece",
    toolkits: [DRIVE, DOCS, NOTION, ONEDRIVE],
  },
  {
    category: "creators",
    id: "writer-submissions",
    steps: [
      "List each piece and the publications it was sent to",
      "Check the inbox for replies",
      "Mark each as accepted, declined or waiting, with the date",
      "Add a follow-up reminder to the calendar for anything waiting over six weeks",
    ],
    summary:
      "Keeps track of where each piece is submitted, and when to follow up.",
    title: "Submission tracker",
    toolkits: [SHEETS, GMAIL, GCAL],
  },
];
