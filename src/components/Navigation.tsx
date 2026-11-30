export type AppTab = "training" | "progress" | "guide";

const tabs: { id: AppTab; label: string; href: string }[] = [
  { id: "training", label: "Training", href: "#training" },
  { id: "progress", label: "Progress", href: "#progress" },
  { id: "guide", label: "Form guide", href: "#guide" },
];

interface NavigationProps {
  active: AppTab;
  onNavigate: (tab: AppTab) => void;
}

export function Navigation({ active, onNavigate }: NavigationProps) {
  return (
    <nav className="primary-nav" aria-label="Main navigation">
      {tabs.map((tab) => (
        <a
          key={tab.id}
          href={tab.href}
          aria-current={active === tab.id ? "page" : undefined}
          className={active === tab.id ? "nav-link is-current" : "nav-link"}
          onClick={() => onNavigate(tab.id)}
        >
          {tab.label}
        </a>
      ))}
    </nav>
  );
}
