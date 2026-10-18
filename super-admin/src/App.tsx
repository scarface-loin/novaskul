import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { RequireAuth } from "./components/RequireAuth";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { Schools } from "./pages/Schools";
import { NewSchool } from "./pages/NewSchool";
import { SchoolDetail } from "./pages/SchoolDetail";
import { Prospects } from "./pages/Prospects";
import { Profile } from "./pages/Profile";

export function App() {
  return (
    <Routes>
      <Route path="/connexion" element={<Login />} />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/" element={<Navigate to="/tableau-de-bord" replace />} />
        <Route path="/tableau-de-bord" element={<Dashboard />} />
        <Route path="/etablissements" element={<Schools />} />
        <Route path="/etablissements/nouveau" element={<NewSchool />} />
        <Route path="/etablissements/:schoolId" element={<SchoolDetail />} />
        <Route path="/prospects" element={<Prospects />} />
        <Route path="/profil" element={<Profile />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
