"use client";

import { useCallback, useEffect, useState } from "react";

interface TargetingData {
  geoLocations?: {
    countries?: string[];
    cities?: Array<{ key: string; name?: string }>;
    regions?: Array<{ key: string; name?: string }>;
  };
  ageMin?: number;
  ageMax?: number;
  genders?: number[];
  interests?: Array<{ id: string; name: string }>;
  behaviors?: Array<{ id: string; name: string }>;
  customAudiences?: Array<{ id: string }>;
  publisherPlatforms?: string[];
  optimizationGoal?: string;
  billingEvent?: string;
}

interface TargetingBuilderProps {
  value: TargetingData;
  onChange: (data: TargetingData) => void;
  platform?: string;
}

const COMMON_COUNTRIES = [
  { code: "US", name: "United States" },
  { code: "GB", name: "United Kingdom" },
  { code: "CA", name: "Canada" },
  { code: "AU", name: "Australia" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "IN", name: "India" },
  { code: "BR", name: "Brazil" },
  { code: "MX", name: "Mexico" },
  { code: "JP", name: "Japan" },
  { code: "AE", name: "UAE" },
  { code: "SG", name: "Singapore" },
  { code: "NL", name: "Netherlands" },
  { code: "IT", name: "Italy" },
  { code: "ES", name: "Spain" },
];

const COMMON_INTERESTS = [
  { id: "6003139266461", name: "Fitness and wellness" },
  { id: "6003107902433", name: "Technology" },
  { id: "6002839660079", name: "Travel" },
  { id: "6003384248805", name: "Fashion" },
  { id: "6003277229371", name: "Food and drink" },
  { id: "6003020834693", name: "Sports" },
  { id: "6003249569871", name: "Business" },
  { id: "6003139406609", name: "Entertainment" },
  { id: "6003143959119", name: "Parenting" },
  { id: "6003402413983", name: "Health" },
  { id: "6003161475053", name: "Shopping" },
  { id: "6003106725249", name: "Music" },
];

const OPTIMIZATION_GOALS = [
  { value: "REACH", label: "Reach" },
  { value: "IMPRESSIONS", label: "Impressions" },
  { value: "LINK_CLICKS", label: "Link Clicks" },
  { value: "LANDING_PAGE_VIEWS", label: "Landing Page Views" },
  { value: "POST_ENGAGEMENT", label: "Post Engagement" },
  { value: "LEAD_GENERATION", label: "Lead Generation" },
  { value: "CONVERSIONS", label: "Conversions" },
  { value: "VIDEO_VIEWS", label: "Video Views" },
];

const BILLING_EVENTS = [
  { value: "IMPRESSIONS", label: "Per Impression (CPM)" },
  { value: "LINK_CLICKS", label: "Per Click (CPC)" },
  { value: "POST_ENGAGEMENT", label: "Per Engagement" },
];

export function TargetingBuilder({ value, onChange, platform = "facebook" }: TargetingBuilderProps) {
  const [activeTab, setActiveTab] = useState<"location" | "demographics" | "interests" | "delivery">("location");
  const [countrySearch, setCountrySearch] = useState("");
  const [interestSearch, setInterestSearch] = useState("");

  const updateTargeting = useCallback(
    (updates: Partial<TargetingData>) => {
      onChange({ ...value, ...updates });
    },
    [value, onChange]
  );

  const selectedCountries = value.geoLocations?.countries ?? [];
  const selectedInterests = value.interests ?? [];

  const toggleCountry = (code: string) => {
    const current = [...selectedCountries];
    const idx = current.indexOf(code);
    if (idx >= 0) {
      current.splice(idx, 1);
    } else {
      current.push(code);
    }
    updateTargeting({
      geoLocations: {
        ...value.geoLocations,
        countries: current,
      },
    });
  };

  const toggleInterest = (interest: { id: string; name: string }) => {
    const current = [...selectedInterests];
    const idx = current.findIndex((i) => i.id === interest.id);
    if (idx >= 0) {
      current.splice(idx, 1);
    } else {
      current.push(interest);
    }
    updateTargeting({ interests: current });
  };

  const filteredCountries = COMMON_COUNTRIES.filter(
    (c) =>
      c.name.toLowerCase().includes(countrySearch.toLowerCase()) ||
      c.code.toLowerCase().includes(countrySearch.toLowerCase())
  );

  const filteredInterests = COMMON_INTERESTS.filter((i) =>
    i.name.toLowerCase().includes(interestSearch.toLowerCase())
  );

  const tabs = [
    { id: "location" as const, label: "Location", icon: "🌍" },
    { id: "demographics" as const, label: "Demographics", icon: "👥" },
    { id: "interests" as const, label: "Interests", icon: "❤️" },
    { id: "delivery" as const, label: "Delivery", icon: "📊" },
  ];

  return (
    <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
      {/* Tabs */}
      <div className="flex border-b border-slate-200 bg-slate-50">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? "bg-white text-indigo-600 border-b-2 border-indigo-600 -mb-px"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span className="mr-1">{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="p-4">
        {activeTab === "location" && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Target Countries</label>
              <input
                type="text"
                value={countrySearch}
                onChange={(e) => setCountrySearch(e.target.value)}
                placeholder="Search countries..."
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm mb-3"
              />
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto">
                {filteredCountries.map((country) => (
                  <label
                    key={country.code}
                    className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-colors ${
                      selectedCountries.includes(country.code)
                        ? "border-indigo-300 bg-indigo-50"
                        : "border-slate-200 hover:border-indigo-200"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedCountries.includes(country.code)}
                      onChange={() => toggleCountry(country.code)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span className="text-sm text-slate-700">{country.name}</span>
                  </label>
                ))}
              </div>
              {selectedCountries.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1">
                  {selectedCountries.map((code) => {
                    const country = COMMON_COUNTRIES.find((c) => c.code === code);
                    return (
                      <span
                        key={code}
                        className="inline-flex items-center gap-1 px-2 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs"
                      >
                        {country?.name ?? code}
                        <button
                          type="button"
                          onClick={() => toggleCountry(code)}
                          className="hover:text-indigo-900"
                        >
                          ×
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "demographics" && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Age Range</label>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min={13}
                  max={65}
                  value={value.ageMin ?? 18}
                  onChange={(e) => updateTargeting({ ageMin: parseInt(e.target.value) || 18 })}
                  className="w-20 border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
                <span className="text-slate-500">to</span>
                <input
                  type="number"
                  min={13}
                  max={65}
                  value={value.ageMax ?? 65}
                  onChange={(e) => updateTargeting({ ageMax: parseInt(e.target.value) || 65 })}
                  className="w-20 border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
                <span className="text-xs text-slate-500">years old</span>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Gender</label>
              <div className="flex gap-2">
                {[
                  { value: 0, label: "All" },
                  { value: 1, label: "Male" },
                  { value: 2, label: "Female" },
                ].map((g) => {
                  const isAll = g.value === 0;
                  const isSelected = isAll
                    ? !value.genders?.length
                    : value.genders?.includes(g.value);
                  return (
                    <button
                      key={g.value}
                      type="button"
                      onClick={() => {
                        if (isAll) {
                          updateTargeting({ genders: undefined });
                        } else {
                          const current = value.genders ?? [];
                          const idx = current.indexOf(g.value);
                          if (idx >= 0) {
                            const newGenders = current.filter((v) => v !== g.value);
                            updateTargeting({ genders: newGenders.length ? newGenders : undefined });
                          } else {
                            updateTargeting({ genders: [...current, g.value] });
                          }
                        }
                      }}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                        isSelected
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {g.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === "interests" && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Target Interests</label>
              <input
                type="text"
                value={interestSearch}
                onChange={(e) => setInterestSearch(e.target.value)}
                placeholder="Search interests..."
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm mb-3"
              />
              <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                {filteredInterests.map((interest) => {
                  const isSelected = selectedInterests.some((i) => i.id === interest.id);
                  return (
                    <label
                      key={interest.id}
                      className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-colors ${
                        isSelected
                          ? "border-indigo-300 bg-indigo-50"
                          : "border-slate-200 hover:border-indigo-200"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleInterest(interest)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="text-sm text-slate-700">{interest.name}</span>
                    </label>
                  );
                })}
              </div>
              {selectedInterests.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1">
                  {selectedInterests.map((interest) => (
                    <span
                      key={interest.id}
                      className="inline-flex items-center gap-1 px-2 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs"
                    >
                      {interest.name}
                      <button
                        type="button"
                        onClick={() => toggleInterest(interest)}
                        className="hover:text-indigo-900"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Interest targeting helps reach people based on their activities, Pages they've liked, and related topics.
            </p>
          </div>
        )}

        {activeTab === "delivery" && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Optimization Goal</label>
              <select
                value={value.optimizationGoal ?? "REACH"}
                onChange={(e) => updateTargeting({ optimizationGoal: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
              >
                {OPTIMIZATION_GOALS.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-slate-500 mt-1">
                Meta will optimize delivery to get the most of this action for your budget.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Billing Event</label>
              <select
                value={value.billingEvent ?? "IMPRESSIONS"}
                onChange={(e) => updateTargeting({ billingEvent: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
              >
                {BILLING_EVENTS.map((b) => (
                  <option key={b.value} value={b.value}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">Placements</label>
              <div className="flex flex-wrap gap-2">
                {[
                  { value: "facebook", label: "Facebook" },
                  { value: "instagram", label: "Instagram" },
                  { value: "audience_network", label: "Audience Network" },
                  { value: "messenger", label: "Messenger" },
                ].map((p) => {
                  const platforms = value.publisherPlatforms ?? ["facebook", "instagram"];
                  const isSelected = platforms.includes(p.value);
                  return (
                    <label
                      key={p.value}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-colors ${
                        isSelected
                          ? "border-indigo-300 bg-indigo-50"
                          : "border-slate-200 hover:border-indigo-200"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {
                          const current = [...platforms];
                          const idx = current.indexOf(p.value);
                          if (idx >= 0) {
                            current.splice(idx, 1);
                          } else {
                            current.push(p.value);
                          }
                          updateTargeting({ publisherPlatforms: current.length ? current : [platform === "instagram" ? "instagram" : "facebook"] });
                        }}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="text-sm text-slate-700">{p.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Summary */}
      <div className="border-t border-slate-200 bg-slate-50 px-4 py-3">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
          <span>
            <strong>Locations:</strong>{" "}
            {selectedCountries.length > 0
              ? selectedCountries.map((c) => COMMON_COUNTRIES.find((cc) => cc.code === c)?.name ?? c).join(", ")
              : "Worldwide"}
          </span>
          <span>
            <strong>Age:</strong> {value.ageMin ?? 18} - {value.ageMax ?? 65}
          </span>
          <span>
            <strong>Gender:</strong>{" "}
            {!value.genders?.length
              ? "All"
              : value.genders.map((g) => (g === 1 ? "Male" : "Female")).join(", ")}
          </span>
          <span>
            <strong>Interests:</strong>{" "}
            {selectedInterests.length > 0 ? selectedInterests.map((i) => i.name).join(", ") : "None"}
          </span>
        </div>
      </div>
    </div>
  );
}
