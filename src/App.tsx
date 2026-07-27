import { TooltipProvider } from "@/components/ui/tooltip";
import { LauncherPage } from "@/pages/LauncherPage";

function App() {
  return (
    <TooltipProvider>
      <LauncherPage />
    </TooltipProvider>
  );
}

export default App;
