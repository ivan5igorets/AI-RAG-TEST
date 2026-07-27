import { Injectable } from "@nestjs/common";
import { calendar_v3, google } from "googleapis";
import { GoogleOAuthService } from "../auth/google-oauth.service";

export interface CreateEventInput {
  summary: string;
  description?: string;
  startDateTime: string;
  endDateTime: string;
  timeZone?: string;
}

export interface ListEventsInput {
  timeMin?: string;
  timeMax?: string;
  maxResults?: number;
}

export interface CalendarEvent {
  id: string;
  summary: string;
  description?: string;
  start: string;
  end: string;
  htmlLink?: string;
}

@Injectable()
export class CalendarService {
  constructor(private readonly googleOAuthService: GoogleOAuthService) {}

  private async getCalendarClient(): Promise<calendar_v3.Calendar> {
    const auth = await this.googleOAuthService.getAuthorizedClient();
    return google.calendar({ version: "v3", auth });
  }

  async createEvent(input: CreateEventInput): Promise<CalendarEvent> {
    const calendar = await this.getCalendarClient();
    const { data } = await calendar.events.insert({
      calendarId: "primary",
      requestBody: {
        summary: input.summary,
        description: input.description,
        start: { dateTime: input.startDateTime, timeZone: input.timeZone },
        end: { dateTime: input.endDateTime, timeZone: input.timeZone },
      },
    });
    return this.toCalendarEvent(data);
  }

  async listEvents(input: ListEventsInput): Promise<CalendarEvent[]> {
    const calendar = await this.getCalendarClient();
    const { data } = await calendar.events.list({
      calendarId: "primary",
      timeMin: input.timeMin ?? new Date().toISOString(),
      timeMax: input.timeMax,
      maxResults: input.maxResults ?? 10,
      singleEvents: true,
      orderBy: "startTime",
    });
    return (data.items ?? []).map((event) => this.toCalendarEvent(event));
  }

  async deleteEvent(eventId: string): Promise<void> {
    const calendar = await this.getCalendarClient();
    await calendar.events.delete({ calendarId: "primary", eventId });
  }

  private toCalendarEvent(event: calendar_v3.Schema$Event): CalendarEvent {
    return {
      id: event.id ?? "",
      summary: event.summary ?? "(no title)",
      description: event.description ?? undefined,
      start: event.start?.dateTime ?? event.start?.date ?? "",
      end: event.end?.dateTime ?? event.end?.date ?? "",
      htmlLink: event.htmlLink ?? undefined,
    };
  }
}
