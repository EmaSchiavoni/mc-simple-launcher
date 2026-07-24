import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Layout } from "@/components/layout/Layout";
import { LauncherPage } from "@/pages/LauncherPage";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<LauncherPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
