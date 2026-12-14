import { Body, Controller, Get, Patch, Req, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { UpdatePreferencesDto } from "./dto/update-preferences.dto.js";
import { PreferencesService } from "./preferences.service.js";

interface AuthenticatedRequest {
  user: { id: string };
}

@Controller("api/preferences")
@UseGuards(JwtAuthGuard)
export class PreferencesController {
  constructor(private readonly preferencesService: PreferencesService) {}

  @Get("me")
  getMyPreferences(@Req() req: AuthenticatedRequest) {
    return this.preferencesService.getPreferences(req.user.id);
  }

  @Patch("me")
  updateMyPreferences(
    @Req() req: AuthenticatedRequest,
    @Body() preferences: UpdatePreferencesDto,
  ) {
    return this.preferencesService.updatePreferences(req.user.id, preferences);
  }
}
