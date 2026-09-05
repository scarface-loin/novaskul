import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { RequireAuth } from "./components/RequireAuth";
import { RequireRole } from "./components/RequireRole";
import { useAuth, type SchoolRole } from "./lib/auth";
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
import { NewStaff } from "./pages/admin-ecole/NewStaff";
import { TeacherDetail } from "./pages/admin-ecole/TeacherDetail";
import { Accounting } from "./pages/admin-ecole/Accounting";
import { BulletinSettings } from "./pages/admin-ecole/BulletinSettings";
import { Bulletins } from "./pages/admin-ecole/Bulletins";
import { MyClasses } from "./pages/enseignant/MyClasses";
import { Scanner } from "./pages/enseignant/Scanner";
import { Notes } from "./pages/enseignant/Notes";
import { Appel } from "./pages/surveillant/Appel";

function RoleHome() {
  const { role } = useAuth();
  if (role === "enseignant") return <Navigate to="/mes-classes" replace />;
  if (role === "surveillant_general") return <Navigate to="/appel" replace />;
  return <Navigate to="/tableau-de-bord" replace />;
}

const PEDAGOGIE: SchoolRole[] = ["admin_ecole", "censeur"];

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

        {/* admin_ecole (proviseur) + censeur - mêmes droits sauf la finance, cf. plan rôles */}
        <Route path="/tableau-de-bord" element={<RequireRole role={PEDAGOGIE}><Dashboard /></RequireRole>} />
        <Route path="/eleves" element={<RequireRole role={PEDAGOGIE}><Students /></RequireRole>} />
        <Route path="/eleves/nouveau" element={<RequireRole role={PEDAGOGIE}><RegisterStudent /></RequireRole>} />
        <Route path="/eleves/:studentId" element={<RequireRole role={PEDAGOGIE}><StudentDetail /></RequireRole>} />
        <Route path="/bulletins" element={<RequireRole role={PEDAGOGIE}><Bulletins /></RequireRole>} />
        <Route path="/classes" element={<RequireRole role={PEDAGOGIE}><Classes /></RequireRole>} />
        <Route path="/classes/:classId" element={<RequireRole role={PEDAGOGIE}><ClassDetail /></RequireRole>} />
        <Route path="/enseignants" element={<RequireRole role={PEDAGOGIE}><Teachers /></RequireRole>} />
        <Route path="/enseignants/nouveau" element={<RequireRole role={PEDAGOGIE}><NewTeacher /></RequireRole>} />
        <Route path="/enseignants/:teacherId" element={<RequireRole role={PEDAGOGIE}><TeacherDetail /></RequireRole>} />
        <Route path="/parametres-bulletin" element={<RequireRole role={PEDAGOGIE}><BulletinSettings /></RequireRole>} />

        {/* admin_ecole (proviseur) seul - finance, et nomination du personnel d'encadrement */}
        <Route path="/paiements" element={<RequireRole role="admin_ecole"><Payments /></RequireRole>} />
        <Route path="/paiements/:studentId" element={<RequireRole role="admin_ecole"><PaymentDetail /></RequireRole>} />
        <Route path="/comptabilite" element={<RequireRole role="admin_ecole"><Accounting /></RequireRole>} />
        <Route path="/personnel/nouveau" element={<RequireRole role="admin_ecole"><NewStaff /></RequireRole>} />

        {/* enseignant */}
        <Route path="/mes-classes" element={<RequireRole role="enseignant"><MyClasses /></RequireRole>} />
        <Route path="/scanner" element={<RequireRole role="enseignant"><Scanner /></RequireRole>} />
        <Route path="/notes" element={<RequireRole role="enseignant"><Notes /></RequireRole>} />

        {/* surveillant général (+ proviseur/censeur en override), ou l'enseignant titulaire de
            sa classe au primaire où le poste de SG n'existe pas - Appel.tsx affiche le bon
            écran selon le rôle et le type d'établissement. */}
        <Route
          path="/appel"
          element={
            <RequireRole role={["admin_ecole", "censeur", "surveillant_general", "enseignant"]}>
              <Appel />
            </RequireRole>
          }
        />

        {/* partagé */}
        <Route path="/profil" element={<Profile />} />
        <Route
          path="/corrections"
          element={
            <RequireRole role={["admin_ecole", "censeur", "enseignant"]}>
              <Corrections />
            </RequireRole>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
