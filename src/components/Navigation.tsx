export type AppTab = "training" | "progress" | "guide";

const tabs: { id: AppTab; label: string; href: string }[] = [
  { id: "training", label: "Workout", href: "#training" },
  { id: "guide", label: "Learn", href: "#guide" },
  { id: "progress", label: "Progress", href: "#progress" },
];

function TabIcon({ tab }: { tab: AppTab }) {
  if (tab === "training") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10" />
      </svg>
    );
  }
  if (tab === "guide") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d="M3 5.5h6.2A2.8 2.8 0 0 1 12 8.3v11a2.8 2.8 0 0 0-2.8-2.8H3zM21 5.5h-6.2A2.8 2.8 0 0 0 12 8.3v11a2.8 2.8 0 0 1 2.8-2.8H21z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M5 19v-5M12 19V9M19 19V4" />
    </svg>
  );
}

interface NavigationProps {
  active: AppTab;
  onNavigate: (tab: AppTab) => void;
  placement?: "header" | "bottom";
}

export function Navigation({ active, onNavigate, placement = "header" }: NavigationProps) {
  return (
    <nav className={`primary-nav${placement === "bottom" ? " primary-nav-bottom" : ""}`} aria-label="Main navigation">
      {tabs.map((tab) => (
        <a
          key={tab.id}
          href={tab.href}
          aria-current={active === tab.id ? "page" : undefined}
          className={active === tab.id ? "nav-link is-current" : "nav-link"}
          onClick={(event) => {
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            onNavigate(tab.id);
          }}
        >
          {placement === "bottom" && <span className="nav-link-icon"><TabIcon tab={tab.id} /></span>}
          <span className="nav-link-label">{tab.label}</span>
        </a>
      ))}
    </nav>
  );
}
