import SiteHeader from "../../components/SiteHeader.jsx";
import AdminLoginForm from "./AdminLoginForm.jsx";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export default function AdminLoginPage() {
  return <><SiteHeader/><main className="container admin-login-page">
    <section className="panel admin-login-card">
      <span className="eyebrow">Espace privé · Team Roquette</span>
      <h1>Connexion administrateur</h1>
      <p>La gestion des données est réservée à l’administrateur.</p>
      <AdminLoginForm/>
    </section>
  </main></>;
}
