import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Heart, Leaf, ShieldCheck } from "lucide-react";

import BottomNav from "@/components/BottomNav";
import logo from "@/assets/logo.jpg";

export default function About() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#f8f7f1] pb-28">
      <header className="gradient-brand safe-top rounded-b-[2rem] px-4 pb-8 pt-5 text-white">
        <button type="button" onClick={() => navigate(-1)} className="mb-6 inline-flex items-center gap-2 text-sm text-white/80">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <div className="flex items-center gap-4">
          <img src={logo} alt="Amma Home Foods logo" className="h-20 w-20 rounded-2xl border border-white/20 bg-white object-cover" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#e5c877]">Our Story</p>
            <h1 className="mt-1 font-display text-2xl font-bold">Amma Home Foods</h1>
            <p className="mt-1 text-sm text-white/75">From our kitchen to your table.</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl space-y-4 px-4 pt-6">
        <section className="rounded-3xl border border-white bg-white p-5 shadow-sm">
          <h2 className="font-display text-xl font-bold text-[#293a30]">Authentic homemade taste</h2>
          <p className="mt-3 text-sm leading-7 text-[#66736a]">
            Amma Home Foods brings traditional homemade pickles and familiar Indian snacks to your table.
            Our focus is on traditional recipes, carefully selected ingredients and hygienic preparation.
          </p>
          <p className="mt-3 text-sm leading-7 text-[#66736a]">
            Explore our range of pickles and Pindi Vantalu, choose your preferred pack size and place an order through our app or website.
          </p>
        </section>

        <section className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-[#e6eadf] bg-white p-4 text-center">
            <Leaf className="mx-auto h-6 w-6 text-[#39764d]" />
            <p className="mt-2 text-xs font-semibold text-[#31453a]">Carefully selected ingredients</p>
          </div>
          <div className="rounded-2xl border border-[#e6eadf] bg-white p-4 text-center">
            <ShieldCheck className="mx-auto h-6 w-6 text-[#39764d]" />
            <p className="mt-2 text-xs font-semibold text-[#31453a]">Hygienic preparation</p>
          </div>
          <div className="rounded-2xl border border-[#e6eadf] bg-white p-4 text-center">
            <Heart className="mx-auto h-6 w-6 text-[#39764d]" />
            <p className="mt-2 text-xs font-semibold text-[#31453a]">Traditional family recipes</p>
          </div>
        </section>

        <section className="rounded-3xl border border-white bg-white p-5 shadow-sm">
          <h2 className="font-display text-lg font-bold text-[#293a30]">Connect with us</h2>
          <a href="https://www.ammahomepickles.in" target="_blank" rel="noreferrer" className="mt-3 block text-sm font-semibold text-[#39764d]">www.ammahomepickles.in</a>
          <a href="mailto:ammahomefoods02@gmail.com" className="mt-2 block text-sm text-[#66736a]">ammahomefoods02@gmail.com</a>
          <div className="mt-4 flex flex-wrap gap-3 text-xs">
            <Link to="/contact" className="font-semibold text-[#39764d]">Contact Us</Link>
            <Link to="/privacy" className="font-semibold text-[#39764d]">Privacy Policy</Link>
            <Link to="/terms" className="font-semibold text-[#39764d]">Terms & Conditions</Link>
          </div>
        </section>
      </main>
      <BottomNav />
    </div>
  );
}
