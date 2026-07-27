import { Controller, Get, Query, Res } from "@nestjs/common";
import type { Response } from "express";
import { GoogleOAuthService } from "./google-oauth.service";

@Controller("auth/google")
export class AuthController {
  constructor(private readonly googleOAuthService: GoogleOAuthService) {}

  @Get()
  redirectToGoogle(@Res() res: Response) {
    res.redirect(this.googleOAuthService.getAuthUrl());
  }

  @Get("callback")
  async handleCallback(@Query("code") code: string, @Res() res: Response) {
    const { email } = await this.googleOAuthService.handleCallback(code);
    res.send(`Google Calendar connected for ${email}. You can close this tab.`);
  }
}
