import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { RequireAuth } from "./components/RequireAuth";
import { RequireRole } from "./components/RequireRole";
import { useAuth, type SchoolRole } from "./lib/auth";
import { homeForRole } from "./lib/espaces";
import { Login } from "./pages/Login";

// Pages chargées à la demande : chaque espace ne télécharge que son propre code (vision Novaskul).
const Profile = lazy(() => import("./pages/shared/Profile").then((m) => ({ default: m.Profile })));
const Corrections = lazy(() => import("./pages/shared/Corrections").then((m) => ({ default: m.Corrections })));
const Dashboard = lazy(() => import("./pages/admin-ecole/Dashboard").then((m) => ({ default: m.Dashboard })));
const Students = lazy(() => import("./pages/admin-ecole/Students").then((m) => ({ default: m.Students })));
const StudentDetail = lazy(() => import("./pages/admin-ecole/StudentDetail").then((m) => ({ default: m.StudentDetail })));
const ImportStudents = lazy(() => import("./pages/admin-ecole/ImportStudents").then((m) => ({ default: m.ImportStudents })));
const RegisterStudent = lazy(() => import("./pages/admin-ecole/RegisterStudent").then((m) => ({ default: m.RegisterStudent })));
const Payments = lazy(() => import("./pages/admin-ecole/Payments").then((m) => ({ default: m.Payments })));
const PaymentDetail = lazy(() => import("./pages/admin-ecole/PaymentDetail").then((m) => ({ default: m.PaymentDetail })));
const BatchClasses = lazy(() => import("./pages/admin-ecole/BatchClasses").then((m) => ({ default: m.BatchClasses })));
const Classes = lazy(() => import("./pages/admin-ecole/Classes").then((m) => ({ default: m.Classes })));
const ClassDetail = lazy(() => import("./pages/admin-ecole/ClassDetail").then((m) => ({ default: m.ClassDetail })));
const Teachers = lazy(() => import("./pages/admin-ecole/Teachers").then((m) => ({ default: m.Teachers })));
const NewTeacher = lazy(() => import("./pages/admin-ecole/NewTeacher").then((m) => ({ default: m.NewTeacher })));
const NewStaff = lazy(() => import("./pages/admin-ecole/NewStaff").then((m) => ({ default: m.NewStaff })));
const TeacherDetail = lazy(() => import("./pages/admin-ecole/TeacherDetail").then((m) => ({ default: m.TeacherDetail })));
const Accounting = lazy(() => import("./pages/admin-ecole/Accounting").then((m) => ({ default: m.Accounting })));
const BulletinSettings = lazy(() => import("./pages/admin-ecole/BulletinSettings").then((m) => ({ default: m.BulletinSettings })));
const Bulletins = lazy(() => import("./pages/admin-ecole/Bulletins").then((m) => ({ default: m.Bulletins })));
const MyClasses = lazy(() => import("./pages/enseignant/MyClasses").then((m) => ({ default: m.MyClasses })));
const Scanner = lazy(() => import("./pages/enseignant/Scanner").then((m) => ({ default: m.Scanner })));
const Notes = lazy(() => import("./pages/enseignant/Notes").then((m) => ({ default: m.Notes })));
const Absences = lazy(() => import("./pages/shared/Absences").then((m) => ({ default: m.Absences })));
const Appel = lazy(() => import("./pages/surveillant/Appel").then((m) => ({ default: m.Appel })));
const Signup = lazy(() => import("./pages/Signup").then((m) => ({ default: m.Signup })));
const Espaces = lazy(() => import("./pages/Espaces").then((m) => ({ default: m.Espaces })));

function RoleHome() {
  const { role } = useAuth();
  return <Navigate to={homeForRole(role)} replace />;
}

// Direction : proviseur (admin_ecole) et censeur, mêmes droits sauf la finance.
const DIRECTION: SchoolRole[] = ["admin_ecole", "censeur"];
// Saisie des notes et préparation des bulletins : direction + secrétaire pédagogique.
const NOTES: SchoolRole[] = ["admin_ecole", "censeur", "secretaire", "enseignant", "surveillant_general"];

export function App() {
  return (
    <Routes>
      <Route path="/connexion" element={<Login />} />
      <Route
        path="/inscription"
        element={
          <Suspense fallback={null}>
            <Signup />
          </Suspense>
        }
      />
      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route path="/" element={<RoleHome />} />
        <Route
          path="/espaces"
          element={<RequireRole role={["admin_ecole", "censeur", "surveillant_general"]}><Espaces /></RequireRole>}
        />

        {/* admin_ecole (proviseur) + censeur - mêmes droits sauf la finance, cf. plan rôles */}
        <Route path="/tableau-de-bord" element={<RequireRole role={DIRECTION}><Dashboard /></RequireRole>} />
        <Route path="/eleves" element={<RequireRole role={DIRECTION}><Students /></RequireRole>} />
        <Route path="/eleves/nouveau" element={<RequireRole role={DIRECTION}><RegisterStudent /></RequireRole>} />
        <Route path="/eleves/importer" element={<RequireRole role={DIRECTION}><ImportStudents /></RequireRole>} />
        <Route path="/eleves/:studentId" element={<RequireRole role={DIRECTION}><StudentDetail /></RequireRole>} />
        <Route path="/bulletins" element={<RequireRole role={[...DIRECTION, "secretaire"]}><Bulletins /></RequireRole>} />
        <Route path="/classes" element={<RequireRole role={DIRECTION}><Classes /></RequireRole>} />
        <Route path="/classes/nouvelles" element={<RequireRole role={DIRECTION}><BatchClasses /></RequireRole>} />
        <Route path="/classes/:classId" element={<RequireRole role={DIRECTION}><ClassDetail /></RequireRole>} />
        <Route path="/enseignants" element={<RequireRole role={DIRECTION}><Teachers /></RequireRole>} />
        <Route path="/enseignants/nouveau" element={<RequireRole role={DIRECTION}><NewTeacher /></RequireRole>} />
        <Route path="/enseignants/:teacherId" element={<RequireRole role={DIRECTION}><TeacherDetail /></RequireRole>} />
        <Route path="/parametres-bulletin" element={<RequireRole role={DIRECTION}><BulletinSettings /></RequireRole>} />

        {/* admin_ecole (proviseur) seul - finance, et nomination du personnel d'encadrement */}
        <Route path="/paiements" element={<RequireRole role="admin_ecole"><Payments /></RequireRole>} />
        <Route path="/paiements/:studentId" element={<RequireRole role="admin_ecole"><PaymentDetail /></RequireRole>} />
        <Route path="/comptabilite" element={<RequireRole role="admin_ecole"><Accounting /></RequireRole>} />
        <Route path="/personnel/nouveau" element={<RequireRole role="admin_ecole"><NewStaff /></RequireRole>} />

        {/* enseignant */}
        <Route path="/mes-classes" element={<RequireRole role="enseignant"><MyClasses /></RequireRole>} />
        <Route path="/scanner" element={<RequireRole role={NOTES}><Scanner /></RequireRole>} />
        <Route path="/notes" element={<RequireRole role={NOTES}><Notes /></RequireRole>} />
        <Route
          path="/absences"
          element={
            <RequireRole role={["admin_ecole", "censeur", "surveillant_general", "secretaire"]}>
              <Absences />
            </RequireRole>
          }
        />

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
