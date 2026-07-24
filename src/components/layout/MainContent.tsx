import { ReactNode } from "react";

interface MainContentProps {
  children: ReactNode;
}

export function MainContent({ children }: MainContentProps) {
  return (
    <main className="ml-64 min-h-screen">
      <div className="mx-auto max-w-3xl space-y-6 px-6 py-8">
        {children}
      </div>
    </main>
  );
}
