import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsInt,
  Max,
  Min,
} from "class-validator";
import { Cuisine } from "@prisma/client";

export class UpdatePreferencesDto {
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(12)
  @IsEnum(Cuisine, { each: true })
  favoriteCuisines!: Cuisine[];

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  spicyLevel!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(4)
  preferredPriceMin!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(4)
  preferredPriceMax!: number;
}
