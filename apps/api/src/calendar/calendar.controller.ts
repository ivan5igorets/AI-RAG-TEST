import { Body, Controller, Delete, Get, Param, Post, Query } from "@nestjs/common";
import { CalendarService } from "./calendar.service";
import { CreateEventDto } from "./dto/create-event.dto";
import { ListEventsDto } from "./dto/list-events.dto";

@Controller("calendar")
export class CalendarController {
  constructor(private readonly calendarService: CalendarService) {}

  @Post("events")
  createEvent(@Body() dto: CreateEventDto) {
    return this.calendarService.createEvent(dto);
  }

  @Get("events")
  listEvents(@Query() query: ListEventsDto) {
    return this.calendarService.listEvents(query);
  }

  @Delete("events/:eventId")
  async deleteEvent(@Param("eventId") eventId: string) {
    await this.calendarService.deleteEvent(eventId);
    return { deleted: true, eventId };
  }
}
