import "reflect-metadata";
import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { UpdatePreferencesDto } from "./update-preferences.dto.js";

describe("UpdatePreferencesDto", () => {
  it("accepts valid cuisines and transforms numeric strings", async () => {
    const dto = plainToInstance(UpdatePreferencesDto, {
      favoriteCuisines: ["ITALIAN", "JAPANESE"],
      spicyLevel: "3",
      preferredPriceMin: "2",
      preferredPriceMax: "4",
    });

    expect(await validate(dto)).toHaveLength(0);
    expect(dto.spicyLevel).toBe(3);
    expect(dto.preferredPriceMin).toBe(2);
    expect(dto.preferredPriceMax).toBe(4);
  });

  it("rejects unknown or duplicate cuisines and out-of-range values", async () => {
    const dto = plainToInstance(UpdatePreferencesDto, {
      favoriteCuisines: ["ITALIAN", "ITALIAN", "PIZZA"],
      spicyLevel: "6",
      preferredPriceMin: "0",
      preferredPriceMax: "5",
    });

    const invalidProperties = (await validate(dto)).map(
      (error) => error.property,
    );

    expect(invalidProperties).toEqual(
      expect.arrayContaining([
        "favoriteCuisines",
        "spicyLevel",
        "preferredPriceMin",
        "preferredPriceMax",
      ]),
    );
  });
});
