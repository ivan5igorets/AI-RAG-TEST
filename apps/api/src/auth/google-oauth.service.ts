import { Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { eq } from "drizzle-orm";
import { Auth, google } from "googleapis";
import { DRIZZLE } from "../database/drizzle.module";
import type { DrizzleDatabase } from "../database/drizzle.module";
import { users } from "../database/schema";
import { decryptToken, encryptToken } from "./token-crypto.util";

const CALENDAR_SCOPES = [
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/userinfo.email",
];

@Injectable()
export class GoogleOAuthService {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDatabase,
    private readonly configService: ConfigService,
  ) {}

  private createOAuthClient(): Auth.OAuth2Client {
    return new google.auth.OAuth2(
      this.configService.getOrThrow<string>("GOOGLE_OAUTH_CLIENT_ID"),
      this.configService.getOrThrow<string>("GOOGLE_OAUTH_CLIENT_SECRET"),
      this.configService.getOrThrow<string>("GOOGLE_OAUTH_REDIRECT_URI"),
    );
  }

  getAuthUrl(): string {
    return this.createOAuthClient().generateAuthUrl({
      access_type: "offline",
      prompt: "consent",
      scope: CALENDAR_SCOPES,
    });
  }

  async handleCallback(code: string): Promise<{ email: string }> {
    const client = this.createOAuthClient();
    const { tokens } = await client.getToken(code);
    client.setCredentials(tokens);

    const oauth2 = google.oauth2({ auth: client, version: "v2" });
    const { data } = await oauth2.userinfo.get();
    const email = data.email;
    if (!email) throw new Error("Google account has no associated email");

    const encryptionKey = this.configService.getOrThrow<string>("TOKEN_ENCRYPTION_KEY");
    const tokenExpiry = tokens.expiry_date ? new Date(tokens.expiry_date) : null;

    const [existing] = await this.db.select().from(users).where(eq(users.email, email));

    const values = {
      googleAccessToken: tokens.access_token ? encryptToken(tokens.access_token, encryptionKey) : undefined,
      googleRefreshToken: tokens.refresh_token
        ? encryptToken(tokens.refresh_token, encryptionKey)
        : existing?.googleRefreshToken,
      googleTokenExpiry: tokenExpiry,
    };

    if (existing) {
      await this.db.update(users).set(values).where(eq(users.id, existing.id));
    } else {
      await this.db.insert(users).values({ email, ...values });
    }

    return { email };
  }

  /**
   * This is a single-user personal assistant: there is exactly one connected
   * Google account, so we don't thread a userId through every call site.
   */
  async getAuthorizedClient(): Promise<Auth.OAuth2Client> {
    const [user] = await this.db.select().from(users).limit(1);
    if (!user?.googleRefreshToken) {
      throw new UnauthorizedException(
        "No connected Google account found. Visit /auth/google to connect Calendar.",
      );
    }

    const encryptionKey = this.configService.getOrThrow<string>("TOKEN_ENCRYPTION_KEY");
    const client = this.createOAuthClient();
    client.setCredentials({
      refresh_token: decryptToken(user.googleRefreshToken, encryptionKey),
      access_token: user.googleAccessToken ? decryptToken(user.googleAccessToken, encryptionKey) : undefined,
      expiry_date: user.googleTokenExpiry?.getTime(),
    });

    client.on("tokens", (refreshed) => {
      void this.persistRefreshedTokens(user.id, refreshed);
    });

    return client;
  }

  private async persistRefreshedTokens(userId: string, tokens: Auth.Credentials): Promise<void> {
    const encryptionKey = this.configService.getOrThrow<string>("TOKEN_ENCRYPTION_KEY");
    const updates: Partial<typeof users.$inferInsert> = {};
    if (tokens.access_token) updates.googleAccessToken = encryptToken(tokens.access_token, encryptionKey);
    if (tokens.refresh_token) updates.googleRefreshToken = encryptToken(tokens.refresh_token, encryptionKey);
    if (tokens.expiry_date) updates.googleTokenExpiry = new Date(tokens.expiry_date);
    if (Object.keys(updates).length === 0) return;
    await this.db.update(users).set(updates).where(eq(users.id, userId));
  }
}
