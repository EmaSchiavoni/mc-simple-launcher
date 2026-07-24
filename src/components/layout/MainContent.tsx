import { ReactNode } from "react";

interface MainContentProps {
  children: ReactNode;
  collapsed?: boolean;
}

export function MainContent({ children, collapsed }: MainContentProps) {
  return (
    <main className={`min-h-screen transition-all duration-300 ${collapsed ? 'ml-16' : 'ml-64'}`}>
      <div className="mx-auto px-6 py-8 pb-24">
        {children}
      </div>
    </main>
  );
}