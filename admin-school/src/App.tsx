import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { RequireAuth } from "./components/RequireAuth";
import { RequireRole } from "./components/RequireRole";
import { useAuth } from "./lib/auth";
import { Login } from "./pages/Login";
import { Profile } from "./pages/shared/Profile";
import { Corrections } from "./pages/shared/Corrections";
import { Dashboard } from "./pages/admin-ecole/Dashboard";
import { Students } from "./pages/admin-ecole/Students";
import { StudentDetail } from "./pages/admin-ecole/StudentDetail";
import { RegisterStudent } from "./pages/admin-ecole/RegisterStudent";
import { Payments } from "./pages/admin-ecole/Payments";
import { PaymentDetail } from "./pages/admin-ecole/PaymentDetail";
import { Classes } from "./pages/admin-ecole/Classes";
import { ClassDetail } from "./pages/admin-ecole/ClassDetail";
import { Teachers } from "./pages/admin-ecole/Teachers";
import { NewTeacher } from "./pages/admin-ecole/NewTeacher";
import { TeacherDetail } from "./pages/admin-ecole/TeacherDetail";
import { Accounting } from "./pages/admin-ecole/Accounting";
import { BulletinSettings } from "./pages/admin-ecole/BulletinSettings";
import { Bulletins } from "./pages/admin-ecole/Bulletins";
import { MyClasses } from "./pages/enseignant/MyClasses";
import { Scanner } from "./pages/enseignant/Scanner";
import { Notes } from "./pages/enseignant/Notes";

function RoleHome() {
  const { role } = useAuth();
  return <Navigate to={role === "enseignant" ? "/mes-classes" : "/tableau-de-bord"} replace />;
}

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
        <Route path="/" element={<RoleHome />} />

        {/* admin_ecole */}
        <Route path="/tableau-de-bord" element={<RequireRole role="admin_ecole"><Dashboard /></RequireRole>} />
        <Route path="/eleves" element={<RequireRole role="admin_ecole"><Students /></RequireRole>} />
        <Route path="/eleves/nouveau" element={<RequireRole role="admin_ecole"><RegisterStudent /></RequireRole>} />
        <Route path="/eleves/:studentId" element={<RequireRole role="admin_ecole"><StudentDetail /></RequireRole>} />
        <Route path="/paiements" element={<RequireRole role="admin_ecole"><Payments /></RequireRole>} />
        <Route path="/paiements/:studentId" element={<RequireRole role="admin_ecole"><PaymentDetail /></RequireRole>} />
        <Route path="/bulletins" element={<RequireRole role="admin_ecole"><Bulletins /></RequireRole>} />
        <Route path="/classes" element={<RequireRole role="admin_ecole"><Classes /></RequireRole>} />
        <Route path="/classes/:classId" element={<RequireRole role="admin_ecole"><ClassDetail /></RequireRole>} />
        <Route path="/enseignants" element={<RequireRole role="admin_ecole"><Teachers /></RequireRole>} />
        <Route path="/enseignants/nouveau" element={<RequireRole role="admin_ecole"><NewTeacher /></RequireRole>} />
        <Route path="/enseignants/:teacherId" element={<RequireRole role="admin_ecole"><TeacherDetail /></RequireRole>} />
        <Route path="/comptabilite" element={<RequireRole role="admin_ecole"><Accounting /></RequireRole>} />
        <Route path="/parametres-bulletin" element={<RequireRole role="admin_ecole"><BulletinSettings /></RequireRole>} />

        {/* enseignant */}
        <Route path="/mes-classes" element={<RequireRole role="enseignant"><MyClasses /></RequireRole>} />
        <Route path="/scanner" element={<RequireRole role="enseignant"><Scanner /></RequireRole>} />
        <Route path="/notes" element={<RequireRole role="enseignant"><Notes /></RequireRole>} />

        {/* partagé */}
        <Route path="/profil" element={<Profile />} />
        <Route
          path="/corrections"
          element={
            <RequireRole role={["admin_ecole", "enseignant"]}>
              <Corrections />
            </RequireRole>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
