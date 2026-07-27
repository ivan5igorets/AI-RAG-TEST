import { tool } from "ai";
import { z } from "zod";
import { CalendarService } from "./calendar.service";

export function createCalendarTools(calendarService: CalendarService) {
  const createCalendarEvent = tool({
    description: "Create a new event on the user's Google Calendar.",
    inputSchema: z.object({
      summary: z.string().describe("Event title"),
      description: z.string().optional().describe("Event description"),
      startDateTime: z
        .string()
        .describe("Event start time in ISO 8601 format, e.g. 2026-08-01T10:00:00+03:00"),
      endDateTime: z.string().describe("Event end time in ISO 8601 format"),
      timeZone: z.string().optional().describe("IANA timezone, e.g. Europe/Moscow"),
    }),
    execute: (input) => calendarService.createEvent(input),
  });

  const getCalendarEvents = tool({
    description: "List upcoming events from the user's Google Calendar.",
    inputSchema: z.object({
      timeMin: z.string().optional().describe("ISO 8601 start of range, defaults to now"),
      timeMax: z.string().optional().describe("ISO 8601 end of range"),
      maxResults: z.number().int().min(1).max(50).optional(),
    }),
    execute: (input) => calendarService.listEvents(input),
  });

  const deleteCalendarEvent = tool({
    description: "Delete an event from the user's Google Calendar by its event ID.",
    inputSchema: z.object({
      eventId: z.string().describe("The Google Calendar event ID to delete"),
    }),
    execute: async ({ eventId }) => {
      await calendarService.deleteEvent(eventId);
      return { deleted: true, eventId };
    },
  });

  return { createCalendarEvent, getCalendarEvents, deleteCalendarEvent };
}
