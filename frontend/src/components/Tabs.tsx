interface Tab { id: string; label: string; }

export function Tabs({ tabs, activeTab, onChange }: { tabs: Tab[]; activeTab: string; onChange: (tab: string) => void }) {
  return (
    <div
      className="flex flex-wrap gap-x-4 gap-y-2 border-b border-border sm:gap-x-6"
      role="tablist"
      aria-label="Profile sections"
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={activeTab === tab.id}
          onClick={() => onChange(tab.id)}
          className={`shrink-0 border-b-2 px-1 pb-3 text-sm font-semibold transition-colors ${
            activeTab === tab.id
              ? "border-primary text-text"
              : "border-transparent text-muted hover:text-text"
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
