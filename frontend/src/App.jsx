import { Link, Route, Routes, useLocation } from "react-router";
import { useTitle } from "./lib/hooks.js";
import { MySquadsPage } from "./pages/MySquadsPage.jsx";
import { HomePage, SquadPage } from "./pages/SquadPage.jsx";

function NotFound() {
  useTitle("Sayfa yok");
  return (
    <div className="page-state">
      <p>Top auta çıktı: böyle bir sayfa yok.</p>
      <Link className="button primary" to="/">
        Sahaya dön
      </Link>
    </div>
  );
}

export function App() {
  const { pathname } = useLocation();
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/yeni" element={<SquadPage key="new" />} />
      <Route path="/k/:squadId" element={<SquadPage key={pathname} />} />
      <Route path="/kadrolarim" element={<MySquadsPage />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
