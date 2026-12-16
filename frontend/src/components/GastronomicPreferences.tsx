import { useEffect, useState } from "react";
import axios from "axios";
import { CUISINE, CUISINE_LABELS } from "../api/explore";
import {
  getGastronomicPreferences,
  saveGastronomicPreferences,
  type GastronomicPreferences as Preferences,
} from "../api/preferences";
import { Button } from "./Button";
import { Loader } from "./Loader";
import { useTranslation } from "react-i18next";

const DEFAULT_PREFERENCES: Preferences = {
  favoriteCuisines: [],
  spicyLevel: 2,
  preferredPriceMin: 1,
  preferredPriceMax: 4,
};

const SELECT_CLASS =
  "mt-1 w-full border border-white/10 bg-[#0f0e0d] px-3 py-2 text-sm text-[#e6e1df] outline-none focus:border-[#fabc4d]";

export function GastronomicPreferences() {
  const { t } = useTranslation();
  const [preferences, setPreferences] =
    useState<Preferences>(DEFAULT_PREFERENCES);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    getGastronomicPreferences()
      .then((data) => {
        if (active) setPreferences(data);
      })
      .catch(() => {
        if (active) setError(t("preferences.loadError"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const updatePreference = <K extends keyof Preferences>(
    key: K,
    value: Preferences[K],
  ) => {
    setPreferences((current) => ({ ...current, [key]: value }));
    setSaved(false);
    setError(null);
  };

  const toggleCuisine = (cuisine: Preferences["favoriteCuisines"][number]) => {
    const selected = preferences.favoriteCuisines.includes(cuisine);
    updatePreference(
      "favoriteCuisines",
      selected
        ? preferences.favoriteCuisines.filter((item) => item !== cuisine)
        : [...preferences.favoriteCuisines, cuisine],
    );
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const updated = await saveGastronomicPreferences(preferences);
      setPreferences(updated);
      setSaved(true);
    } catch (saveError) {
      setError(
        axios.isAxiosError(saveError)
          ? (saveError.response?.data?.message ??
              t("preferences.saveError"))
          : t("preferences.saveError"),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-labelledby="gastronomic-preferences-title"
      className="my-8 max-w-2xl border border-white/5 bg-[#1d1b1a] p-5"
    >
      <h2
        id="gastronomic-preferences-title"
        className="font-serif text-2xl text-[#f2e5d2]"
      >
        {t("preferences.title")}
      </h2>
      <p className="mt-1 text-sm text-[#a88a83]">
        {t("preferences.description")}
      </p>

      {loading ? (
        <div className="mt-4">
          <Loader label={t("preferences.loading")} />
        </div>
      ) : (
        <>
          <fieldset className="mt-5">
            <legend className="text-sm font-medium text-[#e6e1df]">
              {t("preferences.favoriteCuisines")}
            </legend>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {CUISINE.map((cuisine) => (
                <label
                  key={cuisine}
                  className="flex items-center gap-2 text-sm text-[#e6e1df]"
                >
                  <input
                    type="checkbox"
                    checked={preferences.favoriteCuisines.includes(cuisine)}
                    onChange={() => toggleCuisine(cuisine)}
                    className="accent-[#fabc4d]"
                  />
                  {t(`cuisines.${cuisine}`, { defaultValue: CUISINE_LABELS[cuisine] })}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="text-sm text-[#e6e1df]">
              {t("preferences.spiceLevel")}
              <select
                className={SELECT_CLASS}
                value={preferences.spicyLevel}
                onChange={(event) =>
                  updatePreference("spicyLevel", Number(event.target.value))
                }
              >
                {[1, 2, 3, 4, 5].map((level) => (
                  <option key={level} value={level}>
                    {level} / 5
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm text-[#e6e1df]">
              {t("preferences.minimumPrice")}
              <select
                className={SELECT_CLASS}
                value={preferences.preferredPriceMin}
                onChange={(event) =>
                  updatePreference(
                    "preferredPriceMin",
                    Number(event.target.value),
                  )
                }
              >
                {[1, 2, 3, 4].map((price) => (
                  <option key={price} value={price}>
                    {"€".repeat(price)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm text-[#e6e1df]">
              {t("preferences.maximumPrice")}
              <select
                className={SELECT_CLASS}
                value={preferences.preferredPriceMax}
                onChange={(event) =>
                  updatePreference(
                    "preferredPriceMax",
                    Number(event.target.value),
                  )
                }
              >
                {[1, 2, 3, 4].map((price) => (
                  <option key={price} value={price}>
                    {"€".repeat(price)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {preferences.preferredPriceMin > preferences.preferredPriceMax && (
            <p className="mt-3 text-sm text-red-300" role="alert">
              {t("preferences.priceRangeError")}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              onClick={() => void save()}
              disabled={
                saving ||
                preferences.preferredPriceMin > preferences.preferredPriceMax
              }
            >
              {saving ? t("profile.saving") : t("preferences.save")}
            </Button>
            {saved && (
              <span className="text-sm text-emerald-300" role="status">
                {t("preferences.saved")}
              </span>
            )}
          </div>
        </>
      )}
      {error && (
        <p className="mt-3 text-sm text-red-300" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
